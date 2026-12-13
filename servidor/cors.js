// Permite que la tienda (GitHub Pages / Vercel) llame al servidor de pagos y pedidos.
function permitirOrigen(req, res) {
  const origen = req.headers.origin || "";
  if (origen === "https://bgraham739.github.io" || /^https:\/\/(www\.)?zevixglobal\.com$/.test(origen) || /^https:\/\/zevix[\w-]*\.vercel\.app$/.test(origen) || /^http:\/\/localhost:\d+$/.test(origen)) {
    res.setHeader("Access-Control-Allow-Origin", origen);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Clave, Authorization");
  }
}
const cuerpo = (req) => (typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {});
module.exports = { permitirOrigen, cuerpo };
