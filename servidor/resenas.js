// ZEVIX — reseñas de clientes (solo compras verificadas, las aprueba el administrador).
// Se guardan en el mismo pago del pedido en Stripe (no hace falta otra base de datos):
//   metadata[rv_W10] = {"e":5,"n":"Ana P.","t":"Me encantó…","f":"2026-12-04","s":"p"}
//   s: "p" pendiente · "a" aprobada (se ve en la tienda) · "o" oculta
//   metadata[resenas] = "1"  (marca para encontrar rápido los pedidos con reseñas)
const { prendasDeSesion } = require("./inventario");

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

const limpiar = (s, max) => String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

// "Ana María Pérez" → "Ana María P."
function nombreCorto(n) {
  const p = limpiar(n, 60).split(" ").filter(Boolean);
  if (!p.length) return "Cliente ZEVIX";
  if (p.length === 1) return p[0];
  return `${p.slice(0, -1).join(" ")} ${p[p.length - 1][0].toUpperCase()}.`.slice(0, 30);
}

// Stripe permite hasta 500 caracteres por dato: si el texto es muy largo, se recorta
function codificar(r) {
  let t = r.t;
  let s = JSON.stringify({ ...r, t });
  while (s.length > 500 && t.length) { t = t.slice(0, -10); s = JSON.stringify({ ...r, t: t + "…" }); }
  return s;
}

// CLIENTE: deja (o cambia) su reseña de una prenda que compró
async function enviarResena(clave, datos) {
  const numero = String(datos.numero || "").trim().toUpperCase();
  const email = String(datos.email || "").trim().toLowerCase();
  const id = String(datos.id || "").trim().toUpperCase();
  const estrellas = parseInt(datos.estrellas, 10);
  const texto = limpiar(datos.texto, 400);
  if (!/^ZX-[A-Z0-9]{4,8}-[A-Z0-9]{2}$/.test(numero) || !email) throw new Error("Escribe tu número de pedido y tu correo.");
  if (!/^[A-Z]\d{2}$/.test(id)) throw new Error("Prenda no válida.");
  if (!(estrellas >= 1 && estrellas <= 5)) throw new Error("Elige de 1 a 5 estrellas.");
  if (texto.length < 10) throw new Error("Cuéntanos un poco más (mínimo 10 letras).");

  const q = new URLSearchParams({ query: `metadata['numero']:'${numero}'`, limit: "1" });
  const pi = (await stripe(clave, "GET", "payment_intents/search", q)).data[0];
  const no = new Error("No encontramos un pedido con ese número y correo.");
  if (!pi || String(pi.receipt_email || "").toLowerCase() !== email) throw no;
  if ((pi.metadata || {}).estado === "cancelado") throw new Error("Este pedido fue cancelado.");
  const sp = new URLSearchParams({ payment_intent: pi.id, limit: "1" });
  const s = (await stripe(clave, "GET", "checkout/sessions", sp)).data[0];
  if (!s) throw no;
  if (!prendasDeSesion(s).some((x) => x.id === id)) throw new Error("Solo puedes reseñar prendas que compraste en este pedido.");

  const nombre = nombreCorto(datos.nombre || (pi.shipping && pi.shipping.name));
  const r = { e: estrellas, n: nombre, t: texto, f: new Date().toISOString().slice(0, 10), s: "p" };
  const p = new URLSearchParams();
  p.set(`metadata[rv_${id}]`, codificar(r));
  p.set("metadata[resenas]", "1");
  await stripe(clave, "POST", `payment_intents/${pi.id}`, p);
  cache = null;
  return { ok: true, mensaje: "¡Gracias! Tu reseña se publicará cuando la revisemos." };
}

// Todas las reseñas (para el panel). Busca los pagos marcados con reseñas.
async function todasLasResenas(clave) {
  const out = [];
  let pagina = null;
  for (let i = 0; i < 20; i++) {
    const q = new URLSearchParams({ query: "metadata['resenas']:'1'", limit: "100" });
    if (pagina) q.set("page", pagina);
    const j = await stripe(clave, "GET", "payment_intents/search", q);
    for (const pi of j.data) {
      const md = pi.metadata || {};
      for (const k of Object.keys(md).filter((x) => /^rv_[A-Z]\d{2}$/.test(x))) {
        try {
          const r = JSON.parse(md[k]);
          out.push({ pagoId: pi.id, numero: md.numero || "", id: k.slice(3), estrellas: r.e, nombre: r.n, texto: r.t, fecha: r.f, estado: r.s });
        } catch { /* dato dañado: se ignora */ }
      }
    }
    if (!j.has_more || !j.next_page) break;
    pagina = j.next_page;
  }
  return out.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

// TIENDA: solo las aprobadas, sin datos internos
let cache = null;
async function resenasPublicas(clave) {
  if (cache && Date.now() - cache.t < 60000) return cache.datos;
  const datos = (await todasLasResenas(clave))
    .filter((r) => r.estado === "a")
    .map(({ id, estrellas, nombre, texto, fecha }) => ({ id, estrellas, nombre, texto, fecha }));
  cache = { t: Date.now(), datos };
  return datos;
}

// ADMIN: aprobar ("a"), ocultar ("o") o volver a pendiente ("p")
async function moderarResena(clave, pagoId, id, estado) {
  if (!/^pi_\w+$/.test(String(pagoId)) || !/^[A-Z]\d{2}$/.test(String(id))) throw new Error("Reseña no válida.");
  if (!["a", "o", "p"].includes(estado)) throw new Error("Acción no válida.");
  const pi = await stripe(clave, "GET", `payment_intents/${pagoId}`);
  const actual = (pi.metadata || {})[`rv_${id}`];
  if (!actual) throw new Error("Esa reseña ya no existe.");
  const r = JSON.parse(actual);
  r.s = estado;
  const p = new URLSearchParams();
  p.set(`metadata[rv_${id}]`, codificar(r));
  await stripe(clave, "POST", `payment_intents/${pagoId}`, p);
  cache = null;
  return { ok: true };
}

module.exports = { enviarResena, todasLasResenas, resenasPublicas, moderarResena };
