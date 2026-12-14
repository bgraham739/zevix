// ZEVIX — cron diario de Vercel (vercel.json → crons): correo de carrito abandonado.
// Cada carrito recibe UN solo aviso, así que llamarlo de más no molesta a nadie.
const { avisarCarritos } = require("../servidor/cuentas");

module.exports = async (req, res) => {
  const secreto = process.env.CRON_SECRET;
  if (secreto && req.headers.authorization !== `Bearer ${secreto}`) return res.status(401).json({ error: "No autorizado" });
  try {
    res.status(200).json(await avisarCarritos());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
