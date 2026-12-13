// ZEVIX — inventario por modelo, color y talla.
// Se guarda en la base de datos de la tienda (servidor/db.js), clave "inventario":
//   { desde: fecha en que se contaron, base: { W01: { BLACK: { XS: 5, S: 3, ... } } } }
// Disponible = unidades contadas − unidades vendidas desde esa fecha (sin contar pedidos cancelados).
// Así el conteo baja solo con cada venta, sin tener que tocar nada.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const db = require("./db");

function catalogo() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "productos.js"), "utf8"), ctx);
  return ctx.window.ZEVIX_PRODUCTOS;
}

// Unidades contadas (base) y desde cuándo. null = todavía no hay inventario (todo se vende sin límite).
async function leerBase() {
  const g = await db.leer("inventario");
  return g && g.desde ? g : null;
}

// Prendas de un pedido guardado
const prendasDePedido = (p) => p.items || [];

// Unidades vendidas desde una fecha (pedidos pagados, sin los cancelados)
async function vendidosDesde(desde) {
  const vendidos = {};
  for (const p of await db.todosLosPedidos()) {
    if (!p.estado || p.estado === "pendiente" || p.estado === "cancelado" || p.fecha < desde) continue;
    for (const it of prendasDePedido(p)) {
      const v = ((vendidos[it.id] = vendidos[it.id] || {})[it.color] = vendidos[it.id][it.color] || {});
      v[it.talla] = (v[it.talla] || 0) + it.cant;
    }
  }
  return vendidos;
}

// Inventario completo: contado, vendido y disponible por modelo · color · talla
let cache = null;
async function inventario({ fresco = false } = {}) {
  if (!fresco && cache && Date.now() - cache.t < 20000) return cache.datos;
  const L = require("./logistica");
  if (await L.modoAlmacenes()) {
    // Inventario por almacén: suma de los almacenes − prendas de pedidos pagados que aún no salieron
    const [stock, reserv] = await Promise.all([L.stockTodos(), L.reservados()]);
    const datos = { activo: true, modo: "almacenes", almacenes: L.ALMACENES, productos: {} };
    for (const p of catalogo()) {
      datos.productos[p.id] = {};
      for (const color of p.colores) {
        datos.productos[p.id][color] = {};
        for (const talla of p.tallas) {
          const sku = L.skuDe(p.id, color, talla);
          const porAlmacen = Object.fromEntries(Object.keys(L.ALMACENES).map((a) => [a, stock[a][sku] || 0]));
          const contado = Object.values(porAlmacen).reduce((s, n) => s + Math.max(0, n), 0);
          const vendido = reserv[sku] || 0;
          datos.productos[p.id][color][talla] = { sku, contado, vendido, disponible: Math.max(0, contado - vendido), porAlmacen };
        }
      }
    }
    cache = { t: Date.now(), datos };
    return datos;
  }
  const b = await leerBase();
  let datos = { activo: false, desde: null, productos: {} };
  if (b) {
    const vendidos = await vendidosDesde(b.desde);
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
async function agotados() {
  const inv = await inventario();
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
async function disponibleDe(id, color, talla) {
  const inv = await inventario({ fresco: true });
  const p = inv.productos[id];
  if (!p) return Infinity;
  return ((p[color] || {})[talla] || { disponible: 0 }).disponible;
}

// MARCA: guarda las unidades que hay AHORA (lo que contaste). Desde este momento las ventas se restan solas.
// datos = { W01: { BLACK: { XS: 5, S: 3, ... }, ... }, ... }. Un modelo que no venga se deja sin inventario (sin límite).
async function guardarInventario(datos) {
  const base = {};
  for (const p of catalogo()) {
    const porColor = (datos || {})[p.id];
    if (!porColor) continue;
    base[p.id] = {};
    for (const c of p.colores) {
      if (!porColor[c]) continue;
      base[p.id][c] = Object.fromEntries(p.tallas.map((t) => [t, Math.min(99999, Math.max(0, parseInt(porColor[c][t], 10) || 0))]));
    }
  }
  await db.guardar("inventario", { desde: new Date().toISOString(), base });
  cache = null;
  return inventario({ fresco: true });
}

const limpiarCache = () => { cache = null; };
module.exports = { inventario, agotados, disponibleDe, guardarInventario, prendasDePedido, limpiarCache };
