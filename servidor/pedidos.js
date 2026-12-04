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

// Almacenes: desde dónde sale cada pedido, según el estado del cliente (el más cercano).
// Para mover un estado de almacén, cámbialo de lista.
const ESTADOS_ALMACEN = {
  orlando: ["FL", "GA", "AL", "SC", "TN", "MS", "LA", "AR", "TX", "OK", "NM", "AZ", "NV", "CA", "HI", "PR"],
  hazleton: ["PA", "NY", "NJ", "CT", "RI", "MA", "VT", "NH", "ME", "DE", "MD", "DC", "VA", "WV", "NC", "OH", "KY",
    "MI", "IN", "IL", "WI", "MN", "IA", "MO", "KS", "NE", "SD", "ND", "MT", "WY", "CO", "UT", "ID", "WA", "OR", "AK"],
};
function almacenAuto(a) {
  if (a.country === "DO") return "rd";
  if (a.country === "PR") return "orlando";
  const k = Object.keys(ESTADOS_ALMACEN).find((x) => ESTADOS_ALMACEN[x].includes(a.state));
  return k || (a.country === "US" ? "hazleton" : "");
}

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
    dir: { linea1: a.line1 || "", linea2: a.line2 || "", ciudad: a.city || "", estado: a.state || "", postal: a.postal_code || "", pais: a.country || "" },
    estadoUS: a.state || "",
    ciudad: a.city || "",
    pais: a.country || "",
    almacen: md.almacen || almacenAuto(a),
    almacenFijado: Boolean(md.almacen),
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
  delete ped.pagoId; delete ped.almacen; delete ped.almacenFijado; delete ped.estadoUS; delete ped.ciudad;
  return ped;
}

// MARCA: lista los últimos pedidos pagados
// MARCA: lista todos los pedidos pagados (de 100 en 100, hasta 2.000)
async function listarPedidos(clave) {
  const todos = [];
  let despues = null;
  for (let pagina = 0; pagina < 20; pagina++) {
    const p = new URLSearchParams({ limit: "100", status: "complete" });
    p.append("expand[]", "data.payment_intent");
    p.append("expand[]", "data.line_items");
    if (despues) p.set("starting_after", despues);
    const j = await stripe(clave, "GET", "checkout/sessions", p);
    todos.push(...j.data.map(aPedido));
    if (!j.has_more || !j.data.length) break;
    despues = j.data[j.data.length - 1].id;
  }
  return todos;
}

// Desde dónde se envía cada pedido ("" = sin decidir)
const ALMACENES = ["", "hazleton", "orlando", "rd"];

// MARCA: cambia estado / transportista / rastreo
// usuario: "admin" (todo) o un almacén ("orlando", "hazleton"): solo sus pedidos y no puede moverlos de almacén.
async function actualizarPedido(clave, pagoId, cambios, usuario = "admin") {
  if (!/^pi_\w+$/.test(String(pagoId))) throw new Error("Pedido no válido.");
  if (usuario !== "admin") {
    const s = await sesionDePago(clave, pagoId);
    if (!s || aPedido(s).almacen !== usuario) throw new Error("Este pedido no es de tu zona.");
    cambios = { ...cambios, almacen: null };
  }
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

// Usuarios del panel. Cada uno entra con su contraseña (variables en Vercel):
//   ADMIN_PASSWORD     → admin: ve todos los pedidos y las ventas de toda la tienda
//   PASSWORD_ORLANDO   → solo pedidos y ventas de Orlando, FL
//   PASSWORD_HAZLETON  → solo pedidos y ventas de Hazleton, PA
const USUARIOS = [
  { id: "admin", nombre: "Administrador", variable: "ADMIN_PASSWORD" },
  { id: "orlando", nombre: "Orlando, FL", variable: "PASSWORD_ORLANDO" },
  { id: "hazleton", nombre: "Hazleton, PA", variable: "PASSWORD_HAZLETON" },
];
function usuarioPanel(dada, leerVariable) {
  dada = String(dada || "").trim();
  const u = USUARIOS.find((x) => claveAdminValida(dada, String(leerVariable(x.variable) || "").trim()));
  return u ? { id: u.id, nombre: u.nombre } : null;
}
const pedidosDe = (usuario, pedidos) => usuario.id === "admin" ? pedidos : pedidos.filter((p) => p.almacen === usuario.id);

// Comparación segura de contraseñas.
function claveAdminValida(dada, real) {
  if (!real || !dada) return false;
  const a = crypto.createHash("sha256").update(String(dada)).digest();
  const b = crypto.createHash("sha256").update(String(real)).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { buscarPedido, listarPedidos, actualizarPedido, claveAdminValida, usuarioPanel, pedidosDe, ESTADOS };
