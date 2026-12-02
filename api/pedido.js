// ZEVIX — "Mi pedido": el cliente consulta su pedido con número + correo (POST /api/pedido).
const { buscarPedido } = require("../servidor/pedidos");
const { permitirOrigen, cuerpo } = require("../servidor/cors");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  try {
    const { numero, email } = cuerpo(req);
    res.status(200).json(await buscarPedido(process.env.STRIPE_SECRET_KEY, numero, email));
  } catch (e) {
    res.status(404).json({ error: e.message });
  }
};
