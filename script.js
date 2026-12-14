// ZEVIX — catálogo y "Mi selección"
(function () {
  const CONFIG = window.ZEVIX_CONFIG || {};
  const COLORES = window.ZEVIX_COLORES || {};
  const PRODUCTOS = window.ZEVIX_PRODUCTOS || [];
  const CLAVE = "zevix-seleccion";

  const t = window.ZEVIX_T || ((x) => x);
  const porId = Object.fromEntries(PRODUCTOS.map((p) => [p.id, p]));
  const dinero = (n) => `${CONFIG.moneda || "US$"} ${n.toFixed(2)}`;
  // Foto de la prenda en el color pedido (img/colores/ID_COLOR.jpg); la original si es el color de la foto
  const fotoDe = (p, color) => (!color || color === p.colorFoto ? p.foto : `img/colores/${p.id}_${color}.jpg`);
  // Vistas extra (lado, espalda…) de la misma prenda en el color elegido
  const vistaDe = (p, color, v) => (!v || v === "frente" ? fotoDe(p, color) : `img/vistas/${p.id}_${color || p.colorFoto}_${v}.jpg`);
  const NOMBRE_VISTA = { frente: "Frente", lado: "Lado", espalda: "Espalda" };
  const foto = (p, clase, color) =>
    p.foto
      ? `<img class="${clase}" src="${fotoDe(p, color)}" alt="${escapar(p.nombre)}${color ? " color " + COLORES[color].nombre : ""}" loading="lazy" />`
      : `<div class="${clase} sin-foto"><span>ZEVIX</span><small>Foto próximamente</small></div>`;
  const escapar = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Guardado de la selección (sobrevive al recargar) ----------
  function leer() {
    try {
      const datos = JSON.parse(localStorage.getItem(CLAVE) || "[]");
      return Array.isArray(datos) ? datos.filter((i) => porId[i.id]) : [];
    } catch (e) {
      return [];
    }
  }
  let esperaCarrito = null;
  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(seleccion));
    } catch (e) {
      /* sin almacenamiento: la selección dura mientras la página esté abierta */
    }
    // Con cuenta: la selección se guarda también en el servidor (correo de "dejaste esto en tu selección")
    clearTimeout(esperaCarrito);
    esperaCarrito = setTimeout(() => { if (typeof sincronizarCarrito === "function") sincronizarCarrito(); }, 2000);
  }
  let seleccion = leer();

  // ---------- Disponibilidad (inventario) ----------
  // AGOTADOS = { W01: { BLACK: ["XS", "M"] } } — lo manda el servidor según el inventario del panel.
  let AGOTADOS = {};
  const tallaAgotada = (p, c, t) => ((AGOTADOS[p.id] || {})[c] || []).includes(t);
  const colorAgotado = (p, c) => p.tallas.every((t) => tallaAgotada(p, c, t));
  const productoAgotado = (p) => p.colores.every((c) => colorAgotado(p, c));

  // ---------- Catálogo ----------
  const CATEGORIAS = window.ZEVIX_CATEGORIAS || {};
  const LINEAS = window.ZEVIX_LINEAS || [];
  const PALETA = window.ZEVIX_PALETA || {};
  const filtros = {
    women: { categoria: "", linea: "", color: "" },
    men: { categoria: "", linea: "", color: "" },
  };
  const nuevoPrimero = (a, b) => (b.vistas ? 1 : 0) - (a.vistas ? 1 : 0);
  const delGenero = (g) => PRODUCTOS.filter((p) => !p.oculto && (p.genero === g || p.genero === "unisex")).sort(nuevoPrimero);

  function tarjeta(p, genero) {
    const f = filtros[genero] || {};
    const color = f.color && p.colores.includes(f.color) ? f.color : p.colores[0];
    const swatches = p.colores
      .map(
        (c) => `<button type="button" class="swatch${c === color ? " active" : ""}${colorAgotado(p, c) ? " agotado" : ""}" data-color="${c}"
          style="--swatch:${COLORES[c].hex}" title="${COLORES[c].nombre}" aria-label="Color ${COLORES[c].nombre}"
          aria-pressed="${c === color}"></button>`
      )
      .join("");
    return `
      <article class="catalog-card shop-card" data-id="${p.id}" id="producto-${genero}-${p.id}">
        <div class="catalog-image shop-image" data-abrir-producto title="Ver ${escapar(p.nombre)}">
          ${foto(p, "prenda", color)}
          ${p.vistas ? `<div class="vistas" role="group" aria-label="Vistas">${["frente", ...p.vistas].map((v, i) =>
            `<button type="button" class="vista-dot${i ? "" : " activa"}" data-vista="${v}" aria-label="Ver ${NOMBRE_VISTA[v] || v}" aria-pressed="${!i}"></button>`).join("")}</div>` : ""}
        </div>
        <div class="catalog-body">
          <div class="catalog-topline">
            <button type="button" class="catalog-tag tag-link" data-set-linea="${p.linea}" data-genero="${genero === "nov" ? (p.genero === "unisex" ? "men" : p.genero) : genero}" title="Ver línea ${p.linea}">${p.linea}</button>
            ${CONFIG.ventasAbiertas === false ? `<span class="catalog-badge">${escapar(t("Disponible pronto"))}</span>` : productoAgotado(p) ? `<span class="catalog-badge badge-agotado">Agotado</span>` : p.etiqueta ? `<span class="catalog-badge">${p.etiqueta}</span>` : ""}
          </div>
          <h3><button type="button" class="card-nombre" data-abrir-producto>${escapar(p.nombre)}</button></h3>
          <p class="price">${dinero(p.precio)}</p>
          <div class="option-row">
            <span class="option-label">Color: <strong class="color-name">${COLORES[color].nombre}</strong> <em class="color-count">· ${p.colores.length} colores</em></span>
            <div class="swatches">${swatches}</div>
          </div>
          <button type="button" class="button button-lime add-btn" data-abrir-producto>Ver prenda</button>
        </div>
      </article>`;
  }

  function chip(texto, activo, attrs) {
    return `<button type="button" class="chip${activo ? " active" : ""}" aria-pressed="${activo}" ${attrs}>${texto}</button>`;
  }

  function pintarFiltros(genero) {
    const cont = document.querySelector(`[data-filters="${genero}"]`);
    if (!cont) return;
    const f = filtros[genero];
    const lista = delGenero(genero);
    const cats = Object.keys(CATEGORIAS).filter((c) => lista.some((p) => p.categoria === c));
    const lineas = LINEAS.filter((l) => lista.some((p) => p.linea === l));
    const colores = (PALETA[genero] || []).filter((c) => lista.some((p) => p.colores.includes(c)));
    const g = `data-genero="${genero}"`;
    cont.innerHTML = `
      <div class="filter-row" role="group" aria-label="Categoría">
        ${chip("Todo", !f.categoria, `data-set-categoria="" ${g}`)}
        ${cats.map((c) => chip(CATEGORIAS[c], f.categoria === c, `data-set-categoria="${c}" ${g}`)).join("")}
      </div>
      <div class="filter-row" role="group" aria-label="Línea">
        ${chip("Todas las líneas", !f.linea, `data-set-linea="" ${g}`)}
        ${lineas.map((l) => chip(l, f.linea === l, `data-set-linea="${l}" ${g}`)).join("")}
      </div>
      <div class="filter-row filter-colors" role="group" aria-label="Color">
        <span class="filter-label">Color</span>
        ${chip("Todos", !f.color, `data-set-color="" ${g}`)}
        ${colores
          .map(
            (c) => `<button type="button" class="swatch filter-swatch${f.color === c ? " active" : ""}" aria-pressed="${f.color === c}"
              style="--swatch:${COLORES[c].hex}" title="${COLORES[c].nombre}" aria-label="Filtrar por ${COLORES[c].nombre}"
              data-set-color="${c}" ${g}></button>`
          )
          .join("")}
        ${f.color ? `<span class="filter-label filter-current">${COLORES[f.color].nombre}</span>` : ""}
      </div>`;
  }

  function pintarNovedades() {
    const grid = document.querySelector("[data-novedades]");
    if (!grid) return;
    const lanz = (p) => (p.etiqueta === "Lanzamiento" ? 1 : 0);
    const lista = PRODUCTOS.filter((p) => !p.oculto)
      .sort((a, b) => nuevoPrimero(a, b) || lanz(b) - lanz(a))
      .slice(0, 4);
    grid.innerHTML = lista.map((p) => tarjeta(p, "nov")).join("");
  }

  function pintarCatalogo() {
    document.querySelectorAll("[data-catalog]").forEach((grid) => {
      const genero = grid.getAttribute("data-catalog");
      const f = filtros[genero];
      const lista = delGenero(genero).filter(
        (p) =>
          (!f.categoria || p.categoria === f.categoria) &&
          (!f.linea || p.linea === f.linea) &&
          (!f.color || p.colores.includes(f.color))
      );
      grid.innerHTML = lista.length
        ? lista.map((p) => tarjeta(p, genero)).join("")
        : `<div class="catalog-empty"><p>No hay prendas con esa combinación todavía.</p>
           <button type="button" class="button button-ghost" data-reset-filtros data-genero="${genero}">Ver todo</button></div>`;
      const cuenta = document.querySelector(`[data-count="${genero}"]`);
      if (cuenta) cuenta.textContent = `${lista.length} ${lista.length === 1 ? "prenda" : "prendas"}`;
      pintarFiltros(genero);
    });
  }

  function cambiarFiltro(generos, cambios) {
    generos.forEach((g) => Object.assign(filtros[g], cambios));
    pintarCatalogo();
  }

  function irA(selector) {
    const el = document.querySelector(selector);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function verProducto(id) {
    if (porId[id]) abrirProducto(id);
  }

  // ---------- Ficha de producto (vista rápida) ----------
  const ficha = { p: null, color: "", vista: "frente", talla: "" };
  const COMBINA = window.ZEVIX_COMBINA || {};
  function pintarFicha() {
    const { p, color, vista, talla } = ficha;
    const d = document.getElementById("producto-modal");
    const vistas = ["frente", ...(p.vistas || [])];
    d.querySelector(".pm-foto").innerHTML = `<img src="${vistaDe(p, color, vista)}" alt="${escapar(p.nombre)} color ${COLORES[color].nombre}" />`;
    d.querySelector(".pm-vistas").innerHTML = vistas.length > 1 ? vistas.map((v) =>
      `<button type="button" class="pm-vista${v === vista ? " activa" : ""}" data-pm-vista="${v}" aria-pressed="${v === vista}">
        <img src="${vistaDe(p, color, v)}" alt="" /><span>${NOMBRE_VISTA[v] || v}</span></button>`).join("") : "";
    d.querySelector(".pm-linea").textContent = `${p.linea} · ${CATEGORIAS[p.categoria] || ""}`;
    d.querySelector(".pm-nombre").textContent = p.nombre;
    d.querySelector(".pm-precio").textContent = dinero(p.precio);
    d.querySelector(".pm-desc").textContent = p.descripcion;
    d.querySelector(".pm-color").textContent = COLORES[color].nombre;
    d.querySelector(".pm-swatches").innerHTML = p.colores.map((c) =>
      `<button type="button" class="swatch${c === color ? " active" : ""}${colorAgotado(p, c) ? " agotado" : ""}" data-pm-color="${c}" style="--swatch:${COLORES[c].hex}"
        title="${COLORES[c].nombre}${colorAgotado(p, c) ? " · Agotado" : ""}" aria-label="Color ${COLORES[c].nombre}${colorAgotado(p, c) ? " (agotado)" : ""}" aria-pressed="${c === color}"></button>`).join("");
    d.querySelector(".pm-tallas").innerHTML = p.tallas.map((t) => {
      const sin = tallaAgotada(p, color, t);
      return `<button type="button" class="size${t === talla ? " active" : ""}${sin ? " agotada" : ""}" data-pm-talla="${escapar(t)}" aria-pressed="${t === talla}"${sin ? ` disabled title="Agotado"` : ""}>${escapar(t)}</button>`;
    }).join("");
    const btnAgregar = d.querySelector("#pm-agregar");
    const sinColor = colorAgotado(p, color);
    btnAgregar.disabled = sinColor || CONFIG.ventasAbiertas === false;
    btnAgregar.textContent = t(CONFIG.ventasAbiertas === false ? "Disponible pronto" : sinColor ? "Agotado" : "Agregar a mi selección");
    const f = p.ficha || {};
    d.querySelector(".pm-ficha").innerHTML = p.ficha ? `
      <dt>Tela</dt><dd>${escapar(f.tela)}</dd><dt>Ajuste</dt><dd>${escapar(f.fit)}</dd><dt>Beneficios</dt><dd>${escapar(f.detalles)}</dd>` : "";
    (p.vistas || []).forEach((v) => p.colores.forEach((c) => { if (c === color) new Image().src = vistaDe(p, c, v); }));
    // Complétalo con: piezas que combinan, en el mismo color si existe
    const sug = (COMBINA[p.id] || []).map((id) => porId[id]).filter((q) => q && !q.oculto);
    const caja = d.querySelector(".pm-combina");
    caja.hidden = !sug.length;
    d.querySelector(".pm-combina-lista").innerHTML = sug.map((q) => {
      const c = q.colores.includes(color) ? color : q.colores[0];
      return `<button type="button" class="pm-sug" data-pm-sug="${q.id}" data-pm-sug-color="${c}">
        <img src="${fotoDe(q, c)}" alt="" loading="lazy" />
        <span class="pm-sug-txt"><strong>${escapar(q.nombre)}</strong><small>${COLORES[c].nombre} · ${dinero(q.precio)}</small></span>
        <span class="pm-sug-ver">Ver →</span></button>`;
    }).join("");
    pintarResenasFicha();
  }

  // ---------- Reseñas (compras verificadas, aprobadas por ZEVIX) ----------
  let RESENAS = [];
  let resEstrellas = 0;
  let ultimoPedido = null; // número y correo que el cliente usó en "Mi pedido" (para no pedirlos dos veces)
  const estrellasTxt = (n) => "★".repeat(n) + "☆".repeat(5 - n);
  const promedio = (lista) => lista.length ? lista.reduce((a, r) => a + r.estrellas, 0) / lista.length : 0;
  const fechaCorta = (f) => { try { return new Date(f + "T12:00:00").toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "es-DO", { month: "short", year: "numeric" }); } catch (e) { return ""; } };
  function tarjetaResena(r, conPrenda) {
    const q = porId[r.id];
    return `<article class="resena">
      <div class="resena-top"><span class="resena-estrellas" aria-label="${r.estrellas} de 5 estrellas">${estrellasTxt(r.estrellas)}</span><span class="resena-fecha">${escapar(fechaCorta(r.fecha))}</span></div>
      <p class="resena-texto">“${escapar(r.texto)}”</p>
      <p class="resena-pie"><strong>${escapar(r.nombre)}</strong> · <span class="resena-ok">${t("Compra verificada")}</span></p>
      ${conPrenda && q ? `<button type="button" class="resena-prenda" data-ver-producto="${q.id}">${escapar(q.nombre)} →</button>` : ""}
    </article>`;
  }
  function pintarResenasFicha() {
    if (!ficha.p) return;
    const lista = RESENAS.filter((r) => r.id === ficha.p.id);
    const prom = document.getElementById("pm-res-prom");
    prom.textContent = lista.length ? `${estrellasTxt(Math.round(promedio(lista)))} ${promedio(lista).toFixed(1)} (${lista.length})` : "";
    document.getElementById("pm-res-lista").innerHTML = lista.length
      ? lista.slice(0, 6).map((r) => tarjetaResena(r, false)).join("")
      : `<p class="pm-res-vacio">${t("Aún no hay reseñas de esta prenda. ¿La compraste? Sé la primera persona en opinar.")}</p>`;
  }
  function pintarResenasPortada() {
    const sec = document.getElementById("resenas");
    if (!sec) return;
    const lista = RESENAS.filter((r) => porId[r.id] && !porId[r.id].oculto);
    sec.hidden = !lista.length;
    if (!lista.length) return;
    document.getElementById("resenas-prom").textContent = `${estrellasTxt(Math.round(promedio(lista)))} ${promedio(lista).toFixed(1)} · ${lista.length} ${t(lista.length === 1 ? "reseña" : "reseñas")}`;
    document.getElementById("resenas-grid").innerHTML = lista.slice(0, 12).map((r) => tarjetaResena(r, true)).join("");
  }
  async function cargarResenas() {
    try {
      const r = await fetch(`${apiBase()}resenas`);
      RESENAS = ((await r.json()) || {}).resenas || [];
    } catch (e) { RESENAS = []; }
    pintarResenasPortada();
    pintarResenasFicha();
  }
  function pintarEstrellas() {
    document.querySelectorAll("#pm-res-form [data-estrella]").forEach((b) => {
      const n = Number(b.dataset.estrella);
      b.classList.toggle("on", n <= resEstrellas);
      b.setAttribute("aria-pressed", String(n === resEstrellas));
    });
  }
  function abrirFormResena() {
    const f = document.getElementById("pm-res-form");
    f.hidden = false;
    document.getElementById("pm-res-abrir").hidden = true;
    document.getElementById("pm-res-msg").textContent = "";
    if (ultimoPedido) { if (!f.numero.value) f.numero.value = ultimoPedido.numero; if (!f.email.value) f.email.value = ultimoPedido.email; }
    pintarEstrellas();
    (f.numero.value ? f.texto : f.numero).focus();
  }
  function reiniciarFormResena() {
    const f = document.getElementById("pm-res-form");
    f.hidden = true; f.texto.value = "";
    resEstrellas = 0;
    document.getElementById("pm-res-abrir").hidden = false;
    document.getElementById("pm-res-msg").textContent = "";
  }
  async function enviarResena(e) {
    e.preventDefault();
    const f = e.target, msg = document.getElementById("pm-res-msg"), btn = document.getElementById("pm-res-enviar");
    msg.className = "pm-res-msg";
    const falta = !resEstrellas ? "Elige de 1 a 5 estrellas."
      : !f.numero.value.trim() || !f.email.value.trim() ? "Escribe tu número de pedido y tu correo."
      : f.texto.value.trim().length < 10 ? "Cuéntanos un poco más (mínimo 10 letras)." : "";
    if (falta) { msg.textContent = t(falta); msg.classList.add("error"); return; }
    btn.disabled = true; btn.textContent = t("Enviando…");
    try {
      const r = await fetch(`${apiBase()}resenas`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ficha.p.id, estrellas: resEstrellas, numero: f.numero.value, email: f.email.value, nombre: f.nombre.value, texto: f.texto.value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No pudimos enviar tu reseña.");
      ultimoPedido = { numero: f.numero.value.trim(), email: f.email.value.trim() };
      f.texto.value = ""; resEstrellas = 0; pintarEstrellas();
      msg.textContent = t("¡Gracias! Tu reseña se publicará cuando la revisemos.");
      msg.classList.add("ok");
    } catch (x) {
      msg.textContent = x.message.includes("fetch") ? t("No pudimos conectar. Intenta de nuevo.") : t(x.message);
      msg.classList.add("error");
    }
    btn.disabled = false; btn.textContent = t("Enviar reseña");
  }
  function urlFicha() {
    const u = new URL(location.href);
    if (ficha.p) { u.searchParams.set("p", ficha.p.id); u.searchParams.set("c", ficha.color); }
    else { u.searchParams.delete("p"); u.searchParams.delete("c"); }
    history.replaceState(null, "", u);
  }
  function abrirProducto(id, color) {
    const p = porId[id];
    if (!p) return;
    const anterior = ficha.p && ficha.p.id;
    ficha.p = p;
    ficha.color = color && p.colores.includes(color) ? color : p.colores[0];
    ficha.vista = "frente";
    ficha.talla = p.tallas.length === 1 && !tallaAgotada(p, ficha.color, p.tallas[0]) ? p.tallas[0] : "";
    document.getElementById("pm-msg").textContent = "";
    if (anterior !== id) reiniciarFormResena();
    pintarFicha();
    urlFicha();
    const d = document.getElementById("producto-modal");
    if (!d.open) d.showModal();
  }
  function cerrarProducto() {
    const d = document.getElementById("producto-modal");
    if (d.open) d.close();
    ficha.p = null;
    urlFicha();
  }
  function alHacerClicEnFicha(e) {
    const el = e.target;
    const d0 = e.currentTarget;
    const c = el.closest("[data-pm-color]");
    if (c) {
      ficha.color = c.dataset.pmColor;
      if (ficha.talla && tallaAgotada(ficha.p, ficha.color, ficha.talla)) ficha.talla = "";
      pintarFicha(); urlFicha(); return;
    }
    const sg = el.closest("[data-pm-sug]");
    if (sg) { abrirProducto(sg.dataset.pmSug, sg.dataset.pmSugColor); d0.scrollTop = 0; d0.querySelector(".pm-info").scrollTop = 0; return; }
    const v = el.closest("[data-pm-vista]");
    if (v) { ficha.vista = v.dataset.pmVista; pintarFicha(); return; }
    const tl = el.closest("[data-pm-talla]");
    if (tl) { ficha.talla = tl.dataset.pmTalla; document.getElementById("pm-msg").textContent = ""; pintarFicha(); return; }
    const msg = document.getElementById("pm-msg");
    if (el.closest("#pm-agregar")) {
      if (!ficha.talla) { msg.textContent = "Elige una talla primero."; msg.classList.add("error"); return; }
      agregar(ficha.p.id, ficha.color, ficha.talla);
      msg.classList.remove("error");
      msg.innerHTML = `✓ Agregado a tu selección · <button type="button" class="pm-ver-sel" data-pm-ver-seleccion>Ver mi selección</button>`;
      return;
    }
    if (el.closest("[data-pm-ver-seleccion]")) { cerrarProducto(); abrir(); return; }
    if (el.closest("#pm-compartir")) {
      const url = location.href;
      if (navigator.share) navigator.share({ title: `ZEVIX · ${ficha.p.nombre}`, url }).catch(() => {});
      else navigator.clipboard.writeText(url).then(() => avisar("Enlace copiado"), () => avisar(url));
      return;
    }
    if (el.closest("#pm-res-abrir")) { abrirFormResena(); return; }
    const es = el.closest("[data-estrella]");
    if (es) { resEstrellas = Number(es.dataset.estrella); pintarEstrellas(); return; }
    if (el.closest("[data-pm-tallas-guia]")) { document.getElementById("size-guide").showModal(); return; }
    if (el.closest("[data-pm-cerrar]") || el === e.currentTarget) cerrarProducto();
  }

  function alHacerClicEnNavegacion(e) {
    const linea = e.target.closest("[data-filtro-linea]");
    if (linea) {
      e.preventDefault();
      cambiarFiltro(["women", "men"], { linea: linea.dataset.filtroLinea, categoria: "", color: "" });
      irA("#women");
      return true;
    }
    const cat = e.target.closest("[data-filtro-categoria]");
    if (cat) {
      e.preventDefault();
      cambiarFiltro(["women", "men"], { categoria: cat.dataset.filtroCategoria, linea: "", color: "" });
      irA(cat.getAttribute("href") || "#women");
      return true;
    }
    const prod = e.target.closest("[data-ver-producto]");
    if (prod) {
      e.preventDefault();
      verProducto(prod.dataset.verProducto);
      return true;
    }
    const g = e.target.closest("[data-genero]");
    if (!g) return false;
    const genero = g.dataset.genero;
    if (g.matches("[data-set-categoria]")) cambiarFiltro([genero], { categoria: g.dataset.setCategoria });
    else if (g.matches("[data-set-linea]")) cambiarFiltro([genero], { linea: g.dataset.setLinea });
    else if (g.matches("[data-set-color]")) cambiarFiltro([genero], { color: g.dataset.setColor });
    else if (g.matches("[data-reset-filtros]")) cambiarFiltro([genero], { categoria: "", linea: "", color: "" });
    else return false;
    return true;
  }

  function alHacerClicEnCatalogo(e) {
    const card = e.target.closest(".shop-card");
    if (!card) return;
    const p = porId[card.dataset.id];
    const msg = card.querySelector(".card-msg");

    const sw = e.target.closest(".swatch");
    if (sw) {
      card.querySelectorAll(".swatch").forEach((b) => {
        b.classList.toggle("active", b === sw);
        b.setAttribute("aria-pressed", b === sw);
      });
      const c = sw.dataset.color;
      card.querySelector(".color-name").textContent = COLORES[c].nombre;
      card.querySelectorAll(".vista-dot").forEach((d, i) => { d.classList.toggle("activa", !i); d.setAttribute("aria-pressed", !i); });
      const img = card.querySelector("img.prenda");
      if (img) {
        img.classList.add("cambiando");
        const nueva = new Image();
        nueva.onload = nueva.onerror = () => {
          img.src = nueva.src;
          img.alt = `${p.nombre} color ${COLORES[c].nombre}`;
          img.classList.remove("cambiando");
        };
        nueva.src = fotoDe(p, c);
      }
      return;
    }

    const vd = e.target.closest(".vista-dot");
    if (vd) {
      card.querySelectorAll(".vista-dot").forEach((d) => { d.classList.toggle("activa", d === vd); d.setAttribute("aria-pressed", d === vd); });
      const c = card.querySelector(".swatch.active").dataset.color;
      const img = card.querySelector("img.prenda");
      if (img) img.src = vistaDe(p, c, vd.dataset.vista);
      return;
    }

    if (e.target.closest("[data-abrir-producto]")) {
      const c = card.querySelector(".swatch.active");
      abrirProducto(p.id, c && c.dataset.color);
      return;
    }

    const sz = e.target.closest(".size");
    if (sz) {
      card.querySelectorAll(".size").forEach((b) => {
        b.classList.toggle("active", b === sz);
        b.setAttribute("aria-pressed", b === sz);
      });
      msg.textContent = "";
      msg.classList.remove("error");
      return;
    }

    if (e.target.closest(".add-btn")) {
      const color = card.querySelector(".swatch.active").dataset.color;
      const tallaBtn = card.querySelector(".size.active");
      if (!tallaBtn) {
        msg.textContent = "Elige una talla primero.";
        msg.classList.add("error");
        return;
      }
      agregar(p.id, color, tallaBtn.dataset.size);
      msg.classList.remove("error");
      msg.textContent = "✓ Agregado a tu selección";
      setTimeout(() => (msg.textContent = ""), 2200);
    }
  }

  // ---------- Selección ----------
  function agregar(id, color, talla) {
    if (CONFIG.ventasAbiertas === false) { avisar(t("Disponible pronto. Aún no estamos vendiendo.")); return; }
    if (tallaAgotada(porId[id], color, talla)) { avisar("Esa talla está agotada"); return; }
    const existente = seleccion.find((i) => i.id === id && i.color === color && i.talla === talla);
    if (existente) existente.cantidad += 1;
    else seleccion.push({ id, color, talla, cantidad: 1 });
    guardar();
    pintarSeleccion();
    avisar("Prenda agregada a tu selección");
  }

  function total() {
    return seleccion.reduce((s, i) => s + porId[i.id].precio * i.cantidad, 0);
  }

  function pintarSeleccion() {
    const unidades = seleccion.reduce((s, i) => s + i.cantidad, 0);
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = unidades;
      el.hidden = unidades === 0;
    });

    const lista = document.getElementById("cart-items");
    const vacio = document.getElementById("cart-empty");
    const pie = document.getElementById("cart-footer");
    if (!lista) return;

    vacio.hidden = seleccion.length > 0;
    pie.hidden = seleccion.length === 0;
    lista.innerHTML = seleccion
      .map((i, n) => {
        const p = porId[i.id];
        return `
        <li class="cart-item">
          <span class="cart-color" style="--swatch:${COLORES[i.color].hex}"></span>${foto(p, "cart-thumb", i.color)}
          <div class="cart-info">
            <strong>${escapar(p.nombre)}</strong>
            <span>${COLORES[i.color].nombre} · Talla ${i.talla}</span>
            ${tallaAgotada(p, i.color, i.talla) ? `<span class="cart-agotado">Agotado · quítala para pagar</span>` : ""}
            <span class="cart-price">${dinero(p.precio * i.cantidad)}</span>
          </div>
          <div class="qty">
            <button type="button" data-qty="-1" data-index="${n}" aria-label="Quitar uno">−</button>
            <span>${i.cantidad}</span>
            <button type="button" data-qty="1" data-index="${n}" aria-label="Agregar uno">+</button>
          </div>
          <button type="button" class="cart-remove" data-remove="${n}" aria-label="Eliminar ${escapar(p.nombre)}">×</button>
        </li>`;
      })
      .join("");
    document.getElementById("cart-total").textContent = dinero(total());
    pintarResumenPago();
  }

  function alHacerClicEnSeleccion(e) {
    const q = e.target.closest("[data-qty]");
    if (q) {
      const item = seleccion[+q.dataset.index];
      item.cantidad += +q.dataset.qty;
      if (item.cantidad <= 0) seleccion.splice(+q.dataset.index, 1);
      guardar();
      pintarSeleccion();
      return;
    }
    const r = e.target.closest("[data-remove]");
    if (r) {
      seleccion.splice(+r.dataset.remove, 1);
      guardar();
      pintarSeleccion();
    }
  }

  // ---------- Pago con PayPal (cuenta PayPal o tarjeta de débito/crédito) ----------
  // La clienta NO llena un formulario en la tienda: nombre, correo y dirección los escribe una sola vez en PayPal.
  // El envío se recalcula en la ventana de PayPal según la dirección que elija.
  function pintarResumenPago() {
    const sub = document.getElementById("sum-sub");
    if (sub) sub.textContent = dinero(total());
    pintarAvisoCuenta();
  }

  async function pagarConTarjeta(e) {
    e.preventDefault();
    if (CONFIG.ventasAbiertas === false) { avisar(t("Disponible pronto. Aún no estamos vendiendo.")); return; }
    const err = document.getElementById("pago-error");
    const btn = document.getElementById("pago-btn");
    err.textContent = "";
    if (!seleccion.length) return;
    btn.disabled = true;
    btn.textContent = t("Conectando con el pago…");
    try {
      await abrirPago();
    } catch (x) {
      err.textContent = x.message || t("No pudimos conectar con el pago. Revisa tu internet e intenta de nuevo.");
    }
    btn.disabled = false;
    btn.textContent = t("Pagar");
  }

  // Ventana de pago: botones de PayPal (incluye "Tarjeta de débito o crédito")
  const urlPago = () => CONFIG.pagoEndpoint || "api/checkout";
  let configPago = null;
  async function leerConfigPago() {
    if (configPago) return configPago;
    const r = await fetch(urlPago()).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok || j.error || (!j.clientId && !j.simulacion)) throw new Error(t("El pago todavía no está activo. Intenta más tarde."));
    return (configPago = j);
  }
  let sdkCargado = null;
  function cargarPayPal(clientId) {
    if (window.paypal) return Promise.resolve();
    if (sdkCargado) return sdkCargado;
    return (sdkCargado = new Promise((ok, mal) => {
      const sc = document.createElement("script");
      const q = new URLSearchParams({ "client-id": clientId, currency: "USD", intent: "capture", components: "buttons",
        "enable-funding": "card", "disable-funding": "paylater,venmo", locale: window.ZEVIX_IDIOMA === "en" ? "en_US" : "es_US" });
      sc.src = `https://www.paypal.com/sdk/js?${q}`;
      sc.onload = ok;
      sc.onerror = () => { sdkCargado = null; mal(new Error(t("No se pudo cargar PayPal. Revisa tu internet e intenta de nuevo."))); };
      document.head.appendChild(sc);
    }));
  }
  async function llamarPago(cuerpo) {
    const r = await fetch(urlPago(), { method: "POST", headers: encabezados(), body: JSON.stringify(cuerpo) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || t("No pudimos iniciar el pago. Intenta de nuevo."));
    return j;
  }
  function cerrarPagoIntegrado() {
    const cont = document.getElementById("pago-botones");
    cont.innerHTML = "";
    const modal = document.getElementById("pago-modal");
    if (modal.open) modal.close();
  }
  function pagoCompletado(numero, pais) {
    try { sessionStorage.setItem("zevix-pais-pago", pais || ""); } catch (x) { /* nada */ }
    seleccion = [];
    guardar();
    pintarSeleccion();
    document.getElementById("pago-botones").hidden = true;
    document.getElementById("pago-modal-error").textContent = "";
    document.getElementById("pago-gracias").hidden = false;
    const num = document.getElementById("pago-numero");
    if (numero) {
      num.innerHTML = `${escapar(t("Tu número de pedido:"))} <strong>${escapar(numero)}</strong><br><small>${escapar(t("Guárdalo para consultar tu pedido en “Mi pedido”."))}</small>`;
      num.hidden = false;
    }
    const wa = document.getElementById("pago-whatsapp-rd");
    const enlaceWa = whatsappEntregaRD(numero);
    wa.hidden = !enlaceWa;
    if (enlaceWa) wa.href = enlaceWa;
  }

  async function abrirPago() {
    if (CONFIG.ventasAbiertas === false) { avisar(t("Disponible pronto. Aún no estamos vendiendo.")); return; }
    const cfg = await leerConfigPago();
    const modal = document.getElementById("pago-modal");
    const cont = document.getElementById("pago-botones");
    const errModal = document.getElementById("pago-modal-error");
    errModal.textContent = "";
    cont.hidden = false;
    cont.innerHTML = `<p class="pay-loading">${escapar(t("Cargando el pago seguro…"))}</p>`;
    document.getElementById("pago-gracias").hidden = true;
    document.getElementById("pago-numero").hidden = true;
    document.getElementById("pago-total-modal").textContent = `${dinero(total())} + ${t("envío")}`;
    modal.showModal();
    const pedido = { items: seleccion, idioma: window.ZEVIX_IDIOMA || "es" };

    if (cfg.simulacion) {
      // Solo en la computadora, sin claves de PayPal: simula el pago para probar la tienda
      cont.innerHTML = '<button type="button" class="button button-lime" id="pago-simulado">Pagar (simulación de prueba)</button>';
      document.getElementById("pago-simulado").addEventListener("click", async (ev) => {
        ev.target.disabled = true;
        try {
          const o = await llamarPago(pedido);
          const c = await llamarPago({ accion: "capturar", orden: o.id });
          pagoCompletado(c.numero, c.pais);
          refrescarCuenta();
        } catch (x) { errModal.textContent = x.message; ev.target.disabled = false; }
      });
      return;
    }

    await cargarPayPal(cfg.clientId);
    cont.innerHTML = "";
    await window.paypal.Buttons({
      style: { layout: "vertical", color: "black", shape: "pill", label: "pay", height: 48 },
      createOrder: async () => {
        errModal.textContent = "";
        const o = await llamarPago(pedido).catch((x) => { errModal.textContent = x.message; throw x; });
        return o.id;
      },
      // La clienta eligió o cambió su dirección en PayPal: recalculamos el envío
      onShippingAddressChange: async (data, actions) => {
        const r = await llamarPago({ accion: "envio", orden: data.orderID, direccion: data.shippingAddress }).catch(() => null);
        if (r && r.noEnviamos) return actions.reject(data.errors ? data.errors.COUNTRY_ERROR : undefined);
        if (r && r.total != null) document.getElementById("pago-total-modal").textContent = dinero(r.total);
      },
      onApprove: async (data, actions) => {
        try {
          const c = await llamarPago({ accion: "capturar", orden: data.orderID });
          if (c.reintentar) { errModal.textContent = c.error; return actions.restart(); }
          pagoCompletado(c.numero, c.pais);
          refrescarCuenta();
        } catch (x) { errModal.textContent = x.message; }
      },
      onCancel: () => { errModal.textContent = t("Pago cancelado. Tu selección sigue guardada."); },
      onError: () => { if (!errModal.textContent) errModal.textContent = t("No pudimos completar el pago. No se hizo ningún cobro. Intenta de nuevo."); },
    }).render("#pago-botones");
  }

  // RD: después de pagar, WhatsApp solo para coordinar la entrega (no para pagar ni confirmar disponibilidad)
  function whatsappEntregaRD(numero) {
    let pais = "";
    try { pais = sessionStorage.getItem("zevix-pais-pago") || ""; } catch (x) { /* nada */ }
    const tel = String(CONFIG.whatsapp || "").replace(/\D/g, "");
    if (pais !== "DO" || !tel) return "";
    const texto = encodeURIComponent(`Hola ZEVIX, ya pagué mi pedido${numero ? ` ${numero}` : ""}. Quiero coordinar la entrega.`);
    return `https://wa.me/${tel}?text=${texto}`;
  }

  // ---------- Mi cuenta (usuario y contraseña, historial y datos guardados) ----------
  const CLAVE_SESION = "zevix-sesion";
  const sesion = () => { try { return localStorage.getItem(CLAVE_SESION) || ""; } catch (x) { return ""; } };
  const ponerSesion = (tk) => { try { tk ? localStorage.setItem(CLAVE_SESION, tk) : localStorage.removeItem(CLAVE_SESION); } catch (x) { /* nada */ } };
  function encabezados() {
    const h = { "Content-Type": "application/json" };
    if (sesion()) h.Authorization = `Bearer ${sesion()}`;
    return h;
  }
  let cuentaActual = null;
  let modoCuenta = "entrar";
  let registroPendiente = "";
  function sincronizarCarrito() {
    if (!sesion()) return;
    fetch(apiBase() + "cuenta", { method: "POST", headers: encabezados(), keepalive: true,
      body: JSON.stringify({ accion: "carrito", items: seleccion.map((i) => ({ id: i.id, color: i.color, talla: i.talla, cantidad: i.cantidad })) }) }).catch(() => {});
  }
  function verVerificar(email) {
    registroPendiente = email || "";
    const f = document.getElementById("cuenta-form");
    document.getElementById("cuenta-verificar").hidden = !email;
    ["cuenta-campo-nombre", "cuenta-registro"].forEach((id) => { document.getElementById(id).hidden = Boolean(email) || modoCuenta !== "registrar"; });
    f.email.closest("label").hidden = Boolean(email);
    f.clave.closest("label").hidden = Boolean(email);
    document.querySelector(".cuenta-tabs").hidden = Boolean(email);
    document.getElementById("cuenta-btn").textContent = t(email ? "Confirmar y crear mi cuenta" : "Crear mi cuenta");
    if (email) { document.getElementById("cuenta-verificar-texto").textContent = `${t("Te enviamos un código de 6 números a")} ${email}. ${t("Escríbelo aquí para crear tu cuenta (revisa también spam).")}`; f.codigo.value = ""; f.codigo.focus(); }
  }
  async function llamarCuenta(cuerpo) {
    const r = await fetch(apiBase() + "cuenta", { method: "POST", headers: encabezados(), body: JSON.stringify(cuerpo) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && cuerpo.accion !== "entrar") { ponerSesion(""); cuentaActual = null; }
    if (!r.ok) throw new Error(j.error || t("No pudimos conectar. Intenta de nuevo."));
    return j;
  }
  function pintarAvisoCuenta() {
    const box = document.getElementById("pay-cuenta");
    if (box) box.innerHTML = cuentaActual
      ? `${escapar(t("Compras como"))} <strong>${escapar(cuentaActual.nombre || cuentaActual.email)}</strong> · ${escapar(t("PayPal ya tendrá tu correo y nombre."))}`
      : `<button type="button" class="link-btn" data-open-cuenta>${escapar(t("Inicia sesión o crea tu cuenta"))}</button> ${escapar(t("para guardar tus compras y tus datos (opcional)."))}`;
    document.querySelectorAll("[data-cuenta-nav]").forEach((a) => { a.textContent = cuentaActual && cuentaActual.nombre ? `${t("Hola")}, ${cuentaActual.nombre.split(" ")[0]}` : t("Mi cuenta"); a.classList.toggle("con-sesion", Boolean(cuentaActual)); });
  }
  // Campos de dirección (país, calle, ciudad, provincia/estado, ZIP) para crear la cuenta y para "Mis datos"
  function camposDireccion(caja) {
    caja.innerHTML = `
      <label class="cart-field">${escapar(t("País"))}<select name="pais" autocomplete="country">
        <option value="">${escapar(t("Elige el país"))}</option><option value="DO">${escapar(t("República Dominicana"))}</option>
        <option value="US">${escapar(t("Estados Unidos"))}</option><option value="PR">Puerto Rico</option></select></label>
      <label class="cart-field">${escapar(t("Dirección (calle, número, edificio)"))}<input name="linea1" type="text" autocomplete="address-line1" /></label>
      <label class="cart-field">${escapar(t("Apartamento, sector o referencia"))}<input name="linea2" type="text" autocomplete="address-line2" /></label>
      <div class="cart-row">
        <label class="cart-field">${escapar(t("Ciudad"))}<input name="ciudad" type="text" autocomplete="address-level2" /></label>
        <label class="cart-field">${escapar(t("Provincia / estado"))}<select name="provincia" autocomplete="address-level1"></select></label>
      </div>
      <label class="cart-field">${escapar(t("Código postal (ZIP)"))}<input name="postal" type="text" autocomplete="postal-code" /></label>`;
    const f = caja.closest("form");
    f.pais.addEventListener("change", () => opcionesProvincia(f));
    opcionesProvincia(f);
  }
  function opcionesProvincia(f, valor) {
    const pais = f.pais.value;
    const ops = pais === "DO" ? (window.ZEVIX_PROVINCIAS_DO || []).map((p) => [p, p])
      : pais === "US" ? Object.entries(window.ZEVIX_ESTADOS_US || {}).map(([c, n]) => [c, `${n} (${c})`])
      : pais === "PR" ? [["PR", "Puerto Rico"]] : [];
    const previo = valor != null ? valor : f.provincia.value;
    f.provincia.innerHTML = `<option value="">${escapar(t(pais === "US" ? "Elige el estado" : "Elige la provincia"))}</option>` +
      ops.map(([v, n]) => `<option value="${escapar(v)}">${escapar(n)}</option>`).join("");
    if (ops.some(([v]) => v === previo)) f.provincia.value = previo;
    if (pais === "PR") f.provincia.value = "PR";
  }
  function ponerDireccion(f, d) {
    d = d || {};
    f.pais.value = d.pais || "";
    opcionesProvincia(f, d.estado || "");
    for (const k of ["linea1", "linea2", "ciudad", "postal"]) f[k].value = d[k] || "";
  }
  // Lee y revisa la dirección; devuelve { dir } o { error, campo }
  function leerDireccion(f) {
    const v = (k) => f[k].value.trim();
    const pais = v("pais");
    if (!pais) return { error: t("Elige el país de envío."), campo: f.pais };
    if (!v("linea1")) return { error: t("Escribe tu dirección."), campo: f.linea1 };
    if (!v("ciudad")) return { error: t("Escribe la ciudad."), campo: f.ciudad };
    if (!v("provincia")) return { error: t(pais === "US" ? "Elige el estado de envío." : "Elige la provincia de envío."), campo: f.provincia };
    const usa = pais === "US" || pais === "PR";
    if (usa && !/^\d{5}(-\d{4})?$/.test(v("postal"))) return { error: t("Escribe el código postal (ZIP) de 5 dígitos."), campo: f.postal };
    if (usa && (!/\d/.test(v("linea1")) || v("linea1").length < 6)) return { error: t("Escribe la dirección exacta: número y calle."), campo: f.linea1 };
    return { dir: { pais, linea1: v("linea1"), linea2: v("linea2"), ciudad: v("ciudad"), estado: v("provincia"), postal: v("postal") } };
  }

  function cambiarModoCuenta(modo) {
    modoCuenta = modo;
    document.querySelectorAll("[data-cuenta-tab]").forEach((b) => b.classList.toggle("activa", b.dataset.cuentaTab === modo));
    const f = document.getElementById("cuenta-form");
    document.getElementById("cuenta-campo-nombre").hidden = modo !== "registrar";
    document.getElementById("cuenta-registro").hidden = modo !== "registrar";
    f.clave.autocomplete = modo === "registrar" ? "new-password" : "current-password";
    document.getElementById("cuenta-btn").textContent = t(modo === "registrar" ? "Crear mi cuenta" : "Entrar");
    document.getElementById("cuenta-error").textContent = "";
    document.getElementById("cuenta-link-olvide").hidden = modo === "registrar";
    verOlvide(false);
  }
  // ---------- Olvidé mi contraseña ----------
  let pasoOlvide = 1;
  function verOlvide(si, paso = 1) {
    const f = document.getElementById("cuenta-olvide");
    f.hidden = !si;
    document.getElementById("cuenta-form").hidden = si;
    document.querySelector("#cuenta-acceso .cuenta-tabs").hidden = si;
    if (!si) return;
    pasoOlvide = paso;
    const correoLogin = document.getElementById("cuenta-form").email.value;
    if (correoLogin && !f.email.value) f.email.value = correoLogin;
    document.getElementById("olvide-paso2").hidden = paso !== 2;
    document.getElementById("olvide-ya").hidden = paso === 2;
    document.getElementById("olvide-btn").textContent = t(paso === 2 ? "Cambiar mi contraseña" : "Enviarme el código");
    document.getElementById("olvide-texto").textContent = t(paso === 2
      ? "Escribe el código de 6 números que te enviamos y tu contraseña nueva."
      : "Escribe el correo de tu cuenta y te enviaremos un código de 6 números.");
    document.getElementById("olvide-error").textContent = "";
    (paso === 2 ? f.codigo : f.email).focus();
  }
  async function enviarOlvide(e) {
    e.preventDefault();
    const f = e.target, err = document.getElementById("olvide-error"), btn = document.getElementById("olvide-btn");
    err.textContent = "";
    if (!f.email.checkValidity() || !f.email.value.trim()) { f.email.focus(); err.textContent = t("Revisa el correo electrónico."); return; }
    if (pasoOlvide === 2) {
      if (!/^\d{6}$/.test(f.codigo.value.trim())) { f.codigo.focus(); err.textContent = t("Escribe el código de 6 números."); return; }
      if (f.claveNueva.value.length < 8) { f.claveNueva.focus(); err.textContent = t("La contraseña debe tener al menos 8 caracteres."); return; }
    }
    btn.disabled = true;
    try {
      if (pasoOlvide === 1) {
        await llamarCuenta({ accion: "olvide", email: f.email.value });
        verOlvide(true, 2);
        avisar(t("Te enviamos un código. Revisa tu correo (y spam)."));
      } else {
        const j = await llamarCuenta({ accion: "restablecer", email: f.email.value, codigo: f.codigo.value.trim(), claveNueva: f.claveNueva.value });
        ponerSesion(j.token); cuentaActual = j.cuenta; f.reset(); pintarAvisoCuenta();
        document.getElementById("cuenta-modal").close();
        verOlvide(false);
        avisar(t("Listo, tu contraseña cambió y ya entraste a tu cuenta."));
      }
    } catch (x) { err.textContent = x.message; }
    btn.disabled = false;
  }
  const NOMBRE_ESTADO = { pagado: "Pagado", preparando: "Preparando", enviado: "Enviado", en_ruta: "En ruta", entregado: "Entregado", cancelado: "Cancelado" };
  const EN_CURSO = ["pagado", "preparando", "enviado", "en_ruta"];
  const fechaPaso = (p, e) => (p.fechasPasos || {})[e] ? new Date(p.fechasPasos[e]).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "America/Santo_Domingo" }) : "";
  const pasosHTML = (p, tr) => {
    const actual = PASOS.indexOf(p.estadoCliente || p.estado);
    return `<ol class="pedido-pasos pasos-5">${PASOS.map((e, i) => `<li class="${i <= actual ? "hecho" : ""}${i === actual ? " actual" : ""}"><span></span>${escapar(tr(NOMBRE_PASO[e]))}${fechaPaso(p, e) ? `<small>${fechaPaso(p, e)}</small>` : ""}</li>`).join("")}</ol>
      ${p.incidencia ? `<p class="pedido-cancelado">${escapar(tr("Aviso de entrega:"))} ${escapar(p.incidencia)}. ${escapar(tr("Escríbenos para coordinar."))}</p>` : ""}`;
  };
  function verSeccionCuenta(sec) {
    document.querySelectorAll("[data-cuenta-seccion]").forEach((b) => b.classList.toggle("activa", b.dataset.cuentaSeccion === sec));
    document.querySelectorAll("#cuenta-panel [data-seccion]").forEach((d) => { d.hidden = d.dataset.seccion !== sec; });
  }
  // Un pedido con su estado (barra de pasos), rastreo, prendas, envío y "Volver a comprar"
  function tarjetaPedido(p, abierto) {
    pedidosFactura[p.numero] = p;
    p = { ...p, estado: p.estadoCliente || p.estado };
    const pasos = p.estado === "cancelado"
      ? `<p class="pedido-cancelado">${escapar(t("Este pedido fue cancelado. Escríbenos si tienes dudas."))}</p>`
      : pasosHTML(p, t);
    const enlace = enlaceRastreo(p.transportista, p.rastreo);
    const rastreo = p.rastreo
      ? `<div class="pedido-rastreo"><b>${escapar(t("Rastreo:"))}</b> ${escapar(p.transportista || "")} · <code>${escapar(p.rastreo)}</code>${enlace ? ` · <a href="${enlace}" target="_blank" rel="noopener">${escapar(t("Ver dónde va mi paquete →"))}</a>` : ""}</div>`
      : p.estado === "enviado" ? `<div class="pedido-rastreo">${escapar(t("Tu número de rastreo llegará pronto."))}</div>` : "";
    return `<details class="cuenta-pedido"${abierto ? " open" : ""}><summary><span><strong>${escapar(p.numero)}</strong> · ${escapar(new Date(p.fecha).toLocaleDateString())}</span>
      <span class="cuenta-estado estado-${escapar(p.estado)}">${escapar(t(NOMBRE_ESTADO[p.estado] || p.estado))}</span><span>${dinero(p.total)}</span></summary>
      ${pasos}${rastreo}
      <ul>${p.prendas.map((x) => `<li>${x.cantidad} × ${escapar(x.nombre)}</li>`).join("")}</ul>
      <small>${escapar(t("Envío"))}: ${p.envio ? dinero(p.envio) : t("Gratis")} · ${escapar(p.direccion)}</small>
      ${p.prueba ? `<small class="pedido-prueba">${escapar(t("Pedido de prueba (no se cobró dinero real)."))}</small>` : ""}
      <button type="button" class="link-btn" data-factura="${escapar(p.numero)}">${escapar(t("Ver factura"))}</button>
      ${p.items && p.items.length ? `<button type="button" class="link-btn" data-repetir="${escapar(p.numero)}">${escapar(t("Volver a comprar"))}</button>` : ""}
      ${bloqueCambio(p)}</details>`;
  }
  // ---------- Factura / recibo de compra (se abre lista para imprimir o guardar en PDF) ----------
  const pedidosFactura = {};
  function verFactura(numero) {
    const p = pedidosFactura[numero];
    if (!p) return;
    const fecha = new Date(p.fecha).toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santo_Domingo" });
    const subtotal = (p.prendas || []).reduce((s, x) => s + (x.total || 0), 0);
    const c = p.cliente || {};
    const fila = (a, b, cls = "") => `<tr class="${cls}"><td>${a}</td><td class="n">${b}</td></tr>`;
    const html = (`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Factura ${escapar(p.numero)} · ZEVIX</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;background:#f4f4f2}
  .hoja{max-width:720px;margin:24px auto;background:#fff;padding:36px 40px;border-radius:8px}
  .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #000;padding-bottom:14px}
  .logo{font:900 30px "Arial Black",Arial;letter-spacing:3px}.logo span{color:#8fb800}.logo small{display:block;font:700 9px Arial;letter-spacing:3px;margin-top:4px}
  .doc{text-align:right;font-size:13px}.doc b{display:block;font-size:20px;letter-spacing:1px}
  .dos{display:flex;gap:30px;margin:22px 0;font-size:13px;line-height:1.5}.dos div{flex:1}.dos h4{margin:0 0 4px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#666}
  table{width:100%;border-collapse:collapse;font-size:14px} th{text-align:left;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#666;border-bottom:1px solid #ddd;padding:8px 0}
  td{padding:9px 0;border-bottom:1px solid #eee}.n{text-align:right;white-space:nowrap}
  .tot td{border:0;padding:5px 0}.gran td{font-weight:800;font-size:17px;border-top:2px solid #000;padding-top:10px}
  .cb{margin-top:24px;text-align:center}.cb svg{max-width:260px;height:auto}
  .pie{margin-top:18px;font-size:11px;color:#777;line-height:1.5;text-align:center}
  .barra{text-align:center;margin:16px}.barra button{font:700 14px Arial;padding:11px 22px;border-radius:99px;border:0;background:#C6FF00;cursor:pointer}
  @media print{body{background:#fff}.hoja{margin:0;padding:10px;border-radius:0}.barra{display:none}}
</style></head><body>
<div class="hoja">
  <div class="top"><div class="logo">ZEVI<span>X</span><small>PERFORMANCE WEAR</small></div>
    <div class="doc">FACTURA DE COMPRA<b>${escapar(p.numero)}</b>${escapar(fecha)}</div></div>
  <div class="dos">
    <div><h4>Vendido por</h4><b>ZEVIX Performance Wear</b><br>Santo Domingo, República Dominicana<br>zevixglobal.com · Instagram @zevixpw${CONFIG.whatsapp ? `<br>WhatsApp +${escapar(CONFIG.whatsapp)}` : ""}</div>
    <div><h4>Cliente</h4><b>${escapar(c.nombre || "")}</b><br>${escapar(c.email || "")}${c.telefono ? `<br>${escapar(c.telefono)}` : ""}<br>${escapar(p.direccion || "")}</div>
  </div>
  <table><tr><th>Descripción</th><th class="n">Importe</th></tr>
    ${(p.prendas || []).map((x) => fila(`${x.cantidad} × ${escapar(x.nombre)}`, dinero(x.total || 0))).join("")}
  </table>
  <table style="margin-top:8px">
    ${fila("Subtotal", dinero(subtotal), "tot")}${fila("Envío", p.envio ? dinero(p.envio) : "Gratis", "tot")}${fila("Total pagado", dinero(p.total), "tot gran")}
  </table>
  <div class="dos" style="margin-bottom:0"><div><h4>Pago</h4>PayPal / tarjeta · ${p.prueba ? "PRUEBA (sin cobro real)" : "Pagado"}${p.transaccion ? `<br>Transacción: ${escapar(p.transaccion)}` : ""}</div>
    <div><h4>Moneda</h4>Dólares estadounidenses (US$)</div></div>
  <div class="cb" id="cb"></div>
  <div class="pie">Gracias por entrenar con ZEVIX · TRAIN. PUSH. EVOLVE.<br>Cambios y devoluciones: zevixglobal.com/politicas.html#cambios<br>Este documento es tu comprobante de compra; no es un comprobante fiscal (NCF).</div>
</div>
<script src="${location.origin}/codigo128.js"><\/script>
<script>try{document.getElementById("cb").innerHTML=ZEVIX_CODIGO128(${JSON.stringify(p.numero)},{alto:46,modulo:1.6})}catch(e){}<\/script>
</body></html>`);
    // Se muestra dentro de la tienda (funciona en el celular sin ventanas emergentes)
    let d = document.getElementById("factura-modal");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "factura-modal";
      d.className = "factura-modal";
      d.innerHTML = `<div class="factura-barra"><button type="button" class="button button-lime" data-factura-imprimir>${escapar(t("Imprimir o guardar en PDF"))}</button>
        <button type="button" class="button button-ghost" data-factura-cerrar>${escapar(t("Cerrar"))}</button></div><iframe title="Factura"></iframe>`;
      document.body.appendChild(d);
      d.addEventListener("click", (e) => {
        if (e.target.closest("[data-factura-cerrar]") || e.target === d) d.close();
        if (e.target.closest("[data-factura-imprimir]")) { const f = d.querySelector("iframe"); f.contentWindow.focus(); f.contentWindow.print(); }
      });
    }
    d.querySelector("iframe").srcdoc = html;
    d.showModal();
  }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-factura]"); if (b) verFactura(b.dataset.factura); });

  // Cambios y devoluciones: pedidos entregados hace 15 días o menos
  const MOTIVOS = { talla: "Cambio de talla", color: "Cambio de color", defecto: "Prenda con defecto", error: "Recibí algo distinto", devolucion: "Devolución (reembolso)", otro: "Otro motivo" };
  function bloqueCambio(p) {
    if (p.cambio && p.cambio.estado === "pendiente") return `<p class="cart-note cambio-ok">✓ ${escapar(t("Solicitud de cambio recibida. Te escribiremos pronto."))}</p>`;
    const ent = (p.fechasPasos || {}).entregado;
    if (p.estado !== "entregado" || !ent || Date.now() - new Date(ent).getTime() > 15 * 86400000) return "";
    const id = escapar(p.numero);
    return `<button type="button" class="link-btn" data-solicitar-cambio="${id}">${escapar(t("Solicitar cambio o devolución"))}</button>
      <form class="cambio-form" id="cambio-${id}" data-cambio="${id}" hidden>
        <p class="cart-note">${escapar(t("¿Qué prenda?"))}</p>
        ${p.prendas.map((x) => `<label class="cambio-check"><input type="checkbox" name="prenda" value="${escapar(`${x.cantidad} × ${x.nombre}`)}"> ${x.cantidad} × ${escapar(x.nombre)}</label>`).join("")}
        <label class="cart-field">${escapar(t("Motivo"))}<select name="motivo"><option value="">${escapar(t("Elige"))}</option>${Object.entries(MOTIVOS).map(([k, v]) => `<option value="${k}">${escapar(t(v))}</option>`).join("")}</select></label>
        <label class="cart-field">${escapar(t("¿Qué prefieres?"))}<select name="quiere"><option value="cambio">${escapar(t("Cambio por otra talla o color"))}</option><option value="reembolso">${escapar(t("Devolución del dinero"))}</option></select></label>
        <label class="cart-field">${escapar(t("Detalle (talla o color que quieres, o qué pasó)"))}<input name="detalle" maxlength="400"></label>
        <p class="card-msg error" data-cambio-error></p>
        <button type="submit" class="button button-lime cart-send">${escapar(t("Enviar solicitud"))}</button>
        <p class="cart-note"><a href="politicas.html#cambios" target="_blank" rel="noopener">${escapar(t("Ver la política de cambios"))}</a></p>
      </form>`;
  }
  document.addEventListener("submit", async (e) => {
    const f = e.target.closest("[data-cambio]");
    if (!f) return;
    e.preventDefault();
    const err = f.querySelector("[data-cambio-error]"), btn = f.querySelector("button[type=submit]");
    const prendas = [...f.querySelectorAll("input[name=prenda]:checked")].map((x) => x.value);
    err.textContent = "";
    if (!prendas.length) { err.textContent = t("Elige la prenda que quieres cambiar."); return; }
    if (!f.motivo.value) { err.textContent = t("Elige el motivo."); return; }
    btn.disabled = true;
    try {
      const j = await llamarCuenta({ accion: "cambio", numero: f.dataset.cambio, prendas, motivo: f.motivo.value, quiere: f.quiere.value, detalle: f.detalle.value });
      const boton = document.querySelector(`[data-solicitar-cambio="${f.dataset.cambio}"]`); if (boton) boton.remove();
      f.outerHTML = `<p class="cart-note cambio-ok">✓ ${escapar(t(j.mensaje))}</p>`;
      avisar(t("Solicitud enviada"));
    } catch (x) { err.textContent = x.message; btn.disabled = false; }
  });
  let pedidosCuenta = [];
  function pintarPanelCuenta(pedidos) {
    const c = cuentaActual;
    document.getElementById("cuenta-acceso").hidden = true;
    document.getElementById("cuenta-panel").hidden = false;
    document.getElementById("cuenta-hola").innerHTML = `${escapar(t("Hola"))}, <strong>${escapar(c.nombre || "")}</strong><br><small>${escapar(c.email)}</small>`;
    const f = document.getElementById("cuenta-datos");
    f.nombre.value = c.nombre || "";
    f.telefono.value = c.telefono || "";
    ponerDireccion(f, c.dir);
    if (!pedidos) return;
    pedidosCuenta = pedidos;
    const activos = pedidos.filter((p) => EN_CURSO.includes(p.estado));
    document.getElementById("cuenta-pedidos-activos").innerHTML = activos.length
      ? activos.map((p, i) => tarjetaPedido(p, i === 0)).join("")
      : `<p class="cart-note">${escapar(t(pedidos.length ? "No tienes pedidos en camino. Mira tus compras anteriores en Historial." : "Todavía no tienes compras con esta cuenta."))}</p>`;
    document.getElementById("cuenta-pedidos").innerHTML = pedidos.length
      ? pedidos.map((p) => tarjetaPedido(p, false)).join("")
      : `<p class="cart-note">${escapar(t("Todavía no tienes compras con esta cuenta."))}</p>`;
  }
  function repetirPedido(numero) {
    const p = pedidosCuenta.find((x) => x.numero === numero);
    if (!p) return;
    p.items.forEach((i) => seleccion.push({ id: i.id, color: i.color, talla: i.talla, cantidad: i.cant }));
    guardar(); pintarSeleccion();
    document.getElementById("cuenta-modal").close();
    abrir();
  }
  async function refrescarCuenta() {
    if (!sesion()) { cuentaActual = null; pintarAvisoCuenta(); return null; }
    try {
      const j = await llamarCuenta({ accion: "yo" });
      cuentaActual = j.cuenta;
      pintarAvisoCuenta();
      if (document.getElementById("cuenta-modal").open) pintarPanelCuenta(j.pedidos);
      return j;
    } catch (x) { pintarAvisoCuenta(); return null; }
  }
  async function abrirCuenta() {
    const modal = document.getElementById("cuenta-modal");
    if (!modal.open) modal.showModal();
    if (sesion()) {
      const j = await refrescarCuenta();
      if (j) { verSeccionCuenta("pedidos"); return pintarPanelCuenta(j.pedidos); }
    }
    document.getElementById("cuenta-acceso").hidden = false;
    document.getElementById("cuenta-panel").hidden = true;
    cambiarModoCuenta(modoCuenta);
  }
  async function enviarCuenta(e) {
    e.preventDefault();
    const f = e.target, err = document.getElementById("cuenta-error"), btn = document.getElementById("cuenta-btn");
    err.textContent = "";
    if (registroPendiente) {
      const codigo = f.codigo.value.replace(/\D/g, "");
      if (codigo.length !== 6) { f.codigo.focus(); err.textContent = t("Escribe el código de 6 números."); return; }
      btn.disabled = true;
      try {
        const j = await llamarCuenta({ accion: "registrar", email: registroPendiente, codigo });
        ponerSesion(j.token); cuentaActual = j.cuenta; verVerificar(""); f.reset(); pintarAvisoCuenta(); sincronizarCarrito();
        document.getElementById("cuenta-modal").close();
        avisar(`${t("¡Listo! Tu cuenta está creada")}, ${(cuentaActual.nombre || "").split(" ")[0]}`);
      } catch (x) { err.textContent = x.message; }
      btn.disabled = false;
      return;
    }
    if (modoCuenta === "registrar" && !f.nombre.value.trim()) { f.nombre.focus(); err.textContent = t("Escribe tu nombre."); return; }
    if (!f.email.checkValidity() || !f.email.value.trim()) { f.email.focus(); err.textContent = t("Revisa el correo electrónico."); return; }
    if (f.clave.value.length < 8) { f.clave.focus(); err.textContent = t("La contraseña debe tener al menos 8 caracteres."); return; }
    let dir = null;
    if (modoCuenta === "registrar") {
      if (!f.telefono.value.trim()) { f.telefono.focus(); err.textContent = t("Escribe tu teléfono / WhatsApp."); return; }
      const r = leerDireccion(f);
      if (r.error) { r.campo.focus(); err.textContent = r.error; return; }
      dir = r.dir;
    }
    btn.disabled = true;
    try {
      const j = await llamarCuenta({ accion: modoCuenta, nombre: f.nombre.value, email: f.email.value, clave: f.clave.value,
        ...(dir ? { telefono: f.telefono.value, dir } : {}) });
      if (j.verificar) { btn.disabled = false; verVerificar(j.email); return; }
      ponerSesion(j.token); sincronizarCarrito();
      cuentaActual = j.cuenta;
      f.reset();
      pintarAvisoCuenta();
      // Al entrar vuelve a la tienda; la cuenta queda en "Mi cuenta"
      document.getElementById("cuenta-modal").close();
      avisar(`${t("Hola")}, ${(cuentaActual.nombre || "").split(" ")[0] || cuentaActual.email} · ${t("ya puedes seguir comprando")}`);
    } catch (x) { err.textContent = x.message; }
    btn.disabled = false;
  }
  async function guardarDatosCuenta(e) {
    e.preventDefault();
    const f = e.target, msg = document.getElementById("cuenta-datos-msg");
    msg.textContent = "";
    const r = leerDireccion(f);
    if (r.error) { r.campo.focus(); msg.textContent = r.error; return; }
    try {
      const j = await llamarCuenta({ accion: "guardar", nombre: f.nombre.value, telefono: f.telefono.value, dir: r.dir });
      cuentaActual = j.cuenta;
      pintarAvisoCuenta();
      msg.textContent = t("Datos guardados.");
    } catch (x) { msg.textContent = x.message; }
  }
  async function cambiarClave(e) {
    e.preventDefault();
    const f = e.target, msg = document.getElementById("cuenta-clave-msg");
    msg.textContent = "";
    if (!f.actual.value) { f.actual.focus(); msg.textContent = t("Escribe tu contraseña actual."); return; }
    if (f.nueva.value.length < 8) { f.nueva.focus(); msg.textContent = t("La contraseña debe tener al menos 8 caracteres."); return; }
    if (f.nueva.value !== f.repite.value) { f.repite.focus(); msg.textContent = t("Las contraseñas nuevas no coinciden."); return; }
    try {
      await llamarCuenta({ accion: "guardar", claveActual: f.actual.value, claveNueva: f.nueva.value });
      f.reset();
      msg.textContent = t("Contraseña cambiada.");
    } catch (x) { msg.textContent = x.message; }
  }
  function iniciarCuenta() {
    iniciarBuscar();
    document.querySelectorAll("[data-campos-dir]").forEach(camposDireccion);
    document.getElementById("cuenta-form").addEventListener("submit", enviarCuenta);
    document.getElementById("cuenta-olvide").addEventListener("submit", enviarOlvide);
    const wa = String(CONFIG.whatsapp || "").replace(/\D/g, "");
    document.querySelectorAll("[data-wa-soporte]").forEach((a) => {
      if (wa) a.href = `https://wa.me/${wa}?text=${encodeURIComponent("Hola ZEVIX, olvidé la contraseña de mi cuenta y necesito ayuda.")}`;
      else a.removeAttribute("target");
    });
    document.getElementById("cuenta-datos").addEventListener("submit", guardarDatosCuenta);
    document.getElementById("cuenta-clave").addEventListener("submit", cambiarClave);
    document.getElementById("cuenta-salir").addEventListener("click", async () => {
      await llamarCuenta({ accion: "salir" }).catch(() => {});
      ponerSesion(""); cuentaActual = null; pintarAvisoCuenta();
      document.getElementById("cuenta-modal").close();
    });
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-open-cuenta]")) { e.preventDefault(); abrirCuenta(); }
      if (e.target.closest("[data-close-cuenta]")) document.getElementById("cuenta-modal").close();
      const tab = e.target.closest("[data-cuenta-tab]");
      if (tab) cambiarModoCuenta(tab.dataset.cuentaTab);
      if (e.target.closest("[data-olvide]")) verOlvide(true, 1);
      if (e.target.closest("[data-olvide-paso]")) verOlvide(true, 2);
      if (e.target.closest("[data-olvide-volver]")) verOlvide(false);
      if (e.target.closest("[data-verificar-volver]")) verVerificar("");
      const sc = e.target.closest("[data-solicitar-cambio]");
      if (sc) { const box = document.getElementById("cambio-" + sc.dataset.solicitarCambio); if (box) box.hidden = !box.hidden; }
      const sec = e.target.closest("[data-cuenta-seccion]");
      if (sec) verSeccionCuenta(sec.dataset.cuentaSeccion);
      const rep = e.target.closest("[data-repetir]");
      if (rep) repetirPedido(rep.dataset.repetir);
    });
    if (location.hash === "#mi-cuenta") abrirCuenta();
    refrescarCuenta();
  }

  // ---------- Buscar prendas ----------
  const sinAcento = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const SINONIMOS = { medias: "socks calcetines", calcetines: "socks medias", gorra: "cap", sudadera: "hoodie", camiseta: "tee top", pantalon: "jogger pants" };
  function textoBusqueda(p) {
    const cats = window.ZEVIX_CATEGORIAS || {};
    return sinAcento([p.nombre, t(p.nombre), p.descripcion, t(p.descripcion || ""), p.linea, cats[p.categoria], t(cats[p.categoria] || ""), p.categoria,
      p.genero === "women" ? "mujer mujeres dama women" : "hombre hombres caballero men",
      ...p.colores.map((c) => `${COLORES[c].nombre} ${t(COLORES[c].nombre)} ${c.replace("_", " ")}`)].join(" "));
  }
  function buscar(q) {
    const palabras = sinAcento(q).split(/\s+/).filter(Boolean).map((w) => [w, ...(SINONIMOS[w] || "").split(" ").filter(Boolean)]);
    const res = document.getElementById("buscar-res"), cuantos = document.getElementById("buscar-cuantos");
    if (!palabras.length) { res.innerHTML = ""; cuantos.textContent = t("Escribe el nombre, tipo o color de la prenda."); return; }
    const lista = PRODUCTOS.filter((p) => { const tx = textoBusqueda(p); return palabras.every((opc) => opc.some((w) => tx.includes(w))); });
    cuantos.textContent = lista.length ? `${lista.length} ${t(lista.length === 1 ? "prenda" : "prendas")}` : t("No encontramos prendas con esa búsqueda. Prueba otra palabra.");
    res.innerHTML = lista.map((p) => {
      // si buscó un color, abre la prenda en ese color
      const color = p.colores.find((c) => palabras.some((opc) => opc.some((w) => sinAcento(`${COLORES[c].nombre} ${t(COLORES[c].nombre)}`).includes(w)))) || "";
      return `<button type="button" class="buscar-item" data-buscar-id="${p.id}" data-buscar-color="${color}">
        ${foto(p, "", color)}<strong>${escapar(t(p.nombre))}</strong><span>${dinero(p.precio)}</span></button>`;
    }).join("");
  }
  function iniciarBuscar() {
    const d = document.getElementById("buscar-modal"), inp = document.getElementById("buscar-input");
    if (!d) return;
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-open-buscar]")) { d.showModal(); inp.select(); buscar(inp.value); }
      if (e.target.closest("[data-close-buscar]") || e.target === d) d.close();
      const it = e.target.closest("[data-buscar-id]");
      if (it) { d.close(); abrirProducto(it.dataset.buscarId, it.dataset.buscarColor || undefined); }
    });
    inp.addEventListener("input", () => buscar(inp.value));
  }

  // ---------- Mi pedido ----------
  const apiBase = () => (CONFIG.pagoEndpoint || "api/checkout").replace(/checkout$/, "");
  const PASOS = ["pagado", "preparando", "enviado", "en_ruta", "entregado"];
  const NOMBRE_PASO = { pagado: "Pagado", preparando: "Preparando", enviado: "Enviado", en_ruta: "En ruta", entregado: "Entregado" };

  // Enlace a la página de rastreo de cada transportista
  function enlaceRastreo(transportista, numero) {
    const n = encodeURIComponent(String(numero || "").trim());
    if (!n) return "";
    const t = String(transportista || "").toLowerCase();
    if (t.includes("usps")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`;
    if (t.includes("ups")) return `https://www.ups.com/track?tracknum=${n}`;
    if (t.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
    if (t.includes("dhl")) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${n}`;
    return "";
  }

  function pintarPedido(p) {
    pedidosFactura[p.numero] = p;
    p = { ...p, estado: p.estadoCliente || p.estado };
    const linea = p.estado === "cancelado"
      ? `<p class="pedido-cancelado">Este pedido fue cancelado. Escríbenos si tienes dudas.</p>`
      : pasosHTML(p, (x) => x);
    const enlace = enlaceRastreo(p.transportista, p.rastreo);
    const rastreo = p.rastreo
      ? `<div class="pedido-rastreo"><b>Rastreo:</b> ${escapar(p.transportista || "Transportista")} · <code>${escapar(p.rastreo)}</code>${enlace ? ` · <a href="${enlace}" target="_blank" rel="noopener">Ver dónde va mi paquete →</a>` : ""}</div>`
      : p.estado === "enviado" ? `<div class="pedido-rastreo">Tu número de rastreo llegará pronto.</div>` : "";
    return `
      <div class="pedido-head"><strong>${escapar(p.numero)}</strong><span>${new Date(p.fecha).toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric" })}</span></div>
      <p class="pedido-estado">${escapar(p.estadoTexto)}</p>
      ${linea}${rastreo}
      <ul class="pedido-prendas">${p.prendas.map((x) => `<li><span>${x.cantidad} × ${escapar(x.nombre)}</span><span>${dinero(x.total)}</span></li>`).join("")}
        <li><span>Envío</span><span>${p.envio ? dinero(p.envio) : "Gratis"}</span></li>
        <li class="pedido-total"><span>Total</span><span>${dinero(p.total)}</span></li></ul>
      <p class="pedido-dir"><b>Se envía a:</b> ${escapar(p.cliente.nombre)} — ${escapar(p.direccion)}</p>
      ${p.prueba ? `<p class="pedido-prueba">Pedido de prueba (no se cobró dinero real).</p>` : ""}
      <button type="button" class="button button-lime" data-factura="${escapar(p.numero)}">Ver factura</button>
      <button type="button" class="button button-ghost" id="pedido-otro">Consultar otro pedido</button>`;
  }

  async function consultarPedido(e) {
    e.preventDefault();
    const f = e.target, err = document.getElementById("pedido-error"), btn = document.getElementById("pedido-btn");
    err.textContent = "";
    if (!f.numero.value.trim() || !f.email.value.trim()) { err.textContent = "Escribe tu número de pedido y tu correo."; return; }
    btn.disabled = true; btn.textContent = "Buscando…";
    try {
      const r = await fetch(apiBase() + "pedido", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ numero: f.numero.value, email: f.email.value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No pudimos consultar el pedido.");
      const res = document.getElementById("pedido-resultado");
      ultimoPedido = { numero: f.numero.value.trim(), email: f.email.value.trim() };
      res.innerHTML = pintarPedido(j);
      res.hidden = false; f.hidden = true;
    } catch (x) {
      err.textContent = x.message.includes("fetch") ? "No pudimos conectar. Intenta de nuevo." : x.message;
    }
    btn.disabled = false; btn.textContent = "Ver mi pedido";
  }
  function abrirMiPedido() {
    document.getElementById("pedido-form").hidden = false;
    document.getElementById("pedido-resultado").hidden = true;
    document.getElementById("pedido-modal").showModal();
  }

  // Vuelta de una página de pago externa: ?pago=ok o ?pago=cancelado
  function revisarRetornoDePago() {
    const estado = new URLSearchParams(location.search).get("pago");
    if (!estado) return;
    if (estado === "ok") {
      seleccion = [];
      guardar();
      pintarSeleccion();
      const enlaceWa = whatsappEntregaRD("");
      if (enlaceWa) {
        // Ventana de gracias con el botón para coordinar la entrega en RD
        document.getElementById("pago-botones").hidden = true;
        document.getElementById("pago-gracias").hidden = false;
        const wa = document.getElementById("pago-whatsapp-rd");
        wa.href = enlaceWa; wa.hidden = false;
        document.getElementById("pago-modal").showModal();
      } else avisar("¡Pago recibido! Te enviamos la confirmación por correo.");
    } else if (estado === "cancelado") {
      avisar("Pago cancelado. Tu selección sigue guardada.");
    }
    history.replaceState(null, "", location.pathname + location.hash);
  }

  // ---------- Panel lateral ----------
  let ultimoFoco = null;
  function abrir() {
    const panel = document.getElementById("cart");
    ultimoFoco = document.activeElement;
    panel.hidden = false;
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => panel.classList.add("open"));
    panel.querySelector(".cart-close").focus();
  }
  function cerrar() {
    const panel = document.getElementById("cart");
    panel.classList.remove("open");
    document.body.classList.remove("no-scroll");
    setTimeout(() => (panel.hidden = true), 250);
    if (ultimoFoco) ultimoFoco.focus();
  }

  let temporizador;
  function avisar(texto) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = texto;
    toast.classList.add("show");
    clearTimeout(temporizador);
    temporizador = setTimeout(() => toast.classList.remove("show"), 2000);
  }

  // ---------- Contacto ----------
  function pintarContacto() {
    const numero = String(CONFIG.whatsapp || "").replace(/\D/g, "");
    const enlaces = [];
    if (numero) enlaces.push(`<a href="https://wa.me/${numero}" target="_blank" rel="noopener">WhatsApp</a>`);
    if (CONFIG.instagram)
      enlaces.push(`<a href="https://instagram.com/${encodeURIComponent(CONFIG.instagram)}" target="_blank" rel="noopener">Instagram @${escapar(CONFIG.instagram)}</a>`);
    if (CONFIG.email) enlaces.push(`<a href="mailto:${escapar(CONFIG.email)}">${escapar(CONFIG.email)}</a>`);
    const cont = document.getElementById("contact-links");
    if (cont) {
      cont.innerHTML = enlaces.length
        ? enlaces.join("")
        : `<span>Escríbenos por WhatsApp desde “Mi selección”.</span>`;
    }
    // Comunidad: acceso anticipado a drops por WhatsApp (programa de fidelidad del dosier)
    const comunidad = document.getElementById("community-link");
    if (comunidad) {
      const texto = encodeURIComponent("Hola ZEVIX, quiero unirme a la comunidad y tener acceso anticipado a los drops.");
      comunidad.href = numero ? `https://wa.me/${numero}?text=${texto}` : `https://wa.me/?text=${texto}`;
      comunidad.target = "_blank";
      comunidad.rel = "noopener";
    }
  }

  // Pide al servidor qué está agotado y vuelve a pintar la tienda
  async function cargarDisponibilidad() {
    try {
      const r = await fetch(`${apiBase()}disponibilidad`);
      const j = await r.json();
      AGOTADOS = (j && j.agotados) || {};
    } catch (e) { AGOTADOS = {}; }
    pintarCatalogo();
    pintarNovedades();
    pintarSeleccion();
    if (ficha.p) pintarFicha();
  }

  document.addEventListener("DOMContentLoaded", () => {
    pintarCatalogo();
    pintarNovedades();
    pintarSeleccion();
    pintarContacto();

    document.addEventListener("click", (e) => {
      if (alHacerClicEnNavegacion(e)) return;
      if (e.target.closest(".shop-card")) alHacerClicEnCatalogo(e);
      if (e.target.closest("[data-open-sizes]")) document.getElementById("size-guide").showModal();
      if (e.target.closest("[data-close-sizes]")) document.getElementById("size-guide").close();
      if (e.target.closest("[data-open-cart]")) abrir();
      if (e.target.closest("[data-close-cart]")) cerrar();
      if (e.target.closest("#cart-items")) alHacerClicEnSeleccion(e);
    });
    const formPago = document.getElementById("pago-tarjeta");
    pintarResumenPago();
    formPago.addEventListener("submit", pagarConTarjeta);
    iniciarCuenta();
    revisarRetornoDePago();
    // El showroom de cada sección avisa cuando agrega a la bolsa o quiere abrirla
    window.addEventListener("message", (e) => {
      if (e.origin !== location.origin || !e.data || !e.data.zevix) return;
      if (e.data.zevix === "bolsa") { seleccion = leer(); pintarSeleccion(); }
      if (e.data.zevix === "abrir-bolsa") abrir();
    });
    cargarDisponibilidad();
    cargarResenas();
    document.getElementById("pm-res-form").addEventListener("submit", enviarResena);
    const pm = document.getElementById("producto-modal");
    pm.addEventListener("click", alHacerClicEnFicha);
    pm.addEventListener("cancel", (e) => { e.preventDefault(); cerrarProducto(); });
    const qp = new URLSearchParams(location.search);
    if (qp.get("p") && !qp.get("pago")) abrirProducto(qp.get("p"), qp.get("c"));
    document.getElementById("pedido-form").addEventListener("submit", consultarPedido);
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-open-pedido]")) { e.preventDefault(); abrirMiPedido(); }
      if (e.target.closest("[data-close-pedido]")) document.getElementById("pedido-modal").close();
      if (e.target.closest("#pedido-otro")) abrirMiPedido();
    });
    if (location.hash === "#mi-pedido") abrirMiPedido();
    if (location.hash === "#seleccion") abrir(); // la bolsa del showroom abre "Mi selección"
    document.getElementById("pago-modal-cerrar").addEventListener("click", cerrarPagoIntegrado);
    document.getElementById("pago-modal").addEventListener("cancel", (e) => { e.preventDefault(); cerrarPagoIntegrado(); });
    document.getElementById("pago-gracias-ok").addEventListener("click", () => { cerrarPagoIntegrado(); cerrar(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !document.getElementById("cart").hidden) cerrar();
    });

    const yearEl = document.getElementById("year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  });
})();
