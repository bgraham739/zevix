// ZEVIX — pago con PayPal para Vercel.
//   GET  /api/checkout                        → datos públicos para mostrar los botones (Client ID)
//   POST /api/checkout {items}                → crea la orden en PayPal (PayPal pide nombre, correo y dirección)
//   POST /api/checkout {accion:"envio", orden, direccion} → recalcula el envío cuando la clienta cambia la dirección en PayPal
//   POST /api/checkout {accion:"capturar", orden} → cobra la orden aprobada y guarda el pedido
// Las claves van en Vercel: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET (y PAYPAL_MODO=live para dinero real).
const { crearOrden, capturarOrden, actualizarEnvio, configPublica } = require("../servidor/checkout");
const { permitirOrigen, cuerpo } = require("../servidor/cors");

const leer = (v) => process.env[v];

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method === "GET") return res.status(200).json(configPublica(leer));
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  try {
    const b = cuerpo(req);
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (b.accion === "capturar") return res.status(200).json(await capturarOrden(b.orden, leer));
    if (b.accion === "envio") return res.status(200).json(await actualizarEnvio(b.orden, b.direccion, leer));
    res.status(200).json(await crearOrden(b, leer, token));
  } catch (e) {
    res.status(e.status || 400).json({ error: e.message });
  }
};
