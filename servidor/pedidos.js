// ZEVIX — pedidos guardados en Stripe (Stripe es el "libro de pedidos").
// El estado y el rastreo se guardan en la metadata del pago (PaymentIntent).
const crypto = require("crypto");

const ESTADOS = {
  pagado: "Pago recibido",
  preparando: "Preparando tu pedido",
  enviado: "Enviado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

async function stripe(clave, metodo, ruta, params) {
  const url = `https://api.stripe.com/v1/${ruta}` + (metodo === "GET" && params ? `?${params}` : "");
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: metodo === "GET" ? undefined : params ? params.toString() : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || "Error de Stripe");
  return j;
}

// Convierte la sesión de pago de Stripe en un pedido sencillo para mostrar
function aPedido(s) {
  const pi = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : {};
  const md = pi.metadata || {};
  const sh = pi.shipping || {};
  const a = sh.address || {};
  const estado = md.estado || (s.payment_status === "paid" ? "pagado" : "pendiente");
  return {
    numero: md.numero || (s.metadata && s.metadata.numero) || "",
    fecha: new Date(s.created * 1000).toISOString(),
    estado,
    estadoTexto: ESTADOS[estado] || "Pendiente de pago",
    total: s.amount_total / 100,
    envio: s.shipping_cost ? s.shipping_cost.amount_total / 100 : 0,
    moneda: (s.currency || "usd").toUpperCase(),
    prendas: ((s.line_items && s.line_items.data) || []).map((l) => ({ nombre: l.description, cantidad: l.quantity, total: l.amount_total / 100 })),
    resumen: md.pedido || (s.metadata && s.metadata.pedido) || "",
    cliente: { nombre: sh.name || "", email: pi.receipt_email || (s.customer_details && s.customer_details.email) || "", telefono: sh.phone || "" },
    direccion: [a.line1, a.line2, a.city, a.state, a.postal_code, a.country].filter(Boolean).join(", "),
    estadoUS: a.state || "",
    pais: a.country || "",
    almacen: md.almacen || "",
    transportista: md.transportista || "",
    rastreo: md.rastreo || "",
    pagoId: pi.id || "",
    prueba: s.livemode === false,
  };
}

async function sesionDePago(clave, piId) {
  const p = new URLSearchParams({ payment_intent: piId, limit: "1" });
  p.append("expand[]", "data.line_items");
  p.append("expand[]", "data.payment_intent");
  const j = await stripe(clave, "GET", "checkout/sessions", p);
  return j.data[0];
}

// CLIENTE: busca su pedido con número + correo (los dos deben coincidir)
async function buscarPedido(clave, numero, email) {
  numero = String(numero || "").trim().toUpperCase();
  email = String(email || "").trim().toLowerCase();
  if (!/^ZX-[A-Z0-9]{4,8}-[A-Z0-9]{2}$/.test(numero) || !email) throw new Error("Escribe tu número de pedido y tu correo.");
  const q = new URLSearchParams({ query: `metadata['numero']:'${numero}'`, limit: "1" });
  const r = await stripe(clave, "GET", "payment_intents/search", q);
  const pi = r.data[0];
  const no = new Error("No encontramos un pedido con ese número y correo. Si acabas de pagar, espera un minuto y vuelve a intentar.");
  if (!pi || String(pi.receipt_email || "").toLowerCase() !== email) throw no;
  const s = await sesionDePago(clave, pi.id);
  if (!s) throw no;
  const ped = aPedido(s);
  // datos internos que el cliente no ve (el almacén de salida es solo para el panel)
  delete ped.pagoId; delete ped.almacen; delete ped.estadoUS;
  return ped;
}

// MARCA: lista los últimos pedidos pagados
async function listarPedidos(clave, limite = 50) {
  const p = new URLSearchParams({ limit: String(limite), status: "complete" });
  p.append("expand[]", "data.payment_intent");
  p.append("expand[]", "data.line_items");
  const j = await stripe(clave, "GET", "checkout/sessions", p);
  return j.data.map(aPedido);
}

// Desde dónde se envía cada pedido ("" = sin decidir)
const ALMACENES = ["", "hazleton", "orlando", "rd"];

// MARCA: cambia estado / transportista / rastreo
async function actualizarPedido(clave, pagoId, cambios) {
  if (!/^pi_\w+$/.test(String(pagoId))) throw new Error("Pedido no válido.");
  const p = new URLSearchParams();
  if (cambios.estado) {
    if (!ESTADOS[cambios.estado]) throw new Error("Estado no válido.");
    p.set("metadata[estado]", cambios.estado);
  }
  if (cambios.almacen != null) {
    if (!ALMACENES.includes(cambios.almacen)) throw new Error("Almacén no válido.");
    p.set("metadata[almacen]", cambios.almacen);
  }
  if (cambios.transportista != null) p.set("metadata[transportista]", String(cambios.transportista).slice(0, 60));
  if (cambios.rastreo != null) p.set("metadata[rastreo]", String(cambios.rastreo).slice(0, 80));
  p.set("metadata[actualizado]", new Date().toISOString());
  await stripe(clave, "POST", `payment_intents/${pagoId}`, p);
  return { ok: true };
}

// Contraseña del panel (variable ADMIN_PASSWORD). Comparación segura.
function claveAdminValida(dada, real) {
  if (!real || !dada) return false;
  const a = crypto.createHash("sha256").update(String(dada)).digest();
  const b = crypto.createHash("sha256").update(String(real)).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { buscarPedido, listarPedidos, actualizarPedido, claveAdminValida, ESTADOS };
