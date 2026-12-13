// ZEVIX — cuentas de clientas (POST /api/cuenta {accion: registrar | entrar | salir | yo | guardar}).
// La sesión viaja en el encabezado "Authorization: Bearer <token>".
const { accionCuenta } = require("../servidor/cuentas");
const { permitirOrigen, cuerpo } = require("../servidor/cors");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  try {
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    res.status(200).json(await accionCuenta(cuerpo(req), token));
  } catch (e) {
    res.status(e.status || 400).json({ error: e.message });
  }
};
