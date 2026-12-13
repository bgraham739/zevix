// ZEVIX — base de datos de la tienda (pedidos, inventario y reseñas).
// En Vercel: Upstash Redis (Vercel → Storage → Upstash for Redis). Vercel crea solas las variables
//   KV_REST_API_URL y KV_REST_API_TOKEN  (o UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN).
// En la computadora (servidor/local.js): un archivo datos_local.json (solo para pruebas, no se publica).
//
// Qué se guarda:
//   hash "pedidos"     → numero (ZX-…) = pedido en JSON (incluye sus reseñas)
//   "inventario"       → { desde, base } en JSON
//   "borrador:<id>"    → pedido aún sin pagar (se borra solo en 24 h)
const fs = require("fs");
const path = require("path");

const URL_DB = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const TOKEN_DB = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const ARCHIVO_LOCAL = path.join(__dirname, "..", "datos_local.json");
const EN_VERCEL = Boolean(process.env.VERCEL);

async function redis(...cmd) {
  const r = await fetch(URL_DB, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN_DB}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error("Error de la base de datos: " + (j.error || r.status));
  return j.result;
}

// ---- modo archivo (pruebas en la computadora) ----
function leerLocal() { try { return JSON.parse(fs.readFileSync(ARCHIVO_LOCAL, "utf8")); } catch { return {}; } }
function escribirLocal(d) { fs.writeFileSync(ARCHIVO_LOCAL, JSON.stringify(d, null, 1)); }

function modo() {
  if (URL_DB && TOKEN_DB) return "redis";
  if (EN_VERCEL) throw new Error("La tienda aún no tiene base de datos (Vercel → Storage → Upstash for Redis).");
  return "archivo";
}

async function leer(clave) {
  if (modo() === "redis") { const v = await redis("GET", clave); return v ? JSON.parse(v) : null; }
  const d = leerLocal(); const v = d[clave];
  if (v && v.vence && v.vence < Date.now()) return null;
  return v ? v.valor : null;
}
async function guardar(clave, valor, segundos) {
  if (modo() === "redis") return segundos ? redis("SET", clave, JSON.stringify(valor), "EX", String(segundos)) : redis("SET", clave, JSON.stringify(valor));
  const d = leerLocal(); d[clave] = { valor, vence: segundos ? Date.now() + segundos * 1000 : 0 }; escribirLocal(d);
}
async function borrar(clave) {
  if (modo() === "redis") return redis("DEL", clave);
  const d = leerLocal(); delete d[clave]; escribirLocal(d);
}

// ---- pedidos ----
async function leerPedido(numero) {
  if (modo() === "redis") { const v = await redis("HGET", "pedidos", numero); return v ? JSON.parse(v) : null; }
  const v = (leerLocal().pedidos || {})[numero]; return v || null;
}
async function guardarPedido(p) {
  if (modo() === "redis") return redis("HSET", "pedidos", p.numero, JSON.stringify(p));
  const d = leerLocal(); (d.pedidos = d.pedidos || {})[p.numero] = p; escribirLocal(d);
}
async function todosLosPedidos() {
  let lista;
  if (modo() === "redis") {
    const plano = (await redis("HGETALL", "pedidos")) || [];
    lista = [];
    for (let i = 1; i < plano.length; i += 2) { try { lista.push(JSON.parse(plano[i])); } catch { /* dato dañado */ } }
  } else lista = Object.values(leerLocal().pedidos || {});
  return lista.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

// Todas las claves que empiezan igual (ej. "cliente:") — para el panel de soporte
async function claves(prefijo) {
  if (modo() === "redis") {
    let cursor = "0"; const lista = [];
    do {
      const [sig, parte] = await redis("SCAN", cursor, "MATCH", prefijo + "*", "COUNT", "500");
      cursor = String(sig); lista.push(...(parte || []));
    } while (cursor !== "0" && lista.length < 20000);
    return lista;
  }
  const d = leerLocal();
  return Object.keys(d).filter((k) => k.startsWith(prefijo) && !(d[k].vence && d[k].vence < Date.now()));
}

// ---- números por campo (inventario por almacén): hash "stock:<almacén>" → sku = unidades ----
async function sumar(clave, campo, n) {
  if (modo() === "redis") return Number(await redis("HINCRBY", clave, campo, String(Math.trunc(n))));
  const d = leerLocal(); const h = (d[clave] = d[clave] || { valor: {}, vence: 0 }).valor;
  h[campo] = (h[campo] || 0) + Math.trunc(n); escribirLocal(d); return h[campo];
}
async function fijar(clave, campo, n) {
  if (modo() === "redis") return redis("HSET", clave, campo, String(Math.trunc(n)));
  const d = leerLocal(); const h = (d[clave] = d[clave] || { valor: {}, vence: 0 }).valor;
  h[campo] = Math.trunc(n); escribirLocal(d);
}
async function campos(clave) {
  if (modo() === "redis") {
    const plano = (await redis("HGETALL", clave)) || []; const o = {};
    for (let i = 0; i < plano.length; i += 2) o[plano[i]] = Number(plano[i + 1]) || 0;
    return o;
  }
  const v = leerLocal()[clave]; return v ? { ...v.valor } : {};
}
// ---- listas (historial de movimientos): lo más nuevo primero, se guardan los últimos "max" ----
async function anotar(clave, valor, max = 2000) {
  if (modo() === "redis") { await redis("LPUSH", clave, JSON.stringify(valor)); return redis("LTRIM", clave, "0", String(max - 1)); }
  const d = leerLocal(); const l = (d[clave] = d[clave] || { valor: [], vence: 0 }).valor;
  l.unshift(valor); l.length = Math.min(l.length, max); escribirLocal(d);
}
async function lista(clave, n = 200) {
  if (modo() === "redis") return ((await redis("LRANGE", clave, "0", String(n - 1))) || []).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
  const v = leerLocal()[clave]; return v ? v.valor.slice(0, n) : [];
}

module.exports = { leer, guardar, borrar, leerPedido, guardarPedido, todosLosPedidos, claves, sumar, fijar, campos, anotar, lista, modo };
