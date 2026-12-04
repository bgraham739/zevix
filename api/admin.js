// ZEVIX — panel de pedidos de la marca (GET lista / POST actualiza). Protegido con ADMIN_PASSWORD.
const { listarPedidos, actualizarPedido, usuarioPanel, pedidosDe } = require("../servidor/pedidos");
const { permitirOrigen, cuerpo } = require("../servidor/cors");
const { inventario, guardarInventario } = require("../servidor/inventario");
const { todasLasResenas, moderarResena } = require("../servidor/resenas");

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  const real = String(process.env.ADMIN_PASSWORD || "").trim();
  if (!real)
    return res.status(503).json({ error: "El panel aún no tiene contraseña en Vercel (variable ADMIN_PASSWORD). Agrégala y haz Redeploy." });
  const usuario = usuarioPanel(req.headers["x-admin-clave"], (v) => process.env[v]);
  if (!usuario) return res.status(401).json({ error: "Contraseña incorrecta." });
  const clave = process.env.STRIPE_SECRET_KEY;
  try {
    // Inventario: solo el administrador
    const esInventario = String(req.url || "").includes("inventario");
    if (esInventario) {
      if (usuario.id !== "admin") return res.status(403).json({ error: "Solo el administrador ve el inventario." });
      if (req.method === "GET") return res.status(200).json(await inventario(clave, { fresco: true }));
      if (req.method === "POST") return res.status(200).json(await guardarInventario(clave, cuerpo(req).inventario));
    }
    // Reseñas: solo el administrador las ve y las aprueba
    if (String(req.url || "").includes("resenas")) {
      if (usuario.id !== "admin") return res.status(403).json({ error: "Solo el administrador revisa las reseñas." });
      if (req.method === "GET") return res.status(200).json({ resenas: await todasLasResenas(clave) });
      if (req.method === "POST") { const b = cuerpo(req); return res.status(200).json(await moderarResena(clave, b.pagoId, b.id, b.estado)); }
    }
    if (req.method === "GET") return res.status(200).json({ usuario, pedidos: pedidosDe(usuario, await listarPedidos(clave)) });
    if (req.method === "POST") {
      const { pagoId, estado, almacen, transportista, rastreo } = cuerpo(req);
      return res.status(200).json(await actualizarPedido(clave, pagoId, { estado, almacen, transportista, rastreo }, usuario.id));
    }
    res.status(405).json({ error: "Método no permitido" });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
