// ZEVIX — cuentas de clientas: correo + contraseña, datos guardados e historial de pedidos.
// Qué se guarda en la base de datos:
//   "cliente:<correo>"  → { email, nombre, telefono, dir, sal, hash, creado }   (la contraseña NUNCA se guarda, solo su huella)
//   "sesion:<token>"    → correo (vence sola en 60 días)
//   "intentos:<correo>" → intentos fallidos de entrar (bloquea 15 min después de 8)
//   "codigo:<correo>"   → código de 6 números para recuperar la contraseña (vence en 15 min, 5 intentos)
//   "envios:<correo>"   → cuántos códigos se mandaron en la última hora (máximo 5)
const crypto = require("crypto");
const db = require("./db");
const correo = require("./correo");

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
  await db.guardar(`sesion:${token}`, { email, t: Date.now() }, DIAS_SESION * 86400);
  return token;
}

// Devuelve la cuenta de la sesión (o null si no hay sesión válida)
async function cuentaDeToken(token) {
  token = String(token || "");
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const s = await db.leer(`sesion:${token}`);
  if (!s) return null;
  const email = typeof s === "string" ? s : s.email, t = typeof s === "string" ? 0 : s.t;
  const c = await db.leer(`cliente:${email}`);
  if (!c || (c.sesionesDesde && t < c.sesionesDesde)) return null; // el soporte cerró sus sesiones o cambió la contraseña
  return c;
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
  correo.correoBienvenida(c).catch(() => {});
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
  const { lineaCliente } = require("./logistica");
  return lista.map((p) => ({
    ...lineaCliente(p),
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
    correo.correoClaveCambiada(c.email).catch(() => {});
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

// ---------- Olvidé mi contraseña: código de 6 números por correo ----------
const nuevoCodigo = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");
async function crearCodigo(email) {
  const codigo = nuevoCodigo(), sal = crypto.randomBytes(8).toString("hex");
  await db.guardar(`codigo:${email}`, { sal, hash: huella(codigo, sal), intentos: 0 }, 15 * 60);
  return codigo;
}
async function olvide({ email }) {
  email = normCorreo(email);
  if (!correoValido(email)) throw error("Escribe el correo de tu cuenta.");
  const c = await db.leer(`cliente:${email}`);
  // Misma respuesta exista o no la cuenta (así nadie averigua qué correos están registrados)
  const respuesta = { ok: true, mensaje: "Si ese correo tiene cuenta, te enviamos un código de 6 números. Revisa también la carpeta de spam." };
  if (!c) return respuesta;
  const envios = (await db.leer(`envios:${email}`)) || 0;
  if (envios >= 5) throw error("Ya enviamos varios códigos. Espera una hora o escríbenos por WhatsApp.", 429);
  await db.guardar(`envios:${email}`, envios + 1, 3600);
  const r = await correo.correoCodigo(email, await crearCodigo(email));
  if (!r.enviado && correo.configurado()) throw error("No pudimos enviar el correo ahora. Inténtalo en unos minutos o escríbenos por WhatsApp.", 502);
  if (!correo.configurado()) respuesta.sinCorreo = true;
  return respuesta;
}
async function restablecer({ email, codigo, claveNueva }) {
  email = normCorreo(email);
  codigo = String(codigo || "").replace(/\D/g, "");
  if (String(claveNueva || "").length < 8) throw error("La contraseña nueva debe tener al menos 8 caracteres.");
  const g = await db.leer(`codigo:${email}`);
  if (!g) throw error("El código venció o no existe. Pide uno nuevo.");
  if (g.intentos >= 5) { await db.borrar(`codigo:${email}`); throw error("Demasiados intentos. Pide un código nuevo.", 429); }
  if (codigo.length !== 6 || huella(codigo, g.sal) !== g.hash) {
    g.intentos += 1; await db.guardar(`codigo:${email}`, g, 15 * 60);
    throw error("El código no es correcto.");
  }
  const c = await db.leer(`cliente:${email}`);
  if (!c) throw error("No encontramos esa cuenta.");
  c.sal = crypto.randomBytes(16).toString("hex");
  c.hash = huella(claveNueva, c.sal);
  c.sesionesDesde = Date.now(); // cierra la sesión en los otros teléfonos/computadoras
  await db.guardar(`cliente:${email}`, c);
  await db.borrar(`codigo:${email}`); await db.borrar(`intentos:${email}`);
  correo.correoClaveCambiada(email).catch(() => {});
  return { token: await nuevaSesion(email), cuenta: publica(c) };
}

// ---------- Soporte (panel admin) ----------
async function listarClientes() {
  const [llaves, pedidos] = await Promise.all([db.claves("cliente:"), db.todosLosPedidos()]);
  const cuantos = {};
  for (const p of pedidos) {
    const e = String(p.cuenta || (p.cliente || {}).email || "").toLowerCase();
    if (e && p.estado !== "pendiente") cuantos[e] = (cuantos[e] || 0) + 1;
  }
  const lista = [];
  for (const k of llaves) {
    const c = await db.leer(k);
    if (!c) continue;
    const intentos = (await db.leer(`intentos:${c.email}`)) || 0;
    lista.push({ ...publica(c), creado: c.creado || "", pedidos: cuantos[c.email] || 0, bloqueada: intentos >= 8, intentos });
  }
  return lista.sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
}
async function soporte({ email, accion }) {
  email = normCorreo(email);
  const c = await db.leer(`cliente:${email}`);
  if (!c) throw error("No existe una cuenta con ese correo.");
  switch (accion) {
    case "enviarCodigo": {
      const r = await correo.correoCodigo(email, await crearCodigo(email));
      if (!r.enviado) throw error(correo.configurado() ? "No se pudo enviar el correo." : "Los correos aún no están activados. Usa «Código por WhatsApp».");
      return { ok: true, mensaje: `Código enviado a ${email}.` };
    }
    case "codigoManual": // la marca se lo dicta a la clienta por WhatsApp
      return { ok: true, codigo: await crearCodigo(email), mensaje: "Código válido por 15 minutos." };
    case "desbloquear":
      await db.borrar(`intentos:${email}`); await db.borrar(`envios:${email}`);
      return { ok: true, mensaje: "Cuenta desbloqueada." };
    case "cerrarSesiones":
      c.sesionesDesde = Date.now(); await db.guardar(`cliente:${email}`, c);
      return { ok: true, mensaje: "Se cerró la sesión en todos sus dispositivos." };
    default: throw error("Acción no válida.");
  }
}

// Todas las acciones de /api/cuenta
async function accionCuenta(b, token) {
  switch (b.accion) {
    case "registrar": return registrar(b);
    case "entrar": return entrar(b);
    case "salir": return salir(token);
    case "guardar": return actualizar(token, b);
    case "yo": return miCuenta(token);
    case "olvide": return olvide(b);
    case "restablecer": return restablecer(b);
    default: throw error("Acción no válida.");
  }
}

module.exports = { accionCuenta, cuentaDeToken, recordarDatos, listarClientes, soporte };
