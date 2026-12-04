// ZEVIX — creación de la sesión de pago en Stripe Checkout.
// Lee precios y envíos de productos.js (la misma fuente que la web) para que
// nadie pueda cambiar un precio desde el navegador.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function cargarCatalogo() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "productos.js"), "utf8"), ctx);
  return ctx.window;
}

const centavos = (n) => Math.round(n * 100);

// Ej.: ZX-7KQ4MD-3H. Sin letras que se confunden al dictar (O/0, I/1).
function numeroDePedido() {
  const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const b = require("crypto").randomBytes(8);
  const parte = (desde, n) => Array.from(b.slice(desde, desde + n), (x) => A[x % A.length]).join("");
  return `ZX-${parte(0, 6)}-${parte(6, 2)}`;
}

// Dirección a la que Stripe devuelve al cliente: solo sitios de ZEVIX (evita redirecciones a otros sitios)
const PERMITIDOS = [/^https:\/\/bgraham739\.github\.io\/zevix\/?$/, /^https:\/\/zevix[\w-]*\.vercel\.app\/?$/, /^http:\/\/localhost:\d+\/?$/];
function retornoSeguro(pedido, porDefecto) {
  const r = String((pedido && pedido.retorno) || "").split(/[?#]/)[0];
  return (PERMITIDOS.some((x) => x.test(r)) ? r : porDefecto).replace(/\/+$/, "");
}

// Valida el pedido y devuelve los parámetros para Stripe (formato formulario)
function armarSesion(body, origen) {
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

  const subtotal = lineas.reduce((s, l) => s + l.p.precio * l.cant, 0);
  const envio = W.ZEVIX_COSTO_ENVIO(e.pais, prov, subtotal);
  const publico = /^https:\/\//.test(origen); // Stripe solo acepta imágenes con https

  const P = new URLSearchParams();
  P.set("mode", "payment");
  P.set("locale", body && body.idioma === "en" ? "en" : "es");
  if (body && body.modo === "integrado") {
    // Pago dentro de la tienda: el formulario de Stripe se muestra en una ventana de ZEVIX
    P.set("ui_mode", "embedded_page");
    P.set("redirect_on_completion", "never");
  } else {
    P.set("success_url", `${origen}/?pago=ok&sesion={CHECKOUT_SESSION_ID}`);
    P.set("cancel_url", `${origen}/?pago=cancelado`);
  }
  P.set("customer_email", String(e.email).trim());
  lineas.forEach((l, n) => {
    P.set(`line_items[${n}][quantity]`, l.cant);
    P.set(`line_items[${n}][price_data][currency]`, "usd");
    P.set(`line_items[${n}][price_data][unit_amount]`, centavos(l.p.precio));
    P.set(`line_items[${n}][price_data][product_data][name]`, `${l.p.nombre} — ${l.color}, talla ${l.talla}`);
    if (publico) {
      const img = l.colorId === l.p.colorFoto ? l.p.foto : `img/colores/${l.p.id}_${l.colorId}.jpg`;
      P.set(`line_items[${n}][price_data][product_data][images][0]`, `${origen}/${img}`);
    }
  });
  P.set("shipping_options[0][shipping_rate_data][type]", "fixed_amount");
  P.set("shipping_options[0][shipping_rate_data][display_name]", zona.id === "DO" ? (envio === 0 ? `Envío gratis — ${prov}` : `Envío — ${prov} (RD$${zona.costoPesos})`) : `Envío — ${zona.nombre}`);
  P.set("shipping_options[0][shipping_rate_data][fixed_amount][amount]", centavos(envio));
  P.set("shipping_options[0][shipping_rate_data][fixed_amount][currency]", "usd");
  // La dirección queda guardada en el pago (se ve en el panel de Stripe)
  P.set("payment_intent_data[shipping][name]", e.nombre.trim());
  P.set("payment_intent_data[shipping][phone]", e.telefono.trim());
  P.set("payment_intent_data[shipping][address][line1]", e.linea1.trim());
  if (e.linea2) P.set("payment_intent_data[shipping][address][line2]", e.linea2.trim());
  P.set("payment_intent_data[shipping][address][city]", e.ciudad.trim());
  P.set("payment_intent_data[shipping][address][state]", e.provincia.trim());
  if (e.postal) P.set("payment_intent_data[shipping][address][postal_code]", e.postal.trim());
  P.set("payment_intent_data[shipping][address][country]", e.pais);
  // Número de pedido ZEVIX (lo ve el cliente y sirve para consultar "Mi pedido")
  const numero = numeroDePedido();
  const resumen = lineas.map((l) => `${l.cant}x ${l.p.id} ${l.colorId} ${l.talla}`).join(", ").slice(0, 490);
  P.set("payment_intent_data[description]", `Pedido ${numero} — tienda ZEVIX`);
  P.set("payment_intent_data[receipt_email]", String(e.email).trim()); // recibo automático (con claves reales)
  P.set("payment_intent_data[metadata][numero]", numero);
  P.set("payment_intent_data[metadata][estado]", "pagado");
  P.set("payment_intent_data[metadata][pedido]", resumen);
  P.set("metadata[numero]", numero);
  P.set("metadata[pedido]", resumen);
  P.set("metadata[telefono]", e.telefono.trim().slice(0, 40));
  // Cada prenda por separado ("W01 BLACK M 2"): con esto el inventario se descuenta solo
  lineas.forEach((l, n) => P.set(`metadata[i${n}]`, `${l.p.id} ${l.colorId} ${l.talla} ${l.cant}`));
  P.numero = numero;
  P.lineas = lineas;
  return P;
}

// Revisa que haya unidades de cada prenda antes de cobrar
async function revisarDisponibilidad(lineas, claveSecreta) {
  const { disponibleDe } = require("./inventario");
  const pedidas = {};
  lineas.forEach((l) => { const k = `${l.p.id}|${l.colorId}|${l.talla}`; pedidas[k] = (pedidas[k] || 0) + l.cant; });
  for (const l of lineas) {
    const hay = await disponibleDe(claveSecreta, l.p.id, l.colorId, l.talla);
    const quiere = pedidas[`${l.p.id}|${l.colorId}|${l.talla}`];
    if (hay <= 0) throw new Error(`Se agotó: ${l.p.nombre} — ${l.color}, talla ${l.talla}. Quítala de tu selección para continuar.`);
    if (quiere > hay) throw new Error(`Solo quedan ${hay} de ${l.p.nombre} — ${l.color}, talla ${l.talla}.`);
  }
}

async function crearSesion(body, origenPorDefecto, claveSecreta) {
  const params = armarSesion(body, retornoSeguro(body, origenPorDefecto));
  await revisarDisponibilidad(params.lineas, claveSecreta);
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${claveSecreta}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || "Stripe rechazó la solicitud.");
  return j.client_secret ? { clientSecret: j.client_secret, numero: params.numero } : { url: j.url, numero: params.numero };
}

module.exports = { armarSesion, crearSesion, retornoSeguro };
