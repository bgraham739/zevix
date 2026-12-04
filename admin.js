// ZEVIX — panel de pedidos (lee y actualiza los pedidos guardados en Stripe)
(function () {
  const CONFIG = window.ZEVIX_CONFIG || {};
  const API = (CONFIG.pagoEndpoint || "api/checkout").replace(/checkout$/, "") + "admin";
  const ESTADOS = { pagado: "Pagado", preparando: "Preparando", enviado: "Enviado", entregado: "Entregado", cancelado: "Cancelado" };
  // Desde dónde sale cada pedido, según el estado del cliente (el almacén más cercano).
  // Para mover un estado de almacén, cámbialo de lista.
  const ALMACENES = { hazleton: "Hazleton, PA", orlando: "Orlando, FL", rd: "República Dominicana" };
  const ESTADOS_ALMACEN = {
    orlando: ["FL", "GA", "AL", "SC", "TN", "MS", "LA", "AR", "TX", "OK", "NM", "AZ", "NV", "CA", "HI", "PR"],
    hazleton: ["PA", "NY", "NJ", "CT", "RI", "MA", "VT", "NH", "ME", "DE", "MD", "DC", "VA", "WV", "NC", "OH", "KY",
      "MI", "IN", "IL", "WI", "MN", "IA", "MO", "KS", "NE", "SD", "ND", "MT", "WY", "CO", "UT", "ID", "WA", "OR", "AK"],
  };
  const sugerirAlmacen = (p) => {
    if (p.pais === "DO") return "rd";
    if (p.pais === "PR") return "orlando";
    const a = Object.keys(ESTADOS_ALMACEN).find((k) => ESTADOS_ALMACEN[k].includes(p.estadoUS));
    return a || (p.pais === "US" ? "hazleton" : "");
  };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dinero = (n) => `US$ ${Number(n).toFixed(2)}`;
  let clave = "";
  try { clave = sessionStorage.getItem("zevix-admin") || ""; } catch (e) { /* sin almacenamiento */ }

  function avisar(t) {
    const el = $("toast"); el.textContent = t; el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2200);
  }

  async function llamar(metodo, cuerpo) {
    const r = await fetch(API, {
      method: metodo,
      headers: { "Content-Type": "application/json", "X-Admin-Clave": clave },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { salir(); throw new Error(j.error || "Contraseña incorrecta."); }
    if (!r.ok) throw new Error(j.error || "Error al conectar.");
    return j;
  }

  function tarjeta(p) {
    const tel = (p.cliente.telefono || "").replace(/\D/g, "");
    const msg = encodeURIComponent(`Hola ${p.cliente.nombre}, te escribimos de ZEVIX sobre tu pedido ${p.numero}.`);
    const stripe = p.pagoId ? `https://dashboard.stripe.com/${p.prueba ? "test/" : ""}payments/${p.pagoId}` : "";
    return `
      <article class="adm-pedido" data-id="${esc(p.pagoId)}">
        <div>
          <h3>${esc(p.numero || "Sin número (pago antiguo)")}${p.prueba ? '<span class="adm-tag">Prueba</span>' : ""}${(p.almacen || sugerirAlmacen(p)) ? `<span class="adm-tag adm-almacen">Sale desde ${ALMACENES[p.almacen || sugerirAlmacen(p)]}</span>` : ""}</h3>
          <p>${new Date(p.fecha).toLocaleString("es-DO")} · <strong>${dinero(p.total)}</strong> (envío ${p.envio ? dinero(p.envio) : "gratis"})</p>
          <ul>${p.prendas.map((x) => `<li><strong>${x.cantidad} ×</strong> ${esc(x.nombre)}</li>`).join("")}</ul>
          <p><strong>${esc(p.cliente.nombre)}</strong> · ${esc(p.cliente.email)} · ${esc(p.cliente.telefono)}</p>
          <p>${esc(p.direccion)} ${p.direccion ? `<button type="button" class="adm-copiar" data-copiar="${esc(`${p.cliente.nombre}\n${p.direccion}`)}">Copiar dirección</button>` : ""}</p>
        </div>
        <form class="adm-form">
          <label class="cart-field">Estado
            <select name="estado">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}"${k === p.estado ? " selected" : ""}>${v}</option>`).join("")}</select>
          </label>
          <label class="cart-field">Sale desde
            <select name="almacen">${[["", "Sin decidir"], ...Object.entries(ALMACENES)].map(([k, v]) => {
              const sel = (p.almacen || sugerirAlmacen(p)) === k;
              return `<option value="${k}"${sel ? " selected" : ""}>${v}</option>`;
            }).join("")}</select>
          </label>
          <label class="cart-field">Transportista<input name="transportista" value="${esc(p.transportista)}" list="adm-transportistas" placeholder="USPS, UPS, FedEx, DHL, courier local…" /></label>
          <label class="cart-field">Número de rastreo<input name="rastreo" value="${esc(p.rastreo)}" /></label>
          <div class="adm-acciones">
            <button class="button button-lime" type="submit">Guardar</button>
            ${tel ? `<a class="button button-ghost" target="_blank" rel="noopener" href="https://wa.me/${tel}?text=${msg}">WhatsApp cliente</a>` : ""}
            ${stripe ? `<a class="button button-ghost" target="_blank" rel="noopener" href="${stripe}">Ver en Stripe</a>` : ""}
          </div>
        </form>
      </article>`;
  }

  // Recuadros del resumen: al hacer clic filtran la lista
  const FILTROS = {
    todos: { nombre: "Pedidos", ver: () => true },
    despachar: { nombre: "Por despachar", ver: (p) => p.estado === "pagado" || p.estado === "preparando" },
    camino: { nombre: "En camino", ver: (p) => p.estado === "enviado" },
    entregados: { nombre: "Entregados", ver: (p) => p.estado === "entregado" },
    cancelados: { nombre: "Cancelados", ver: (p) => p.estado === "cancelado" },
  };
  let pedidos = [], filtro = "todos";

  function pintar() {
    const ventas = pedidos.filter((p) => p.estado !== "cancelado").reduce((s, p) => s + p.total, 0);
    $("resumen").innerHTML = Object.entries(FILTROS).map(([k, f]) =>
      `<button type="button" class="adm-filtro${k === filtro ? " activo" : ""}" data-filtro="${k}" aria-pressed="${k === filtro}">
        <b>${pedidos.filter(f.ver).length}</b><span>${f.nombre}</span></button>`).join("") +
      `<div><b>${dinero(ventas)}</b><span>Ventas</span></div>`;
    const lista = pedidos.filter(FILTROS[filtro].ver);
    const titulo = filtro === "todos" ? "" :
      `<p class="adm-mostrando">Mostrando: <strong>${FILTROS[filtro].nombre}</strong> (${lista.length}) · <button type="button" data-filtro="todos">Ver todos</button></p>`;
    $("lista").innerHTML = titulo + (lista.length ? lista.map(tarjeta).join("") :
      `<p class="adm-vacio">${pedidos.length ? "No hay pedidos en este grupo." : "Todavía no hay pedidos pagados con tarjeta."}</p>`);
  }

  async function cargar() {
    $("lista").innerHTML = '<p class="adm-vacio">Cargando pedidos…</p>';
    try {
      ({ pedidos } = await llamar("GET"));
      pintar();
    } catch (e) {
      $("lista").innerHTML = `<p class="adm-vacio">${esc(e.message)}</p>`;
    }
  }

  function entrar() {
    $("login").hidden = true; $("clave").value = ""; $("panel").hidden = false; cargar();
  }
  function salir() {
    clave = ""; try { sessionStorage.removeItem("zevix-admin"); } catch (e) { /* nada */ }
    $("panel").hidden = true; $("login").hidden = false;
  }

  $("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    clave = $("clave").value.trim();
    $("login-error").textContent = "";
    try {
      await llamar("GET");
      try { sessionStorage.setItem("zevix-admin", clave); } catch (x) { /* nada */ }
      entrar();
    } catch (x) { $("login-error").textContent = x.message; }
  });
  $("recargar").addEventListener("click", cargar);
  $("salir").addEventListener("click", salir);
  $("lista").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, id = f.closest(".adm-pedido").dataset.id;
    if (!id) return avisar("Este pago no tiene datos de pedido.");
    try {
      const cambios = { estado: f.estado.value, almacen: f.almacen.value, transportista: f.transportista.value, rastreo: f.rastreo.value };
      await llamar("POST", { pagoId: id, ...cambios });
      const p = pedidos.find((x) => x.pagoId === id);
      if (p) Object.assign(p, cambios);
      pintar();
      avisar("Pedido actualizado");
    } catch (x) { avisar(x.message); }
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
  if (clave) entrar();
})();
