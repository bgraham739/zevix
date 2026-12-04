// ZEVIX — inventario por modelo, color y talla.
// Se guarda en Stripe (un producto interno "zevix_inventario", inactivo) para no necesitar otra base de datos:
//   metadata[W01] = "BLACK:5.3.0.2.1|MAUVE:4.4.4.4.4"   (unidades por talla, en el orden de p.tallas)
//   metadata[_desde] = fecha en que se contaron esas unidades
// Disponible = unidades contadas − unidades vendidas desde esa fecha (sin contar pedidos cancelados).
// Así el conteo baja solo con cada venta, sin tener que tocar nada.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ID = "zevix_inventario";

function catalogo() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "productos.js"), "utf8"), ctx);
  return ctx.window.ZEVIX_PRODUCTOS;
}

async function stripe(clave, metodo, ruta, params) {
  const url = `https://api.stripe.com/v1/${ruta}` + (metodo === "GET" && params ? `?${params}` : "");
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: metodo === "GET" ? undefined : params ? params.toString() : undefined,
  });
  const j = await r.json();
  if (!r.ok) { const e = new Error((j.error && j.error.message) || "Error de Stripe"); e.status = r.status; throw e; }
  return j;
}

// "BLACK:5.3.0|NAVY:1.1.1" → { BLACK: { S: 5, M: 3, L: 0 }, NAVY: {...} }
function decodificar(texto, p) {
  const out = {};
  String(texto || "").split("|").filter(Boolean).forEach((parte) => {
    const [color, nums] = parte.split(":");
    if (!p.colores.includes(color)) return;
    const v = String(nums || "").split(".");
    out[color] = Object.fromEntries(p.tallas.map((t, i) => [t, Math.max(0, parseInt(v[i], 10) || 0)]));
  });
  return out;
}
const codificar = (porColor, p) =>
  p.colores.filter((c) => porColor[c]).map((c) => `${c}:${p.tallas.map((t) => porColor[c][t] || 0).join(".")}`).join("|");

// Unidades contadas (base) y desde cuándo. null = todavía no hay inventario (todo se vende sin límite).
async function leerBase(clave) {
  let prod;
  try { prod = await stripe(clave, "GET", `products/${ID}`); }
  catch (e) { if (e.status === 404) return null; throw e; }
  const md = prod.metadata || {};
  if (!md._desde) return null;
  const base = {};
  for (const p of catalogo()) if (md[p.id]) base[p.id] = decodificar(md[p.id], p);
  return { desde: md._desde, base };
}

// Prendas de un pedido: "W01 BLACK M 2" (nuevo) o, en pedidos viejos, el resumen "2x W01 BLACK M, ..."
function prendasDeSesion(s) {
  const md = s.metadata || {};
  const items = [];
  Object.keys(md).filter((k) => /^i\d+$/.test(k)).forEach((k) => {
    const [id, color, talla, cant] = md[k].split(" ");
    items.push({ id, color, talla, cant: parseInt(cant, 10) || 0 });
  });
  if (items.length) return items;
  String(md.pedido || "").split(",").forEach((x) => {
    const m = x.trim().match(/^(\d+)x (\S+) (\S+) (\S+)$/);
    if (m) items.push({ id: m[2], color: m[3], talla: m[4], cant: parseInt(m[1], 10) });
  });
  return items;
}

// Unidades vendidas desde una fecha (pedidos pagados, sin los cancelados)
async function vendidosDesde(clave, desde) {
  const vendidos = {};
  let despues = null;
  for (let pagina = 0; pagina < 50; pagina++) {
    const q = new URLSearchParams({ limit: "100", status: "complete", "created[gte]": String(Math.floor(new Date(desde).getTime() / 1000)) });
    q.append("expand[]", "data.payment_intent");
    if (despues) q.set("starting_after", despues);
    const j = await stripe(clave, "GET", "checkout/sessions", q);
    for (const s of j.data) {
      const pi = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : {};
      if ((pi.metadata || {}).estado === "cancelado") continue;
      for (const it of prendasDeSesion(s)) {
        const v = ((vendidos[it.id] = vendidos[it.id] || {})[it.color] = vendidos[it.id][it.color] || {});
        v[it.talla] = (v[it.talla] || 0) + it.cant;
      }
    }
    if (!j.has_more || !j.data.length) break;
    despues = j.data[j.data.length - 1].id;
  }
  return vendidos;
}

// Inventario completo: contado, vendido y disponible por modelo · color · talla
let cache = null;
async function inventario(clave, { fresco = false } = {}) {
  if (!fresco && cache && Date.now() - cache.t < 20000) return cache.datos;
  const b = await leerBase(clave);
  let datos = { activo: false, desde: null, productos: {} };
  if (b) {
    const vendidos = await vendidosDesde(clave, b.desde);
    datos = { activo: true, desde: b.desde, productos: {} };
    // Un modelo con inventario cuenta todos sus colores y tallas (lo que no se anotó = 0)
    const porId = Object.fromEntries(catalogo().map((p) => [p.id, p]));
    for (const [id, porColor] of Object.entries(b.base)) {
      const p = porId[id];
      if (!p) continue;
      datos.productos[id] = {};
      for (const color of p.colores) {
        datos.productos[id][color] = {};
        for (const talla of p.tallas) {
          const contado = (porColor[color] || {})[talla] || 0;
          const vendido = ((vendidos[id] || {})[color] || {})[talla] || 0;
          datos.productos[id][color][talla] = { contado, vendido, disponible: Math.max(0, contado - vendido) };
        }
      }
    }
  }
  cache = { t: Date.now(), datos };
  return datos;
}

// Lo que ve la tienda: solo qué está agotado (no cuántas unidades hay). Modelos sin inventario cargado = sin límite.
async function agotados(clave) {
  const inv = await inventario(clave);
  const out = {};
  for (const [id, porColor] of Object.entries(inv.productos)) {
    for (const [color, porTalla] of Object.entries(porColor)) {
      const sin = Object.entries(porTalla).filter(([, x]) => x.disponible <= 0).map(([t]) => t);
      if (sin.length) (out[id] = out[id] || {})[color] = sin;
    }
  }
  return out;
}

// Unidades disponibles de una prenda (Infinity si ese modelo no tiene inventario cargado)
async function disponibleDe(clave, id, color, talla) {
  const inv = await inventario(clave, { fresco: true });
  const p = inv.productos[id];
  if (!p) return Infinity;
  return ((p[color] || {})[talla] || { disponible: 0 }).disponible;
}

// MARCA: guarda las unidades que hay AHORA (lo que contaste). Desde este momento las ventas se restan solas.
// datos = { W01: { BLACK: { XS: 5, S: 3, ... }, ... }, ... }. Un modelo que no venga se deja sin inventario (sin límite).
async function guardarInventario(clave, datos) {
  const P = new URLSearchParams();
  for (const p of catalogo()) {
    const porColor = (datos || {})[p.id];
    if (!porColor) { P.set(`metadata[${p.id}]`, ""); continue; }
    const limpio = {};
    for (const c of p.colores) {
      if (!porColor[c]) continue;
      limpio[c] = Object.fromEntries(p.tallas.map((t) => [t, Math.min(99999, Math.max(0, parseInt(porColor[c][t], 10) || 0))]));
    }
    P.set(`metadata[${p.id}]`, codificar(limpio, p));
  }
  P.set("metadata[_desde]", new Date().toISOString());
  try { await stripe(clave, "POST", `products/${ID}`, P); }
  catch (e) {
    if (e.status !== 404) throw e;
    P.set("id", ID);
    P.set("name", "ZEVIX inventario (interno, no borrar)");
    P.set("active", "false");
    await stripe(clave, "POST", "products", P);
  }
  cache = null;
  return inventario(clave, { fresco: true });
}

module.exports = { inventario, agotados, disponibleDe, guardarInventario, prendasDeSesion };
