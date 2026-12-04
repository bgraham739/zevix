// ZEVIX — Showroom virtual. Usa el mismo catálogo, fotos de colores y bolsa que la tienda.
(function () {
  const W = window;
  const COLORES = W.ZEVIX_COLORES || {};
  const CATS = W.ZEVIX_CATEGORIAS || {};
  const CLAVE_BOLSA = "zevix-seleccion";
  const CLAVE_FAV = "zevix-favoritos";
  // ?g=men → showroom de hombre (por defecto, mujer) · ?embed=1 → dentro de la tienda (sin logo ni idioma propios)
  const Q = new URLSearchParams(location.search);
  const GENERO = Q.get("g") === "men" ? "men" : "women";
  const EMBED = Q.has("embed");
  if (EMBED) document.documentElement.classList.add("embed");
  const ORDEN = GENERO === "men"
    ? ["M01", "M02", "M03", "M04", "M05", "M06", "M07", "M08", "M09", "M10", "M11", "A01"]
    : ["W10", "W04", "W05", "W01", "W12", "W02", "W03", "W07", "W11", "W13", "W06", "W08", "W14", "W15", "A01"];
  const todos = (W.ZEVIX_PRODUCTOS || [])
    .filter((p) => !p.oculto && (p.genero === GENERO || p.genero === "unisex"))
    .sort((a, b) => (ORDEN.indexOf(a.id) + 99) % 99 - (ORDEN.indexOf(b.id) + 99) % 99);

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dinero = (n) => `US$ ${n.toFixed(2)}`;
  const fotoDe = (p, c) => "../" + (!c || c === p.colorFoto ? p.foto : `img/colores/${p.id}_${c}.jpg`);
  const vistaDe = (p, c, v) => (!v || v === "frente" ? fotoDe(p, c) : `../img/vistas/${p.id}_${c || p.colorFoto}_${v}.jpg`);
  const NOMBRE_VISTA = { frente: "Frente", lado: "Lado", espalda: "Espalda" };
  let vista = "frente";
  const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };

  let categoria = "";
  let lista = todos.slice();
  let idx = 0;
  const colorDe = {}; // color elegido por prenda
  let talla = "";
  let anterior = null; // {p, c} para comparar
  let comparando = false;
  let demo = null;
  let cambiando = false;

  const actual = () => lista[idx];
  const colorActual = () => colorDe[actual().id] || actual().colorFoto;
  const movil = () => innerWidth <= 820;

  // ---------- Pestañas ----------
  function pintarPestanas() {
    const cats = Object.keys(CATS).filter((c) => todos.some((p) => p.categoria === c));
    $("tabs").innerHTML = [["", "Todo"], ...cats.map((c) => [c, CATS[c]])]
      .map(([c, n]) => `<button type="button" class="sr-tab${c === categoria ? " activa" : ""}" data-cat="${c}">${esc(n)}</button>`).join("");
  }
  function elegirCategoria(c) {
    categoria = c;
    const id = actual() && actual().id;
    lista = todos.filter((p) => !c || p.categoria === c);
    const i = lista.findIndex((p) => p.id === id);
    pintarPestanas();
    pintarTarjetas();
    irA(i >= 0 ? i : 0, true);
  }

  // ---------- Tarjetas (carrusel 3D) ----------
  function pintarTarjetas() {
    $("cards").innerHTML = lista.map((p, i) => `
      <button type="button" class="sr-card" data-i="${i}" aria-label="${esc(p.nombre)}">
        <img src="${fotoDe(p, colorDe[p.id])}" alt="" loading="lazy" />
        <span class="sr-card-txt"><b>${esc(p.nombre)}</b><span>${dinero(p.precio)}</span></span>
      </button>`).join("");
    colocar();
  }
  function colocar() {
    const n = lista.length;
    const w = innerWidth;
    document.querySelectorAll(".sr-card").forEach((el) => {
      const i = +el.dataset.i;
      let d = i - idx;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      const a = Math.abs(d), s = Math.sign(d);
      let t, o, f, z;
      if (movil()) {
        t = `translateX(${d * 74}px) scale(${a === 0 ? 1.1 : 0.94})`;
        o = a > 4 ? 0 : 1; f = "none"; z = 10 - a;
        el.style.borderColor = a === 0 ? "var(--lime)" : "";
      } else if (a === 0) {
        t = "translate3d(0, 4%, -420px) scale(0.55)"; o = 0; f = "blur(6px)"; z = 0; // escondida "dentro" del modelo
      } else {
        const pos = [0, 0.24, 0.355, 0.445][Math.min(a, 3)] * w;
        const rot = [0, 16, 30, 42][Math.min(a, 3)];
        const esc_ = [1, 0.95, 0.8, 0.66][Math.min(a, 3)];
        t = `translate3d(${s * pos}px, 0, ${-a * 60}px) rotateY(${-s * rot}deg) scale(${esc_})`;
        o = a > 3 ? 0 : [1, 1, 0.72, 0.42][a]; f = a > 3 ? "none" : `blur(${[0, 0, 1.5, 3][a]}px)`; z = 10 - a;
      }
      el.style.transform = t; el.style.opacity = o; el.style.filter = f; el.style.zIndex = z;
      el.classList.toggle("oculta", o === 0);
      el.tabIndex = o === 0 ? -1 : 0;
    });
  }

  // ---------- Cambio de look (revelado de arriba hacia abajo) ----------
  function precargar(src) { return new Promise((ok) => { const i = new Image(); i.onload = i.onerror = () => ok(src); i.src = src; }); }
  async function mostrarLook(src, instantaneo) {
    const a = $("look-a"), b = $("look-b"), band = $("band");
    if (instantaneo || !a.getAttribute("src")) { a.src = src; return; }
    if (a.getAttribute("src") === src) return;
    cambiando = true;
    await precargar(src);
    b.src = src;
    b.classList.remove("revelando"); band.classList.remove("barriendo");
    void b.offsetWidth;
    b.classList.add("revelando"); band.classList.add("barriendo");
    await new Promise((ok) => setTimeout(ok, 1000));
    a.src = src;
    b.classList.remove("revelando");
    cambiando = false;
  }

  function irA(i, instantaneo) {
    const previo = actual() ? { p: actual(), c: colorActual() } : null;
    idx = (i + lista.length) % lista.length;
    if (previo && previo.p.id !== actual().id) anterior = previo;
    talla = actual().tallas.length === 1 ? actual().tallas[0] : "";
    vista = "frente";
    colocar();
    pintarDock();
    mostrarLook(fotoDe(actual(), colorActual()), instantaneo);
    actual().colores.forEach((c) => precargar(fotoDe(actual(), c))); // colores listos al instante
    (actual().vistas || []).forEach((v) => precargar(vistaDe(actual(), colorActual(), v)));
    if (comparando) pintarComparar();
    actualizarUrl();
  }

  // ---------- Dock ----------
  function pintarDock() {
    const p = actual(), c = colorActual(), f = p.ficha || {};
    $("dock-thumb").src = fotoDe(p, c);
    $("dock-line").textContent = `${p.linea} · ${CATS[p.categoria] || ""}`.toUpperCase();
    $("dock-name").textContent = p.nombre;
    $("dock-fit").textContent = f.fit || p.descripcion;
    $("dock-color").textContent = COLORES[c].nombre;
    $("dock-swatches").innerHTML = p.colores.map((x) =>
      `<button type="button" class="sr-sw${x === c ? " activo" : ""}" style="--c:${COLORES[x].hex}" data-color="${x}" title="${esc(COLORES[x].nombre)}" aria-label="Color ${esc(COLORES[x].nombre)}" aria-pressed="${x === c}"></button>`).join("");
    $("dock-vistas").innerHTML = p.vistas ? ["frente", ...p.vistas].map((v) =>
      `<button type="button" class="sr-vista${v === vista ? " activo" : ""}" data-vista="${v}" aria-pressed="${v === vista}">${NOMBRE_VISTA[v] || v}</button>`).join("") : "";
    $("dock-vistas").hidden = !p.vistas;
    $("dock-sizes").innerHTML = p.tallas.map((t) =>
      `<button type="button" class="sr-size${t === talla ? " activo" : ""}" data-talla="${esc(t)}" aria-pressed="${t === talla}">${esc(t)}</button>`).join("");
    $("dock-price").textContent = dinero(p.precio);
    $("look-a").alt = `${p.nombre} en ${COLORES[c].nombre}`;
    $("btn-guardar").classList.toggle("guardado", leer(CLAVE_FAV, []).includes(p.id));
  }
  function elegirColor(c) {
    const p = actual();
    anterior = { p, c: colorActual() };
    colorDe[p.id] = c;
    pintarDock();
    mostrarLook(vistaDe(p, c, vista));
    (p.vistas || []).forEach((v) => precargar(vistaDe(p, c, v)));
    const card = document.querySelector(`.sr-card[data-i="${idx}"] img`);
    if (card) card.src = fotoDe(p, c);
    if (comparando) pintarComparar();
    actualizarUrl();
  }

  // ---------- Bolsa (la misma de la tienda) ----------
  function pintarBolsa() {
    $("bag-count").textContent = leer(CLAVE_BOLSA, []).reduce((s, i) => s + (i.cantidad || 0), 0);
  }
  function agregar() {
    const p = actual();
    if (!talla) { avisar("Elige una talla primero"); return; }
    const bolsa = leer(CLAVE_BOLSA, []);
    const c = colorActual();
    const ya = bolsa.find((i) => i.id === p.id && i.color === c && i.talla === talla);
    if (ya) ya.cantidad += 1; else bolsa.push({ id: p.id, color: c, talla, cantidad: 1 });
    escribir(CLAVE_BOLSA, bolsa);
    pintarBolsa();
    if (EMBED && parent !== window) parent.postMessage({ zevix: "bolsa" }, location.origin);
    avisar(`${p.nombre} · ${COLORES[c].nombre} · ${talla} — en tu bolsa`);
  }

  // ---------- Riel ----------
  function pintarComparar() {
    const box = $("compare");
    if (!comparando || !anterior) { box.hidden = true; return; }
    $("compare-img").src = fotoDe(anterior.p, anterior.c);
    $("compare-cap").textContent = `Antes: ${anterior.p.nombre} · ${COLORES[anterior.c].nombre}`;
    box.hidden = false;
  }
  async function accion(a) {
    const p = actual();
    if (a === "probar") $("probar-dialog").showModal();
    if (a === "guardar") {
      let fav = leer(CLAVE_FAV, []);
      fav = fav.includes(p.id) ? fav.filter((x) => x !== p.id) : [...fav, p.id];
      escribir(CLAVE_FAV, fav);
      pintarDock();
      avisar(fav.includes(p.id) ? "Guardado en tus favoritos" : "Quitado de favoritos");
    }
    if (a === "comparar") {
      if (!anterior) { avisar("Elige otra prenda o color para comparar"); return; }
      comparando = !comparando;
      $("btn-comparar").classList.toggle("activo", comparando);
      $("sr").classList.toggle("comparando", comparando);
      pintarComparar();
    }
    if (a === "compartir") {
      const url = EMBED ? new URL(`../?p=${p.id}&c=${colorActual()}`, location.href).href : location.href;
      try {
        if (navigator.share) await navigator.share({ title: `ZEVIX · ${p.nombre}`, url });
        else { await navigator.clipboard.writeText(url); avisar("Enlace copiado"); }
      } catch (e) { /* el usuario canceló */ }
    }
  }

  // ---------- Utilidades ----------
  let tAviso;
  function avisar(t) {
    const m = $("msg"); m.textContent = t; m.classList.add("ver");
    clearTimeout(tAviso); tAviso = setTimeout(() => m.classList.remove("ver"), 2200);
  }
  function actualizarUrl() {
    if (EMBED) return;
    const u = new URL(location.href);
    u.searchParams.set("p", actual().id);
    u.searchParams.set("c", colorActual());
    history.replaceState(null, "", u);
  }
  function alternarDemo(forzar) {
    const encender = forzar ?? !demo;
    clearInterval(demo); demo = null;
    if (encender) demo = setInterval(() => !cambiando && irA(idx + 1), 2200);
    avisar(encender ? "Modo demo: recorre el catálogo solo" : "Modo demo apagado");
  }

  // ---------- Inicio ----------
  function iniciar() {
    if (!todos.length) return;
    const q = Q;
    const pid = q.get("p"), pc = q.get("c");
    pintarPestanas();
    pintarTarjetas();
    let i = Math.max(0, lista.findIndex((p) => p.id === pid));
    if (pid && pc && lista[i] && lista[i].colores.includes(pc)) colorDe[lista[i].id] = pc;
    irA(i, true);
    pintarBolsa();
    todos.forEach((p) => precargar(fotoDe(p, p.colorFoto))); // todos los looks precargados

    $("tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) elegirCategoria(b.dataset.cat); });
    $("cards").addEventListener("click", (e) => { const b = e.target.closest(".sr-card"); if (b && !b.classList.contains("oculta")) irA(+b.dataset.i); });
    $("prev").addEventListener("click", () => irA(idx - 1));
    $("next").addEventListener("click", () => irA(idx + 1));
    $("dock-swatches").addEventListener("click", (e) => { const b = e.target.closest("[data-color]"); if (b) elegirColor(b.dataset.color); });
    $("dock-vistas").addEventListener("click", (e) => {
      const b = e.target.closest("[data-vista]");
      if (!b) return;
      vista = b.dataset.vista;
      pintarDock();
      mostrarLook(vistaDe(actual(), colorActual(), vista));
    });
    $("dock-sizes").addEventListener("click", (e) => { const b = e.target.closest("[data-talla]"); if (b) { talla = b.dataset.talla; pintarDock(); } });
    $("add").addEventListener("click", agregar);
    if (EMBED) document.querySelector(".sr-bag").addEventListener("click", (e) => {
      if (parent === window) return;
      e.preventDefault();
      parent.postMessage({ zevix: "abrir-bolsa" }, location.origin);
    });
    document.querySelector(".sr-rail").addEventListener("click", (e) => { const b = e.target.closest("[data-accion]"); if (b) accion(b.dataset.accion); });
    $("probar-cerrar").addEventListener("click", () => $("probar-dialog").close());
    addEventListener("keydown", (e) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") irA(idx + 1);
      if (e.key === "ArrowLeft") irA(idx - 1);
      if (e.key === " " && !/INPUT|BUTTON|A/.test(document.activeElement.tagName)) { e.preventDefault(); alternarDemo(); }
    });
    addEventListener("resize", colocar);
    addEventListener("storage", pintarBolsa);
    if (q.has("demo")) alternarDemo(true);
  }
  document.addEventListener("DOMContentLoaded", iniciar);
})();
