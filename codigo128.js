// ZEVIX — código de barras Code 128 (juego B) en SVG. Lo usan la etiqueta del paquete, el comprobante y las etiquetas de prendas.
// Uso: ZEVIX_CODIGO128("ZX-ABC123-XY", { alto: 60, modulo: 2 })  → "<svg …>"
(function () {
  const P = [
    "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213","221312","231212","112232","122132","122231","113222",
    "123122","123221","223211","221132","221231","213212","223112","312131","311222","321122","321221","312212","322112","322211","212123","212321",
    "232121","111323","131123","131321","112313","132113","132311","211313","231113","231311","112133","112331","132131","113123","113321","133121",
    "313121","211331","231131","213113","213311","213131","311123","311321","331121","312113","312311","332111","314111","221411","431111","111224",
    "111422","121124","121421","141122","141221","112214","112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
    "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141","214121","412121","111143","111341","131141","114113",
    "114311","411113","411311","113141","114131","311141","411131","211412","211214","211232","2331112",
  ];
  function barras(texto) {
    texto = String(texto).replace(/[^\x20-\x7E]/g, "");
    const codigos = [104]; // Start B
    for (const ch of texto) codigos.push(ch.charCodeAt(0) - 32);
    let suma = 104;
    for (let i = 1; i < codigos.length; i++) suma += codigos[i] * i;
    codigos.push(suma % 103, 106); // control + Stop
    return codigos.map((c) => P[c]).join("");
  }
  function svg(texto, o = {}) {
    const m = o.modulo || 2, alto = o.alto || 60, margen = 10 * m;
    const anchos = barras(texto).split("").map(Number);
    const total = anchos.reduce((s, n) => s + n, 0) * m + margen * 2;
    let x = margen, rects = "";
    anchos.forEach((w, i) => { if (i % 2 === 0) rects += `<rect x="${x}" y="0" width="${w * m}" height="${alto}"/>`; x += w * m; });
    const txt = o.sinTexto ? "" : `<text x="${total / 2}" y="${alto + 14}" text-anchor="middle" font-family="monospace" font-size="13">${String(texto).replace(/[<&]/g, "")}</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${alto + (o.sinTexto ? 0 : 18)}" width="${o.ancho || total}" class="${o.clase || ""}" role="img" aria-label="Código ${String(texto).replace(/"/g, "")}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g>${txt}</svg>`;
  }
  window.ZEVIX_CODIGO128 = svg;
})();
