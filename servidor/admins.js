// ZEVIX — usuarios del panel admin con correo y contraseña propia.
// Roles: "admin" (acceso completo) o una zona: "orlando" (FL), "hazleton" (PA), "rd" — solo ven sus pedidos e inventario.
// Qué se guarda:
//   "admin:<correo>"        → { email, nombre, rol, sal, hash, creado, invitadoPor }   (sin hash = aún no creó su contraseña)
//   "admininv:<token>"      → correo (enlace para crear o cambiar la contraseña, vence en 7 días)
//   "adminses:<token>"      → { email, t } (sesión del panel, 30 días)
//   "adminint:<correo>"     → intentos fallidos (bloquea 15 min después de 8)
// La contraseña general de Vercel (ADMIN_PASSWORD, PASSWORD_ORLANDO, PASSWORD_HAZLETON) sigue funcionando.
const crypto = require("crypto");
const db = require("./db");
const { usuarioPanel, ESTADOS_ALMACEN } = require("./pedidos");

const ROLES = {
  admin: "Administrador (acceso completo)",
  orlando: "Zona Florida · Orlando, FL",
  hazleton: "Zona Pensilvania · Hazleton, PA",
  rd: "Zona República Dominicana",
};
const TIENDA = "https://www.zevixglobal.com";
const error = (msg, status = 400) => Object.assign(new Error(msg), { status });
const norm = (e) => String(e || "").trim().toLowerCase().slice(0, 120);
const valido = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const huella = (clave, sal) => crypto.scryptSync(String(clave), sal, 64).toString("hex");

// Lo que cubre cada zona (se muestra en su panel)
function territorio(rol) {
  if (rol === "rd") return ["República Dominicana"];
  if (rol === "orlando") return ESTADOS_ALMACEN.orlando;
  if (rol === "hazleton") return ESTADOS_ALMACEN.hazleton;
  return [];
}
const usuarioDe = (a) => ({ id: a.rol, nombre: a.nombre || a.email, email: a.email, rol: a.rol, rolTexto: ROLES[a.rol], territorio: territorio(a.rol) });

// ¿Quién hace la llamada? Cabecera X-Admin-Clave: "s:<token>" (sesión con correo) o la contraseña general
async function quienEs(cabecera) {
  const v = String(cabecera || "").trim();
  if (v.startsWith("s:")) {
    const tok = v.slice(2);
    if (!/^[a-f0-9]{64}$/.test(tok)) return null;
    const s = await db.leer(`adminses:${tok}`);
    if (!s) return null;
    const a = await db.leer(`admin:${s.email}`);
    if (!a || !a.hash || (a.sesionesDesde && s.t < a.sesionesDesde)) return null;
    return usuarioDe(a);
  }
  const u = usuarioPanel(v, (x) => process.env[x]);
  return u ? { ...u, rol: u.id, territorio: territorio(u.id), rolTexto: ROLES[u.id] } : null;
}

async function nuevaSesion(email) {
  const tok = crypto.randomBytes(32).toString("hex");
  await db.guardar(`adminses:${tok}`, { email, t: Date.now() }, 30 * 86400);
  return "s:" + tok;
}

async function entrar({ email, clave }) {
  email = norm(email);
  if (!valido(email) || !clave) throw error("Escribe tu correo y tu contraseña.");
  const n = (await db.leer(`adminint:${email}`)) || 0;
  if (n >= 8) throw error("Demasiados intentos. Espera 15 minutos.", 429);
  const a = await db.leer(`admin:${email}`);
  const ok = a && a.hash && crypto.timingSafeEqual(Buffer.from(huella(clave, a.sal), "hex"), Buffer.from(a.hash, "hex"));
  if (!ok) { await db.guardar(`adminint:${email}`, n + 1, 900); throw error("Correo o contraseña incorrectos.", 401); }
  await db.borrar(`adminint:${email}`);
  return { token: await nuevaSesion(email), usuario: usuarioDe(a) };
}

// Enlace para crear (o volver a crear) la contraseña, por correo
async function enviarEnlace(a, motivo) {
  const tok = crypto.randomBytes(32).toString("hex");
  await db.guardar(`admininv:${tok}`, a.email, 7 * 86400);
  const url = `${TIENDA}/admin.html#crear=${tok}`;
  const { enviar, plantillaPublica } = require("./correo");
  const nuevo = motivo === "invitacion";
  const zona = a.rol === "admin" ? "Tendrás acceso completo al panel: pedidos, ventas, inventario, reseñas, clientes y usuarios."
    : `Verás solo los pedidos, ventas e inventario de tu zona: <b>${ROLES[a.rol]}</b>${a.rol === "rd" ? "" : ` (estados: ${territorio(a.rol).join(", ")})`}.`;
  const r = await enviar({
    esencial: true,
    para: a.email,
    asunto: nuevo ? "Tu acceso al panel de ZEVIX" : "Crea una contraseña nueva para el panel de ZEVIX",
    html: plantillaPublica(nuevo ? `Hola${a.nombre ? " " + a.nombre.split(" ")[0] : ""}, bienvenido al equipo ZEVIX` : "Contraseña nueva para el panel", `
      <p style="font-size:14px;line-height:1.55">${nuevo ? "Te dimos acceso al panel de pedidos de ZEVIX Performance Wear." : "Pediste crear una contraseña nueva."} ${zona}</p>
      <p style="font-size:14px;line-height:1.55">Toca el botón para crear tu contraseña. El enlace vale 7 días.</p>
      <p style="margin:20px 0"><a href="${url}" style="display:inline-block;background:#C6FF00;color:#000;font:800 13px Arial;letter-spacing:1px;text-decoration:none;padding:13px 22px;border-radius:999px">Crear mi contraseña</a></p>
      <p style="font-size:12px;color:#888">Después entras en ${TIENDA}/admin con tu correo (${a.email}) y tu contraseña. Si no esperabas este correo, ignóralo.</p>`),
  });
  return r.enviado;
}

async function crearClave({ token, clave }) {
  token = String(token || "");
  if (!/^[a-f0-9]{64}$/.test(token)) throw error("El enlace no es válido.");
  if (String(clave || "").length < 8) throw error("La contraseña debe tener al menos 8 caracteres.");
  const email = await db.leer(`admininv:${token}`);
  if (!email) throw error("El enlace venció o ya se usó. Pide uno nuevo al administrador.");
  const a = await db.leer(`admin:${email}`);
  if (!a) throw error("Este usuario ya no tiene acceso.");
  a.sal = crypto.randomBytes(16).toString("hex");
  a.hash = huella(clave, a.sal);
  a.sesionesDesde = Date.now();
  a.activo = a.activo || new Date().toISOString();
  await db.guardar(`admin:${email}`, a);
  await db.borrar(`admininv:${token}`);
  return { token: await nuevaSesion(email), usuario: usuarioDe(a) };
}

async function olvide({ email }) {
  email = norm(email);
  const a = valido(email) ? await db.leer(`admin:${email}`) : null;
  if (a) {
    const n = (await db.leer(`admininv-envios:${email}`)) || 0;
    if (n < 5) { await db.guardar(`admininv-envios:${email}`, n + 1, 3600); await enviarEnlace(a, "olvide"); }
  }
  return { ok: true, mensaje: "Si ese correo tiene acceso al panel, te enviamos un enlace para crear tu contraseña." };
}

// ---------- Gestión de usuarios (solo administrador) ----------
async function listar() {
  const lista = [];
  for (const k of await db.claves("admin:")) {
    const a = await db.leer(k);
    if (a && a.email) lista.push({ email: a.email, nombre: a.nombre || "", rol: a.rol, rolTexto: ROLES[a.rol], activo: Boolean(a.hash), creado: a.creado });
  }
  return lista.sort((x, y) => String(x.creado).localeCompare(String(y.creado)));
}
async function gestionar(b, quien) {
  const email = norm(b.email);
  if (b.accion === "invitar") {
    if (!valido(email)) throw error("Revisa el correo.");
    if (!ROLES[b.rol]) throw error("Elige el tipo de acceso.");
    const ya = await db.leer(`admin:${email}`);
    const a = { ...(ya || {}), email, nombre: String(b.nombre || (ya || {}).nombre || "").trim().slice(0, 80), rol: b.rol,
      creado: (ya || {}).creado || new Date().toISOString(), invitadoPor: quien.email || quien.nombre };
    if (ya && ya.rol !== b.rol) a.sesionesDesde = Date.now(); // cambió de acceso: vuelve a entrar
    await db.guardar(`admin:${email}`, a);
    const enviado = ya && ya.hash ? true : await enviarEnlace(a, "invitacion");
    return { ok: true, enviado, mensaje: ya && ya.hash ? "Acceso actualizado." : enviado ? `Invitación enviada a ${email}.` : "Usuario creado, pero el correo no salió. Usa «Reenviar invitación»." };
  }
  const a = await db.leer(`admin:${email}`);
  if (!a) throw error("Ese usuario no existe.");
  if (b.accion === "reenviar") {
    const ok = await enviarEnlace(a, a.hash ? "olvide" : "invitacion");
    if (!ok) throw error("No se pudo enviar el correo.");
    return { ok: true, mensaje: `Enlace enviado a ${email}.` };
  }
  if (b.accion === "quitar") {
    if (quien.email && quien.email === email) throw error("No puedes quitarte tu propio acceso.");
    await db.borrar(`admin:${email}`);
    return { ok: true, mensaje: `Se quitó el acceso a ${email}.` };
  }
  throw error("Acción no válida.");
}

module.exports = { quienEs, entrar, crearClave, olvide, listar, gestionar, ROLES, territorio };
