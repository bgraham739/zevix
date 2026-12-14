// ZEVIX — panel: escáner (cámara, pistola o a mano), inventario por almacén, etiquetas de prendas, usuarios del panel,
// incidencias y enlace del repartidor. Usa las utilidades que expone admin.js en window.ZEVIX_ADMIN.
(function () {
  const A = () => window.ZEVIX_ADMIN;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const PRODUCTOS = window.ZEVIX_PRODUCTOS || [];
  const COLORES = window.ZEVIX_COLORES || {};
  const ALM = { orlando: "Orlando, FL", hazleton: "Hazleton, PA", rd: "República Dominicana" };
  const tallaCod = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[–—]/g, "-").replace(/\s+/g, "").toUpperCase();
  const skuDe = (id, c, t) => `${id}.${c}.${tallaCod(t)}`;
  const nombreSku = (sku) => {
    for (const p of PRODUCTOS) for (const c of p.colores || []) for (const t of p.tallas || []) if (skuDe(p.id, c, t) === sku) return `${p.nombre} · ${(COLORES[c] || {}).nombre || c} · ${t}`;
    return sku;
  };
  const INCIDENCIAS = { ausente: "Cliente ausente", direccion: "Dirección incorrecta", devuelto: "Paquete devuelto", extraviado: "Paquete extraviado", rechazado: "Entrega rechazada", otra: "Otra" };

  // ---------- Crear contraseña (enlace del correo) y olvidé ----------
  window.ZEVIX_CREAR_CLAVE = (token) => {
    $("login").hidden = true; $("crear-clave").hidden = false;
    $("crear-clave").onsubmit = async (e) => {
      e.preventDefault();
      const a = $("clave-nueva").value, b = $("clave-nueva2").value;
      $("crear-error").textContent = "";
      if (a.length < 8) return ($("crear-error").textContent = "Mínimo 8 caracteres.");
      if (a !== b) return ($("crear-error").textContent = "Las dos contraseñas no son iguales.");
      try {
        const j = await A().sinSesion("crear", { token, clave: a });
        history.replaceState(null, "", location.pathname);
        A().guardarClave(j.token); $("crear-clave").hidden = true; A().entrar();
        A().avisar("¡Listo! Tu contraseña quedó creada.");
      } catch (x) { $("crear-error").textContent = x.message; }
    };
  };
  document.addEventListener("click", async (e) => {
    if (e.target.id !== "adm-olvide") return;
    const correo = $("correo").value.trim() || prompt("Escribe el correo con el que entras al panel:");
    if (!correo) return;
    try { const j = await A().sinSesion("olvide", { email: correo }); $("login-error").textContent = j.mensaje; }
    catch (x) { $("login-error").textContent = x.message; }
  });

  // ---------- Escáner ----------
  let modo = "pedido", almacenSel = "", camara = null, ultimo = { c: "", t: 0 };
  const MODOS = {
    pedido: ["Pedido (siguiente etapa)", "Escanea el código del pedido (etiqueta). Pasa a la siguiente etapa: Recibido en almacén → Entregado al transportista → En ruta → Entregado."],
    entrada: ["Entrada de mercancía", "Escanea la etiqueta de cada prenda que llega. Se suma al inventario de tu almacén y la web la muestra disponible."],
    devolucion: ["Devolución", "Escanea la prenda devuelta en buen estado. Vuelve al inventario de tu almacén."],
    conteo: ["Conteo (ajuste)", "Escanea una prenda y escribe cuántas hay en total en tu almacén. Reemplaza el número anterior."],
  };
  function pintarEscaner() {
    const u = A().usuario, admin = A().esAdmin();
    if (!admin) almacenSel = u.rol;
    else if (!almacenSel) almacenSel = "rd";
    $("vista-escanear").innerHTML = `
      <div class="esc-modos">${Object.entries(MODOS).map(([k, [n]]) => `<button type="button" class="adm-zona-btn${k === modo ? " activo" : ""}" data-esc-modo="${k}">${n}</button>`).join("")}</div>
      <p class="adm-nota">${MODOS[modo][1]}</p>
      <form class="esc-caja" id="esc-form" autocomplete="off">
        <div class="esc-fila">
          ${admin ? `<label class="cart-field">Almacén<select id="esc-almacen">${Object.entries(ALM).map(([k, v]) => `<option value="${k}"${k === almacenSel ? " selected" : ""}>${v}</option>`).join("")}</select></label>`
            : `<p class="adm-nota" style="margin:0">Almacén: <b>${esc(ALM[almacenSel] || almacenSel)}</b></p>`}
          ${modo !== "pedido" ? `<label class="cart-field" style="max-width:130px">${modo === "conteo" ? "Hay en total" : "Cantidad"}<input type="number" id="esc-cant" min="${modo === "conteo" ? 0 : 1}" value="${modo === "conteo" ? 0 : 1}" inputmode="numeric"></label>` : ""}
        </div>
        ${modo === "pedido" ? `<div class="esc-fila">
          <label class="cart-field">Transportista <small>(al entregarlo)</small><input id="esc-transp" list="adm-transportistas" placeholder="USPS, UPS, courier…"></label>
          <label class="cart-field">Rastreo<input id="esc-rastreo" placeholder="Opcional"></label>
          <label class="cart-field">Recibió <small>(entrega final)</small><input id="esc-recibio" placeholder="Nombre de quien recibe"></label></div>` : ""}
        <div class="esc-fila">
          <label class="cart-field">Código<input id="esc-codigo" placeholder="${modo === "pedido" ? "ZX-…" : "M11.BEIGE.39-42"}" autofocus></label>
          <button class="button button-lime" type="submit" style="width:auto">Registrar</button>
          <button class="button button-ghost" type="button" id="esc-camara" style="width:auto">${camara ? "Apagar cámara" : "📷 Usar cámara"}</button>
        </div>
        <video class="esc-video" id="esc-video" playsinline muted ${camara ? "" : "hidden"}></video>
      </form>
      <ul class="esc-log" id="esc-log"></ul>
      <p class="adm-nota" style="margin-top:14px">Con pistola lectora (USB o Bluetooth): toca la casilla «Código» y dispara; registra solo.</p>`;
    if (camara) iniciarCamara();
    setTimeout(() => { const i = $("esc-codigo"); if (i) i.focus(); }, 50);
  }
  function anotar(ok, texto) {
    const li = document.createElement("li");
    li.className = ok ? "ok" : "mal";
    li.innerHTML = `${ok ? "✅" : "⚠️"} ${texto} <small style="float:right;color:var(--muted)">${new Date().toLocaleTimeString("es-DO")}</small>`;
    const log = $("esc-log"); if (log) log.prepend(li);
    try { navigator.vibrate && navigator.vibrate(ok ? 60 : [80, 60, 80]); } catch (e) { /* nada */ }
  }
  async function registrar(codigo) {
    codigo = String(codigo || "").trim();
    if (!codigo) return;
    // QR del repartidor → número del pedido
    const m = codigo.match(/[?&]n=([^&]+)/); if (m) codigo = decodeURIComponent(m[1]);
    codigo = codigo.toUpperCase();
    if (codigo === ultimo.c && Date.now() - ultimo.t < 3000) return; // mismo código leído dos veces seguidas
    ultimo = { c: codigo, t: Date.now() };
    const alm = A().esAdmin() ? (($("esc-almacen") || {}).value || almacenSel) : almacenSel;
    try {
      if (modo === "pedido") {
        const r = await A().llamar("POST", { numero: codigo, almacen: alm, transportista: ($("esc-transp") || {}).value, rastreo: ($("esc-rastreo") || {}).value, recibio: ($("esc-recibio") || {}).value }, "?escanear=1");
        anotar(true, r.repetido ? `<b>${esc(r.numero)}</b> ya estaba en «${esc(r.texto)}» (escaneo repetido)` : `<b>${esc(r.numero)}</b> → <b>${esc(r.texto)}</b> ${r.cliente ? "· " + esc(r.cliente) : ""}${r.correo ? " · correo enviado a la clienta" : ""}`);
        if (r.estado === "entregado" && $("esc-recibio")) $("esc-recibio").value = "";
      } else {
        const cant = ($("esc-cant") || {}).value;
        const r = await A().llamar("POST", { sku: codigo, almacen: alm, tipo: modo, cant }, "?prenda=1");
        anotar(true, `${esc(r.prenda)} · ${MODOS[modo][0]}${modo === "conteo" ? "" : ` +${esc(cant)}`} · quedan <b>${r.quedan}</b> en ${esc(ALM[r.almacen])}`);
      }
    } catch (x) { anotar(false, `${esc(codigo)}: ${esc(x.message)}`); }
  }
  document.addEventListener("submit", (e) => {
    if (e.target.id !== "esc-form") return;
    e.preventDefault();
    const i = $("esc-codigo"); registrar(i.value); i.value = ""; i.focus();
  });
  document.addEventListener("change", (e) => { if (e.target.id === "esc-almacen") almacenSel = e.target.value; });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-esc-modo]");
    if (b) { modo = b.dataset.escModo; pintarEscaner(); }
    if (e.target.id === "esc-camara") { camara ? apagarCamara() : (camara = {}); pintarEscaner(); }
  });
  // Cámara: BarcodeDetector (Chrome/Android) o ZXing (iPhone/Safari)
  async function iniciarCamara() {
    const v = $("esc-video");
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      camara = { flujo };
      v.srcObject = flujo; await v.play();
      if ("BarcodeDetector" in window) {
        const det = new window.BarcodeDetector({ formats: ["code_128", "qr_code"] });
        const ciclo = async () => {
          if (!camara || !camara.flujo) return;
          try { const r = await det.detect(v); if (r[0]) registrar(r[0].rawValue); } catch (x) { /* cuadro sin código */ }
          camara.timer = setTimeout(ciclo, 250);
        };
        ciclo();
      } else {
        await cargarZXing();
        const lector = new window.ZXing.BrowserMultiFormatReader();
        camara.lector = lector;
        lector.decodeFromVideoElementContinuously(v, (res) => { if (res) registrar(res.getText()); });
      }
    } catch (x) { anotar(false, "No se pudo abrir la cámara: " + esc(x.message) + ". Da permiso a la cámara o escribe el código."); camara = null; }
  }
  function apagarCamara() {
    if (camara) { clearTimeout(camara.timer); if (camara.lector) camara.lector.reset(); if (camara.flujo) camara.flujo.getTracks().forEach((t) => t.stop()); }
    camara = null;
  }
  function cargarZXing() {
    if (window.ZXing) return Promise.resolve();
    return new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";
      s.onload = ok; s.onerror = () => mal(new Error("no cargó el lector"));
      document.head.appendChild(s);
    });
  }

  // ---------- Incidencias y enlace del repartidor (tarjeta del pedido) ----------
  document.addEventListener("click", async (e) => {
    const inc = e.target.closest("[data-incidencia]");
    if (inc) {
      const lista = Object.entries(INCIDENCIAS).map(([k, v], i) => `${i + 1}. ${v}`).join("\n");
      const n = parseInt(prompt(`Incidencia del pedido ${inc.dataset.incidencia}:\n${lista}\n\nEscribe el número:`), 10);
      const tipo = Object.keys(INCIDENCIAS)[n - 1];
      if (!tipo) return;
      const nota = prompt("Detalle (opcional):") || "";
      try { await A().llamar("POST", { numero: inc.dataset.incidencia, tipo, nota }, "?incidencia=1"); A().avisar("Incidencia registrada · se avisó a la clienta"); A().recargar(); }
      catch (x) { A().avisar(x.message); }
    }
    const en = e.target.closest("[data-enlace-rep]");
    if (en) {
      try {
        const { url } = await A().llamar("POST", { numero: en.dataset.enlaceRep }, "?enlace=1");
        try { await navigator.clipboard.writeText(url); A().avisar("Enlace del repartidor copiado. Envíalo por WhatsApp."); }
        catch (x) { prompt("Copia este enlace y envíalo al repartidor:", url); }
      } catch (x) { A().avisar(x.message); }
    }
  });

  // ---------- Inventario por almacén ----------
  let invActual = null;
  window.ZEVIX_INV_ALMACENES = (inv) => {
    invActual = inv;
    const admin = A().esAdmin(), u = A().usuario;
    const alms = admin ? Object.keys(ALM) : [u.rol];
    const corto = { orlando: "FL", hazleton: "PA", rd: "RD" };
    $("vista-inventario").innerHTML = `
      <p class="adm-nota">Inventario por almacén: lo físico en cada almacén (lo que escanean) y lo <b>disponible</b> en la web
        (todos los almacenes menos lo ya vendido que aún no ha salido). Para sumar o ajustar, usa la pestaña <b>Escanear</b>.
        Te llega un correo cuando una prenda queda en 2 o menos.</p>
      <div class="adm-bloque"><h3>Etiquetas de prendas <small>para pegar en cada pieza o bolsa</small></h3>
        <div class="esc-fila">
          <label class="cart-field">Prenda<select id="et-prod">${PRODUCTOS.map((p) => `<option value="${p.id}">${esc(p.id)} · ${esc(p.nombre)}</option>`).join("")}</select></label>
          <label class="cart-field">Color<select id="et-color"></select></label>
          <label class="cart-field">Talla<select id="et-talla"><option value="*">Todas</option></select></label>
          <label class="cart-field" style="max-width:110px">Copias<input type="number" id="et-copias" min="1" max="200" value="1"></label>
          <button class="button button-lime" type="button" id="et-imprimir" style="width:auto">Imprimir etiquetas</button>
        </div></div>
      ${PRODUCTOS.map((p) => {
        const filas = (p.colores || []).map((c) => {
          const celdas = (p.tallas || []).map((t) => {
            const x = ((inv.productos[p.id] || {})[c] || {})[t] || { porAlmacen: {}, disponible: 0, vendido: 0 };
            const fis = alms.map((a) => `${admin ? corto[a] + " " : ""}${x.porAlmacen[a] || 0}`).join(" · ");
            const cls = x.disponible <= 0 ? "cero" : x.disponible <= 2 ? "bajo" : "";
            return `<td class="num ${cls}" title="${esc(x.sku || "")}"><b>${admin ? x.disponible : (x.porAlmacen[u.rol] || 0)}</b><br><small>${admin ? fis + (x.vendido ? ` · reserv. ${x.vendido}` : "") : "en tu almacén"}</small></td>`;
          }).join("");
          return `<tr><td><span class="color-punto" style="background:${(COLORES[c] || {}).hex}"></span>${esc((COLORES[c] || {}).nombre || c)}</td>${celdas}</tr>`;
        }).join("");
        return `<div class="adm-bloque"><h3>${esc(p.id)} · ${esc(p.nombre)}</h3><table class="adm-tabla"><tr><th>Color</th>${(p.tallas || []).map((t) => `<th class="num">${esc(t)}</th>`).join("")}</tr>${filas}</table></div>`;
      }).join("")}
      <div class="adm-bloque"><h3>Últimos movimientos</h3><div id="inv-movs"><p class="adm-nota">Cargando…</p></div></div>`;
    llenarEtiqueta();
    A().llamar("GET", null, "?movimientos=1").then((r) => {
      const TIPO = { entrada: "Entrada", devolucion: "Devolución", conteo: "Conteo", salida: "Salida", pedido: "Pedido" };
      $("inv-movs").innerHTML = r.movimientos.length ? `<table class="adm-tabla"><tr><th>Fecha</th><th>Prenda</th><th>Movimiento</th><th>Almacén</th><th class="num">Quedan</th><th>Quién</th></tr>
        ${r.movimientos.slice(0, 60).map((m) => `<tr><td>${A().hora(m.fecha)}</td><td>${esc(nombreSku(m.sku))}</td><td>${TIPO[m.tipo] || m.tipo} ${m.tipo === "conteo" ? "" : (m.tipo === "pedido" || m.tipo === "salida" ? "−" : "+") + m.cant}${m.nota ? ` · ${esc(m.nota)}` : ""}</td><td>${esc(ALM[m.almacen] || m.almacen)}</td><td class="num">${m.quedan}</td><td>${esc(m.por)}</td></tr>`).join("")}</table>`
        : '<p class="adm-nota">Todavía no hay movimientos. Empieza escaneando la mercancía como «Entrada».</p>';
    }).catch(() => {});
  };
  function llenarEtiqueta() {
    const p = PRODUCTOS.find((x) => x.id === ($("et-prod") || {}).value);
    if (!p) return;
    $("et-color").innerHTML = p.colores.map((c) => `<option value="${c}">${esc((COLORES[c] || {}).nombre || c)}</option>`).join("");
    $("et-talla").innerHTML = `<option value="*">Todas</option>` + p.tallas.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
  }
  document.addEventListener("change", (e) => { if (e.target.id === "et-prod") llenarEtiqueta(); });
  document.addEventListener("click", (e) => {
    if (e.target.id !== "et-imprimir") return;
    const p = PRODUCTOS.find((x) => x.id === $("et-prod").value), c = $("et-color").value, tSel = $("et-talla").value;
    const copias = Math.max(1, Math.min(200, parseInt($("et-copias").value, 10) || 1));
    const tallas = tSel === "*" ? p.tallas : [tSel];
    const etiquetas = [];
    tallas.forEach((t) => { for (let i = 0; i < copias; i++) etiquetas.push({ sku: skuDe(p.id, c, t), t }); });
    const w = window.open("", "_blank");
    if (!w) return A().avisar("Permite las ventanas emergentes para imprimir.");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Etiquetas ${esc(p.id)}</title><style>
      @page { size: 2in 1in; margin: 0; } * { box-sizing: border-box; margin: 0; } body { font-family: Arial, sans-serif; }
      .e { width: 2in; height: 1in; padding: .05in .08in; page-break-after: always; display: flex; flex-direction: column; justify-content: space-between; }
      .e b { font-size: 8px; letter-spacing: 1px; } .e span { font-size: 7.5px; } .e svg { width: 100%; height: .55in; }
      @media screen { body { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; } .e { border: 1px dashed #aaa; } }
    </style></head><body>${etiquetas.map((x) => `<div class="e"><b>ZEVIX · ${esc(p.nombre)}</b><span>${esc((COLORES[c] || {}).nombre || c)} · Talla ${esc(x.t)}</span>${window.ZEVIX_CODIGO128(x.sku, { alto: 40, modulo: 1 })}</div>`).join("")}
      <script>setTimeout(function(){window.print()},400)<\/script></body></html>`);
    w.document.close();
  });

  // ---------- Usuarios del panel (solo administradores) ----------
  async function pintarUsuarios() {
    $("vista-usuarios").innerHTML = '<p class="adm-vacio">Cargando usuarios…</p>';
    let r;
    try { r = await A().llamar("GET", null, "?usuarios=1"); }
    catch (x) { $("vista-usuarios").innerHTML = `<p class="adm-vacio">${esc(x.message)}</p>`; return; }
    $("vista-usuarios").innerHTML = `
      <p class="adm-nota">Cada persona entra con <b>su correo y su contraseña</b>. Al invitarla le llega un correo para crear su contraseña.
        Las zonas solo ven sus pedidos, su inventario y su escáner. Tu contraseña general de siempre sigue funcionando.</p>
      <form class="adm-bloque" id="usr-form"><h3>Invitar a alguien</h3><div class="esc-fila">
        <label class="cart-field">Correo<input type="email" id="usr-email" required></label>
        <label class="cart-field">Nombre<input id="usr-nombre" placeholder="Opcional"></label>
        <label class="cart-field">Acceso<select id="usr-rol">${Object.entries(r.roles).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}</select></label>
        <button class="button button-lime" type="submit" style="width:auto">Enviar invitación</button></div></form>
      ${r.usuarios.length ? r.usuarios.map((x) => `<article class="adm-cli">
        <div><strong>${esc(x.nombre || x.email)}</strong> ${x.activo ? '<span class="adm-tag">Activo</span>' : '<span class="adm-tag">Invitación pendiente</span>'}<small>${esc(x.email)}</small></div>
        <div><small>${esc(x.rolTexto)}</small></div>
        <div class="adm-cli-acc">
          <button class="button button-ghost" data-usr="reenviar" data-email="${esc(x.email)}">${x.activo ? "Enviar enlace de contraseña" : "Reenviar invitación"}</button>
          <button class="button button-ghost" data-usr="quitar" data-email="${esc(x.email)}">Quitar acceso</button></div></article>`).join("")
        : '<p class="adm-vacio">Todavía no hay usuarios con correo.</p>'}`;
  }
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "usr-form") return;
    e.preventDefault();
    try {
      const r = await A().llamar("POST", { accion: "invitar", email: $("usr-email").value, nombre: $("usr-nombre").value, rol: $("usr-rol").value }, "?usuarios=1");
      A().avisar(r.mensaje); pintarUsuarios();
    } catch (x) { A().avisar(x.message); }
  });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-usr]");
    if (!b) return;
    if (b.dataset.usr === "quitar" && !confirm(`¿Quitar el acceso al panel a ${b.dataset.email}?`)) return;
    b.disabled = true;
    try { const r = await A().llamar("POST", { accion: b.dataset.usr, email: b.dataset.email }, "?usuarios=1"); A().avisar(r.mensaje); pintarUsuarios(); }
    catch (x) { A().avisar(x.message); b.disabled = false; }
  });

  window.ZEVIX_ADMIN_PESTANAS = {
    escanear: pintarEscaner,
    usuarios: pintarUsuarios,
    pedidos: () => apagarCamara(),
  };
})();
