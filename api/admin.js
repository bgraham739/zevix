// ZEVIX — panel de la marca. Entra con correo + contraseña (usuarios del panel) o con la contraseña general de Vercel.
// Administradores: todo. Zonas (orlando, hazleton, rd): solo sus pedidos, su inventario y su escáner.
const { listarPedidos, actualizarPedido, pedidosDe } = require("../servidor/pedidos");
const { permitirOrigen, cuerpo } = require("../servidor/cors");
const { inventario, guardarInventario } = require("../servidor/inventario");
const { todasLasResenas, moderarResena } = require("../servidor/resenas");
const { listarClientes, soporte } = require("../servidor/cuentas");
const { configurado, correosDePrueba, usoCorreos } = require("../servidor/correo");
const admins = require("../servidor/admins");
const L = require("../servidor/logistica");
const db = require("../servidor/db");

const tiene = (req, palabra) => new URL(req.url || "/", "http://x").searchParams.has(palabra);

module.exports = async (req, res) => {
  permitirOrigen(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    // ---- sin sesión: entrar, crear contraseña con el enlace del correo, olvidé ----
    if (req.method === "POST" && tiene(req, "entrar")) return res.status(200).json(await admins.entrar(cuerpo(req)));
    if (req.method === "POST" && tiene(req, "crear")) return res.status(200).json(await admins.crearClave(cuerpo(req)));
    if (req.method === "POST" && tiene(req, "olvide")) return res.status(200).json(await admins.olvide(cuerpo(req)));

    const usuario = await admins.quienEs(req.headers["x-admin-clave"]);
    if (!usuario) return res.status(401).json({ error: "Tu sesión terminó o la contraseña no es correcta." });
    const esAdmin = usuario.rol === "admin";
    const soloAdmin = () => { if (!esAdmin) throw Object.assign(new Error("Solo un administrador puede hacer esto."), { status: 403 }); };
    const b = req.method === "POST" ? cuerpo(req) : {};

    // ---- escáner (todos): pedido, prenda, incidencia ----
    if (tiene(req, "escanear")) return res.status(200).json(await L.escanearPedido(b, usuario));
    if (tiene(req, "prenda")) return res.status(200).json(await L.moverPrenda(b, usuario));
    if (tiene(req, "incidencia")) return res.status(200).json(await L.registrarIncidencia(b, usuario));
    if (tiene(req, "enlace")) {
      const p = (await listarPedidos()).find((x) => x.numero === String(b.numero || req.query && req.query.numero || ""));
      if (!p || (!esAdmin && p.almacen !== usuario.rol)) throw new Error("Pedido no encontrado.");
      return res.status(200).json({ url: await L.enlaceEntrega(p.numero) });
    }
    if (tiene(req, "movimientos")) {
      const lista = (await db.lista("movimientos", 300)).filter((m) => esAdmin || m.almacen === usuario.rol);
      return res.status(200).json({ movimientos: lista });
    }

    // ---- inventario: admin ve todo; cada zona ve su almacén ----
    if (tiene(req, "inventario")) {
      if (req.method === "GET") {
        const inv = await inventario({ fresco: true });
        if (!esAdmin && inv.modo === "almacenes") {
          for (const porColor of Object.values(inv.productos)) for (const porTalla of Object.values(porColor))
            for (const x of Object.values(porTalla)) x.porAlmacen = { [usuario.rol]: x.porAlmacen[usuario.rol] || 0 };
        } else if (!esAdmin) soloAdmin();
        return res.status(200).json(inv);
      }
      soloAdmin();
      if (b.modo === "almacenes" || b.modo === "conteo") {
        await db.guardar("inventario-modo", b.modo);
        require("../servidor/inventario").limpiarCache();
        return res.status(200).json(await inventario({ fresco: true }));
      }
      return res.status(200).json(await guardarInventario(b.inventario));
    }

    // ---- solo administradores ----
    if (tiene(req, "usuarios")) {
      soloAdmin();
      if (req.method === "GET") return res.status(200).json({ usuarios: await admins.listar(), roles: admins.ROLES });
      return res.status(200).json(await admins.gestionar(b, usuario));
    }
    if (tiene(req, "resenas")) {
      soloAdmin();
      if (req.method === "GET") return res.status(200).json({ resenas: await todasLasResenas() });
      return res.status(200).json(await moderarResena(b.pagoId, b.id, b.estado));
    }
    if (tiene(req, "prueba-correo")) { soloAdmin(); return res.status(200).json(await correosDePrueba()); }
    if (tiene(req, "clientes")) {
      soloAdmin();
      if (req.method === "GET") return res.status(200).json({ clientes: await listarClientes(), correoActivo: configurado(), uso: await usoCorreos() });
      return res.status(200).json(await soporte(b));
    }

    // ---- pedidos ----
    if (req.method === "GET") return res.status(200).json({ usuario, pedidos: pedidosDe(usuario, await listarPedidos()) });
    if (req.method === "POST") {
      const { pagoId, estado, almacen, transportista, rastreo, reenviar, cambioResuelto } = b;
      return res.status(200).json(await actualizarPedido(pagoId, { estado, almacen, transportista, rastreo, reenviar, cambioResuelto, por: usuario }, usuario.id));
    }
    res.status(405).json({ error: "Método no permitido" });
  } catch (e) {
    res.status(e.status || 400).json({ error: e.message });
  }
};
