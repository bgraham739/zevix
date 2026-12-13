// ZEVIX — trazabilidad de pedidos (escaneos) e inventario por almacén.
//
// PEDIDOS: cada pedido tiene UN código de barras (su número ZX-…, Code 128) que no cambia.
// Cada escaneo agrega un evento (fecha, hora, quién) en g.eventos y avanza la etapa:
//   pagado/preparando → almacen (recibido en almacén / empacado)
//   → transportista (entregado a la compañía de transporte) → en_ruta (en ruta de entrega) → entregado
// Incidencias (cliente ausente, dirección incorrecta, devuelto, extraviado, rechazado) son eventos aparte.
// Nunca se borra un evento: el historial queda completo.
//
// INVENTARIO POR ALMACÉN (cuando está activado, "inventario-modo" = "almacenes"):
//   hash "stock:<almacén>" → sku = unidades físicas en ese almacén.  sku = "M11.BEIGE.39-42"
//   Entrada de mercancía o devolución: +n.   Pedido escaneado en almacén: −sus prendas (sale de ese almacén).
//   La web muestra: suma de los almacenes − prendas de pedidos pagados que aún no salieron (reservadas).
//   lista "movimientos" → historial de cada escaneo de prendas.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const db = require("./db");

const ALMACENES = { orlando: "Orlando, FL", hazleton: "Hazleton, PA", rd: "República Dominicana" };
const ETAPAS = {
  pagado: "Pago recibido",
  preparando: "Preparando",
  almacen: "Recibido en almacén",
  transportista: "Entregado al transportista",
  enviado: "Enviado",
  en_ruta: "En ruta de entrega",
  entregado: "Entregado al cliente",
  incidencia: "Incidencia",
  cancelado: "Cancelado",
};
const INCIDENCIAS = {
  ausente: "Cliente ausente",
  direccion: "Dirección incorrecta",
  devuelto: "Paquete devuelto",
  extraviado: "Paquete extraviado",
  rechazado: "Entrega rechazada",
  otra: "Otra incidencia",
};
// Siguiente etapa al escanear el código del pedido
const SIGUIENTE = { pagado: "almacen", preparando: "almacen", almacen: "transportista", transportista: "en_ruta", enviado: "en_ruta", en_ruta: "entregado", incidencia: "en_ruta" };
// Lo que ve la clienta (5 pasos)
const PASO_CLIENTE = { pagado: "pagado", preparando: "preparando", almacen: "preparando", transportista: "enviado", enviado: "enviado", en_ruta: "en_ruta", entregado: "entregado", incidencia: "en_ruta", cancelado: "cancelado" };

const error = (msg, status = 400) => Object.assign(new Error(msg), { status });
const ahora = () => new Date().toISOString();
const quien = (u) => (u && (u.email || u.nombre)) || "sistema";

// ---------- catálogo y códigos de prendas ----------
let _cat = null;
function catalogo() {
  if (_cat) return _cat;
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "productos.js"), "utf8"), ctx);
  return (_cat = ctx.window.ZEVIX_PRODUCTOS);
}
const tallaCod = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[–—]/g, "-").replace(/\s+/g, "").toUpperCase();
const skuDe = (id, color, talla) => `${id}.${color}.${tallaCod(talla)}`;
function prendaDeSku(sku) {
  sku = String(sku || "").trim().toUpperCase();
  for (const p of catalogo()) {
    if (!sku.startsWith(p.id + ".")) continue;
    for (const c of p.colores) for (const t of p.tallas) if (skuDe(p.id, c, t) === sku) return { id: p.id, color: c, talla: t, nombre: p.nombre, sku };
  }
  return null;
}
const skusDePedido = (g) => (g.items || []).map((it) => ({ sku: skuDe(it.id, it.color, it.talla), cant: it.cant || 1 }));

// ---------- inventario por almacén ----------
const modoAlmacenes = async () => (await db.leer("inventario-modo")) === "almacenes";
async function stockTodos() {
  const out = {};
  for (const a of Object.keys(ALMACENES)) out[a] = await db.campos(`stock:${a}`);
  return out;
}
// Prendas de pedidos pagados que todavía no salieron de un almacén
async function reservados() {
  const r = {};
  for (const g of await db.todosLosPedidos()) {
    // Solo lo vendido que aún no salió de un almacén (pedidos viejos ya enviados no cuentan)
    if (!["pagado", "preparando"].includes(g.estado) || g.stockDe) continue;
    for (const { sku, cant } of skusDePedido(g)) r[sku] = (r[sku] || 0) + cant;
  }
  return r;
}
async function moverPrenda({ sku, almacen, tipo, cant, nota }, usuario) {
  const pr = prendaDeSku(sku);
  if (!pr) throw error(`El código ${sku} no es de ninguna prenda ZEVIX.`);
  if (!ALMACENES[almacen]) throw error("Elige el almacén.");
  if (usuario.rol !== "admin" && usuario.rol !== almacen) throw error("Solo puedes mover el inventario de tu almacén.");
  cant = parseInt(cant, 10);
  cant = tipo === "conteo" ? Math.max(0, Math.min(99999, Number.isFinite(cant) ? cant : 0)) : Math.max(1, Math.min(9999, cant || 1));
  let nuevo;
  if (tipo === "entrada" || tipo === "devolucion") nuevo = await db.sumar(`stock:${almacen}`, pr.sku, cant);
  else if (tipo === "salida") nuevo = await db.sumar(`stock:${almacen}`, pr.sku, -cant);
  else if (tipo === "conteo") { await db.fijar(`stock:${almacen}`, pr.sku, cant); nuevo = cant; }
  else throw error("Tipo de movimiento no válido.");
  await db.anotar("movimientos", { fecha: ahora(), sku: pr.sku, almacen, tipo, cant, quedan: nuevo, por: quien(usuario), nota: String(nota || "").slice(0, 120) });
  require("./inventario").limpiarCache();
  return { ok: true, prenda: `${pr.nombre} · ${pr.color} · ${pr.talla}`, sku: pr.sku, almacen, quedan: nuevo };
}

// Aviso por correo a la marca cuando una prenda queda en 2 o menos (una vez al día por prenda)
const UMBRAL_BAJO = 2;
async function revisarBajo(skus) {
  try {
    if (!(await modoAlmacenes())) return;
    const inv = await require("./inventario").inventario({ fresco: true });
    const bajos = [];
    for (const sku of new Set(skus)) {
      const pr = prendaDeSku(sku);
      const x = pr && ((inv.productos[pr.id] || {})[pr.color] || {})[pr.talla];
      if (!x || x.disponible > UMBRAL_BAJO) continue;
      if (await db.leer(`aviso-bajo:${sku}`)) continue;
      await db.guardar(`aviso-bajo:${sku}`, 1, 86400);
      bajos.push({ ...pr, disponible: x.disponible, porAlmacen: x.porAlmacen });
    }
    if (bajos.length) await require("./correo").correoInventarioBajo(bajos);
  } catch (e) { /* un aviso nunca detiene una venta */ }
}

// ---------- pedidos: escaneo y eventos ----------
function evento(g, estado, usuario, extra = {}) {
  g.eventos = g.eventos || [];
  // Pedidos antiguos: el primer evento es el pago
  if (!g.eventos.length && g.fecha) g.eventos.push({ estado: "pagado", fecha: g.fecha, por: "PayPal" });
  g.eventos.push({ estado, fecha: ahora(), por: quien(usuario), ...extra });
  g.estado = estado === "incidencia" || ETAPAS[estado] ? estado : g.estado;
  g.actualizado = ahora();
}
const almacenDe = (g) => g.almacen || require("./pedidos").almacenAuto({ country: (g.dir || {}).pais, state: (g.dir || {}).estado });

async function avisarCliente(g, estado) {
  const c = require("./correo");
  const fn = { transportista: "correoEnviado", en_ruta: "correoEnRuta", entregado: "correoEntregado", incidencia: "correoIncidencia", cancelado: "correoCancelado" }[estado];
  if (!fn || (g.correos || {})[estado]) return "";
  const r = await c[fn](g).catch(() => ({ enviado: false }));
  if (r.enviado) { g.correos = { ...(g.correos || {}), [estado]: ahora() }; return (g.cliente || {}).email || ""; }
  return "";
}

// Escaneo del código del pedido: lo pasa a la siguiente etapa
async function escanearPedido(b, usuario) {
  const numero = String(b.numero || "").trim().toUpperCase();
  const g = /^ZX-[A-Z0-9-]{4,12}$/.test(numero) ? await db.leerPedido(numero) : null;
  if (!g || !g.estado || g.estado === "pendiente") throw error(`No existe un pedido pagado con el código ${numero || "(vacío)"}.`);
  const alm = almacenDe(g);
  if (usuario.rol !== "admin" && usuario.rol !== alm) throw error(`El pedido ${numero} es de otra zona (${ALMACENES[alm] || "sin zona"}).`);
  if (g.estado === "entregado") throw error(`El pedido ${numero} ya fue entregado.`);
  if (g.estado === "cancelado") throw error(`El pedido ${numero} está cancelado.`);
  const destino = b.etapa && usuario.rol === "admin" ? b.etapa : SIGUIENTE[g.estado];
  if (!destino || !ETAPAS[destino]) throw error("Este pedido no tiene una siguiente etapa.");
  // Escaneo repetido (la pistola leyó dos veces): si el último paso fue hace menos de 15 segundos, no avanza otra vez
  const ult = (g.eventos || []).slice(-1)[0];
  if (!b.etapa && ult && ult.por === quien(usuario) && Date.now() - new Date(ult.fecha).getTime() < 15000) return { ok: true, repetido: true, numero, estado: g.estado, texto: ETAPAS[g.estado] };
  // Saltar etapas solo con permiso de administrador (queda anotado)
  if (b.etapa && b.etapa !== SIGUIENTE[g.estado] && usuario.rol !== "admin") throw error("Solo un administrador puede saltar etapas.");
  const extra = {};
  if (destino === "transportista") {
    if (b.transportista) g.transportista = String(b.transportista).slice(0, 60);
    if (b.rastreo) g.rastreo = String(b.rastreo).slice(0, 80);
    extra.transportista = g.transportista || "";
  }
  if (destino === "entregado") {
    const recibio = String(b.recibio || "").trim().slice(0, 80);
    if (!recibio) throw error("Escribe el nombre de quien recibió el paquete.");
    extra.recibio = recibio;
  }
  if (b.nota) extra.nota = String(b.nota).slice(0, 200);
  if (b.etapa && b.etapa !== SIGUIENTE[g.estado]) extra.correccion = `de ${ETAPAS[g.estado]} a ${ETAPAS[destino]}`;
  // Al llegar al almacén, sus prendas salen del inventario de ese almacén
  const salen = destino === "almacen" && !g.stockDe && (await modoAlmacenes());
  if (destino === "almacen") { g.almacen = g.almacen || alm; }
  evento(g, destino, usuario, extra);
  if (salen) {
    const almStock = usuario.rol !== "admin" ? usuario.rol : (b.almacen && ALMACENES[b.almacen] ? b.almacen : alm);
    for (const { sku, cant } of skusDePedido(g)) {
      const q = await db.sumar(`stock:${almStock}`, sku, -cant);
      await db.anotar("movimientos", { fecha: ahora(), sku, almacen: almStock, tipo: "pedido", cant, quedan: q, por: quien(usuario), nota: numero });
    }
    g.stockDe = almStock;
    require("./inventario").limpiarCache();
  }
  const correo = await avisarCliente(g, destino);
  await db.guardarPedido(g);
  if (salen) revisarBajo(skusDePedido(g).map((x) => x.sku));
  return { ok: true, numero, estado: destino, texto: ETAPAS[destino], cliente: (g.cliente || {}).nombre || "", correo };
}

async function registrarIncidencia(b, usuario) {
  const numero = String(b.numero || "").trim().toUpperCase();
  const g = await db.leerPedido(numero);
  if (!g) throw error("Pedido no encontrado.");
  if (usuario.rol !== "admin" && usuario.rol !== almacenDe(g)) throw error("Este pedido es de otra zona.");
  if (!INCIDENCIAS[b.tipo]) throw error("Elige el tipo de incidencia.");
  evento(g, "incidencia", usuario, { incidencia: b.tipo, texto: INCIDENCIAS[b.tipo], nota: String(b.nota || "").slice(0, 200) });
  g.correos = { ...(g.correos || {}), incidencia: undefined };
  const correo = await avisarCliente(g, "incidencia");
  await db.guardarPedido(g);
  return { ok: true, numero, estado: "incidencia", texto: INCIDENCIAS[b.tipo], correo };
}

// ---------- enlace del repartidor (QR de la etiqueta, sin contraseña, solo para ese paquete) ----------
async function secreto() {
  let s = await db.leer("secreto-entregas");
  if (!s) { s = crypto.randomBytes(32).toString("hex"); await db.guardar("secreto-entregas", s); }
  return s;
}
const firmar = async (numero) => crypto.createHmac("sha256", await secreto()).update(numero).digest("hex").slice(0, 24);
async function enlaceEntrega(numero) { return `https://www.zevixglobal.com/entrega.html?n=${encodeURIComponent(numero)}&t=${await firmar(numero)}`; }
async function pedidoDeEnlace(numero, t) {
  numero = String(numero || "").toUpperCase();
  const ok = /^[a-f0-9]{24}$/.test(String(t || "")) && crypto.timingSafeEqual(Buffer.from(await firmar(numero)), Buffer.from(String(t)));
  const g = ok ? await db.leerPedido(numero) : null;
  if (!g) throw error("Este enlace no es válido.", 404);
  return g;
}
const vistaRepartidor = (g) => ({
  numero: g.numero, estado: g.estado, texto: ETAPAS[g.estado] || g.estado,
  cliente: (g.cliente || {}).nombre || "", telefono: (g.cliente || {}).telefono || "", direccion: g.direccion || "",
  piezas: (g.items || []).reduce((s, i) => s + (i.cant || 1), 0),
});
async function accionRepartidor(b) {
  const g = await pedidoDeEnlace(b.n, b.t);
  if (!b.accion) return vistaRepartidor(g);
  const repartidor = { nombre: "Repartidor: " + (String(b.repartidor || "").trim().slice(0, 60) || "sin nombre") };
  if (["entregado", "cancelado"].includes(g.estado)) throw error("Este paquete ya está cerrado: " + ETAPAS[g.estado]);
  if (b.accion === "en_ruta") {
    if (g.estado !== "en_ruta") { evento(g, "en_ruta", repartidor); await avisarCliente(g, "en_ruta"); }
  } else if (b.accion === "entregado") {
    const recibio = String(b.recibio || "").trim().slice(0, 80);
    if (!recibio) throw error("Escribe el nombre de quien recibió el paquete.");
    evento(g, "entregado", repartidor, { recibio, nota: String(b.nota || "").slice(0, 200) });
    await avisarCliente(g, "entregado");
  } else if (b.accion === "incidencia") {
    if (!INCIDENCIAS[b.tipo]) throw error("Elige qué pasó.");
    evento(g, "incidencia", repartidor, { incidencia: b.tipo, texto: INCIDENCIAS[b.tipo], nota: String(b.nota || "").slice(0, 200) });
    g.correos = { ...(g.correos || {}), incidencia: undefined };
    await avisarCliente(g, "incidencia");
  } else throw error("Acción no válida.");
  await db.guardarPedido(g);
  return { ok: true, ...vistaRepartidor(g) };
}

// ---------- lo que ve la clienta: 5 pasos con su fecha (sin datos internos) ----------
function lineaCliente(g) {
  const fechas = {};
  for (const e of g.eventos || []) { const p = PASO_CLIENTE[e.estado]; if (p && !fechas[p]) fechas[p] = e.fecha; }
  if (!fechas.pagado && g.fecha) fechas.pagado = g.fecha;
  const ult = (g.eventos || []).slice(-1)[0];
  return {
    estadoCliente: PASO_CLIENTE[g.estado] || g.estado,
    fechasPasos: fechas,
    incidencia: g.estado === "incidencia" && ult ? (ult.texto || "Incidencia en la entrega") : "",
  };
}

module.exports = {
  ALMACENES, ETAPAS, INCIDENCIAS, skuDe, prendaDeSku, modoAlmacenes, stockTodos, reservados, moverPrenda, revisarBajo,
  escanearPedido, registrarIncidencia, enlaceEntrega, accionRepartidor, lineaCliente, evento, catalogo,
};
