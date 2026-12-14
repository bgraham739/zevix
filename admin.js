// ZEVIX — panel de pedidos (lee y actualiza los pedidos guardados en la base de datos de la tienda)
(function () {
  const CONFIG = window.ZEVIX_CONFIG || {};
  const API = (CONFIG.pagoEndpoint || "api/checkout").replace(/checkout$/, "") + "admin";
  const ESTADOS = { pagado: "Pagado", preparando: "Preparando", almacen: "Recibido en almacén", transportista: "Entregado al transportista",
    enviado: "Enviado", en_ruta: "En ruta de entrega", entregado: "Entregado", incidencia: "Incidencia", cancelado: "Cancelado" };
  // Almacenes. El servidor ya asigna cada pedido a su almacén según el estado del cliente.
  const ALMACENES = { hazleton: "Hazleton, PA", orlando: "Orlando, FL", rd: "República Dominicana" };
  let usuario = { id: "admin", nombre: "Administrador" };
  // El administrador puede ver el panel de una sola zona (como lo ve esa zona) o de todas
  let zonaVista = "todas";
  const NOMBRE_ZONA = { todas: "Todas las zonas", rd: "RD", hazleton: "PA · Hazleton", orlando: "FL · Orlando" };
  const visibles = () => (usuario.id === "admin" && zonaVista !== "todas" ? pedidos.filter((p) => (p.almacen || "") === zonaVista) : pedidos);
  const esAdmin = () => usuario.id === "admin";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dinero = (n) => `US$ ${Number(n).toFixed(2)}`;
  let clave = "";
  try { clave = localStorage.getItem("zevix-admin-s") || sessionStorage.getItem("zevix-admin") || ""; } catch (e) { /* sin almacenamiento */ }
  function guardarClave(c) {
    clave = c;
    try {
      localStorage.removeItem("zevix-admin-s"); sessionStorage.removeItem("zevix-admin");
      if (c.startsWith("s:")) localStorage.setItem("zevix-admin-s", c); else if (c) sessionStorage.setItem("zevix-admin", c);
    } catch (e) { /* nada */ }
  }

  function avisar(t) {
    const el = $("toast"); el.textContent = t; el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2200);
  }

  async function llamar(metodo, cuerpo, extra = "") {
    const r = await fetch(API + extra, {
      method: metodo,
      headers: { "Content-Type": "application/json", "X-Admin-Clave": clave },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { salir(); throw new Error(j.error || "Contraseña incorrecta."); }
    if (!r.ok) throw new Error(j.error || "Error al conectar.");
    return j;
  }

  // Historial del pedido: cada escaneo o cambio con fecha, hora y quién lo hizo (hora de Santo Domingo)
  const hora = (f) => new Date(f).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "short", timeStyle: "short" });
  const MOTIVOS_CAMBIO = { talla: "Cambio de talla", color: "Cambio de color", defecto: "Prenda con defecto", error: "Recibió algo distinto", devolucion: "Devolución (reembolso)", otro: "Otro motivo" };
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cambio-ok]");
    if (!b || !confirm("¿Marcar esta solicitud de cambio como resuelta?")) return;
    try { await llamar("POST", { pagoId: b.dataset.cambioOk, cambioResuelto: true }); avisar("Solicitud resuelta"); cargar(); } catch (x) { avisar(x.message); }
  });
  function lineaTiempo(p) {
    const ev = p.eventos && p.eventos.length ? p.eventos : [{ estado: "pagado", fecha: p.fecha, por: "PayPal" }];
    return `<details class="adm-linea"><summary>Historial (${ev.length})</summary><ol>${ev.map((e) => `<li class="ev-${esc(e.estado)}">
      <b>${esc(e.texto || ESTADOS[e.estado] || e.estado)}</b> · ${hora(e.fecha)}<br><small>${esc(e.por || "")}${e.transportista ? ` · ${esc(e.transportista)}` : ""}${e.recibio ? ` · Recibió: ${esc(e.recibio)}` : ""}${e.nota ? ` · ${esc(e.nota)}` : ""}${e.correccion ? ` · Corrección ${esc(e.correccion)}` : ""}</small></li>`).join("")}</ol></details>`;
  }
  function tarjeta(p) {
    const tel = (p.cliente.telefono || "").replace(/\D/g, "");
    const msg = encodeURIComponent(`Hola ${p.cliente.nombre}, te escribimos de ZEVIX sobre tu pedido ${p.numero}.`);
    const enPayPal = p.paypal && p.paypal.captura && !/^SIM-/.test(p.paypal.captura) && esAdmin() ? `https://www.${p.prueba ? "sandbox." : ""}paypal.com/activity/payment/${p.paypal.captura}` : "";
    return `
      <article class="adm-pedido" data-id="${esc(p.pagoId)}">
        <div>
          <h3>${esc(p.numero || "Sin número (pago antiguo)")}${p.prueba ? '<span class="adm-tag">Prueba</span>' : ""}${p.almacen && esAdmin() ? `<span class="adm-tag adm-almacen">Sale desde ${ALMACENES[p.almacen]}</span>` : ""}</h3>
          <p>${new Date(p.fecha).toLocaleString("es-DO")} · <strong>${dinero(p.total)}</strong> (envío ${p.envio ? dinero(p.envio) : "gratis"})</p>
          <ul>${p.prendas.map((x) => `<li><strong>${x.cantidad} ×</strong> ${esc(x.nombre)}</li>`).join("")}</ul>
          <p><strong>${esc(p.cliente.nombre)}</strong> · ${esc(p.cliente.email)} · ${esc(p.cliente.telefono)}</p>
          <p>${esc(p.direccion)} ${p.direccion ? `<button type="button" class="adm-copiar" data-copiar="${esc(`${p.cliente.nombre}\n${p.direccion}`)}">Copiar dirección</button>` : ""}</p>
          ${p.numero && window.ZEVIX_CODIGO128 ? `<div class="adm-codigo">${window.ZEVIX_CODIGO128(p.numero, { alto: 42, modulo: 1.6 })}</div>` : ""}
          ${(p.cambios || []).slice(-1).map((c) => `<div class="adm-cambio${c.estado === "pendiente" ? " abierto" : ""}">
            <b>🔁 Solicitud de ${esc(c.quiere || "cambio").toLowerCase()} · ${esc(MOTIVOS_CAMBIO[c.motivo] || c.motivo)}</b> · ${hora(c.fecha)}<br>
            ${(c.prendas || []).map(esc).join(" · ")}${c.detalle ? `<br><small>Nota: ${esc(c.detalle)}</small>` : ""}<br>
            ${c.estado === "pendiente" ? `<button type="button" class="adm-copiar" data-cambio-ok="${esc(p.pagoId)}">Marcar como resuelto</button>` : `<small>✓ Resuelto ${c.resuelto ? hora(c.resuelto) : ""} ${c.por ? "· " + esc(c.por) : ""}</small>`}</div>`).join("")}
          ${lineaTiempo(p)}
        </div>
        <form class="adm-form">
          <label class="cart-field">Estado
            <select name="estado">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}"${k === p.estado ? " selected" : ""}>${v}</option>`).join("")}</select>
          </label>
          ${esAdmin() ? `<label class="cart-field">Sale desde
            <select name="almacen">${[["", "Sin decidir"], ...Object.entries(ALMACENES)].map(([k, v]) =>
              `<option value="${k}"${(p.almacen || "") === k ? " selected" : ""}>${v}</option>`).join("")}</select>
          </label>` : ""}
          <label class="cart-field">Transportista<input name="transportista" value="${esc(p.transportista)}" list="adm-transportistas" placeholder="USPS, UPS, FedEx, DHL, courier local…" /></label>
          <label class="cart-field">Número de rastreo<input name="rastreo" value="${esc(p.rastreo)}" /></label>
          <div class="adm-acciones">
            <button class="button button-lime" type="submit">Guardar</button>
            <button class="button button-ghost" type="button" data-etiqueta="${esc(p.pagoId || p.numero)}">Imprimir etiqueta</button>
            <button class="button button-ghost" type="button" data-incidencia="${esc(p.numero)}">Registrar incidencia</button>
            ${p.almacen === "rd" || esAdmin() ? `<button class="button button-ghost" type="button" data-enlace-rep="${esc(p.numero)}">Enlace del repartidor</button>` : ""}
            ${p.cliente.email ? `<button class="button button-ghost" type="button" data-reenviar="${esc(p.pagoId || p.numero)}">Reenviar correo de confirmación</button>` : ""}
            ${tel ? `<a class="button button-ghost" target="_blank" rel="noopener" href="https://wa.me/${tel}?text=${msg}">WhatsApp cliente</a>` : ""}
            ${enPayPal ? `<a class="button button-ghost" target="_blank" rel="noopener" href="${enPayPal}">Ver en PayPal</a>` : ""}
          </div>
        </form>
      </article>`;
  }

  // Recuadros del resumen: al hacer clic filtran la lista
  const FILTROS = {
    todos: { nombre: "Pedidos", ver: () => true },
    despachar: { nombre: "Por despachar", ver: (p) => ["pagado", "preparando"].includes(p.estado) },
    almacen: { nombre: "En almacén", ver: (p) => p.estado === "almacen" },
    camino: { nombre: "En camino", ver: (p) => ["transportista", "enviado", "en_ruta"].includes(p.estado) },
    incidencias: { nombre: "Incidencias", ver: (p) => p.estado === "incidencia" },
    cambios: { nombre: "Cambios pedidos", ver: (p) => (p.cambios || []).some((x) => x.estado === "pendiente") },
    entregados: { nombre: "Entregados", ver: (p) => p.estado === "entregado" },
    cancelados: { nombre: "Cancelados", ver: (p) => p.estado === "cancelado" },
  };
  let pedidos = [], filtro = "todos";

  function pintarZonas() {
    $("zonas").hidden = !esAdmin();
    $("zonas").innerHTML = Object.entries(NOMBRE_ZONA).map(([k, v]) =>
      `<button type="button" class="adm-zona-btn${k === zonaVista ? " activo" : ""}" data-zona="${k}" aria-pressed="${k === zonaVista}">${v}</button>`).join("");
    $("titulo").textContent = !esAdmin() ? `Pedidos ZEVIX · ${usuario.nombre}` : zonaVista === "todas" ? "Pedidos ZEVIX" : `Pedidos ZEVIX · ${NOMBRE_ZONA[zonaVista]}`;
  }
  // ---------- Filtro por fechas (hora de Santo Domingo) ----------
  const diaRD = (f) => new Date(f).toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" });
  const hoyRD = () => diaRD(Date.now());
  let fechaDesde = "", fechaHasta = "", rapido = "todo";
  function rango(clave) {
    const hoy = hoyRD(), [y, m] = hoy.split("-").map(Number);
    const menos = (n) => diaRD(Date.now() - n * 86400000);
    const finMes = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
    const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
    return {
      todo: ["", ""], hoy: [hoy, hoy], ayer: [menos(1), menos(1)], semana: [menos(6), hoy],
      mes: [`${y}-${String(m).padStart(2, "0")}-01`, hoy],
      pasado: [`${pm[0]}-${String(pm[1]).padStart(2, "0")}-01`, finMes(pm[0], pm[1])],
      anio: [`${y}-01-01`, hoy],
    }[clave] || ["", ""];
  }
  const enFechas = (p) => { const d = diaRD(p.fecha); return (!fechaDesde || d >= fechaDesde) && (!fechaHasta || d <= fechaHasta); };
  function pintarFechas() {
    let box = $("fechas");
    if (!box) { box = document.createElement("div"); box.id = "fechas"; $("resumen").before(box); }
    const B = { todo: "Todo", hoy: "Hoy", ayer: "Ayer", semana: "Últimos 7 días", mes: "Este mes", pasado: "Mes pasado", anio: "Este año" };
    box.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:end;margin:0 0 14px">
      ${Object.entries(B).map(([k, v]) => `<button type="button" class="adm-zona-btn${k === rapido ? " activo" : ""}" data-rapido="${k}">${v}</button>`).join("")}
      <label style="display:grid;font-size:.75rem;color:var(--muted)">Desde<input type="date" id="f-desde" value="${fechaDesde}" style="padding:7px 10px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--text)"></label>
      <label style="display:grid;font-size:.75rem;color:var(--muted)">Hasta<input type="date" id="f-hasta" value="${fechaHasta}" style="padding:7px 10px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--text)"></label>
    </div>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rapido]");
    if (!b) return;
    rapido = b.dataset.rapido; [fechaDesde, fechaHasta] = rango(rapido); pintar();
  });
  document.addEventListener("change", (e) => {
    if (e.target.id !== "f-desde" && e.target.id !== "f-hasta") return;
    fechaDesde = $("f-desde").value; fechaHasta = $("f-hasta").value; rapido = fechaDesde || fechaHasta ? "" : "todo";
    if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) [fechaDesde, fechaHasta] = [fechaHasta, fechaDesde];
    pintar();
  });
  function pintar() {
    pintarFechas();
    const ps = visibles().filter(enFechas);
    const ventas = ps.filter((p) => p.estado !== "cancelado").reduce((s, p) => s + p.total, 0);
    $("resumen").innerHTML = Object.entries(FILTROS).map(([k, f]) =>
      `<button type="button" class="adm-filtro${k === filtro ? " activo" : ""}" data-filtro="${k}" aria-pressed="${k === filtro}">
        <b>${ps.filter(f.ver).length}</b><span>${f.nombre}</span></button>`).join("") +
      `<div><b>${dinero(ventas)}</b><span>${!esAdmin() ? "Mis ventas" : zonaVista === "todas" ? "Ventas de la tienda" : `Ventas ${NOMBRE_ZONA[zonaVista]}`}</span></div>`;
    const lista = ps.filter(FILTROS[filtro].ver);
    const periodo = fechaDesde || fechaHasta ? ` · del ${fechaDesde ? fechaDesde.split("-").reverse().join("/") : "inicio"} al ${fechaHasta ? fechaHasta.split("-").reverse().join("/") : "hoy"}` : "";
    const titulo = filtro === "todos" ? (periodo ? `<p class="adm-mostrando">Mostrando: <strong>${lista.length} pedido${lista.length === 1 ? "" : "s"}</strong>${periodo} · <button type="button" data-rapido="todo">Ver todo</button></p>` : "") :
      `<p class="adm-mostrando">Mostrando: <strong>${FILTROS[filtro].nombre}</strong> (${lista.length})${periodo} · <button type="button" data-filtro="todos">Ver todos</button></p>`;
    $("lista").innerHTML = titulo + (lista.length ? lista.map(tarjeta).join("") :
      `<p class="adm-vacio">${pedidos.length ? (periodo ? "No hay pedidos en esas fechas." : "No hay pedidos en este grupo.") : (esAdmin() ? "Todavía no hay pedidos pagados con tarjeta." : "Todavía no hay pedidos para tu zona.")}</p>`);
  }

  async function cargar() {
    $("lista").innerHTML = '<p class="adm-vacio">Cargando pedidos…</p>';
    try {
      const j = await llamar("GET");
      pedidos = j.pedidos;
      if (j.usuario) usuario = j.usuario;
      pintarZonas();
      $("tabs").hidden = false;
      document.querySelectorAll(".adm-tab").forEach((b) => { b.hidden = !esAdmin() && !["pedidos", "escanear", "inventario"].includes(b.dataset.tab); });
      $("territorio").hidden = esAdmin();
      if (!esAdmin()) $("territorio").innerHTML = `<b>${esc(usuario.rolTexto || usuario.nombre)}</b>${usuario.email ? ` · ${esc(usuario.email)}` : ""}<br>
        <small>${(usuario.territorio || []).length > 1 ? `Estados que cubres: ${(usuario.territorio || []).map(esc).join(", ")}` : `Cubres: ${esc((usuario.territorio || [])[0] || "")}`}</small>`;
      if (pestana === "lugares") pintarLugares();
      pintar();
    } catch (e) {
      $("lista").innerHTML = `<p class="adm-vacio">${esc(e.message)}</p>`;
    }
  }

  function entrar() {
    $("login").hidden = true; $("clave").value = ""; $("panel").hidden = false; cargar();
  }
  function salir() {
    guardarClave("");
    $("panel").hidden = true; $("login").hidden = false;
  }

  async function sinSesion(accion, datos) {
    const r = await fetch(API + "?" + accion + "=1", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Error al conectar.");
    return j;
  }
  $("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("login-error").textContent = "";
    const correo = $("correo").value.trim(), c = $("clave").value.trim();
    try {
      if (correo) { const j = await sinSesion("entrar", { email: correo, clave: c }); guardarClave(j.token); }
      else { guardarClave(c); await llamar("GET"); }
      entrar();
    } catch (x) { guardarClave(""); $("login-error").textContent = x.message; }
  });
  $("recargar").addEventListener("click", cargar);
  $("salir").addEventListener("click", salir);
  $("lista").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, id = f.closest(".adm-pedido").dataset.id;
    if (!id) return avisar("Este pago no tiene datos de pedido.");
    try {
      const cambios = { estado: f.estado.value, transportista: f.transportista.value, rastreo: f.rastreo.value };
      if (f.almacen) cambios.almacen = f.almacen.value;
      const r = await llamar("POST", { pagoId: id, ...cambios });
      const p = pedidos.find((x) => x.pagoId === id);
      if (p) Object.assign(p, cambios);
      if (p && !esAdmin() && p.almacen !== usuario.id) pedidos = pedidos.filter((x) => x !== p);
      pintar();
      avisar(r.correo ? `Pedido actualizado · correo enviado a ${r.correo}` : "Pedido actualizado");
    } catch (x) { avisar(x.message); }
  });
  $("lista").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-reenviar]");
    if (!b) return;
    b.disabled = true;
    try {
      const r = await llamar("POST", { pagoId: b.dataset.reenviar, reenviar: "confirmacion" });
      avisar(r.correo ? `Correo enviado a ${r.correo}` : "No se envió: los correos aún no están activados.");
    } catch (x) { avisar(x.message); }
    b.disabled = false;
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-filtro]");
    if (!b) return;
    filtro = b.dataset.filtro; pintar();
    $("lista").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // Copiar nombre + dirección para pegarlos al comprar la etiqueta (Pirate Ship, USPS…)
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copiar]");
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copiar); avisar("Dirección copiada"); }
    catch (x) { avisar("No se pudo copiar"); }
  });
  // ---------- Etiqueta de envío (4 × 6 pulgadas) ----------
  // Remitente: ZEVIX y el almacén desde donde sale. Para poner la dirección completa de cada almacén, escríbela aquí.
  const REMITENTE = {
    hazleton: ["Hazleton, PA", "United States"],
    orlando: ["Orlando, FL", "United States"],
    rd: ["Santo Domingo", "República Dominicana"],
    "": ["República Dominicana"],
  };
  const PAISES = Object.assign({}, ...(window.ZEVIX_ENVIOS || []).map((z) => z.paises));
  function etiquetaHTML(p, enlace = "") {
    const C = window.ZEVIX_CONFIG || {};
    const d = p.dir || {};
    const usa = d.pais === "US" || d.pais === "PR";
    const lineaCiudad = usa ? `${d.ciudad}, ${d.estado} ${d.postal}` : [d.ciudad, d.estado, d.postal].filter(Boolean).join(", ");
    const tel = String(C.whatsapp || "").replace(/^1?(\d{3})(\d{3})(\d{4})$/, "+1 $1-$2-$3");
    const unidades = (p.prendas || []).reduce((s, x) => s + (x.cantidad || 0), 0);
    const de = REMITENTE[p.almacen || ""] || REMITENTE[""];
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Etiqueta ${esc(p.numero)}</title>
<style>
  @page { size: 4in 6in; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; }
  .et { width: 4in; height: 6in; padding: 0.18in; display: flex; flex-direction: column; gap: 0.1in; border: 1px dashed #bbb; }
  @media print { .et { border: 0; } .no-print { display: none; } }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #000; padding-bottom: 0.08in; }
  .logo { font: 900 26px/1 Arial Black, Arial, sans-serif; letter-spacing: 2px; }
  .logo small { display: block; font: 700 7px Arial, sans-serif; letter-spacing: 2.5px; margin-top: 3px; }
  .num { text-align: right; font-size: 9px; }
  .num b { display: block; font-size: 15px; letter-spacing: 0.5px; }
  .de { font-size: 9px; line-height: 1.35; }
  .tit { font: 800 8px Arial, sans-serif; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 2px; }
  .para { border: 3px solid #000; border-radius: 6px; padding: 0.12in; }
  .para .nom { font: 900 19px/1.15 Arial, sans-serif; text-transform: uppercase; }
  .para .dir { font: 700 15px/1.3 Arial, sans-serif; margin-top: 4px; }
  .para .pais { font: 900 15px Arial, sans-serif; text-transform: uppercase; margin-top: 2px; }
  .para .tel { font-size: 11px; margin-top: 5px; }
  .info { display: flex; justify-content: space-between; font-size: 9px; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 4px 0; }
  .info b { font-size: 11px; }
  ul { list-style: none; font-size: 8.5px; line-height: 1.35; flex: 1; overflow: hidden; }
  .pie { text-align: center; font-size: 8px; border-top: 3px solid #000; padding-top: 4px; }
  .codigos { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .codigos small { display: block; font-size: 7px; text-align: center; margin-top: 1px; }
  .cb { flex: 1; } .cb svg { width: 100%; height: auto; display: block; }
  .qr { width: 0.95in; text-align: center; } .qr svg { width: 0.85in; height: 0.85in; display: block; margin: 0 auto; }
  .barra { padding: 10px; text-align: center; font-family: Arial, sans-serif; }
  .barra button { font: 700 14px Arial; padding: 8px 16px; cursor: pointer; }
</style></head><body>
<div class="et">
  <div class="top">
    <div class="logo">ZEVIX<small>PERFORMANCE WEAR</small></div>
    <div class="num">PEDIDO<b>${esc(p.numero || "")}</b>${new Date(p.fecha).toLocaleDateString("es-DO")}</div>
  </div>
  <div class="de"><div class="tit">De / From</div>
    <strong>ZEVIX Performance Wear</strong><br>${de.map(esc).join("<br>")}${tel ? `<br>Tel. ${esc(tel)}` : ""}${C.instagram ? ` · @${esc(C.instagram)}` : ""}</div>
  <div class="para"><div class="tit">Para / Ship to</div>
    <div class="nom">${esc(p.cliente.nombre)}</div>
    <div class="dir">${esc(d.linea1)}${d.linea2 ? `<br>${esc(d.linea2)}` : ""}<br>${esc(lineaCiudad)}</div>
    <div class="pais">${esc(PAISES[d.pais] || d.pais || "")}</div>
    ${p.cliente.telefono ? `<div class="tel">Tel. ${esc(p.cliente.telefono)}</div>` : ""}
  </div>
  <div class="info">
    <span>Contenido<br><b>${unidades} prenda${unidades === 1 ? "" : "s"}</b></span>
    <span>Sale desde<br><b>${esc(ALMACENES[p.almacen] || "—")}</b></span>
    <span>${p.rastreo ? `Rastreo ${esc(p.transportista || "")}<br><b>${esc(p.rastreo)}</b>` : `Envío<br><b>${p.envio ? "Pagado" : "Gratis"}</b>`}</span>
  </div>
  <ul>${(p.prendas || []).map((x) => `<li>☐ ${x.cantidad} × ${esc(x.nombre)}</li>`).join("")}</ul>
  <div class="codigos">
    <div class="cb">${window.ZEVIX_CODIGO128 ? window.ZEVIX_CODIGO128(p.numero || "", { alto: 46, modulo: 1.5 }) : ""}<small>Almacén: escanea este código</small></div>
    ${enlace ? `<div class="qr"><div id="qr"></div><small>Repartidor:<br>escanea al entregar</small></div>` : ""}
  </div>
  <div class="pie">Gracias por entrenar con ZEVIX · TRAIN. PUSH. EVOLVE.</div>
</div>
${enlace ? `<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
<script>try{var q=qrcode(0,"M");q.addData(${JSON.stringify(enlace)});q.make();document.getElementById("qr").innerHTML=q.createSvgTag({cellSize:2,margin:0,scalable:true});}catch(e){}</script>` : ""}
</body></html>`;
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-etiqueta]");
    if (!b) return;
    const p = pedidos.find((x) => (x.pagoId || x.numero) === b.dataset.etiqueta);
    if (!p) return;
    // Enlace del repartidor (QR) para la etiqueta
    let enlace = "";
    try { enlace = (await llamar("POST", { numero: p.numero }, "?enlace=1")).url; } catch (x) { /* sin QR */ }
    // Vista previa dentro del panel; se imprime solo al tocar "Imprimir"
    $("etiqueta-titulo").textContent = `Etiqueta · ${p.numero || ""}`;
    $("etiqueta-marco").srcdoc = etiquetaHTML(p, enlace);
    $("etiqueta-modal").showModal();
    ajustarVistaEtiqueta();
  });
  $("etiqueta-imprimir").addEventListener("click", () => {
    const w = $("etiqueta-marco").contentWindow;
    w.focus(); w.print();
  });
  // En pantallas estrechas la etiqueta (4 × 6 in) se encoge para verse completa
  function ajustarVistaEtiqueta() {
    const caja = $("etiqueta-vista"), marco = $("etiqueta-marco");
    const k = Math.min(1, caja.clientWidth / marco.offsetWidth);
    marco.style.transform = k < 1 ? `scale(${k})` : "";
    caja.style.height = `${marco.offsetHeight * k}px`;
  }
  window.addEventListener("resize", () => { if ($("etiqueta-modal").open) ajustarVistaEtiqueta(); });
  $("etiqueta-cerrar").addEventListener("click", () => $("etiqueta-modal").close());
  $("etiqueta-modal").addEventListener("click", (e) => { if (e.target === $("etiqueta-modal")) $("etiqueta-modal").close(); });

  // ---------- Pestañas (solo administrador: Ventas por lugar e Inventario) ----------
  let pestana = "pedidos";
  function verPestana(p) {
    pestana = p;
    document.querySelectorAll(".adm-tab").forEach((b) => b.classList.toggle("activo", b.dataset.tab === p));
    document.querySelectorAll("[id^='vista-']").forEach((v) => { v.hidden = v.id !== "vista-" + p; });
    const extra = (window.ZEVIX_ADMIN_PESTANAS || {})[p];
    if (extra) extra();
    if (p === "clientes") cargarClientes();
    if (p === "lugares") pintarLugares();
    if (p === "inventario") cargarInventario();
    if (p === "resenas") cargarResenas();
  }

  // ---------- Reseñas de clientes (solo administrador) ----------
  const ESTADO_RES = { p: "Pendiente", a: "Publicada", o: "Oculta" };
  let resenas = [];
  let filtroRes = "p";
  async function cargarResenas() {
    $("vista-resenas").innerHTML = '<p class="adm-vacio">Cargando reseñas…</p>';
    try { resenas = (await llamar("GET", null, "?resenas=1")).resenas || []; pintarResenas(); }
    catch (e) { $("vista-resenas").innerHTML = `<p class="adm-vacio">${esc(e.message)}</p>`; }
  }
  function pintarResenas() {
    const nombre = (id) => (PRODUCTOS.find((p) => p.id === id) || {}).nombre || id;
    const cuenta = (k) => resenas.filter((r) => r.estado === k).length;
    const lista = resenas.filter((r) => filtroRes === "todas" || r.estado === filtroRes);
    $("vista-resenas").innerHTML = `
      <p class="adm-nota">Solo pueden opinar clientes con un pedido real (número + correo). Las reseñas nuevas llegan como <strong>Pendiente</strong>:
        toca <strong>Publicar</strong> para que salgan en la prenda y al final de la portada, u <strong>Ocultar</strong> si no quieres mostrarla.</p>
      <div class="adm-res-filtros">
        ${[["p", "Pendientes"], ["a", "Publicadas"], ["o", "Ocultas"], ["todas", "Todas"]].map(([k, t]) =>
          `<button type="button" class="adm-zona-btn${filtroRes === k ? " activo" : ""}" data-res-filtro="${k}">${t} (${k === "todas" ? resenas.length : cuenta(k)})</button>`).join("")}
      </div>
      <div class="adm-lista">
        ${lista.length ? lista.map((r) => `
          <article class="adm-res${r.estado === "p" ? " pendiente" : ""}">
            <div class="adm-res-top"><span class="adm-res-est">${"★".repeat(r.estrellas)}${"☆".repeat(5 - r.estrellas)}</span>
              <strong>${esc(nombre(r.id))}</strong><span>${esc(r.nombre)}</span><span>Pedido ${esc(r.numero)}</span><span>${esc(r.fecha)}</span>
              <span class="adm-tag">${ESTADO_RES[r.estado] || r.estado}</span></div>
            <p>“${esc(r.texto)}”</p>
            <div class="adm-res-acc">
              ${r.estado !== "a" ? `<button type="button" class="button button-lime" data-res="${esc(r.pagoId)}" data-res-id="${esc(r.id)}" data-res-estado="a">Publicar</button>` : ""}
              ${r.estado !== "o" ? `<button type="button" class="button button-ghost" data-res="${esc(r.pagoId)}" data-res-id="${esc(r.id)}" data-res-estado="o">Ocultar</button>` : ""}
            </div>
          </article>`).join("") : '<p class="adm-vacio">No hay reseñas aquí todavía.</p>'}
      </div>`;
  }
  $("vista-resenas").addEventListener("click", async (e) => {
    const f = e.target.closest("[data-res-filtro]");
    if (f) { filtroRes = f.dataset.resFiltro; pintarResenas(); return; }
    const b = e.target.closest("[data-res]");
    if (!b) return;
    b.disabled = true;
    try {
      await llamar("POST", { pagoId: b.dataset.res, id: b.dataset.resId, estado: b.dataset.resEstado }, "?resenas=1");
      const r = resenas.find((x) => x.pagoId === b.dataset.res && x.id === b.dataset.resId);
      if (r) r.estado = b.dataset.resEstado;
      avisar(b.dataset.resEstado === "a" ? "Reseña publicada" : "Reseña oculta");
      pintarResenas();
    } catch (x) { avisar(x.message); b.disabled = false; }
  });
  // ---------- Clientes y soporte de cuentas (solo administrador) ----------
  let clientes = [], correoActivo = false, buscaCli = "", codigos = {}, usoCorreo = null;
  async function cargarClientes() {
    $("vista-clientes").innerHTML = '<p class="adm-vacio">Cargando clientes…</p>';
    try { const r = await llamar("GET", null, "?clientes=1"); clientes = r.clientes || []; correoActivo = r.correoActivo; usoCorreo = r.uso; pintarClientes(); }
    catch (e) { $("vista-clientes").innerHTML = `<p class="adm-vacio">${esc(e.message)}</p>`; }
  }
  let cliDesde = "", cliHasta = "", cliRapido = "todo";
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cli-rapido]");
    if (!b) return;
    cliRapido = b.dataset.cliRapido; [cliDesde, cliHasta] = rango(cliRapido); pintarClientes();
  });
  document.addEventListener("change", (e) => {
    if (e.target.id !== "cli-desde" && e.target.id !== "cli-hasta") return;
    cliDesde = $("cli-desde").value; cliHasta = $("cli-hasta").value; cliRapido = cliDesde || cliHasta ? "" : "todo";
    if (cliDesde && cliHasta && cliDesde > cliHasta) [cliDesde, cliHasta] = [cliHasta, cliDesde];
    pintarClientes();
  });
  function pintarClientes() {
    const q = buscaCli.toLowerCase();
    const lista = clientes.filter((c) => !q || [c.nombre, c.email, c.telefono].join(" ").toLowerCase().includes(q))
      .filter((c) => { if (!cliDesde && !cliHasta) return true; if (!c.creado) return false; const d = diaRD(c.creado); return (!cliDesde || d >= cliDesde) && (!cliHasta || d <= cliHasta); });
    const wa = (c) => {
      const tel = String(c.telefono || "").replace(/\D/g, "");
      return tel ? `https://wa.me/${tel.length === 10 ? "1" + tel : tel}?text=${encodeURIComponent(`Hola ${c.nombre.split(" ")[0]}, te escribimos de ZEVIX.`)}` : "";
    };
    $("vista-clientes").innerHTML = `
      ${correoActivo && usoCorreo ? `<p class="adm-nota">📬 Correos este mes: <b>${usoCorreo.mes}</b> de ${usoCorreo.limiteMes} · hoy: ${usoCorreo.dia} de 100.
        ${usoCorreo.mes >= usoCorreo.frenoMes ? " <b>Límite cerca: solo salen códigos, confirmaciones de compra e invitaciones.</b>" : ""}</p>` : ""}
      ${correoActivo ? `<p class="adm-nota">✅ Correos activos. <button class="button button-ghost" type="button" id="prueba-correo" style="width:auto;padding:8px 14px;font-size:.66rem">Enviarme correos de prueba</button></p>` : ""}
      ${correoActivo ? "" : `<div class="adm-aviso-correo">⚠️ Los correos automáticos aún <b>no están activados</b>. Mientras tanto usa <b>«Código por WhatsApp»</b>: te muestra un código y se lo dictas a la clienta.</div>`}
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:end;margin:0 0 12px">
        ${Object.entries({ todo: "Todo", hoy: "Hoy", semana: "Últimos 7 días", mes: "Este mes", pasado: "Mes pasado", anio: "Este año" }).map(([k, v]) => `<button type="button" class="adm-zona-btn${k === cliRapido ? " activo" : ""}" data-cli-rapido="${k}">${v}</button>`).join("")}
        <label style="display:grid;font-size:.75rem;color:var(--muted)">Desde<input type="date" id="cli-desde" value="${cliDesde}" style="padding:7px 10px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--text)"></label>
        <label style="display:grid;font-size:.75rem;color:var(--muted)">Hasta<input type="date" id="cli-hasta" value="${cliHasta}" style="padding:7px 10px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--text)"></label>
      </div>
      ${cliDesde || cliHasta ? `<p class="adm-nota">Cuentas creadas en esas fechas: <b>${lista.length}</b>.</p>` : ""}
      <p class="adm-nota">Cuentas creadas en la tienda: <b>${clientes.length}</b>. Si una clienta olvidó su contraseña, ella misma puede tocar <b>«¿Olvidaste tu contraseña?»</b> en Mi cuenta.
        Si no le llega el correo, aquí puedes ayudarla.</p>
      <input class="adm-buscar" id="cli-buscar" type="search" placeholder="Buscar por nombre, correo o teléfono" value="${esc(buscaCli)}">
      ${lista.length ? lista.map((c) => `
        <article class="adm-cli">
          <div><strong>${esc(c.nombre || "—")}</strong>${c.bloqueada ? ' <span class="adm-tag">Bloqueada</span>' : ""}
            <small>${esc(c.email)}</small><small>${esc(c.telefono || "")}</small></div>
          <div><small>Cuenta desde ${c.creado ? new Date(c.creado).toLocaleDateString("es-DO") : "—"}</small>
            <small>${c.pedidos} pedido${c.pedidos === 1 ? "" : "s"}</small>
            <small>${c.dir ? esc([c.dir.ciudad, c.dir.estado, c.dir.pais].filter(Boolean).join(", ")) : ""}</small></div>
          <div class="adm-cli-acc">
            ${correoActivo ? `<button class="button button-lime" data-sop="enviarCodigo" data-email="${esc(c.email)}">Enviar código al correo</button>` : ""}
            <button class="button button-ghost" data-sop="codigoManual" data-email="${esc(c.email)}">Código por WhatsApp</button>
            ${c.bloqueada || c.intentos ? `<button class="button button-ghost" data-sop="desbloquear" data-email="${esc(c.email)}">Desbloquear</button>` : ""}
            <button class="button button-ghost" data-sop="cerrarSesiones" data-email="${esc(c.email)}">Cerrar sus sesiones</button>
            ${wa(c) ? `<a class="button button-ghost" href="${wa(c)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          </div>
          ${codigos[c.email] ? `<div class="adm-cli-codigo">Código para <b>${esc(c.email)}</b>: <b>${esc(codigos[c.email])}</b> — válido 15 minutos.
            Dile que entre a <b>Mi cuenta → ¿Olvidaste tu contraseña? → Ya tengo un código</b>.</div>` : ""}
        </article>`).join("") : '<p class="adm-vacio">Todavía no hay cuentas.</p>'}`;
  }
  $("vista-clientes").addEventListener("input", (e) => {
    if (e.target.id !== "cli-buscar") return;
    buscaCli = e.target.value; const pos = e.target.selectionStart;
    pintarClientes(); const i = $("cli-buscar"); i.focus(); i.setSelectionRange(pos, pos);
  });
  $("vista-clientes").addEventListener("click", async (e) => {
    if (e.target.id === "prueba-correo") {
      e.target.disabled = true;
      try {
        const r = await llamar("POST", {}, "?prueba-correo=1");
        const ok = r.resultados.filter((x) => x.enviado).length;
        avisar(`${ok} de ${r.resultados.length} correos enviados a ${r.para}`);
      } catch (x) { avisar(x.message); }
      e.target.disabled = false;
      return;
    }
    const b = e.target.closest("[data-sop]");
    if (!b) return;
    if (b.dataset.sop === "cerrarSesiones" && !confirm("¿Cerrar la sesión de esta clienta en todos sus dispositivos?")) return;
    b.disabled = true;
    try {
      const r = await llamar("POST", { email: b.dataset.email, accion: b.dataset.sop }, "?clientes=1");
      if (r.codigo) codigos[b.dataset.email] = r.codigo;
      avisar(r.mensaje || "Listo");
      if (b.dataset.sop === "desbloquear") return cargarClientes();
      pintarClientes();
    } catch (x) { avisar(x.message); b.disabled = false; }
  });

  $("zonas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-zona]");
    if (!b || !esAdmin()) return;
    zonaVista = b.dataset.zona;
    pintarZonas(); pintar();
    if (pestana === "lugares") pintarLugares();
  });
  $("tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b && !b.hidden) verPestana(b.dataset.tab);
  });

  // ---------- Ventas por país y lugar ----------
  const NOMBRE_PAIS = Object.assign({}, ...(window.ZEVIX_ENVIOS || []).map((z) => z.paises));
  const ESTADOS_US = window.ZEVIX_ESTADOS_US || {};
  // Agrupa sin importar mayúsculas, acentos ni espacios ("santo domingo" = "Santo Domingo")
  const clave_ = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const bonito = (s) => String(s || "").trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase())
    .replace(/ (De|Del|La|Las|Los|Y) /g, (x) => x.toLowerCase());
  // Zonas de venta: cada demarcación con sus resultados (RD, Hazleton PA, Orlando FL; "Otros países" si aplica)
  const ZONAS = [
    { id: "rd", nombre: "República Dominicana", corto: "RD" },
    { id: "hazleton", nombre: "Hazleton, PA", corto: "PA" },
    { id: "orlando", nombre: "Orlando, FL", corto: "FL" },
    { id: "", nombre: "Otros países", corto: "Otros" },
  ];
  let periodo = "todo";
  const PERIODOS = { todo: "Todo", mes: "Este mes", d30: "Últimos 30 días", d7: "Últimos 7 días" };
  function enPeriodo(p) {
    const f = new Date(p.fecha), hoy = new Date();
    if (periodo === "mes") return f.getFullYear() === hoy.getFullYear() && f.getMonth() === hoy.getMonth();
    if (periodo === "d30") return hoy - f <= 30 * 864e5;
    if (periodo === "d7") return hoy - f <= 7 * 864e5;
    return true;
  }
  function pintarLugares() {
    if (!esAdmin()) return;
    const delPeriodo = visibles().filter(enPeriodo);
    const validos = delPeriodo.filter((p) => p.estado !== "cancelado");
    const totalTienda = validos.reduce((s, p) => s + p.total, 0);
    const orden = (o) => Object.entries(o).sort((a, b) => b[1].total - a[1].total);
    const zonas = ZONAS.map((z) => {
      const todos = delPeriodo.filter((p) => (ALMACENES[p.almacen] ? p.almacen : "") === z.id);
      const ok = todos.filter((p) => p.estado !== "cancelado");
      const total = ok.reduce((s, p) => s + p.total, 0);
      const cuenta = (...e) => todos.filter((p) => e.includes(p.estado)).length;
      const lugares = {}, prendas = {};
      ok.forEach((p) => {
        const lugarTxt = ESTADOS_US[p.estadoUS] || bonito(p.estadoUS) || "Sin provincia/estado";
        const l = (lugares[clave_(lugarTxt)] = lugares[clave_(lugarTxt)] || { nombre: lugarTxt, n: 0, total: 0, ciudades: {} });
        l.n++; l.total += p.total;
        const ciudadTxt = bonito(p.ciudad) || "—";
        const c = (l.ciudades[clave_(ciudadTxt)] = l.ciudades[clave_(ciudadTxt)] || { nombre: ciudadTxt, n: 0, total: 0 });
        c.n++; c.total += p.total;
        (p.prendas || []).forEach((x) => {
          const k = String(x.nombre || "");
          const q = (prendas[k] = prendas[k] || { nombre: k, n: 0, total: 0 });
          q.n += x.cantidad || 0; q.total += x.total || 0;
        });
      });
      const unidades = Object.values(prendas).reduce((s, q) => s + q.n, 0);
      return { ...z, n: ok.length, total, unidades, despachar: cuenta("pagado", "preparando"), camino: cuenta("enviado"),
        entregados: cuenta("entregado"), cancelados: cuenta("cancelado"), lugares, prendas };
    }).filter((z) => (zonaVista === "todas" ? z.id || z.n || z.cancelados : z.id === zonaVista));
    const pct = (x) => (totalTienda ? Math.round((x / totalTienda) * 100) : 0);
    $("vista-lugares").innerHTML = `
      <div class="adm-inv-barra">
        <span>Periodo:</span>
        ${Object.entries(PERIODOS).map(([k, v]) => `<button type="button" class="adm-tab${k === periodo ? " activo" : ""}" data-periodo="${k}">${v}</button>`).join("")}
      </div>
      <p class="adm-nota">${zonaVista === "todas" ? "Total de la tienda" : `Total ${esc(NOMBRE_ZONA[zonaVista])}`} (${PERIODOS[periodo].toLowerCase()}): <strong>${dinero(totalTienda)}</strong> en <strong>${validos.length}</strong> pedidos (sin cancelados).</p>
      <div class="adm-zonas">
        ${zonas.map((z) => `
        <div class="adm-zona">
          <span class="adm-zona-tag">${esc(z.corto)}</span>
          <h3>${esc(z.nombre)}</h3>
          <b>${dinero(z.total)}</b>
          <div class="adm-barra"><i style="width:${pct(z.total)}%"></i></div>
          <small>${pct(z.total)}% de las ventas</small>
          <dl>
            <dt>Pedidos</dt><dd>${z.n}</dd>
            <dt>Prendas vendidas</dt><dd>${z.unidades}</dd>
            <dt>Ticket promedio</dt><dd>${z.n ? dinero(z.total / z.n) : "—"}</dd>
            <dt>Por despachar</dt><dd>${z.despachar}</dd>
            <dt>En camino</dt><dd>${z.camino}</dd>
            <dt>Entregados</dt><dd>${z.entregados}</dd>
            <dt>Cancelados</dt><dd>${z.cancelados}</dd>
          </dl>
        </div>`).join("")}
      </div>
      ${zonas.filter((z) => z.n).map((z) => `
      <div class="adm-bloque"><h3>${esc(z.nombre)} <small>${z.n} pedidos · ${dinero(z.total)}</small></h3>
        <div class="adm-dos">
          <table class="adm-tabla"><tr><th>${z.id === "rd" ? "Provincia" : "Estado"} / ciudad</th><th class="num">Pedidos</th><th class="num">Ventas</th></tr>
          ${orden(z.lugares).map(([, l]) => `<tr><td><strong>${esc(l.nombre)}</strong></td><td class="num">${l.n}</td><td class="num">${dinero(l.total)}</td></tr>
            ${orden(l.ciudades).map(([, c]) => `<tr class="adm-sub"><td>${esc(c.nombre)}</td><td class="num">${c.n}</td><td class="num">${dinero(c.total)}</td></tr>`).join("")}`).join("")}
          </table>
          <table class="adm-tabla"><tr><th>Lo más vendido</th><th class="num">Unid.</th><th class="num">Ventas</th></tr>
          ${Object.values(z.prendas).sort((a, b) => b.n - a.n).slice(0, 10).map((q) => `<tr><td>${esc(q.nombre)}</td><td class="num">${q.n}</td><td class="num">${dinero(q.total)}</td></tr>`).join("")}
          </table>
        </div>
      </div>`).join("")}`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-periodo]");
    if (b) { periodo = b.dataset.periodo; pintarLugares(); }
  });

  // ---------- Inventario (modelo · color · talla) ----------
  const PRODUCTOS = (window.ZEVIX_PRODUCTOS || []).filter((p) => !p.oculto);
  const COLORES = window.ZEVIX_COLORES || {};
  let inv = null;
  let umbral = 3;
  async function cargarInventario() {
    $("vista-inventario").innerHTML = '<p class="adm-vacio">Cargando inventario…</p>';
    try { inv = await llamar("GET", null, "?inventario=1"); pintarInventario(); }
    catch (e) { $("vista-inventario").innerHTML = `<p class="adm-vacio">${esc(e.message)}</p>`; }
  }
  const celda = (id, c, t) => ((inv.productos[id] || {})[c] || {})[t];
  function pintarInventario() {
    if (inv.modo === "almacenes" && window.ZEVIX_INV_ALMACENES) return window.ZEVIX_INV_ALMACENES(inv);
    if (!esAdmin()) { $("vista-inventario").innerHTML = '<p class="adm-vacio">El inventario por almacén aún no está activado.</p>'; return; }
    const desde = inv.desde ? new Date(inv.desde).toLocaleString("es-DO") : "";
    $("vista-inventario").innerHTML = `
      <p class="adm-nota">Escribe cuántas unidades tienes <strong>ahora</strong> de cada talla y dale <strong>Guardar inventario</strong>.
        Desde ese momento, cada venta se descuenta sola. Cuando una talla llega a 0, en la tienda sale como <strong>Agotado</strong>.
        Si dejas un modelo vacío, se vende sin límite. ${desde ? `<br>Último conteo guardado: <strong>${esc(desde)}</strong>` : "<br>Todavía no has guardado ningún inventario."}</p>
      <div class="adm-inv-barra">
        <span>Marcar en naranja cuando queden</span><input type="number" min="0" id="inv-umbral" value="${umbral}" /><span>o menos</span>
        <button type="button" class="button button-ghost" id="inv-copiar">Copiar lista para el proveedor</button>
        <button type="button" class="button button-lime" id="inv-guardar">Guardar inventario</button>
      </div>
      <div class="adm-aviso-correo"><b>Nuevo: inventario por almacén.</b> Cada almacén (Orlando, Hazleton, RD) escanea lo que entra y lo que sale, y la web se actualiza sola.
        Al activarlo, cada prenda empieza en 0 en cada almacén hasta que la escaneen como <b>Entrada</b> (la tienda la mostrará agotada mientras tanto).
        <button type="button" class="button button-ghost" id="inv-activar-almacenes" style="width:auto;margin-left:8px">Activar inventario por almacén</button></div>
      <form class="adm-inv" id="inv-form">
      ${PRODUCTOS.map((p) => {
        const tiene = Boolean(inv.productos[p.id]);
        const total = tiene ? p.colores.reduce((s, c) => s + p.tallas.reduce((x, t) => x + ((celda(p.id, c, t) || {}).disponible || 0), 0), 0) : null;
        return `<div class="adm-bloque"><h3>${esc(p.id)} · ${esc(p.nombre)} <small>${tiene ? `${total} disponibles` : "Sin inventario (se vende sin límite)"}</small></h3>
          <table class="adm-tabla"><tr><th>Color</th>${p.tallas.map((t) => `<th class="num">${esc(t)}</th>`).join("")}</tr>
          ${p.colores.map((c) => `<tr><td><span class="color-punto" style="background:${COLORES[c].hex}"></span>${esc(COLORES[c].nombre)}</td>
            ${p.tallas.map((t) => {
              const x = celda(p.id, c, t);
              const clase = x ? (x.disponible <= 0 ? "cero" : x.disponible <= umbral ? "bajo" : "") : "";
              return `<td class="num ${clase}"><input type="number" min="0" inputmode="numeric" name="${p.id}|${c}|${t}" value="${x ? x.disponible : ""}" placeholder="—" aria-label="${esc(p.nombre)} ${esc(COLORES[c].nombre)} talla ${esc(t)}" />${x && x.vendido ? `<small>vendidas ${x.vendido}</small>` : ""}</td>`;
            }).join("")}</tr>`).join("")}
          </table></div>`;
      }).join("")}
      </form>`;
  }
  function leerFormulario() {
    const datos = {};
    const porProducto = {};
    document.querySelectorAll("#inv-form input").forEach((i) => {
      const [id, c, t] = i.name.split("|");
      (porProducto[id] = porProducto[id] || []).push({ c, t, v: i.value.trim() });
    });
    for (const [id, celdas] of Object.entries(porProducto)) {
      if (!celdas.some((x) => x.v !== "")) continue; // modelo vacío = sin límite
      datos[id] = {};
      celdas.forEach(({ c, t, v }) => { (datos[id][c] = datos[id][c] || {})[t] = Math.max(0, parseInt(v, 10) || 0); });
    }
    return datos;
  }
  document.addEventListener("click", async (e) => {
    if (e.target.closest("#inv-guardar")) {
      if (!confirm("¿Guardar estas cantidades como el inventario de AHORA? Desde este momento las ventas se descuentan de estos números.")) return;
      try { inv = await llamar("POST", { inventario: leerFormulario() }, "?inventario=1"); pintarInventario(); avisar("Inventario guardado"); }
      catch (x) { avisar(x.message); }
    }
    if (e.target.closest("#inv-copiar")) {
      const lineas = [];
      PRODUCTOS.forEach((p) => p.colores.forEach((c) => {
        const tallas = p.tallas.filter((t) => { const x = celda(p.id, c, t); return x && x.disponible <= umbral; })
          .map((t) => `${t}: quedan ${celda(p.id, c, t).disponible}`);
        if (tallas.length) lineas.push(`${p.id} ${p.nombre} — ${COLORES[c].nombre}: ${tallas.join(", ")}`);
      }));
      const texto = lineas.length ? `ZEVIX — por reponer (${umbral} o menos)\n` + lineas.join("\n") : "";
      if (!texto) return avisar("No hay nada por reponer");
      try { await navigator.clipboard.writeText(texto); avisar(`Lista copiada (${lineas.length} líneas)`); }
      catch (x) { avisar("No se pudo copiar"); }
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "inv-umbral") {
      // Solo cambia los colores de aviso, sin borrar lo que estás escribiendo
      umbral = Math.max(0, parseInt(e.target.value, 10) || 0);
      document.querySelectorAll("#inv-form input").forEach((i) => {
        const v = i.value.trim() === "" ? null : parseInt(i.value, 10);
        i.parentElement.classList.toggle("cero", v !== null && v <= 0);
        i.parentElement.classList.toggle("bajo", v !== null && v > 0 && v <= umbral);
      });
    }
  });

  window.ZEVIX_ADMIN = {
    llamar, avisar, esc, hora, ESTADOS, ALMACENES, sinSesion, guardarClave, entrar,
    get usuario() { return usuario; }, get pedidos() { return pedidos; }, esAdmin, recargar: () => cargar(),
    recargarInventario: () => cargarInventario(), etiquetaHTML: (p) => etiquetaHTML(p),
  };
  document.addEventListener("click", async (e) => {
    if (!e.target.closest("#inv-activar-almacenes")) return;
    if (!confirm("¿Activar el inventario por almacén?\n\nTodas las prendas empiezan en 0 en cada almacén y la tienda las mostrará AGOTADAS hasta que los almacenes las escaneen como Entrada.\n\nHazlo cuando los almacenes estén listos para escanear.")) return;
    try { inv = await llamar("POST", { modo: "almacenes" }, "?inventario=1"); pintarInventario(); avisar("Inventario por almacén activado"); }
    catch (x) { avisar(x.message); }
  });
  if (location.hash.startsWith("#crear=") && window.ZEVIX_CREAR_CLAVE) window.ZEVIX_CREAR_CLAVE(location.hash.slice(7));
  else if (clave) entrar();
})();
