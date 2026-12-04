// ZEVIX — qué prendas están agotadas (GET /api/disponibilidad). La tienda las muestra como "Agotado".
// Solo dice qué color/talla no hay; no muestra cuántas unidades quedan.
const { agotados } = require("../servidor/inventario");
const { permitirOrigen } = require("../servidor/cors");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    res.setHeader("Cache-Control", "public, s-maxage=20, stale-while-revalidate=60");
    res.status(200).json({ agotados: await agotados(process.env.STRIPE_SECRET_KEY) });
  } catch (e) {
    res.status(200).json({ agotados: {}, error: "sin datos" });
  }
};
