// ZEVIX — página del repartidor (QR de la etiqueta). Sin contraseña: el enlace firmado sirve solo para ese paquete.
// POST /api/entrega { n, t }                       → datos del paquete
// POST /api/entrega { n, t, accion: "en_ruta" }    → en ruta de entrega
// POST /api/entrega { n, t, accion: "entregado", recibio, nota, repartidor }
// POST /api/entrega { n, t, accion: "incidencia", tipo, nota, repartidor }
const { accionRepartidor } = require("../servidor/logistica");
const { permitirOrigen, cuerpo } = require("../servidor/cors");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  try {
    res.status(200).json(await accionRepartidor(cuerpo(req)));
  } catch (e) {
    res.status(e.status || 400).json({ error: e.message });
  }
};
