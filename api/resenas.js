// ZEVIX — reseñas: GET lista las aprobadas (tienda) · POST deja una reseña (compra verificada).
const { resenasPublicas, enviarResena } = require("../servidor/resenas");
const { permitirOrigen, cuerpo } = require("../servidor/cors");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  const clave = process.env.STRIPE_SECRET_KEY;
  if (req.method === "GET") {
    try {
      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      return res.status(200).json({ resenas: await resenasPublicas(clave) });
    } catch (e) {
      return res.status(200).json({ resenas: [], error: "sin datos" });
    }
  }
  if (req.method === "POST") {
    try { return res.status(200).json(await enviarResena(clave, cuerpo(req))); }
    catch (e) { return res.status(400).json({ error: e.message }); }
  }
  res.status(405).json({ error: "Método no permitido" });
};
