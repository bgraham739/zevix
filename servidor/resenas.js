// ZEVIX — reseñas de clientes (solo compras verificadas, las aprueba el administrador).
// Se guardan dentro del mismo pedido en la base de datos (servidor/db.js):
//   pedido.resenas.W10 = {"e":5,"n":"Ana P.","t":"Me encantó…","f":"2026-12-04","s":"p"}
//   s: "p" pendiente · "a" aprobada (se ve en la tienda) · "o" oculta
const db = require("./db");
const { prendasDePedido } = require("./inventario");

const limpiar = (s, max) => String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

// "Ana María Pérez" → "Ana María P."
function nombreCorto(n) {
  const p = limpiar(n, 60).split(" ").filter(Boolean);
  if (!p.length) return "Cliente ZEVIX";
  if (p.length === 1) return p[0];
  return `${p.slice(0, -1).join(" ")} ${p[p.length - 1][0].toUpperCase()}.`.slice(0, 30);
}

// CLIENTE: deja (o cambia) su reseña de una prenda que compró
async function enviarResena(datos) {
  const numero = String(datos.numero || "").trim().toUpperCase();
  const email = String(datos.email || "").trim().toLowerCase();
  const id = String(datos.id || "").trim().toUpperCase();
  const estrellas = parseInt(datos.estrellas, 10);
  const texto = limpiar(datos.texto, 400);
  if (!/^ZX-[A-Z0-9]{4,8}-[A-Z0-9]{2}$/.test(numero) || !email) throw new Error("Escribe tu número de pedido y tu correo.");
  if (!/^[A-Z]\d{2}$/.test(id)) throw new Error("Prenda no válida.");
  if (!(estrellas >= 1 && estrellas <= 5)) throw new Error("Elige de 1 a 5 estrellas.");
  if (texto.length < 10) throw new Error("Cuéntanos un poco más (mínimo 10 letras).");

  const g = await db.leerPedido(numero);
  if (!g || String((g.cliente || {}).email || "").toLowerCase() !== email) throw new Error("No encontramos un pedido con ese número y correo.");
  if (g.estado === "cancelado") throw new Error("Este pedido fue cancelado.");
  if (!prendasDePedido(g).some((x) => x.id === id)) throw new Error("Solo puedes reseñar prendas que compraste en este pedido.");

  const nombre = nombreCorto(datos.nombre || (g.cliente || {}).nombre);
  g.resenas = g.resenas || {};
  g.resenas[id] = { e: estrellas, n: nombre, t: texto, f: new Date().toISOString().slice(0, 10), s: "p" };
  await db.guardarPedido(g);
  cache = null;
  return { ok: true, mensaje: "¡Gracias! Tu reseña se publicará cuando la revisemos." };
}

// Todas las reseñas (para el panel)
async function todasLasResenas() {
  const out = [];
  for (const g of await db.todosLosPedidos()) {
    for (const [id, r] of Object.entries(g.resenas || {}))
      out.push({ pagoId: g.numero, numero: g.numero, id, estrellas: r.e, nombre: r.n, texto: r.t, fecha: r.f, estado: r.s });
  }
  return out.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

// TIENDA: solo las aprobadas, sin datos internos
let cache = null;
async function resenasPublicas() {
  if (cache && Date.now() - cache.t < 60000) return cache.datos;
  const datos = (await todasLasResenas())
    .filter((r) => r.estado === "a")
    .map(({ id, estrellas, nombre, texto, fecha }) => ({ id, estrellas, nombre, texto, fecha }));
  cache = { t: Date.now(), datos };
  return datos;
}

// ADMIN: aprobar ("a"), ocultar ("o") o volver a pendiente ("p")
async function moderarResena(numero, id, estado) {
  if (!/^[A-Z]\d{2}$/.test(String(id))) throw new Error("Reseña no válida.");
  if (!["a", "o", "p"].includes(estado)) throw new Error("Acción no válida.");
  const g = /^ZX-[A-Z0-9-]{4,12}$/.test(String(numero)) ? await db.leerPedido(String(numero)) : null;
  if (!g || !(g.resenas || {})[id]) throw new Error("Esa reseña ya no existe.");
  g.resenas[id].s = estado;
  await db.guardarPedido(g);
  cache = null;
  return { ok: true };
}

module.exports = { enviarResena, todasLasResenas, resenasPublicas, moderarResena };
