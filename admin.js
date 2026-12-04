// ZEVIX — panel de pedidos (lee y actualiza los pedidos guardados en Stripe)
(function () {
  const CONFIG = window.ZEVIX_CONFIG || {};
  const API = (CONFIG.pagoEndpoint || "api/checkout").replace(/checkout$/, "") + "admin";
  const ESTADOS = { pagado: "Pagado", preparando: "Preparando", enviado: "Enviado", entregado: "Entregado", cancelado: "Cancelado" };
  // Desde dónde sale el pedido. Sugerencia por estado: sur y suroeste → Orlando; el resto de EE.UU. → Hazleton.
  const ALMACENES = { hazleton: "Hazleton, PA", orlando: "Orlando, FL", rd: "República Dominicana" };
  const SUR = ["FL", "GA", "AL", "SC", "MS", "LA", "TX", "AR", "OK", "TN", "NM", "AZ", "CA", "NV", "HI"];
  const sugerirAlmacen = (p) => p.pais === "DO" ? "rd" : p.pais === "PR" || SUR.includes(p.estadoUS) ? "orlando" : p.pais === "US" ? "hazleton" : "";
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
          <h3>${esc(p.numero || "Sin número (pago antiguo)")}${p.prueba ? '<span class="adm-tag">Prueba</span>' : ""}</h3>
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
              return `<option value="${k}"${sel ? " selected" : ""}>${v}${!p.almacen && k && sel ? " (sugerido)" : ""}</option>`;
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

  async function cargar() {
    $("lista").innerHTML = '<p class="adm-vacio">Cargando pedidos…</p>';
    try {
      const { pedidos } = await llamar("GET");
      const cuenta = (e) => pedidos.filter((p) => p.estado === e).length;
      const ventas = pedidos.filter((p) => p.estado !== "cancelado").reduce((s, p) => s + p.total, 0);
      $("resumen").innerHTML = `
        <div><b>${pedidos.length}</b><span>Pedidos</span></div>
        <div><b>${cuenta("pagado") + cuenta("preparando")}</b><span>Por despachar</span></div>
        <div><b>${cuenta("enviado")}</b><span>En camino</span></div>
        <div><b>${dinero(ventas)}</b><span>Ventas</span></div>`;
      $("lista").innerHTML = pedidos.length ? pedidos.map(tarjeta).join("") : '<p class="adm-vacio">Todavía no hay pedidos pagados con tarjeta.</p>';
    } catch (e) {
      $("lista").innerHTML = `<p class="adm-vacio">${esc(e.message)}</p>`;
    }
  }

  function entrar() {
    $("login").hidden = true; $("panel").hidden = false; cargar();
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
      await llamar("POST", { pagoId: id, estado: f.estado.value, almacen: f.almacen.value, transportista: f.transportista.value, rastreo: f.rastreo.value });
      avisar("Pedido actualizado");
    } catch (x) { avisar(x.message); }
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
