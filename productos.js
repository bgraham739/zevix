/*
  ZEVIX — CONFIGURACIÓN Y CATÁLOGO
  ---------------------------------
  Este es el único archivo que hace falta tocar para cambiar
  precios, productos, tallas, colores o el número de WhatsApp.

  - PRECIOS (dic. 2026): precio de mercado − US$15. "mercado" = precio regular de una
    prenda equivalente en Gymshark / Nike. Si eso queda por debajo de costo × 1.6
    (costo de ZEVIX_Hoja_de_Costos.xlsx o estimado), se usa ese mínimo para no vender
    a pérdida.
  - Para ocultar una prenda de la tienda, agrégale  oculto: true
*/

window.ZEVIX_CONFIG = {
  // Número de WhatsApp que recibe los pedidos, solo dígitos y con código de país.
  // Ejemplo República Dominicana: "18095551234". Si queda vacío, WhatsApp
  // se abre y el cliente elige a quién enviar el mensaje.
  whatsapp: "18094073685", // provisional (809-407-3685, Rep. Dominicana)
  instagram: "zevixpw", // sin @
  email: "grahamsportingapparel@gmail.com",
  moneda: "US$",
  // false = tienda en modo "Disponible pronto": se ven las prendas pero no se puede comprar.
  // Para abrir las ventas: cambiar a true (y también VENTAS_ABIERTAS en servidor/checkout.js).
  ventasAbiertas: false,
  // Dirección del servidor de pago (PayPal). Vacío = misma web ("api/checkout").
  pagoEndpoint: "https://www.zevixglobal.com/api/checkout",
};

/*
  ENVÍOS (TARIFAS PROVISIONALES — confirmar con el courier antes de vender).
  costo en US$; gratisDesde = subtotal a partir del cual el envío es gratis (null = nunca).
  El servidor de pago usa esta misma tabla, así que el cliente no puede cambiar el precio.
*/
window.ZEVIX_ENVIOS = [
  // RD: gratis en Santo Domingo y Distrito Nacional; resto del país RD$300 (se cobra en US$ con tasaDOP).
  { id: "DO", nombre: "República Dominicana", costo: 5, costoPesos: 300, tasaDOP: 60, gratisEn: ["Distrito Nacional", "Santo Domingo"],
    gratisDesde: null, dias: "2–4 días hábiles", paises: { DO: "República Dominicana" } },
  // EE.UU. y Puerto Rico: sale desde USA por USPS Ground Advantage. US$5.99; gratis desde US$75. Dirección exacta con ZIP.
  { id: "US", nombre: "Estados Unidos y Puerto Rico", costo: 5.99, gratisDesde: 75, direccionExacta: true, dias: "3–6 días hábiles", paises: { US: "Estados Unidos", PR: "Puerto Rico" } },
  { id: "LATAM", nombre: "Latinoamérica", costo: 18, gratisDesde: null, dias: "7–12 días hábiles",
    paises: { MX: "México", CO: "Colombia", PA: "Panamá", CR: "Costa Rica", GT: "Guatemala", SV: "El Salvador", HN: "Honduras",
              CL: "Chile", PE: "Perú", EC: "Ecuador", AR: "Argentina", UY: "Uruguay" } },
  { id: "INT", nombre: "Canadá y España", costo: 25, gratisDesde: null, dias: "8–15 días hábiles", paises: { CA: "Canadá", ES: "España" } },
];

window.ZEVIX_PROVINCIAS_DO = ["Distrito Nacional", "Santo Domingo", "Azua", "Bahoruco", "Barahona", "Dajabón", "Duarte", "El Seibo",
  "Elías Piña", "Espaillat", "Hato Mayor", "Hermanas Mirabal", "Independencia", "La Altagracia", "La Romana", "La Vega",
  "María Trinidad Sánchez", "Monseñor Nouel", "Monte Cristi", "Monte Plata", "Pedernales", "Peravia", "Puerto Plata", "Samaná",
  "San Cristóbal", "San José de Ocoa", "San Juan", "San Pedro de Macorís", "Sánchez Ramírez", "Santiago", "Santiago Rodríguez", "Valverde"];

window.ZEVIX_ESTADOS_US = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana",
  IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
  MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };

// Costo de envío en US$ (lo usan la tienda y el servidor de pago). null = falta dato o no enviamos ahí.
window.ZEVIX_COSTO_ENVIO = function (pais, provincia, subtotal) {
  const z = window.ZEVIX_ENVIOS.find((x) => x.paises[pais]);
  if (!z) return null;
  if (z.gratisEn) {
    if (!provincia) return null;
    if (z.gratisEn.includes(provincia)) return 0;
    return Math.round((z.costoPesos / z.tasaDOP) * 100) / 100;
  }
  return z.gratisDesde != null && subtotal >= z.gratisDesde ? 0 : z.costo;
};

window.ZEVIX_COLORES = {
  BLACK: { nombre: "Negro", hex: "#161616" },
  STEEL_GRAY: { nombre: "Gris acero", hex: "#6c7075" },
  NAVY: { nombre: "Azul marino", hex: "#1f2a44" },
  BEIGE: { nombre: "Beige", hex: "#c2ad8a" },
  OLIVE: { nombre: "Olivo", hex: "#5b6237" },
  CLOUD: { nombre: "Blanco nube", hex: "#efece5" },
  MOCHA: { nombre: "Mocha", hex: "#8a6a55" },
  SAGE: { nombre: "Salvia", hex: "#9db398" },
  MAUVE: { nombre: "Malva", hex: "#a5607f" },
  LIME: { nombre: "Lima ZEVIX", hex: "#b4bd2c" },
  CLOUD_BLUE: { nombre: "Azul nube", hex: "#a7bacb" },
  LAVENDER: { nombre: "Lavanda", hex: "#b7a6d0" },
};

/*
  PALETAS POR GÉNERO (ordenadas de más a menos vendido esperado)
  Hombre: negro, gris acero, azul marino y beige (decisión del dueño, dic. 2026).
  "masColores" agrega colores a una prenda puntual (ej. medias en blanco).
  Mujer: los tonos que ya usa la marca en Instagram (malva, lima) + tendencia 2026.
  Regla de línea: las prendas ajustadas (licras, bikers) NO van en Blanco nube,
  porque transparenta.
*/
const PALETA = {
  men: ["BLACK", "STEEL_GRAY", "NAVY", "BEIGE"],
  women: ["BLACK", "MAUVE", "LIME", "MOCHA", "SAGE", "CLOUD_BLUE", "LAVENDER", "STEEL_GRAY", "CLOUD"],
  unisex: ["BLACK", "STEEL_GRAY", "NAVY"],
};
window.ZEVIX_PALETA = PALETA;

const TALLAS = {
  men: ["S", "M", "L", "XL", "XXL"],
  women: ["XS", "S", "M", "L", "XL"],
  unisex: ["Única"],
};

window.ZEVIX_CATEGORIAS = {
  tops: "Tops",
  bottoms: "Leggings y pantalones",
  shorts: "Shorts",
  abrigos: "Hoodies y chaquetas",
  sets: "Sets",
  vestidos: "Vestidos",
  accesorios: "Accesorios",
};

window.ZEVIX_LINEAS = ["CORE", "FORCE", "FLEX", "RUN", "PRO"];

// colorFoto = color en que aparece la prenda en su foto (se muestra seleccionado primero)
// vistas = fotos extra de la misma prenda (img/vistas/ID_COLOR_vista.jpg), además de la de frente
// Nombres, telas, peso (GSM), fit y características: del documento técnico RFQ Cápsula 01.
// "Lanzamiento" = las 4 piezas clave del dosier (playera, shorts, hoodie y gorra).
window.ZEVIX_PRODUCTOS = [
  // ---------- HOMBRE ----------
  { id: "M01", genero: "men", categoria: "tops", vistas: ["lado", "espalda"], nombre: "Core T-Shirt", linea: "CORE", etiqueta: "Lanzamiento", precio: 21.99, mercado: 30, colorFoto: "BLACK",
    descripcion: "Playera esencial de secado rápido para entrenar todos los días." },
  { id: "M02", genero: "men", categoria: "tops", vistas: ["lado", "espalda"], nombre: "Force T-Shirt", linea: "FORCE", precio: 21.99, mercado: 35, colorFoto: "STEEL_GRAY",
    descripcion: "Compresión ligera y tacto premium para sesiones intensas." },
  { id: "M03", genero: "men", categoria: "tops", vistas: ["espalda"], nombre: "Performance Tank", linea: "FORCE", precio: 19.99, mercado: 25, colorFoto: "BLACK",
    descripcion: "Ligero y libre de hombros para entrenar sin límites." },
  { id: "M04", genero: "men", categoria: "shorts", vistas: ["lado", "espalda"], nombre: "Training Shorts", linea: "FLEX", etiqueta: "Lanzamiento", precio: 22.99, mercado: 32, colorFoto: "BLACK",
    descripcion: "Short atlético ligero con cintura elástica y cordón." },
  { id: "M05", genero: "men", categoria: "bottoms", vistas: ["lado", "espalda"], nombre: "Performance Jogger", linea: "CORE", precio: 29.99, mercado: 45, colorFoto: "BLACK",
    descripcion: "Jogger tapered con tobillo ajustado para entrenar y salir." },
  { id: "M06", genero: "men", categoria: "abrigos", vistas: ["lado", "espalda"], nombre: "Performance Hoodie", linea: "CORE", etiqueta: "Lanzamiento", precio: 46.99, mercado: 62, colorFoto: "BLACK",
    descripcion: "Para calentar, viajar y vivir. Estructura limpia, sin ruido." },
  { id: "M07", genero: "men", categoria: "tops", vistas: ["espalda"], nombre: "Long Sleeve Top", linea: "RUN", precio: 24.99, mercado: 35, colorFoto: "BLACK",
    descripcion: "Manga larga ligera con puño largo para correr y entrenar." },
  { id: "M08", genero: "men", categoria: "bottoms", vistas: ["lado", "espalda"], ajustada: true, nombre: "Performance Legging", linea: "PRO", precio: 29.99, mercado: 40, colorFoto: "BLACK",
    descripcion: "Compresión media que se queda en su sitio. Opaca y resistente." },
  { id: "M09", genero: "men", categoria: "bottoms", vistas: ["lado", "espalda"], ajustada: true, nombre: "Performance Legging con bolsillo", linea: "PRO", precio: 31.99, mercado: 45, colorFoto: "BLACK",
    descripcion: "Todo lo del Performance Legging, con bolsillo lateral para el teléfono." },
  { id: "M10", genero: "men", categoria: "shorts", vistas: ["lado", "espalda"], ajustada: true, nombre: "Performance Shorts con bolsillo", linea: "FLEX", precio: 23.99, mercado: 35, colorFoto: "BLACK",
    descripcion: "Short ajustado de largo medio con bolsillo para el teléfono." },

  // ---------- MUJER ----------
  { id: "W01", genero: "women", categoria: "tops", vistas: ["lado", "espalda"], nombre: "Flex Sports Bra", linea: "FLEX", precio: 29.99, mercado: 45, colorFoto: "BLACK",
    descripcion: "Soporte medio con banda firme y tacto suave." },
  { id: "W02", genero: "women", categoria: "tops", vistas: ["lado", "espalda"], nombre: "Flex Long Sleeve Top", linea: "FLEX", precio: 29.99, mercado: 45, colorFoto: "BLACK",
    descripcion: "Segunda piel de manga larga con thumbhole." },
  { id: "W03", genero: "women", categoria: "tops", vistas: ["lado", "espalda"], nombre: "Flex Tank Top", linea: "FLEX", precio: 19.99, mercado: 30, colorFoto: "LIME",
    descripcion: "Tank ligero y suave que se mueve contigo." },
  { id: "W04", genero: "women", categoria: "bottoms", vistas: ["lado", "espalda"], ajustada: true, nombre: "Flex Leggings", linea: "FLEX", precio: 49.99, mercado: 65, colorFoto: "BLACK",
    descripcion: "Cintura alta, compresión media y squat-proof." },
  { id: "W05", genero: "women", categoria: "bottoms", vistas: ["lado", "espalda"], ajustada: true, nombre: "Flex Flare Leggings", linea: "FLEX", precio: 44.99, mercado: 60, colorFoto: "MAUVE",
    descripcion: "Pierna flare y cintura alta, del gym a la calle." },
  { id: "W06", genero: "women", categoria: "abrigos", vistas: ["lado", "espalda"], nombre: "Performance Hoodie", linea: "CORE", etiqueta: "Lanzamiento", precio: 46.99, mercado: 62, colorFoto: "STEEL_GRAY",
    descripcion: "Hoodie de corte limpio para entrenar y para todo lo demás." },
  { id: "W07", genero: "women", categoria: "shorts", vistas: ["lado", "espalda"], ajustada: true, nombre: "Flex Biker Shorts", linea: "FLEX", precio: 29.99, mercado: 45, colorFoto: "MAUVE",
    descripcion: "Biker de cintura alta y compresión media. No se enrolla." },
  { id: "W08", genero: "women", categoria: "abrigos", vistas: ["lado", "espalda"], nombre: "Cropped Jacket", linea: "RUN", precio: 49.99, mercado: 65, colorFoto: "MAUVE",
    descripcion: "Chaqueta ligera de cuello alto con cierre frontal." },
  { id: "W09", genero: "women", categoria: "bottoms", vistas: ["lado", "espalda"], nombre: "Performance Sweatpant", linea: "CORE", precio: 34.99, mercado: 50, colorFoto: "BLACK",
    descripcion: "Relaxed y cómodo para antes y después de entrenar." },
  { id: "W10", genero: "women", categoria: "sets", ajustada: true, vistas: ["lado", "espalda"], nombre: "Flex Cutout Set", linea: "FLEX", precio: 84.99, mercado: 100, colorFoto: "LIME",
    descripcion: "Top manga larga con cutout frontal + legging. Un set completo." },

  // ---------- NUEVAS DEL DOSIER (fotos de las publicaciones de Instagram) ----------
  { id: "M11", genero: "men", categoria: "accesorios", vistas: ["lado", "espalda"], nombre: "Performance Socks", linea: "CORE", masColores: ["CLOUD"], precio: 4.99, mercado: 8, colorFoto: "BLACK", tallas: ["39–42", "43–46"],
    descripcion: "Calcetines con compresión ligera y soporte en el arco. Se venden por par: elige cada color que quieras." },
  { id: "W11", genero: "women", categoria: "sets", vistas: ["lado", "espalda"], ajustada: true, nombre: "Flex Seamless Set", linea: "FLEX", precio: 79.99, mercado: 95, colorFoto: "MAUVE",
    descripcion: "Set sin costuras: top manga larga + legging. Moldea y no se transparenta." },
  { id: "W12", genero: "women", categoria: "tops", vistas: ["lado", "espalda"], nombre: "Flex Racerback Bra", linea: "FLEX", precio: 24.99, mercado: 40, colorFoto: "LIME",
    descripcion: "Espalda deportiva racerback con soporte medio." },
  { id: "W13", genero: "women", categoria: "vestidos", vistas: ["lado", "espalda"], nombre: "Flex Sports Dress", linea: "FLEX", precio: 44.99, mercado: 60, colorFoto: "BLACK",
    descripcion: "Vestido deportivo con short interno. Del court a la calle." },
  { id: "W14", genero: "women", categoria: "accesorios", vistas: ["lado", "espalda"], nombre: "Flex Headband", linea: "FLEX", precio: 4.99, mercado: 14, colorFoto: "MAUVE", tallas: ["Única"],
    descripcion: "Cinta deportiva antideslizante que absorbe el sudor." },
  { id: "W15", genero: "women", categoria: "accesorios", nombre: "High Socks", linea: "CORE", precio: 4.99, mercado: 8, colorFoto: "CLOUD", tallas: ["35–38", "39–42"],
    descripcion: "Calcetines altos con compresión ligera. Se venden por par: elige cada color que quieras." },

  // ---------- ACCESORIOS (aparecen en Hombre y Mujer) ----------
  { id: "A01", genero: "unisex", categoria: "accesorios", vistas: ["lado"], nombre: "Performance Cap", linea: "CORE", etiqueta: "Lanzamiento", precio: 13.99, mercado: 28, colorFoto: "BLACK",
    descripcion: "Gorra ligera y ajustable con logo bordado." },
].map((p) => {
  let colores = [...PALETA[p.genero], ...(p.masColores || [])].filter((c) => !(p.ajustada && c === "CLOUD"));
  // El color de la foto va primero, para que lo que se ve sea lo que se elige.
  if (p.colorFoto) colores = [p.colorFoto, ...colores.filter((c) => c !== p.colorFoto)];
  return {
    foto: `img/fotos/${p.id}.jpg`,
    // Ficha técnica: viene de fichas.js (generado desde el RFQ v2)
    ficha: (window.ZEVIX_FICHAS || {})[p.id],
    colores,
    tallas: TALLAS[p.genero],
    ...p,
  };
});

// ---------- "Complétalo con": pieza que se sugiere al abrir cada prenda ----------
// Para cambiar una sugerencia, cambia el ID de la derecha. Los sets completos no llevan sugerencia.
window.ZEVIX_COMBINA = {
  // Mujer
  W01: ["W04", "W07"], W02: ["W04", "W05"], W03: ["W07", "W04"], W04: ["W01", "W12"], W05: ["W12", "W02"],
  W06: ["W09"], W07: ["W12", "W03"], W08: ["W04", "W01"], W09: ["W06"], W12: ["W04", "W07"],
  W13: ["W14"], W14: ["W12", "W04"], W15: ["W04", "W07"],
  // Hombre
  M01: ["M05", "M04"], M02: ["M04", "M05"], M03: ["M10", "M04"], M04: ["M03", "M01"], M05: ["M06", "M01"],
  M06: ["M05"], M07: ["M08", "M04"], M08: ["M07", "M10"], M09: ["M07", "M03"], M10: ["M03", "M02"],
  M11: ["M04", "M10"], A01: ["M01", "W12"],
};
