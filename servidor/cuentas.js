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

const nuevoCodigo = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");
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

// Registro en 2 pasos: 1) datos → enviamos un código al correo; 2) código → se crea la cuenta (así el correo es real)
async function registrar({ nombre, email, clave, telefono, dir, codigo }) {
  if (codigo !== undefined) return confirmarRegistro({ email, codigo });
  email = normCorreo(email);
  nombre = limpiar(nombre, 80);
  if (!nombre) throw error("Escribe tu nombre.");
  if (!correoValido(email)) throw error("Revisa el correo electrónico.");
  if (String(clave || "").length < 8) throw error("La contraseña debe tener al menos 8 caracteres.");
  if (!limpiar(telefono, 40)) throw error("Escribe tu teléfono / WhatsApp.");
  dir = dirValida(dir);
  if (await db.leer(`cliente:${email}`)) throw error("Ya existe una cuenta con ese correo. Inicia sesión.");
  const envios = (await db.leer(`envios:${email}`)) || 0;
  if (envios >= 5) throw error("Ya enviamos varios códigos. Espera una hora o escríbenos por WhatsApp.", 429);
  await db.guardar(`envios:${email}`, envios + 1, 3600);
  const sal = crypto.randomBytes(16).toString("hex");
  const c = { email, nombre, telefono: limpiar(telefono, 40), dir, sal, hash: huella(clave, sal), creado: new Date().toISOString(), verificado: true };
  const cod = nuevoCodigo(), salC = crypto.randomBytes(8).toString("hex");
  await db.guardar(`registro:${email}`, { c, sal: salC, hash: huella(cod, salC), intentos: 0 }, 30 * 60);
  const r = await correo.correoVerificar(email, cod);
  if (!r.enviado && correo.configurado()) throw error("No pudimos enviar el código ahora. Inténtalo en unos minutos.", 502);
  return { verificar: true, email, mensaje: "Te enviamos un código de 6 números. Revisa también la carpeta de spam." };
}
async function confirmarRegistro({ email, codigo }) {
  email = normCorreo(email);
  codigo = String(codigo || "").replace(/\D/g, "");
  const r = await db.leer(`registro:${email}`);
  if (!r) throw error("El código venció. Vuelve a llenar el registro para recibir uno nuevo.");
  if (r.intentos >= 5) { await db.borrar(`registro:${email}`); throw error("Demasiados intentos. Vuelve a llenar el registro.", 429); }
  if (codigo.length !== 6 || huella(codigo, r.sal) !== r.hash) {
    await db.guardar(`registro:${email}`, { ...r, intentos: r.intentos + 1 }, 30 * 60);
    throw error("El código no es correcto.");
  }
  if (await db.leer(`cliente:${email}`)) throw error("Ya existe una cuenta con ese correo. Inicia sesión.");
  await db.guardar(`cliente:${email}`, r.c);
  await db.borrar(`registro:${email}`); // sin correo de bienvenida: ya recibió el código (ahorra correos)
  return { token: await nuevaSesion(email), cuenta: publica(r.c) };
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
    cambio: (p.cambios || []).slice(-1).map((x) => ({ estado: x.estado, fecha: x.fecha }))[0] || null,
    cliente: { nombre: (p.cliente || {}).nombre || "", email: (p.cliente || {}).email || "", telefono: (p.cliente || {}).telefono || "" },
    transaccion: (p.paypal || {}).captura || "",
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
// ---------- Solicitar cambio o devolución (pedidos entregados, dentro de 15 días) ----------
const DIAS_CAMBIO = 15;
async function solicitarCambio(token, b) {
  const c = await cuentaDeToken(token);
  if (!c) throw error("Tu sesión terminó. Vuelve a iniciar sesión.", 401);
  const numero = limpiar(b.numero, 20).toUpperCase();
  const g = await db.leerPedido(numero);
  if (!g || !(g.cuenta === c.email || String((g.cliente || {}).email || "").toLowerCase() === c.email)) throw error("Pedido no encontrado.");
  if (g.estado !== "entregado") throw error("Puedes pedir un cambio cuando el pedido esté entregado.");
  const entregado = [...(g.eventos || [])].reverse().find((e) => e.estado === "entregado");
  const desde = new Date((entregado || {}).fecha || g.actualizado || g.fecha).getTime();
  if (Date.now() - desde > DIAS_CAMBIO * 86400000) throw error(`Pasaron más de ${DIAS_CAMBIO} días desde la entrega. Escríbenos por WhatsApp y lo revisamos.`);
  const { MOTIVO_CAMBIO } = correo;
  if (!MOTIVO_CAMBIO[b.motivo]) throw error("Elige el motivo.");
  const prendas = (Array.isArray(b.prendas) ? b.prendas : []).map((x) => limpiar(x, 120)).filter((x) => (g.prendas || []).some((p) => `${p.cantidad} × ${p.nombre}` === x));
  if (!prendas.length) throw error("Elige la prenda que quieres cambiar.");
  if ((g.cambios || []).some((x) => x.estado === "pendiente")) throw error("Ya tienes una solicitud abierta para este pedido. Te escribiremos pronto.");
  const s = { fecha: new Date().toISOString(), motivo: b.motivo, prendas, quiere: b.quiere === "reembolso" ? "Reembolso" : "Cambio", detalle: limpiar(b.detalle, 400), estado: "pendiente" };
  g.cambios = [...(g.cambios || []), s];
  require("./logistica").evento(g, g.estado, { email: c.email }, { nota: `Solicitud de cambio: ${MOTIVO_CAMBIO[s.motivo]}` });
  await db.guardarPedido(g);
  await correo.correoCambio(g, s);
  return { ok: true, mensaje: "Recibimos tu solicitud. Te escribiremos en 1 a 2 días laborables." };
}

// ---------- Carrito guardado (para el correo de carrito abandonado) ----------
async function guardarCarrito(token, b) {
  const c = await cuentaDeToken(token);
  if (!c) return { ok: true };
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 30).map((i) => ({
    id: limpiar(i.id, 10), color: limpiar(i.color, 30), talla: limpiar(i.talla, 20), cantidad: Math.max(1, Math.min(20, parseInt(i.cantidad, 10) || 1)),
  })).filter((i) => i.id);
  if (!items.length) { await db.borrar(`carrito:${c.email}`); return { ok: true }; }
  const antes = await db.leer(`carrito:${c.email}`);
  const igual = antes && JSON.stringify(antes.items) === JSON.stringify(items);
  await db.guardar(`carrito:${c.email}`, igual ? antes : { items, t: Date.now(), avisado: false }, 14 * 86400);
  return { ok: true };
}
// Lo llama el cron diario de Vercel: avisa una vez por carrito con más de 4 horas sin pagar
async function avisarCarritos() {
  const { catalogo } = require("./logistica");
  const COL = (() => { try { const ctx = { window: {} }; require("vm").runInNewContext(require("fs").readFileSync(require("path").join(__dirname, "..", "productos.js"), "utf8"), ctx); return ctx.window.ZEVIX_COLORES || {}; } catch { return {}; } })();
  const porId = Object.fromEntries(catalogo().map((p) => [p.id, p]));
  let enviados = 0;
  for (const k of await db.claves("carrito:")) {
    const car = await db.leer(k);
    if (!car || car.avisado || Date.now() - car.t < 4 * 3600000) continue;
    const c = await db.leer(`cliente:${k.slice(8)}`);
    if (!c) { await db.borrar(k); continue; }
    const items = car.items.filter((i) => porId[i.id]).map((i) => ({ ...i, nombre: porId[i.id].nombre, color: (COL[i.color] || {}).nombre || i.color }));
    if (!items.length) { await db.borrar(k); continue; }
    const r = await correo.correoCarrito(c, items);
    if (r.enviado || !correo.configurado()) { car.avisado = new Date().toISOString(); await db.guardar(k, car, 14 * 86400); enviados++; }
  }
  return { ok: true, enviados };
}
const borrarCarrito = (email) => email ? db.borrar(`carrito:${String(email).toLowerCase()}`) : Promise.resolve();

async function accionCuenta(b, token) {
  switch (b.accion) {
    case "registrar": return registrar(b);
    case "entrar": return entrar(b);
    case "salir": return salir(token);
    case "guardar": return actualizar(token, b);
    case "yo": return miCuenta(token);
    case "olvide": return olvide(b);
    case "restablecer": return restablecer(b);
    case "cambio": return solicitarCambio(token, b);
    case "carrito": return guardarCarrito(token, b);
    default: throw error("Acción no válida.");
  }
}

module.exports = { accionCuenta, cuentaDeToken, recordarDatos, listarClientes, soporte, avisarCarritos, borrarCarrito };
