// ZEVIX — pago con PayPal para Vercel.
//   GET  /api/checkout                        → datos públicos para mostrar los botones (Client ID)
//   POST /api/checkout {items, envio}         → crea la orden en PayPal
//   POST /api/checkout {accion:"capturar", orden} → cobra la orden aprobada y guarda el pedido
// Las claves van en Vercel: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET (y PAYPAL_MODO=live para dinero real).
const { crearOrden, capturarOrden, configPublica } = require("../servidor/checkout");
const { permitirOrigen, cuerpo } = require("../servidor/cors");

const leer = (v) => process.env[v];

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method === "GET") return res.status(200).json(configPublica(leer));
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  try {
    const b = cuerpo(req);
    if (b.accion === "capturar") return res.status(200).json(await capturarOrden(b.orden, leer));
    res.status(200).json(await crearOrden(b, leer));
  } catch (e) {
    res.status(e.status || 400).json({ error: e.message });
  }
};
