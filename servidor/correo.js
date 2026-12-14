// ZEVIX — correos de la tienda (confirmación de pedido, aviso a la marca, envío, entrega, cuentas y recuperar contraseña).
// Se envían con Resend (resend.com). Variables en Vercel:
//   RESEND_API_KEY   → la llave de Resend (secreta)
//   CORREO_DESDE     → remitente, ej.: "ZEVIX Performance Wear <pedidos@zevixglobal.com>" (el dominio debe estar verificado en Resend)
//   CORREO_AVISOS    → correo de la marca que recibe el aviso de cada pedido nuevo
//   CORREO_RESPUESTA → (opcional) a dónde llegan las respuestas de las clientas
// Sin RESEND_API_KEY no se envía nada (en la computadora se guardan en correos_local/ para verlos).
// Un correo que falla NUNCA detiene un pago ni un pedido.
const fs = require("fs");
const path = require("path");

const TIENDA = "https://www.zevixglobal.com";
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dinero = (n) => `US$ ${Number(n || 0).toFixed(2)}`;

// ---------- Límite del plan gratis de Resend: 3,000 correos al mes y 100 al día ----------
// Se cuentan los correos enviados. Cerca del límite solo salen los ESENCIALES
// (códigos de acceso, confirmación de compra, invitaciones al panel); los demás se omiten.
const LIMITE_MES = 3000, FRENO_MES = 2700, FRENO_DIA = 90;
const hoyUTC = () => new Date().toISOString().slice(0, 10);
async function usoCorreos() {
  try {
    const db = require("./db"), h = await db.campos("correos-usados");
    return { mes: h[hoyUTC().slice(0, 7)] || 0, dia: h[hoyUTC()] || 0, limiteMes: LIMITE_MES, frenoMes: FRENO_MES };
  } catch { return { mes: 0, dia: 0, limiteMes: LIMITE_MES, frenoMes: FRENO_MES }; }
}
async function contar() {
  try { const db = require("./db"); await db.sumar("correos-usados", hoyUTC().slice(0, 7), 1); await db.sumar("correos-usados", hoyUTC(), 1); } catch { /* no detiene el envío */ }
}

async function enviar({ para, asunto, html, esencial = false }) {
  para = String(para || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(para)) return { enviado: false, motivo: "sin correo" };
  if (!esencial && String(process.env.RESEND_API_KEY || "").trim()) {
    const u = await usoCorreos();
    if (u.mes >= FRENO_MES || u.dia >= FRENO_DIA) return { enviado: false, motivo: "límite de correos: solo salen los esenciales" };
  }
  const llave = String(process.env.RESEND_API_KEY || "").trim();
  if (!llave) {
    if (!process.env.VERCEL) {
      const dir = path.join(__dirname, "..", "correos_local");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${Date.now()}-${asunto.replace(/[^\w]+/g, "_").slice(0, 40)}.html`), `<!-- Para: ${esc(para)} -->\n${html}`);
    }
    return { enviado: false, motivo: "correo no configurado (RESEND_API_KEY)" };
  }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CORREO_DESDE || "ZEVIX Performance Wear <pedidos@zevixglobal.com>",
        to: [para],
        subject: asunto,
        html,
        ...(process.env.CORREO_RESPUESTA ? { reply_to: process.env.CORREO_RESPUESTA } : {}),
      }),
    });
    if (!r.ok) return { enviado: false, motivo: `Resend ${r.status}` };
    await contar();
    return { enviado: true };
  } catch (e) {
    return { enviado: false, motivo: e.message };
  }
}

// Diseño común: encabezado negro con la marca, contenido blanco, pie con enlaces
function plantilla(titulo, cuerpo) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#f2f2f0;font-family:Arial,Helvetica,sans-serif;color:#161616">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f0;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:#000;padding:22px 26px">
  <div style="font:900 22px Arial;letter-spacing:4px;color:#fff">ZEVI<span style="color:#C6FF00">X</span></div>
  <div style="font:700 10px Arial;letter-spacing:3px;color:#C6FF00;margin-top:4px">TRAIN. PUSH. EVOLVE.</div>
</td></tr>
<tr><td style="padding:26px">
  <h1 style="font:800 20px Arial;margin:0 0 14px">${esc(titulo)}</h1>
  ${cuerpo}
</td></tr>
<tr><td style="padding:16px 26px;background:#fafafa;font-size:12px;color:#777;border-top:1px solid #eee">
  ZEVIX Performance Wear · <a href="${TIENDA}" style="color:#5a6b00">zevixglobal.com</a> · Instagram @zevixpw<br>
  ¿Dudas con tu pedido? Responde este correo o escríbenos por WhatsApp.
</td></tr></table></td></tr></table></body></html>`;
}
const boton = (texto, url) => `<p style="margin:20px 0"><a href="${url}" style="display:inline-block;background:#C6FF00;color:#000;font:800 13px Arial;letter-spacing:1px;text-decoration:none;padding:13px 22px;border-radius:999px">${esc(texto)}</a></p>`;

function tablaPedido(p) {
  const filas = (p.prendas || []).map((x) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${x.cantidad} × ${esc(x.nombre)}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #eee">${dinero(x.total)}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:8px 0 14px">${filas}
    <tr><td style="padding:6px 0">Envío</td><td align="right">${p.envio ? dinero(p.envio) : "Gratis"}</td></tr>
    <tr><td style="padding:8px 0;font-weight:800;border-top:2px solid #161616">Total pagado</td><td align="right" style="font-weight:800;border-top:2px solid #161616">${dinero(p.total)}</td></tr></table>`;
}
const datosEnvio = (p) => `<p style="font-size:14px;line-height:1.5;background:#f6f6f4;padding:12px 14px;border-radius:10px;margin:0 0 6px">
  <b>Se envía a:</b><br>${esc((p.cliente || {}).nombre)}<br>${esc(p.direccion)}</p>`;
const enlaceRastreo = (t, n) => {
  const x = encodeURIComponent(String(n || "").trim()), tt = String(t || "").toLowerCase();
  if (!x) return "";
  if (tt.includes("usps")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${x}`;
  if (tt.includes("ups")) return `https://www.ups.com/track?tracknum=${x}`;
  if (tt.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${x}`;
  if (tt.includes("dhl")) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${x}`;
  return "";
};

// ---------- correos de pedidos ----------
function correoConfirmacion(p) {
  const nombre = String((p.cliente || {}).nombre || "").split(" ")[0];
  const rd = (p.dir || {}).pais === "DO";
  return enviar({
    esencial: true,
    para: (p.cliente || {}).email,
    asunto: `Tu pedido ZEVIX ${p.numero} está confirmado`,
    html: plantilla(`¡Gracias por tu compra${nombre ? `, ${nombre}` : ""}!`, `
      <p style="font-size:14px;line-height:1.55">Recibimos tu pago y ya estamos preparando tu pedido.</p>
      <p style="font-size:15px">Número de pedido: <b>${esc(p.numero)}</b><br><span style="font-size:12px;color:#777">${new Date(p.fecha).toLocaleString("es-DO", { dateStyle: "long", timeStyle: "short" })}</span></p>
      ${tablaPedido(p)}${datosEnvio(p)}
      <p style="font-size:13px;color:#555;line-height:1.5">${rd ? "Entrega estimada en RD: 2–4 días hábiles. Te escribiremos por WhatsApp para coordinar la entrega." : "Entrega estimada: 3–6 días hábiles. Te enviaremos el número de rastreo cuando salga tu paquete."}</p>
      ${boton("Ver mi pedido", `${TIENDA}/#mi-cuenta`)}
      <p style="font-size:12px;color:#888">Además de este correo, PayPal te envía su propio recibo del pago.</p>`),
  });
}
function correoAvisoMarca(p) {
  const para = process.env.CORREO_AVISOS;
  if (!para) return Promise.resolve({ enviado: false });
  return enviar({ para, asunto: `🛒 Pedido nuevo ${p.numero} — ${dinero(p.total)}`, html: htmlAviso(p) });
}
function htmlAviso(p) {
  return plantilla(`Pedido nuevo ${p.numero}`, `
      <p style="font-size:14px">${esc((p.cliente || {}).nombre)} · ${esc((p.cliente || {}).email)} ${(p.cliente || {}).telefono ? `· ${esc(p.cliente.telefono)}` : ""}</p>
      ${tablaPedido(p)}${datosEnvio(p)}${p.prueba ? '<p style="color:#b00">Pedido de PRUEBA (sin dinero real).</p>' : ""}
      ${boton("Abrir el panel de pedidos", `${TIENDA}/admin`)}`);
}
function correoEnviado(p) {
  const url = enlaceRastreo(p.transportista, p.rastreo);
  return enviar({
    para: (p.cliente || {}).email,
    asunto: `Tu pedido ZEVIX ${p.numero} va en camino`,
    html: plantilla("¡Tu pedido va en camino! 📦", `
      <p style="font-size:14px;line-height:1.55">Tu pedido <b>${esc(p.numero)}</b> ya salió.</p>
      ${p.rastreo ? `<p style="font-size:14px">Transportista: <b>${esc(p.transportista || "—")}</b><br>Número de rastreo: <b>${esc(p.rastreo)}</b></p>` : ""}
      ${url ? boton("Ver dónde va mi paquete", url) : boton("Ver mi pedido", `${TIENDA}/#mi-cuenta`)}
      ${datosEnvio(p)}`),
  });
}
function correoEntregado(p) {
  return enviar({
    para: (p.cliente || {}).email,
    asunto: `Tu pedido ZEVIX ${p.numero} fue entregado`,
    html: plantilla("Tu pedido fue entregado ✔", `
      <p style="font-size:14px;line-height:1.55">Esperamos que disfrutes tu ropa ZEVIX. Nos ayudaría mucho tu opinión: entra a la tienda, abre la prenda y deja tu reseña con tu número de pedido <b>${esc(p.numero)}</b>.</p>
      ${boton("Dejar mi reseña", TIENDA)}`),
  });
}
function correoCancelado(p) {
  return enviar({
    para: (p.cliente || {}).email,
    asunto: `Tu pedido ZEVIX ${p.numero} fue cancelado`,
    html: plantilla("Tu pedido fue cancelado", `
      <p style="font-size:14px;line-height:1.55">Cancelamos tu pedido <b>${esc(p.numero)}</b>. Si se hizo un cobro, el reembolso llega a tu PayPal o tarjeta en 3–5 días hábiles.
      Si no pediste esta cancelación, responde este correo.</p>`),
  });
}

function correoEnRuta(p) {
  return enviar({
    para: (p.cliente || {}).email,
    asunto: `Tu pedido ZEVIX ${p.numero} sale hoy para entrega`,
    html: plantilla("Tu pedido está en ruta de entrega 🚚", `
      <p style="font-size:14px;line-height:1.55">Tu pedido <b>${esc(p.numero)}</b> va camino a tu dirección. Ten tu teléfono a mano por si el repartidor te llama.</p>
      ${datosEnvio(p)}${boton("Ver mi pedido", `${TIENDA}/#mi-cuenta`)}`),
  });
}
function correoIncidencia(p) {
  const ult = (p.eventos || []).slice(-1)[0] || {};
  return enviar({
    para: (p.cliente || {}).email,
    asunto: `Necesitamos tu ayuda con la entrega de tu pedido ${p.numero}`,
    html: plantilla("Hubo un problema con tu entrega", `
      <p style="font-size:14px;line-height:1.55">Con tu pedido <b>${esc(p.numero)}</b> pasó lo siguiente: <b>${esc(ult.texto || "incidencia en la entrega")}</b>.
      Responde este correo o escríbenos por WhatsApp para coordinar la entrega.</p>${datosEnvio(p)}`),
  });
}
function correoInventarioBajo(lista) {
  const para = process.env.CORREO_AVISOS;
  if (!para) return Promise.resolve({ enviado: false });
  const nombres = { orlando: "Orlando", hazleton: "Hazleton", rd: "RD" };
  const filas = lista.map((x) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(x.nombre)} · ${esc(x.color)} · ${esc(x.talla)}<br><small style="color:#888">${esc(x.sku)} — ${Object.entries(x.porAlmacen || {}).map(([a, n]) => `${nombres[a]}: ${n}`).join(" · ")}</small></td><td align="right" style="font-weight:800;color:${x.disponible ? "#b58a00" : "#b00"}">${x.disponible}</td></tr>`).join("");
  return enviar({
    para,
    asunto: `⚠️ Inventario bajo: ${lista.length} prenda${lista.length === 1 ? "" : "s"}`,
    html: plantilla("Prendas por agotarse", `<p style="font-size:14px">Quedan 2 o menos disponibles para la venta:</p>
      <table role="presentation" width="100%" style="font-size:14px">${filas}</table>${boton("Ver inventario", `${TIENDA}/admin`)}`),
  });
}

// ---------- correos de cuentas ----------
const correoBienvenida = (c) => enviar({
  para: c.email,
  asunto: "Bienvenida a ZEVIX",
  html: plantilla(`Hola ${esc(String(c.nombre || "").split(" ")[0])}, tu cuenta está lista`, `
    <p style="font-size:14px;line-height:1.55">Desde <b>Mi cuenta</b> ves tus pedidos, el estado de cada envío y tu historial. Tus datos quedan listos para que pagar sea más rápido.</p>
    ${boton("Ir a la tienda", TIENDA)}`),
});
const correoCodigo = (email, codigo) => enviar({
  esencial: true,
  para: email,
  asunto: `Tu código ZEVIX: ${codigo}`,
  html: plantilla("Recupera tu contraseña", `
    <p style="font-size:14px;line-height:1.55">Escribe este código en la tienda para crear una contraseña nueva. Vence en 15 minutos.</p>
    <p style="font:900 32px Arial;letter-spacing:8px;background:#f6f6f4;border-radius:12px;padding:16px;text-align:center;margin:18px 0">${esc(codigo)}</p>
    <p style="font-size:12px;color:#888">Si no pediste este código, ignora este correo: tu contraseña no cambia.</p>`),
});
const correoVerificar = (email, codigo) => enviar({
  esencial: true,
  para: email,
  asunto: `Confirma tu correo · código ${codigo}`,
  html: plantilla("Confirma tu correo para crear tu cuenta", `
    <p style="font-size:14px;line-height:1.55">Escribe este código en la tienda para terminar de crear tu cuenta ZEVIX. Vence en 30 minutos.</p>
    <p style="font:900 32px Arial;letter-spacing:8px;background:#f6f6f4;border-radius:12px;padding:16px;text-align:center;margin:18px 0">${esc(codigo)}</p>
    <p style="font-size:12px;color:#888">Si no estabas creando una cuenta en zevixglobal.com, ignora este correo.</p>`),
});
// Solicitud de cambio o devolución: confirmación a la clienta y aviso a la marca
const MOTIVO_CAMBIO = { talla: "Cambio de talla", color: "Cambio de color", defecto: "Prenda con defecto", error: "Recibí algo distinto", devolucion: "Devolución (reembolso)", otro: "Otro motivo" };
function correoCambio(p, s) {
  const lista = s.prendas.map((x) => `<li>${esc(x)}</li>`).join("");
  return Promise.allSettled([
    enviar({
      para: (p.cliente || {}).email,
      asunto: `Recibimos tu solicitud de cambio · ${p.numero}`,
      html: plantilla("Recibimos tu solicitud", `
        <p style="font-size:14px;line-height:1.55">Tu solicitud para el pedido <b>${esc(p.numero)}</b> quedó registrada: <b>${esc(MOTIVO_CAMBIO[s.motivo])}</b>.
        Te escribiremos en 1 a 2 días laborables con los pasos para enviar la prenda.</p><ul style="font-size:14px">${lista}</ul>
        ${s.detalle ? `<p style="font-size:13px;color:#555">Tu nota: ${esc(s.detalle)}</p>` : ""}${boton("Ver la política de cambios", `${TIENDA}/politicas.html#cambios`)}`),
    }),
    process.env.CORREO_AVISOS ? enviar({
      para: process.env.CORREO_AVISOS,
      asunto: `🔁 Solicitud de cambio · ${p.numero} · ${MOTIVO_CAMBIO[s.motivo]}`,
      html: plantilla(`Solicitud de cambio · ${esc(p.numero)}`, `
        <p style="font-size:14px"><b>${esc((p.cliente || {}).nombre)}</b> · ${esc((p.cliente || {}).email)} · ${esc((p.cliente || {}).telefono || "")}</p>
        <p style="font-size:14px">Motivo: <b>${esc(MOTIVO_CAMBIO[s.motivo])}</b> · Prefiere: <b>${esc(s.quiere || "")}</b></p>
        <ul style="font-size:14px">${lista}</ul>${s.detalle ? `<p style="font-size:14px">Nota: ${esc(s.detalle)}</p>` : ""}${boton("Abrir el panel", `${TIENDA}/admin`)}`),
    }) : Promise.resolve(),
  ]);
}
// Carrito abandonado (solo clientas con cuenta, una vez por carrito)
function correoCarrito(c, items) {
  const filas = items.map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(i.nombre)} · ${esc(i.color)} · ${esc(i.talla)}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #eee">× ${i.cantidad}</td></tr>`).join("");
  return enviar({
    para: c.email,
    asunto: "Tus prendas ZEVIX te esperan",
    html: plantilla(`${esc(String(c.nombre || "").split(" ")[0] || "Hola")}, dejaste esto en tu selección`, `
      <p style="font-size:14px;line-height:1.55">Guardamos tus prendas para que termines tu compra cuando quieras. Las tallas se agotan rápido.</p>
      <table role="presentation" width="100%" style="font-size:14px">${filas}</table>${boton("Terminar mi compra", `${TIENDA}/#seleccion`)}
      <p style="font-size:12px;color:#888">Te escribimos una sola vez por esta selección.</p>`),
  });
}
const correoClaveCambiada = (email) => enviar({
  para: email,
  asunto: "Tu contraseña de ZEVIX cambió",
  html: plantilla("Tu contraseña cambió", `
    <p style="font-size:14px;line-height:1.55">La contraseña de tu cuenta ZEVIX se cambió. Si no fuiste tú, responde este correo o escríbenos por WhatsApp enseguida.</p>`),
});

// Muestras de todos los correos al correo de avisos de la marca (botón del panel admin)
async function correosDePrueba() {
  const para = String(process.env.CORREO_AVISOS || "").trim();
  if (!para) throw new Error("Falta la variable CORREO_AVISOS en Vercel.");
  if (!String(process.env.RESEND_API_KEY || "").trim()) throw new Error("Los correos aún no están activados (RESEND_API_KEY).");
  const p = {
    numero: "ZX-PRUEBA-01", fecha: new Date().toISOString(), cliente: { nombre: "Clienta de Prueba", email: para, telefono: "809-000-0000" },
    dir: { pais: "DO" }, direccion: "Calle Ejemplo #10, Santo Domingo, Distrito Nacional, DO",
    prendas: [{ cantidad: 2, nombre: "Performance Socks — Beige, 39–42", total: 9.98 }, { cantidad: 1, nombre: "Flex Cutout Set — Negro, M", total: 54.99 }],
    envio: 0, total: 64.97, transportista: "USPS", rastreo: "9400100000000000000000", prueba: true,
  };
  const envios = [
    ["Confirmación de pedido", correoConfirmacion(p)],
    ["Aviso de pedido nuevo", enviar({ para, asunto: `🛒 Pedido nuevo ${p.numero} — US$ ${p.total.toFixed(2)}`, html: htmlAviso(p) })],
    ["Pedido en camino", correoEnviado(p)],
    ["Pedido entregado", correoEntregado(p)],
    ["Código de contraseña", correoCodigo(para, "482913")],
    ["Bienvenida", correoBienvenida({ email: para, nombre: "Clienta de Prueba" })],
  ];
  const res = [];
  for (const [nombre, prom] of envios) { const r = await prom; res.push({ nombre, enviado: r.enviado, motivo: r.motivo || "" }); }
  return { para, resultados: res };
}

module.exports = {
  enviar, correoConfirmacion, correoAvisoMarca, correoEnviado, correoEntregado, correoCancelado, correoEnRuta, correoIncidencia, correoInventarioBajo,
  correoBienvenida, correoCodigo, correoClaveCambiada, correoVerificar, correoCambio, correoCarrito, MOTIVO_CAMBIO, correosDePrueba, plantillaPublica: (t, c) => plantilla(t, c), usoCorreos, configurado: () => Boolean(String(process.env.RESEND_API_KEY || "").trim()),
};
