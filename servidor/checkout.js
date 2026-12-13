// ZEVIX — pago con PayPal (botón PayPal y tarjeta de débito/crédito).
// Paso 1 crearOrden: valida la selección con los precios de productos.js (nadie puede cambiar un precio
//   desde el navegador), revisa el inventario y crea la orden en PayPal.
// Paso 2 capturarOrden: cuando el cliente aprueba, cobra la orden y guarda el pedido en la base de datos.
// Variables (en Vercel o en el archivo .env):
//   PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET  → de developer.paypal.com (Apps & Credentials)
//   PAYPAL_MODO = "sandbox" (prueba, por defecto) o "live" (dinero real; además exige PAGOS_REALES=si)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const db = require("./db");

function cargarCatalogo() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "productos.js"), "utf8"), ctx);
  return ctx.window;
}

const usd = (n) => (Math.round(n * 100) / 100).toFixed(2);

// Ej.: ZX-7KQ4MD-3H. Sin letras que se confunden al dictar (O/0, I/1).
function numeroDePedido() {
  const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const b = require("crypto").randomBytes(8);
  const parte = (desde, n) => Array.from(b.slice(desde, desde + n), (x) => A[x % A.length]).join("");
  return `ZX-${parte(0, 6)}-${parte(6, 2)}`;
}

// ---------- configuración de PayPal ----------
function configPayPal(leer) {
  const id = String(leer("PAYPAL_CLIENT_ID") || "").trim();
  const secreto = String(leer("PAYPAL_CLIENT_SECRET") || "").trim();
  const live = String(leer("PAYPAL_MODO") || "").trim().toLowerCase() === "live";
  if (!id || !secreto) {
    // Sin claves: en la computadora se puede simular el pago para probar; en internet, no hay pago.
    if (!process.env.VERCEL) return { simulacion: true, clientId: "", live: false };
    throw Object.assign(new Error("El pago todavía no está configurado."), { status: 503 });
  }
  if (live && String(leer("PAGOS_REALES") || "") !== "si")
    throw Object.assign(new Error("Pagos reales desactivados en la versión de prueba."), { status: 503 });
  return { id, secreto, clientId: id, live, base: live ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com" };
}

let token = null;
async function tokenPayPal(cfg) {
  if (token && token.id === cfg.id && token.vence > Date.now()) return token.valor;
  const r = await fetch(`${cfg.base}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${cfg.id}:${cfg.secreto}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("PayPal no aceptó las claves (revisa PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET).");
  token = { id: cfg.id, valor: j.access_token, vence: Date.now() + (j.expires_in - 120) * 1000 };
  return token.valor;
}

async function paypal(cfg, metodo, ruta, cuerpo, idempotencia) {
  const headers = { Authorization: `Bearer ${await tokenPayPal(cfg)}`, "Content-Type": "application/json", Prefer: "return=representation" };
  if (idempotencia) headers["PayPal-Request-Id"] = idempotencia;
  const r = await fetch(`${cfg.base}${ruta}`, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const det = (j.details && j.details[0]) || {};
    const e = new Error(det.description || j.message || "PayPal rechazó la solicitud.");
    e.codigo = det.issue || j.name || "";
    e.status = r.status;
    throw e;
  }
  return j;
}

// ---------- validación del pedido (igual que antes) ----------
function armarPedido(body) {
  const W = cargarCatalogo();
  const porId = Object.fromEntries(W.ZEVIX_PRODUCTOS.map((p) => [p.id, p]));
  const items = Array.isArray(body && body.items) ? body.items : [];
  const e = (body && body.envio) || {};
  if (!items.length || items.length > 30) throw new Error("Tu selección está vacía.");

  const lineas = items.map((i) => {
    const p = porId[i.id];
    const cant = parseInt(i.cantidad, 10);
    if (!p || p.oculto) throw new Error("Una prenda ya no está disponible.");
    if (!p.colores.includes(i.color)) throw new Error(`Color no disponible para ${p.nombre}.`);
    if (!p.tallas.includes(i.talla)) throw new Error(`Talla no disponible para ${p.nombre}.`);
    if (!(cant >= 1 && cant <= 20)) throw new Error("Cantidad no válida.");
    return { p, cant, color: W.ZEVIX_COLORES[i.color].nombre, colorId: i.color, talla: i.talla };
  });

  const req = ["nombre", "email", "telefono", "pais", "linea1", "ciudad", "provincia"];
  for (const k of req) if (!String(e[k] || "").trim()) throw new Error("Faltan datos de la dirección de envío.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.email)) throw new Error("Revisa el correo electrónico.");
  // Solo enviamos a República Dominicana, Estados Unidos y Puerto Rico
  if (!["DO", "US", "PR"].includes(e.pais)) throw new Error("Por ahora solo enviamos a República Dominicana, Estados Unidos y Puerto Rico.");
  const zona = W.ZEVIX_ENVIOS.find((z) => z.paises[e.pais]);
  if (!zona) throw new Error("Todavía no enviamos a ese país con pago en línea.");
  const prov = String(e.provincia).trim();
  if (e.pais === "DO" && !W.ZEVIX_PROVINCIAS_DO.includes(prov)) throw new Error("Elige la provincia de envío.");
  if (zona.direccionExacta) {
    if (e.pais === "US" && !W.ZEVIX_ESTADOS_US[prov]) throw new Error("Elige el estado de envío.");
    if (!/^\d{5}(-\d{4})?$/.test(String(e.postal || "").trim())) throw new Error("Escribe el código postal (ZIP) de 5 dígitos.");
    if (!/\d/.test(e.linea1) || String(e.linea1).trim().length < 6) throw new Error("Escribe la dirección exacta: número y calle.");
  }

  const subtotal = Math.round(lineas.reduce((s, l) => s + Math.round(l.p.precio * 100) * l.cant, 0)) / 100;
  const envio = W.ZEVIX_COSTO_ENVIO(e.pais, prov, subtotal);
  const limpio = (k, max = 120) => String(e[k] || "").trim().slice(0, max);
  const dir = { linea1: limpio("linea1"), linea2: limpio("linea2"), ciudad: limpio("ciudad"), estado: prov, postal: limpio("postal", 12), pais: e.pais };
  const numero = numeroDePedido();
  return {
    numero,
    lineas,
    subtotal,
    envio,
    total: Math.round((subtotal + envio) * 100) / 100,
    pedido: {
      numero,
      fecha: "",
      estado: "pendiente",
      total: Math.round((subtotal + envio) * 100) / 100,
      envio,
      moneda: "USD",
      prendas: lineas.map((l) => ({ nombre: `${l.p.nombre} — ${l.color}, talla ${l.talla}`, cantidad: l.cant, total: Math.round(l.p.precio * l.cant * 100) / 100 })),
      items: lineas.map((l) => ({ id: l.p.id, color: l.colorId, talla: l.talla, cant: l.cant })),
      resumen: lineas.map((l) => `${l.cant}x ${l.p.id} ${l.colorId} ${l.talla}`).join(", "),
      cliente: { nombre: limpio("nombre", 80), email: limpio("email", 120).toLowerCase(), telefono: limpio("telefono", 40) },
      dir,
      direccion: [dir.linea1, dir.linea2, dir.ciudad, dir.estado, dir.postal, dir.pais].filter(Boolean).join(", "),
      almacen: "",
      transportista: "",
      rastreo: "",
      resenas: {},
      idioma: body && body.idioma === "en" ? "en" : "es",
    },
  };
}

// Revisa que haya unidades de cada prenda antes de cobrar
async function revisarDisponibilidad(lineas) {
  const { disponibleDe } = require("./inventario");
  const pedidas = {};
  lineas.forEach((l) => { const k = `${l.p.id}|${l.colorId}|${l.talla}`; pedidas[k] = (pedidas[k] || 0) + l.cant; });
  for (const l of lineas) {
    const hay = await disponibleDe(l.p.id, l.colorId, l.talla);
    const quiere = pedidas[`${l.p.id}|${l.colorId}|${l.talla}`];
    if (hay <= 0) throw new Error(`Se agotó: ${l.p.nombre} — ${l.color}, talla ${l.talla}. Quítala de tu selección para continuar.`);
    if (quiere > hay) throw new Error(`Solo quedan ${hay} de ${l.p.nombre} — ${l.color}, talla ${l.talla}.`);
  }
}

// Lo que la tienda necesita para mostrar los botones (el Client ID no es secreto)
function configPublica(leer) {
  try {
    const cfg = configPayPal(leer);
    return cfg.simulacion ? { simulacion: true } : { clientId: cfg.clientId, modo: cfg.live ? "live" : "sandbox" };
  } catch (e) { return { error: e.message }; }
}

// PASO 1: crear la orden
async function crearOrden(body, leer) {
  const cfg = configPayPal(leer);
  const a = armarPedido(body);
  await revisarDisponibilidad(a.lineas);
  let ordenId;
  if (cfg.simulacion) {
    ordenId = "SIM-" + a.numero;
  } else {
    const d = a.pedido.dir;
    const orden = await paypal(cfg, "POST", "/v2/checkout/orders", {
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: a.numero,
        invoice_id: a.numero,
        custom_id: a.numero,
        description: `Pedido ${a.numero} — tienda ZEVIX GLOBAL`,
        soft_descriptor: "ZEVIX GLOBAL",
        amount: {
          currency_code: "USD",
          value: usd(a.total),
          breakdown: { item_total: { currency_code: "USD", value: usd(a.subtotal) }, shipping: { currency_code: "USD", value: usd(a.envio) } },
        },
        items: a.lineas.map((l) => ({
          name: `${l.p.nombre} — ${l.color}, ${l.talla}`.slice(0, 127),
          sku: `${l.p.id}-${l.colorId}-${l.talla}`,
          quantity: String(l.cant),
          unit_amount: { currency_code: "USD", value: usd(l.p.precio) },
          category: "PHYSICAL_GOODS",
        })),
        shipping: {
          type: "SHIPPING",
          name: { full_name: a.pedido.cliente.nombre },
          address: Object.fromEntries(Object.entries({
            address_line_1: d.linea1, address_line_2: d.linea2, admin_area_2: d.ciudad,
            admin_area_1: d.pais === "PR" ? "PR" : d.estado, postal_code: d.postal, country_code: d.pais,
          }).filter(([, v]) => v)),
        },
      }],
      application_context: {
        brand_name: "ZEVIX GLOBAL",
        shipping_preference: "SET_PROVIDED_ADDRESS", // la dirección es la que el cliente confirmó en la tienda
        user_action: "PAY_NOW",
        locale: a.pedido.idioma === "en" ? "en-US" : "es-US",
      },
    }, a.numero);
    ordenId = orden.id;
  }
  // Se guarda el borrador para comprobar el monto al cobrar (24 h)
  await db.guardar(`borrador:${ordenId}`, a.pedido, 86400);
  return { id: ordenId, numero: a.numero };
}

// PASO 2: cobrar la orden aprobada y guardar el pedido
async function capturarOrden(ordenId, leer) {
  ordenId = String(ordenId || "");
  if (!/^[\w-]{6,60}$/.test(ordenId)) throw new Error("Pago no válido.");
  const cfg = configPayPal(leer);
  const borrador = await db.leer(`borrador:${ordenId}`);
  if (!borrador) {
    // ¿Ya se guardó antes (doble clic)? Entonces devolvemos el mismo pedido.
    const ya = (await db.todosLosPedidos()).find((p) => p.paypal && p.paypal.orden === ordenId);
    if (ya) return { ok: true, numero: ya.numero };
    throw new Error("Este pago venció. Vuelve a intentarlo.");
  }
  let captura = { id: "SIM-" + borrador.numero, monto: borrador.total };
  if (!cfg.simulacion) {
    let orden;
    try {
      orden = await paypal(cfg, "POST", `/v2/checkout/orders/${encodeURIComponent(ordenId)}/capture`, {}, `cap-${ordenId}`);
    } catch (e) {
      if (e.codigo === "ORDER_ALREADY_CAPTURED") orden = await paypal(cfg, "GET", `/v2/checkout/orders/${encodeURIComponent(ordenId)}`);
      else if (e.codigo === "INSTRUMENT_DECLINED") return { reintentar: true, error: "La tarjeta o cuenta fue rechazada. Prueba con otra forma de pago." };
      else throw e;
    }
    const cap = (((orden.purchase_units || [])[0] || {}).payments || {}).captures || [];
    const c = cap[0];
    if (!c || !["COMPLETED", "PENDING"].includes(c.status)) throw new Error("El pago no se completó. No se hizo ningún cobro.");
    if (c.amount.currency_code !== "USD" || Math.abs(Number(c.amount.value) - borrador.total) > 0.009)
      throw new Error("El monto cobrado no coincide con el pedido. Escríbenos para revisarlo.");
    captura = { id: c.id, monto: Number(c.amount.value), estado: c.status };
  }
  const pedido = {
    ...borrador,
    fecha: new Date().toISOString(),
    estado: "pagado",
    pagoId: borrador.numero,
    paypal: { orden: ordenId, captura: captura.id, estado: captura.estado || "COMPLETED" },
    prueba: cfg.simulacion || !cfg.live,
  };
  await db.guardarPedido(pedido);
  await db.borrar(`borrador:${ordenId}`);
  return { ok: true, numero: pedido.numero };
}

module.exports = { armarPedido, crearOrden, capturarOrden, configPublica };
