// ZEVIX — pedidos (se guardan en la base de datos de la tienda: servidor/db.js).
const crypto = require("crypto");
const db = require("./db");

const ESTADOS = {
  pagado: "Pago recibido",
  preparando: "Preparando tu pedido",
  almacen: "Recibido en almacén",
  transportista: "Entregado al transportista",
  enviado: "Enviado",
  en_ruta: "En ruta de entrega",
  entregado: "Entregado",
  incidencia: "Incidencia en la entrega",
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

// Pedido guardado → lo que ven el panel y "Mi pedido"
function aPedido(g) {
  const d = g.dir || {};
  return {
    ...g,
    estadoTexto: ESTADOS[g.estado] || "Pendiente de pago",
    estadoUS: d.estado || "",
    ciudad: d.ciudad || "",
    pais: d.pais || "",
    almacen: g.almacen || almacenAuto({ country: d.pais, state: d.estado }),
    almacenFijado: Boolean(g.almacen),
    pagoId: g.numero,
  };
}

// CLIENTE: busca su pedido con número + correo (los dos deben coincidir)
async function buscarPedido(numero, email) {
  numero = String(numero || "").trim().toUpperCase();
  email = String(email || "").trim().toLowerCase();
  if (!/^ZX-[A-Z0-9]{4,8}-[A-Z0-9]{2}$/.test(numero) || !email) throw new Error("Escribe tu número de pedido y tu correo.");
  const g = await db.leerPedido(numero);
  if (!g || String((g.cliente || {}).email || "").toLowerCase() !== email)
    throw new Error("No encontramos un pedido con ese número y correo. Si acabas de pagar, espera un minuto y vuelve a intentar.");
  const ped = aPedido(g);
  // datos internos que el cliente no ve
  for (const k of ["pagoId", "almacen", "almacenFijado", "estadoUS", "ciudad", "paypal", "resenas", "items", "idioma", "eventos", "stockDe", "correos", "cuenta"]) delete ped[k];
  return { ...ped, transaccion: (g.paypal || {}).captura || "", ...require("./logistica").lineaCliente(g) };
}

// MARCA: todos los pedidos pagados (más nuevos primero)
async function listarPedidos() {
  return (await db.todosLosPedidos()).filter((p) => p.estado && p.estado !== "pendiente").map((p) => {
    const x = aPedido(p);
    delete x.resenas;
    return x;
  });
}

// Desde dónde se envía cada pedido ("" = sin decidir)
const ALMACENES = ["", "hazleton", "orlando", "rd"];

// MARCA: cambia estado / transportista / rastreo
// usuario: "admin" (todo) o un almacén ("orlando", "hazleton"): solo sus pedidos y no puede moverlos de almacén.
async function actualizarPedido(numero, cambios, usuario = "admin") {
  numero = String(numero || "");
  const g = /^ZX-[A-Z0-9-]{4,12}$/.test(numero) ? await db.leerPedido(numero) : null;
  if (!g) throw new Error("Pedido no válido.");
  if (usuario !== "admin") {
    if (aPedido(g).almacen !== usuario) throw new Error("Este pedido no es de tu zona.");
    cambios = { ...cambios, almacen: null };
  }
  const antes = g.estado;
  if (cambios.estado) {
    if (!ESTADOS[cambios.estado]) throw new Error("Estado no válido.");
    if (cambios.estado !== antes) require("./logistica").evento(g, cambios.estado, cambios.por || { nombre: usuario }, { nota: "Cambio manual en el panel" });
    g.estado = cambios.estado;
  }
  if (cambios.almacen != null) {
    if (!ALMACENES.includes(cambios.almacen)) throw new Error("Almacén no válido.");
    g.almacen = cambios.almacen;
  }
  if (cambios.transportista != null) g.transportista = String(cambios.transportista).slice(0, 60);
  if (cambios.rastreo != null) g.rastreo = String(cambios.rastreo).slice(0, 80);
  if (cambios.cambioResuelto && (g.cambios || []).length) {
    const ult = g.cambios[g.cambios.length - 1];
    ult.estado = "resuelto"; ult.resuelto = new Date().toISOString(); ult.por = (cambios.por && (cambios.por.email || cambios.por.nombre)) || usuario;
  }
  g.actualizado = new Date().toISOString();
  // Correo automático a la clienta cuando su pedido sale, llega o se cancela (una sola vez por estado)
  let correoEnviado = "";
  const AVISO = { enviado: "correoEnviado", transportista: "correoEnviado", entregado: "correoEntregado", cancelado: "correoCancelado" };
  const reenviar = cambios.reenviar === "confirmacion" ? "correoConfirmacion" : "";
  const fn = reenviar || (g.estado !== antes && AVISO[g.estado]) || "";
  if (fn && !(g.correos || {})[reenviar ? "confirmacion-r" + Date.now() : g.estado]) {
    const r = await require("./correo")[fn](g).catch(() => ({ enviado: false }));
    if (r.enviado) { g.correos = { ...(g.correos || {}), [reenviar ? "confirmacion" : g.estado]: g.actualizado }; correoEnviado = (g.cliente || {}).email || ""; }
  }
  await db.guardarPedido(g);
  return { ok: true, correo: correoEnviado };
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

module.exports = { almacenAuto, buscarPedido, listarPedidos, actualizarPedido, claveAdminValida, usuarioPanel, pedidosDe, ESTADOS, ESTADOS_ALMACEN };
