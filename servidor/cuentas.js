// ZEVIX — cuentas de clientas: correo + contraseña, datos guardados e historial de pedidos.
// Qué se guarda en la base de datos:
//   "cliente:<correo>"  → { email, nombre, telefono, dir, sal, hash, creado }   (la contraseña NUNCA se guarda, solo su huella)
//   "sesion:<token>"    → correo (vence sola en 60 días)
//   "intentos:<correo>" → intentos fallidos de entrar (bloquea 15 min después de 8)
const crypto = require("crypto");
const db = require("./db");

const DIAS_SESION = 60;
const limpiar = (v, max = 120) => String(v || "").trim().slice(0, max);
const correoValido = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const normCorreo = (e) => limpiar(e, 120).toLowerCase();
const error = (msg, status = 400) => Object.assign(new Error(msg), { status });

function huella(clave, sal) {
  return crypto.scryptSync(String(clave), sal, 64).toString("hex");
}

// Lo que la clienta puede ver de su cuenta (sin la huella de la contraseña)
const publica = (c) => ({ email: c.email, nombre: c.nombre || "", telefono: c.telefono || "", dir: c.dir || null });

function limpiarDir(d) {
  if (!d || typeof d !== "object") return null;
  const dir = {
    linea1: limpiar(d.linea1), linea2: limpiar(d.linea2), ciudad: limpiar(d.ciudad, 80),
    estado: limpiar(d.estado, 60), postal: limpiar(d.postal, 12), pais: limpiar(d.pais, 2).toUpperCase(),
  };
  return dir.linea1 || dir.ciudad ? dir : null;
}

async function nuevaSesion(email) {
  const token = crypto.randomBytes(32).toString("hex");
  await db.guardar(`sesion:${token}`, email, DIAS_SESION * 86400);
  return token;
}

// Devuelve la cuenta de la sesión (o null si no hay sesión válida)
async function cuentaDeToken(token) {
  token = String(token || "");
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const email = await db.leer(`sesion:${token}`);
  if (!email) return null;
  return db.leer(`cliente:${email}`);
}

function dirValida(d) {
  const dir = limpiarDir(d);
  if (!dir || !["DO", "US", "PR"].includes(dir.pais) || !dir.linea1 || !dir.ciudad || !dir.estado) throw error("Completa tu dirección de envío.");
  if (dir.pais !== "DO" && !/^\d{5}(-\d{4})?$/.test(dir.postal)) throw error("Escribe el código postal (ZIP) de 5 dígitos.");
  return dir;
}

async function registrar({ nombre, email, clave, telefono, dir }) {
  email = normCorreo(email);
  nombre = limpiar(nombre, 80);
  if (!nombre) throw error("Escribe tu nombre.");
  if (!correoValido(email)) throw error("Revisa el correo electrónico.");
  if (String(clave || "").length < 8) throw error("La contraseña debe tener al menos 8 caracteres.");
  if (!limpiar(telefono, 40)) throw error("Escribe tu teléfono / WhatsApp.");
  dir = dirValida(dir);
  if (await db.leer(`cliente:${email}`)) throw error("Ya existe una cuenta con ese correo. Inicia sesión.");
  const sal = crypto.randomBytes(16).toString("hex");
  const c = { email, nombre, telefono: limpiar(telefono, 40), dir, sal, hash: huella(clave, sal), creado: new Date().toISOString() };
  await db.guardar(`cliente:${email}`, c);
  return { token: await nuevaSesion(email), cuenta: publica(c) };
}

async function entrar({ email, clave }) {
  email = normCorreo(email);
  if (!correoValido(email) || !clave) throw error("Escribe tu correo y tu contraseña.");
  const intentos = (await db.leer(`intentos:${email}`)) || 0;
  if (intentos >= 8) throw error("Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.", 429);
  const c = await db.leer(`cliente:${email}`);
  const ok = c && crypto.timingSafeEqual(Buffer.from(huella(clave, c.sal), "hex"), Buffer.from(c.hash, "hex"));
  if (!ok) {
    await db.guardar(`intentos:${email}`, intentos + 1, 15 * 60);
    throw error("Correo o contraseña incorrectos.", 401);
  }
  await db.borrar(`intentos:${email}`);
  return { token: await nuevaSesion(email), cuenta: publica(c) };
}

async function salir(token) {
  if (/^[a-f0-9]{64}$/.test(String(token || ""))) await db.borrar(`sesion:${token}`);
  return { ok: true };
}

// Pedidos de la clienta: los hechos con su sesión o con su mismo correo
async function historial(email) {
  const lista = (await db.todosLosPedidos()).filter((p) => p.cuenta === email || String((p.cliente || {}).email || "").toLowerCase() === email);
  return lista.map((p) => ({
    numero: p.numero, fecha: p.fecha, estado: p.estado, total: p.total, envio: p.envio,
    prendas: p.prendas || [], items: p.items || [], direccion: p.direccion || "",
    transportista: p.transportista || "", rastreo: p.rastreo || "", prueba: Boolean(p.prueba),
  }));
}

async function miCuenta(token) {
  const c = await cuentaDeToken(token);
  if (!c) throw error("Tu sesión terminó. Vuelve a iniciar sesión.", 401);
  return { cuenta: publica(c), pedidos: await historial(c.email) };
}

async function actualizar(token, b) {
  const c = await cuentaDeToken(token);
  if (!c) throw error("Tu sesión terminó. Vuelve a iniciar sesión.", 401);
  if (b.nombre != null) c.nombre = limpiar(b.nombre, 80) || c.nombre;
  if (b.telefono != null) c.telefono = limpiar(b.telefono, 40);
  if (b.dir !== undefined) c.dir = dirValida(b.dir);
  if (b.claveNueva) {
    if (!c.hash || huella(b.claveActual || "", c.sal) !== c.hash) throw error("La contraseña actual no es correcta.");
    if (String(b.claveNueva).length < 8) throw error("La contraseña nueva debe tener al menos 8 caracteres.");
    c.sal = crypto.randomBytes(16).toString("hex");
    c.hash = huella(b.claveNueva, c.sal);
  }
  await db.guardar(`cliente:${c.email}`, c);
  return { cuenta: publica(c) };
}

// Después de un pago: guarda en la cuenta los datos que dio PayPal (para autocompletar la próxima vez)
async function recordarDatos(email, pedido) {
  const c = await db.leer(`cliente:${email}`);
  if (!c) return;
  if (!c.nombre && pedido.cliente.nombre) c.nombre = pedido.cliente.nombre;
  if (!c.telefono && pedido.cliente.telefono) c.telefono = pedido.cliente.telefono;
  if (pedido.dir && pedido.dir.linea1) c.dir = limpiarDir(pedido.dir);
  await db.guardar(`cliente:${email}`, c);
}

// Todas las acciones de /api/cuenta
async function accionCuenta(b, token) {
  switch (b.accion) {
    case "registrar": return registrar(b);
    case "entrar": return entrar(b);
    case "salir": return salir(token);
    case "guardar": return actualizar(token, b);
    case "yo": return miCuenta(token);
    default: throw error("Acción no válida.");
  }
}

module.exports = { accionCuenta, cuentaDeToken, recordarDatos };
