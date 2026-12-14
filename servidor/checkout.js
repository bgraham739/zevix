// ZEVIX — pago con PayPal (botón PayPal y tarjeta de débito/crédito).
// Paso 1 crearOrden: valida la selección con los precios de productos.js (nadie puede cambiar un precio
//   desde el navegador), revisa el inventario y crea la orden en PayPal. Nombre, correo y dirección los pide PayPal
//   (la clienta no los escribe dos veces); el envío se recalcula con la dirección que elija (actualizarEnvio).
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

  // La dirección la da PayPal. Si la clienta tiene una guardada en su cuenta, se usa para el envío inicial;
  // en la ventana de PayPal el envío se recalcula con la dirección que elija (actualizarEnvio).
  const subtotal = Math.round(lineas.reduce((s, l) => s + Math.round(l.p.precio * 100) * l.cant, 0)) / 100;
  const inicial = e.pais ? envioPara(W, e.pais, e.estado || e.provincia, e.ciudad, subtotal) : null;
  const envio = inicial && inicial.envio != null ? inicial.envio : 0;
  const dir = { linea1: "", linea2: "", ciudad: "", estado: "", postal: "", pais: "" };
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
      cliente: { nombre: "", email: "", telefono: "" },
      dir,
      direccion: "",
      almacen: "",
      transportista: "",
      rastreo: "",
      resenas: {},
      idioma: body && body.idioma === "en" ? "en" : "es",
    },
  };
}

// ---------- envío según la dirección que da PayPal ----------
const sinAcentos = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function provinciaDO(W, ...textos) {
  const lista = W.ZEVIX_PROVINCIAS_DO || [];
  for (const t of textos) {
    const n = sinAcentos(t).replace(/^provincia\s+(de\s+)?/, "");
    if (!n) continue;
    const exacta = lista.find((p) => sinAcentos(p) === n);
    if (exacta) return exacta;
  }
  // "Santo Domingo Este", "Distrito Nacional (DN)", "Santo Domingo de Guzmán"…
  const todo = textos.map(sinAcentos).join(" ");
  if (/distrito nacional|\bd\.?n\.?\b|santo domingo de guzman/.test(todo)) return "Distrito Nacional";
  if (/santo domingo/.test(todo)) return "Santo Domingo";
  return "";
}
// Devuelve { pais, estado, envio } o { error } si no enviamos a esa dirección
function envioPara(W, pais, estado, ciudad, subtotal) {
  pais = String(pais || "").toUpperCase();
  if (pais === "US" && String(estado || "").toUpperCase() === "PR") pais = "PR";
  if (!["DO", "US", "PR"].includes(pais)) return { error: "Por ahora solo enviamos a República Dominicana, Estados Unidos y Puerto Rico." };
  let prov = String(estado || "").trim();
  if (pais === "DO") prov = provinciaDO(W, estado, ciudad) || prov || "Otra provincia";
  if (pais === "US") prov = prov.toUpperCase();
  if (pais === "PR") prov = "PR";
  const envio = W.ZEVIX_COSTO_ENVIO(pais, prov, subtotal);
  return { pais, estado: prov, envio: envio == null ? 0 : envio };
}
// Arma la dirección del pedido a partir de la de PayPal
function dirDePayPal(W, s, subtotal) {
  const a = (s && s.address) || {};
  const r = envioPara(W, a.country_code, a.admin_area_1, a.admin_area_2, subtotal);
  if (r.error) return r;
  const dir = { linea1: a.address_line_1 || "", linea2: a.address_line_2 || "", ciudad: a.admin_area_2 || "", estado: r.estado, postal: a.postal_code || "", pais: r.pais };
  return { ...r, dir, nombre: ((s && s.name) || {}).full_name || "" };
}
function montoPayPal(b) {
  return { currency_code: "USD", value: usd(b.total), breakdown: { item_total: { currency_code: "USD", value: usd(b.subtotal) }, shipping: { currency_code: "USD", value: usd(b.envio) } } };
}
async function cambiarMonto(cfg, ordenId, b) {
  await paypal(cfg, "PATCH", `/v2/checkout/orders/${encodeURIComponent(ordenId)}`, [
    { op: "replace", path: `/purchase_units/@reference_id=='${b.numero}'/amount`, value: montoPayPal(b) },
  ]);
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
// Datos de la cuenta que PayPal muestra ya escritos (correo, nombre, teléfono y dirección para la tarjeta)
function datosPayer(cuenta, nombre) {
  const d = cuenta.dir || {};
  const tel = String(cuenta.telefono || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return {
    email_address: cuenta.email,
    ...(nombre[0] ? { name: { given_name: nombre[0], surname: nombre.slice(1).join(" ") || nombre[0] } } : {}),
    ...(tel.length >= 7 && tel.length <= 14 ? { phone: { phone_type: "MOBILE", phone_number: { national_number: tel } } } : {}),
    ...(d.linea1 ? { address: Object.fromEntries(Object.entries({
      address_line_1: d.linea1, address_line_2: d.linea2, admin_area_2: d.ciudad, admin_area_1: d.estado, postal_code: d.postal, country_code: d.pais,
    }).filter(([, v]) => v)) } : {}),
  };
}

// false = tienda en modo "Disponible pronto": no se crean pagos (también ventasAbiertas en productos.js)
const VENTAS_ABIERTAS = false;
async function crearOrden(body, leer, token) {
  if (!VENTAS_ABIERTAS) throw new Error("Disponible pronto. Aún no estamos vendiendo.");
  let precargado = false;
  const cfg = configPayPal(leer);
  const cuenta = token ? await require("./cuentas").cuentaDeToken(token) : null;
  // Con cuenta: el envío inicial sale de su dirección guardada
  const a = armarPedido({ ...body, envio: cuenta && cuenta.dir ? cuenta.dir : {} });
  if (cuenta) a.pedido.cuenta = cuenta.email;
  await revisarDisponibilidad(a.lineas);
  let ordenId;
  if (cfg.simulacion) {
    ordenId = "SIM-" + a.numero;
  } else {
    const nombre = String((cuenta && cuenta.nombre) || "").trim().split(/\s+/);
    const cuerpoOrden = {
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: a.numero,
        invoice_id: a.numero,
        custom_id: a.numero,
        description: `Pedido ${a.numero} — ZEVIX Performance Wear`,
        soft_descriptor: "ZEVIX PERFORMANCE WEAR",
        amount: montoPayPal(a),
        items: a.lineas.map((l) => ({
          name: `${l.p.nombre} — ${l.color}, ${l.talla}`.slice(0, 127),
          sku: `${l.p.id}-${l.colorId}-${l.talla}`,
          quantity: String(l.cant),
          unit_amount: { currency_code: "USD", value: usd(l.p.precio) },
          category: "PHYSICAL_GOODS",
        })),
        // Con cuenta: su dirección guardada llega ya puesta en PayPal (la puede cambiar ahí)
        ...(cuenta && cuenta.dir && cuenta.dir.linea1 ? { shipping: {
          name: { full_name: String(cuenta.nombre || "").slice(0, 300) || cuenta.email },
          address: Object.fromEntries(Object.entries({
            address_line_1: cuenta.dir.linea1, address_line_2: cuenta.dir.linea2, admin_area_2: cuenta.dir.ciudad,
            admin_area_1: cuenta.dir.estado, postal_code: cuenta.dir.postal, country_code: cuenta.dir.pais,
          }).filter(([, v]) => v)),
        } } : {}),
      }],
      application_context: {
        brand_name: "ZEVIX PERFORMANCE WEAR",
        shipping_preference: "GET_FROM_FILE", // la clienta elige o escribe su dirección en PayPal
        user_action: "PAY_NOW",
        locale: a.pedido.idioma === "en" ? "en-US" : "es-US",
      },
      // Con cuenta ZEVIX: PayPal ya trae su correo y nombre escritos
      ...(cuenta ? { payer: datosPayer(cuenta, nombre) } : {}),
    };
    let orden;
    precargado = Boolean(cuenta);
    try {
      orden = await paypal(cfg, "POST", "/v2/checkout/orders", cuerpoOrden, a.numero);
    } catch (e) {
      // Si PayPal no acepta los datos precargados de la cuenta, se crea la orden sin ellos
      if (!cuerpoOrden.payer) throw e;
      delete cuerpoOrden.payer;
      delete cuerpoOrden.purchase_units[0].shipping;
      precargado = false;
      orden = await paypal(cfg, "POST", "/v2/checkout/orders", cuerpoOrden, a.numero + "-b");
    }
    ordenId = orden.id;
  }
  // Se guarda el borrador para comprobar el monto al cobrar (24 h)
  await db.guardar(`borrador:${ordenId}`, { ...a.pedido, subtotal: a.subtotal }, 86400);
  return { id: ordenId, numero: a.numero, precargado };
}

// Cuando la clienta elige o cambia su dirección dentro de PayPal: recalcula el envío y el total
async function actualizarEnvio(ordenId, direccion, leer) {
  ordenId = String(ordenId || "");
  if (!/^[\w-]{6,60}$/.test(ordenId)) throw new Error("Pago no válido.");
  const cfg = configPayPal(leer);
  const b = await db.leer(`borrador:${ordenId}`);
  if (!b) throw new Error("Este pago venció. Vuelve a intentarlo.");
  const d = direccion || {};
  const r = envioPara(cargarCatalogo(), d.countryCode || d.country_code, d.state || d.admin_area_1, d.city || d.admin_area_2, b.subtotal);
  if (r.error) return { noEnviamos: true, error: r.error };
  if (Math.abs(r.envio - b.envio) > 0.009) {
    b.envio = r.envio;
    b.total = Math.round((b.subtotal + r.envio) * 100) / 100;
    if (!cfg.simulacion) await cambiarMonto(cfg, ordenId, b);
    await db.guardar(`borrador:${ordenId}`, b, 86400);
  }
  return { envio: b.envio, total: b.total };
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
  const W = cargarCatalogo();
  if (borrador.subtotal == null) borrador.subtotal = Math.round((borrador.total - borrador.envio) * 100) / 100;
  let captura = { id: "SIM-" + borrador.numero, monto: borrador.total };
  let datosPayPal = { payer: {}, shipping: { name: { full_name: "Clienta de prueba" }, address: { address_line_1: "Calle 5 #12", admin_area_2: "Santo Domingo", admin_area_1: "Distrito Nacional", country_code: "DO" } } };
  if (!cfg.simulacion) {
    // Antes de cobrar: la dirección final de PayPal decide el envío (por si no se recalculó en la ventana)
    const antes = await paypal(cfg, "GET", `/v2/checkout/orders/${encodeURIComponent(ordenId)}`);
    const u0 = (antes.purchase_units || [])[0] || {};
    if (antes.status !== "COMPLETED") {
      const r = dirDePayPal(W, u0.shipping, borrador.subtotal);
      if (r.error) return { reintentar: true, error: r.error + " No se hizo ningún cobro." };
      if (Math.abs(r.envio - borrador.envio) > 0.009) {
        borrador.envio = r.envio;
        borrador.total = Math.round((borrador.subtotal + r.envio) * 100) / 100;
        await cambiarMonto(cfg, ordenId, borrador);
      }
    }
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
    datosPayPal = { payer: orden.payer || {}, shipping: ((orden.purchase_units || [])[0] || {}).shipping || {} };
  }
  // Datos de la clienta y dirección: los que escribió en PayPal
  const r = dirDePayPal(W, datosPayPal.shipping, borrador.subtotal);
  const p = datosPayPal.payer;
  const nombrePayer = [((p.name || {}).given_name), ((p.name || {}).surname)].filter(Boolean).join(" ");
  const dir = r.dir || borrador.dir;
  borrador.cliente = {
    nombre: (r.nombre || nombrePayer || "").slice(0, 80),
    email: String(p.email_address || borrador.cuenta || "").toLowerCase().slice(0, 120),
    telefono: String((((p.phone || {}).phone_number) || {}).national_number || "").slice(0, 40),
  };
  borrador.dir = dir;
  borrador.direccion = [dir.linea1, dir.linea2, dir.ciudad, dir.estado, dir.postal, dir.pais].filter(Boolean).join(", ");
  const pedido = {
    ...borrador,
    fecha: new Date().toISOString(),
    estado: "pagado",
    pagoId: borrador.numero,
    paypal: { orden: ordenId, captura: captura.id, estado: captura.estado || "COMPLETED" },
    prueba: cfg.simulacion || !cfg.live,
  };
  delete pedido.subtotal;
  await db.guardarPedido(pedido);
  await db.borrar(`borrador:${ordenId}`);
  if (pedido.cuenta) await require("./cuentas").recordarDatos(pedido.cuenta, pedido).catch(() => {});
  // Ya compró: su selección guardada no debe generar el correo de carrito abandonado
  await require("./cuentas").borrarCarrito(pedido.cuenta || (pedido.cliente || {}).email).catch(() => {});
  // Inventario por almacén: avisa a la marca si alguna prenda quedó en 2 o menos
  await require("./logistica").revisarBajo((pedido.items || []).map((it) => require("./logistica").skuDe(it.id, it.color, it.talla)));
  // Correos de ZEVIX (además del recibo de PayPal): confirmación a la clienta y aviso a la marca. Si fallan, el pago sigue bien.
  const correo = require("./correo");
  const [conf] = await Promise.allSettled([correo.correoConfirmacion(pedido), correo.correoAvisoMarca(pedido)]);
  if (conf.status === "fulfilled" && conf.value.enviado) {
    pedido.correos = { ...(pedido.correos || {}), confirmacion: new Date().toISOString() };
    await db.guardarPedido(pedido).catch(() => {});
  }
  return { ok: true, numero: pedido.numero, pais: dir.pais, email: pedido.cliente.email };
}

module.exports = { armarPedido, crearOrden, capturarOrden, actualizarEnvio, configPublica, envioPara, cargarCatalogo };
