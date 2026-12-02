// ZEVIX — panel de pedidos de la marca (GET lista / POST actualiza). Protegido con ADMIN_PASSWORD.
const { listarPedidos, actualizarPedido, claveAdminValida } = require("../servidor/pedidos");
const { permitirOrigen, cuerpo } = require("../servidor/cors");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!claveAdminValida(req.headers["x-admin-clave"], process.env.ADMIN_PASSWORD))
    return res.status(401).json({ error: "Contraseña incorrecta." });
  const clave = process.env.STRIPE_SECRET_KEY;
  try {
    if (req.method === "GET") return res.status(200).json({ pedidos: await listarPedidos(clave) });
    if (req.method === "POST") {
      const { pagoId, estado, transportista, rastreo } = cuerpo(req);
      return res.status(200).json(await actualizarPedido(clave, pagoId, { estado, transportista, rastreo }));
    }
    res.status(405).json({ error: "Método no permitido" });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
