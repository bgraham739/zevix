// ZEVIX — función de pago para Vercel (POST /api/checkout).
// La clave de Stripe va en la variable de entorno STRIPE_SECRET_KEY del proyecto en Vercel.
const { crearSesion } = require("../servidor/checkout");

const { permitirOrigen, cuerpo } = require("../servidor/cors");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });

  const clave = process.env.STRIPE_SECRET_KEY || "";
  if (!clave) return res.status(503).json({ error: "El pago con tarjeta aún no está configurado." });
  // Seguridad: mientras la tienda esté en prueba, solo se aceptan claves de PRUEBA.
  if (!clave.startsWith("sk_test_") && process.env.PAGOS_REALES !== "si")
    return res.status(503).json({ error: "Pagos reales desactivados en la versión de prueba." });

  try {
    const body = cuerpo(req);
    res.status(200).json(await crearSesion(body, "https://bgraham739.github.io/zevix", clave));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
