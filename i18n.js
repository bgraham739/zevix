/*
  ZEVIX — idiomas de la tienda y del showroom.
  La web está escrita en español; este archivo la traduce al vuelo al idioma elegido.
  Para agregar otro idioma: añade una entrada en IDIOMAS y un diccionario en TEXTOS (misma clave en español).
  El idioma se elige con el botón ES/EN, con ?lang=en en el enlace, o según el idioma del navegador.
*/
(function () {
  const IDIOMAS = { es: "Español", en: "English" };
  const CLAVE = "zevix-idioma";

  const TEXTOS = {
    en: {
      // Página y navegación
      // Mi cuenta y pago nuevo (dic. 2026)
      "No encontramos prendas con esa búsqueda. Prueba otra palabra.": "No products match that search. Try another word.",
      "prendas": "items",
      "prenda": "item",
      "Escribe el nombre, tipo o color de la prenda.": "Type the product name, type or color.",
      "Busca: legging, hoodie, medias, negro, mujer…": "Search: legging, hoodie, socks, black, women…",
      "Buscar prendas": "Search products",
      "Buscar": "Search",
    "Con tu cuenta ves tus compras, el estado de cada envío y tus datos quedan listos para la próxima compra.": "With your account you see your purchases, each shipment’s status, and your details stay ready for next time.",
    "Listo, tu contraseña cambió y ya entraste a tu cuenta.": "Done, your password changed and you’re signed in.",
    "Te enviamos un código. Revisa tu correo (y spam).": "We sent you a code. Check your email (and spam).",
    "Escribe el código de 6 números.": "Enter the 6-digit code.",
    "← Volver a iniciar sesión": "← Back to sign in",
    "Ya tengo un código": "I already have a code",
    "Cambiar mi contraseña": "Change my password",
    "Enviarme el código": "Send me the code",
    "Código de 6 números": "6-digit code",
    "Escribe el código de 6 números que te enviamos y tu contraseña nueva.": "Enter the 6-digit code we sent you and your new password.",
    "Escribe el correo de tu cuenta y te enviaremos un código de 6 números.": "Enter your account email and we’ll send you a 6-digit code.",
    "Recupera tu contraseña": "Reset your password",
    "¿Olvidaste tu contraseña?": "Forgot your password?",
      "Mis pedidos": "My orders",
      "Historial": "History",
      "Ajustes": "Settings",
      "Cambiar contraseña": "Change password",
      "Contraseña actual": "Current password",
      "Contraseña nueva": "New password",
      "Repite la contraseña nueva": "Repeat new password",
      "Seguir comprando": "Keep shopping",
      "Escribe tu contraseña actual.": "Enter your current password.",
      "Las contraseñas nuevas no coinciden.": "The new passwords don’t match.",
      "Contraseña cambiada.": "Password changed.",
      "ya puedes seguir comprando": "you can keep shopping",
      "No tienes pedidos en camino. Mira tus compras anteriores en Historial.": "You have no orders on the way. See past purchases in History.",
      "¿Compraste sin cuenta?": "Bought without an account?",
      "Consulta tu pedido aquí": "Check your order here",
      "País": "Country",
      "Ciudad": "City",
      "Provincia / estado": "Province / state",
      "Código postal (ZIP)": "Postal code (ZIP)",
      "Escribe tu dirección.": "Enter your address.",
      "Escribe la ciudad.": "Enter your city.",
      "Escribe tu teléfono / WhatsApp.": "Enter your phone / WhatsApp.",
      "Es la dirección donde recibirás tus pedidos. PayPal la tendrá lista al pagar.": "This is where you'll receive your orders. PayPal will have it ready when you pay.",
      "Mi cuenta": "My account",
      "Iniciar sesión": "Sign in",
      "Crear cuenta": "Create account",
      "Entrar": "Sign in",
      "Crear mi cuenta": "Create my account",
      "Nombre y apellido": "Full name",
      "Contraseña": "Password",
      "Mis compras": "My purchases",
      "Mis datos": "My details",
      "Teléfono / WhatsApp": "Phone / WhatsApp",
      "Guardar mis datos": "Save my details",
      "Cerrar sesión": "Sign out",
      "Datos guardados.": "Details saved.",
      "Pagar": "Pay",
      "Se calcula en PayPal": "Calculated in PayPal",
      "envío": "shipping",
      "Hola": "Hi",
      "Compras como": "Shopping as",
      "PayPal ya tendrá tu correo y nombre.": "PayPal will already have your email and name.",
      "Inicia sesión o crea tu cuenta": "Sign in or create your account",
      "para guardar tus compras y tus datos (opcional).": "to save your purchases and details (optional).",
      "Última dirección de envío:": "Last shipping address:",
      "Tu dirección se guarda sola después de tu primera compra.": "Your address is saved automatically after your first purchase.",
      "Volver a comprar": "Buy again",
      "Todavía no tienes compras con esta cuenta.": "You have no purchases with this account yet.",
      "Escribe tu nombre.": "Enter your name.",
      "La contraseña debe tener al menos 8 caracteres.": "Password must be at least 8 characters.",
      "Cancelado": "Cancelled",
      "RD: gratis en Santo Domingo y el Distrito Nacional, resto del país RD$300. EE. UU. y Puerto Rico: US$5.99, gratis desde US$75.": "DR: free in Santo Domingo and the National District, rest of the country RD$300. US and Puerto Rico: US$5.99, free from US$75.",
      "Tu nombre, correo y dirección de envío los escribes una sola vez, en la ventana segura de PayPal (con tu cuenta PayPal o con tarjeta). ZEVIX no ve ni guarda los datos de tu tarjeta.": "You enter your name, email and shipping address only once, in PayPal’s secure window (with your PayPal account or a card). ZEVIX never sees or stores your card details.",
      "Con tu cuenta ves tus compras, el estado de cada envío y tus datos quedan listos para la próxima compra. ¿Olvidaste tu contraseña? Escríbenos por WhatsApp y te ayudamos.": "With your account you see your purchases and the status of each shipment, and your details are ready for next time. Forgot your password? Message us on WhatsApp and we’ll help.",
      "ZEVIX | Train. Push. Evolve.": "ZEVIX | Train. Push. Evolve.",
      "Navegación principal": "Main navigation",
      "Filosofía": "Philosophy",
      "Líneas": "Lines",
      "Mujer": "Women",
      "Hombre": "Men",
      "Ayuda": "Help",
      "Mi pedido": "My order",
      "Contacto": "Contact",
      "Abrir mi selección": "Open my bag",
      "Mi selección": "My bag",
      "Cambiar idioma": "Change language",
      // Portada
      "Ropa diseñada para quienes entrenan con propósito, viven con disciplina y evolucionan cada día.":
        "Apparel designed for people who train with purpose, live with discipline and evolve every day.",
      "Ver colección": "Shop the collection",
      "Nuestra filosofía": "Our philosophy",
      "Ropa ZEVIX": "ZEVIX apparel",
      "DISCIPLINA": "DISCIPLINE",
      "PROGRESO": "PROGRESS",
      "FUNCIONAL": "FUNCTIONAL",
      "CALIDAD": "QUALITY",
      "CONSISTENCIA": "CONSISTENCY",
      // Novedades y catálogo
      "Novedades": "New in",
      "Lo nuevo de ZEVIX": "New from ZEVIX",
      "Ver todo Mujer": "Shop all Women",
      "Ver todo Hombre": "Shop all Men",
      "ZEVIX Mujer": "ZEVIX Women",
      "ZEVIX Hombre": "ZEVIX Men",
      "Activewear premium y compresiva. Segunda piel, cero ruido.": "Premium compression activewear. Second skin, zero noise.",
      "Performance para el día a día, con fuerza silenciosa y corte preciso.": "Everyday performance, with quiet strength and a precise cut.",
      "Activa JavaScript para ver el catálogo.": "Turn on JavaScript to see the catalog.",
      "Foto próximamente": "Photo coming soon",
      "Ver prenda": "View item",
      "Ver prenda →": "View item →",
      "Todo": "All",
      "Todas las líneas": "All lines",
      "Todos": "All",
      "Color": "Color",
      "Color:": "Color:",
      "Color ·": "Color ·",
      "Filtrar por": "Filter by",
      "No hay prendas con esa combinación todavía.": "No items match that combination yet.",
      "Ver todo": "View all",
      "Vistas": "Views",
      "Frente": "Front",
      "Lado": "Side",
      "Espalda": "Back",
      "Talla": "Size",
      "Guía de tallas": "Size guide",
      "Agregar a mi selección": "Add to bag",
      "Compartir esta prenda": "Share this item",
      "Ver dónde va mi paquete →": "Track my package →",
      "Complétalo con": "Complete the look",
      // Reseñas
      "Reseñas": "Reviews",
      "reseña": "review",
      "reseñas": "reviews",
      "Escribir una reseña": "Write a review",
      "Solo para compras verificadas: usa el número de pedido y el correo de tu compra.": "Verified purchases only: use your order number and the email from your purchase.",
      "Calificación": "Rating",
      "Número de pedido (ZX-…)": "Order number (ZX-…)",
      "Correo de tu compra": "Email used for your purchase",
      "Tu nombre (opcional)": "Your name (optional)",
      "Tu nombre": "Your name",
      "Tu reseña": "Your review",
      "¿Qué te pareció? Ajuste, tela, talla…": "What did you think? Fit, fabric, size…",
      "Enviar reseña": "Submit review",
      "Enviando…": "Sending…",
      "Compra verificada": "Verified purchase",
      "Aún no hay reseñas de esta prenda. ¿La compraste? Sé la primera persona en opinar.": "No reviews for this item yet. Bought it? Be the first to share your thoughts.",
      "Lo que dicen quienes ya entrenan con ZEVIX": "What people training in ZEVIX are saying",
      "Elige de 1 a 5 estrellas.": "Choose 1 to 5 stars.",
      "Cuéntanos un poco más (mínimo 10 letras).": "Tell us a bit more (at least 10 characters).",
      "¡Gracias! Tu reseña se publicará cuando la revisemos.": "Thank you! Your review will appear once we check it.",
      "No pudimos enviar tu reseña.": "We couldn't send your review.",
      "No encontramos un pedido con ese número y correo.": "We couldn't find an order with that number and email.",
      "Solo puedes reseñar prendas que compraste en este pedido.": "You can only review items you bought in this order.",
      "Este pedido fue cancelado.": "This order was cancelled.",
      "Ver →": "View →",
      "Elige una talla primero.": "Choose a size first.",
      "Elige una talla primero": "Choose a size first",
      "✓ Agregado a tu selección ·": "✓ Added to your bag ·",
      "✓ Agregado a tu selección": "✓ Added to your bag",
      "Ver mi selección": "View my bag",
      "Prenda agregada a tu selección": "Item added to your bag",
      "Enlace copiado": "Link copied",
      "Cerrar": "Close",
      "Lanzamiento": "Launch",
      "Única": "One size",
      "Tela": "Fabric",
      "Ajuste": "Fit",
      "Beneficios": "Benefits",
      // Categorías
      "Tops": "Tops",
      "Leggings y pantalones": "Leggings & pants",
      "Shorts": "Shorts",
      "Hoodies y chaquetas": "Hoodies & jackets",
      "Sets": "Sets",
      "Vestidos": "Dresses",
      "Accesorios": "Accessories",
      // Colores
      "Negro": "Black",
      "Gris acero": "Steel gray",
      "Azul marino": "Navy",
      "Olivo": "Olive",
      "Blanco nube": "Cloud white",
      "Mocha": "Mocha",
      "Salvia": "Sage",
      "Malva": "Mauve",
      "Lima ZEVIX": "ZEVIX lime",
      "Azul nube": "Cloud blue",
      "Lavanda": "Lavender",
      // Filosofía y valores
      "Filosofía de marca": "Brand philosophy",
      "Más que ropa deportiva.": "More than sportswear.",
      "Propósito": "Purpose",
      "ZEVIX existe para acompañar a personas que están en constante mejora — física, mental y profesional — con ropa que se siente tan seria sobre el progreso como ellas.":
        "ZEVIX exists for people who are always improving — physically, mentally and professionally — with apparel that takes progress as seriously as they do.",
      "Misión": "Mission",
      "Diseñar ropa de performance minimalista y premium que elimine fricciones entre el entrenamiento y la vida diaria.":
        "To design minimalist, premium performance apparel that removes friction between training and daily life.",
      "Visión": "Vision",
      "Ser la marca de referencia en Latinoamérica para “performance lifestyle”, entre el rendimiento técnico y el estilo urbano.":
        "To be Latin America’s reference brand for “performance lifestyle”, between technical performance and urban style.",
      "Valores": "Values",
      "Sin ruido. Sin exceso. Con intención.": "No noise. No excess. With intention.",
      "Disciplina": "Discipline",
      "Comunicación directa, sin excusas ni motivación barata.": "Direct communication, no excuses and no cheap motivation.",
      "Progreso": "Progress",
      "Cada colección cuenta con una evolución y un sentido de avance.": "Every collection carries an evolution and a sense of moving forward.",
      "Minimalismo funcional": "Functional minimalism",
      "Cada detalle cumple un propósito. Nada decorativo, todo útil.": "Every detail has a purpose. Nothing decorative, everything useful.",
      "Calidad silenciosa": "Quiet quality",
      "El lujo se nota en la tela, el corte y la sensación, no en el logo.": "Luxury shows in the fabric, the cut and the feel — not the logo.",
      "Consistencia": "Consistency",
      "Una identidad que se repite en cada punto de contacto de la marca.": "One identity, repeated at every brand touchpoint.",
      // Líneas
      "Línea de producto": "Product lines",
      "Un ecosistema pensado para entrenar, rendir y vivir.": "An ecosystem built to train, perform and live.",
      "Básicos de entrenamiento": "Training essentials",
      "Versátiles, esenciales y pensados para un rendimiento constante.": "Versatile, essential and built for consistent performance.",
      "Ver línea →": "View line →",
      "Alto rendimiento": "High performance",
      "Diseño técnico para intensidades reales y sesiones exigentes.": "Technical design for real intensity and demanding sessions.",
      "Movilidad y estilo": "Mobility and style",
      "Un equilibrio perfecto entre libertad de movimiento y estética.": "The perfect balance between freedom of movement and style.",
      "Running premium": "Premium running",
      "Performance ligera para desplazamientos rápidos y exigentes.": "Lightweight performance for fast, demanding runs.",
      "Equipo de máxima exigencia": "Gear for maximum demand",
      "Para quienes entrenan con disciplina y buscan un nivel superior.": "For those who train with discipline and want the next level.",
      // Lanzamiento
      "Cápsula 01 · Lanzamiento": "Capsule 01 · Launch",
      "Empieza con cuatro piezas clave.": "Start with four key pieces.",
      "Playera, shorts, hoodie y gorra. Lo esencial para entrenar y para todo lo demás. Elige una pieza y mira la colección.":
        "Tee, shorts, hoodie and cap. The essentials for training and everything else. Pick a piece and explore the collection.",
      "Ver playeras": "View tees",
      "Playera": "Tee",
      "Ver →": "View →",
      "Ver shorts": "View shorts",
      "Ver hoodies": "View hoodies",
      "Hoodie": "Hoodie",
      "Ver gorras": "View caps",
      "Gorra": "Cap",
      // Colección destacada
      "Colección destacada": "Featured collection",
      "Performance wear con diseño que se ve como se siente.": "Performance wear that looks the way it feels.",
      "Un set de alto rendimiento pensado para entrenar con fuerza y vivir con estilo. Corte técnico, compresión discreta y una presencia visual que no necesita ruido para destacar.":
        "A high-performance set made to train hard and live in style. Technical cut, subtle compression and a presence that doesn’t need noise to stand out.",
      "Compresión suave y soporte durante el movimiento.": "Soft compression and support while you move.",
      "Thumb hole y construcción pensada en la ejecución.": "Thumbholes and construction built for performance.",
      "Minimal design con un ajuste premium y limpio.": "Minimal design with a clean, premium fit.",
      "Ver mujer": "Shop women",
      "Ver Flex Cutout Set": "Shop the Flex Cutout Set",
      "Ver Flex Cutout Set →": "Shop the Flex Cutout Set →",
      "Ver hombre": "Shop men",
      "¿Por qué ZEVIX?": "Why ZEVIX?",
      "Más que ropa, una forma de entrenar y evolucionar.": "More than apparel — a way to train and evolve.",
      "Prendas diseñadas para moverse con fuerza, precisión y comodidad real.": "Pieces designed to move with strength, precision and real comfort.",
      "Sin exceso. Cada detalle tiene función, cada línea tiene intención.": "No excess. Every detail has a function, every line has intention.",
      "Materiales y corte que transmiten calidad sin necesidad de volumen visual.": "Materials and cut that show quality without visual noise.",
      "Detalles que marcan la diferencia": "Details that make the difference",
      "Construido para rendimiento real.": "Built for real performance.",
      "Junta la manga durante el entrenamiento sin perder libertad de movimiento.": "Keeps the sleeve in place while you train, without limiting movement.",
      "Soporte sutil y realce que mejora la silueta sin forzar la forma.": "Subtle support and lift that enhances your shape without forcing it.",
      "Diseño pensado para realzar y sostener con una sensación elegante.": "Designed to lift and support with an elegant feel.",
      "Textura técnica, caída premium y comodidad constante durante la sesión.": "Technical texture, premium drape and constant comfort throughout your session.",
      // Comunidad
      "Comunidad ZEVIX": "ZEVIX Community",
      "Acceso anticipado a drops, retos mensuales y lanzamientos.": "Early access to drops, monthly challenges and launches.",
      "Quiero acceso anticipado": "Get early access",
      "Lo que se siente en entrenamiento, se repite en comunidad.": "What you feel in training, you share in community.",
      "Toca cualquier publicación para ver la prenda.": "Tap any post to see the item.",
      "Entrena, comparte y etiquétanos con": "Train, share and tag us with",
      // Fit guide
      "Una prenda pensada para moverse con precisión.": "Apparel made to move with precision.",
      "La colección ZEVIX está diseñada con un ajuste de compresión controlada, cuerpo ajustado y libertad funcional. Si buscas un look más ceñido, la talla natural es la recomendada; si prefieres más soltura, sube medio tamaño.":
        "The ZEVIX collection is designed with controlled compression, a fitted body and functional freedom. For a snug look, take your usual size; for a looser feel, size up.",
      "Ver guía de tallas": "View size guide",
      "Comprime de forma controlada": "Controlled compression",
      "Sin fricción ni rigidez": "No chafing, no stiffness",
      "Se mueve con tu rutina": "Moves with your routine",
      // Calidad
      "Calidad ZEVIX": "ZEVIX quality",
      "Lo que exigimos a cada prenda.": "What we demand from every piece.",
      "Lo pedimos a nuestros fabricantes y lo comprobamos en cada muestra antes de producir.": "We require it from our manufacturers and check it on every sample before production.",
      "Leggings y bikers probados en sentadilla con luz: no transparentan en ningún color.": "Leggings and bikers squat-tested under light: not see-through in any color.",
      "Costuras planas": "Flat seams",
      "Costuras planas que no rozan la piel, incluso en entrenamientos largos.": "Flat seams that don’t rub your skin, even on long workouts.",
      "Color que dura": "Lasting color",
      "No se destiñe al lavarla, al sudar ni con el roce.": "Won’t fade with washing, sweat or friction.",
      "Sin bolitas": "No pilling",
      "La tela no hace bolitas con el uso.": "The fabric doesn’t pill with wear.",
      "No encoge": "No shrinking",
      "Mantiene su talla después de lavarla.": "Keeps its size after washing.",
      "Tela segura": "Safe fabric",
      "Telas libres de sustancias dañinas para la piel.": "Fabrics free of substances harmful to skin.",
      // Preguntas frecuentes
      "Preguntas frecuentes.": "Frequently asked questions.",
      "¿Cómo compro?": "How do I buy?",
      "Elige color y talla, toca “Agregar a mi selección” y abre “Mi selección”. Ahí pagas con tarjeta, con el envío incluido.":
        "Choose a color and size, tap “Add to bag” and open “My bag”. There you pay by card, shipping included.",
      "¿Cómo pago?": "How do I pay?",
      "Con PayPal o con tarjeta de crédito o débito (no necesitas cuenta PayPal), aquí mismo en la tienda. El envío se paga junto con la compra.":
        "With PayPal or a credit or debit card (no PayPal account needed), right here in the store. Shipping is paid together with your purchase.",
      "¿Hacen envíos?": "Do you ship?",
      "Sí. En República Dominicana el envío es gratis en Santo Domingo y el Distrito Nacional, y cuesta RD$300 al resto del país. A Estados Unidos y Puerto Rico cuesta US$5.99 y es gratis en pedidos desde US$75 (necesitamos la dirección exacta con ZIP).":
        "Yes. In the Dominican Republic shipping is free in Santo Domingo and the Distrito Nacional, and RD$300 to the rest of the country. Shipping to the United States and Puerto Rico is US$5.99, free on orders of US$75 or more (we need your exact address with ZIP code).",
      "¿Puedo cambiar la talla?": "Can I exchange the size?",
      "Sí. Escríbenos por WhatsApp y te indicamos cómo hacer el cambio. La prenda debe estar sin uso y con su etiqueta.":
        "Yes. Message us on WhatsApp and we’ll tell you how. The item must be unworn and with its tag.",
      "¿Qué talla elijo?": "Which size should I choose?",
      "Revisa la guía de tallas. Si estás entre dos tallas: la natural para un ajuste ceñido; la mayor si prefieres más soltura.":
        "Check the size guide. If you’re between sizes: your usual size for a snug fit; the larger one for a looser feel.",
      "¿Cómo cuido mi ropa ZEVIX?": "How do I care for my ZEVIX apparel?",
      "Lava en frío y del revés, sin suavizante ni cloro. Seca al aire y no planches los logos. Así la tela conserva su elasticidad.":
        "Wash cold and inside out, no softener or bleach. Air dry and don’t iron the logos. That keeps the fabric’s stretch.",
      "Colección": "Collection",
      // Mi selección y pago
      "Todavía no has agregado prendas. Elige color y talla en el catálogo y pulsa “Agregar a mi selección”.":
        "You haven’t added anything yet. Choose a color and size in the catalog and tap “Add to bag”.",
      "Subtotal": "Subtotal",
      "¿Cómo quieres pagar?": "How would you like to pay?",
      "Coordinar por WhatsApp": "Arrange via WhatsApp",
      "Te confirmamos disponibilidad, envío y forma de pago.": "We’ll confirm availability, shipping and payment.",
      "Tarjeta de crédito o débito": "Credit or debit card",
      "Pagas aquí mismo, sin salir de la tienda. Envío a domicilio.": "Pay right here without leaving the store. Home delivery.",
      "Tu nombre (opcional)": "Your name (optional)",
      "Ciudad / sector (opcional)": "City / area (optional)",
      "Enviar pedido por WhatsApp": "Send order via WhatsApp",
      "Te respondemos por WhatsApp para cerrar el pedido. Aún no se cobra nada.": "We’ll reply on WhatsApp to complete your order. You won’t be charged yet.",
      "Dirección de envío": "Shipping address",
      "Nombre y apellido *": "Full name *",
      "Correo electrónico *": "Email *",
      "Teléfono / WhatsApp *": "Phone / WhatsApp *",
      "País *": "Country *",
      "Dirección (calle, número, edificio) *": "Address (street, number, building) *",
      "Apartamento, sector o referencia": "Apartment, area or landmark",
      "Ciudad *": "City *",
      "Provincia / estado *": "Province / state *",
      "Código postal": "Postal code",
      "Dirección exacta (número y calle) *": "Exact street address (number and street) *",
      "Calle, número y edificio *": "Street, number and building *",
      "Apto, suite o unidad": "Apt, suite or unit",
      "Sector y referencia": "Area and landmark",
      "Ciudad / municipio *": "City / municipality *",
      "Provincia *": "Province *",
      "Estado *": "State *",
      "Código postal (ZIP) *": "ZIP code *",
      "Ej.: Calle 5 #12, Edif. A": "E.g.: Calle 5 #12, Bldg. A",
      "Elige tu país": "Choose your country",
      "Otro país (todavía no enviamos)": "Other country (we don’t ship there yet)",
      "Elige la provincia": "Choose the province",
      "Elige el estado": "Choose the state",
      "Elige el país": "Choose the country",
      "Envío": "Shipping",
      "Total": "Total",
      "Gratis": "Free",
      "Entrega estimada:": "Estimated delivery:",
      "Envío gratis desde": "Free shipping from",
      "Envío gratis en Santo Domingo y el Distrito Nacional. Resto del país: RD$300.":
        "Free shipping in Santo Domingo and the Distrito Nacional. Rest of the country: RD$300.",
      "Envío US$5.99 (gratis desde US$75). Escribe la dirección exacta: número y calle, ciudad, estado y ZIP.":
        "Shipping US$5.99 (free from US$75). Enter your exact address: number and street, city, state and ZIP.",
      "Pagar con tarjeta": "Pay by card",
      "Se abrirá una ventana de pago seguro con PayPal: paga con tu cuenta PayPal o con tarjeta. ZEVIX no ve ni guarda los datos de tu tarjeta.":
        "A secure PayPal payment window will open: pay with your PayPal account or a card. ZEVIX never sees or stores your card details.",
      "Paga con PayPal o con tarjeta de débito o crédito. Tus datos los procesa PayPal; ZEVIX no los ve ni los guarda.":
        "Pay with PayPal or a debit or credit card. Your details are processed by PayPal; ZEVIX never sees or stores them.",
      "Conectando con el pago…": "Connecting to payment…",
      "El pago todavía no está activo. Intenta más tarde.": "Payment is not active yet. Please try again later.",
      "No se pudo cargar PayPal. Revisa tu internet e intenta de nuevo.": "PayPal could not load. Check your connection and try again.",
      "No pudimos iniciar el pago. Intenta de nuevo.": "We couldn't start the payment. Please try again.",
      "No pudimos completar el pago. No se hizo ningún cobro. Intenta de nuevo.": "We couldn't complete the payment. You were not charged. Please try again.",
      "Tu número de pedido:": "Your order number:",
      "Guárdalo para consultar tu pedido en “Mi pedido”.": "Keep it to check your order in “My order”.",
      "Todavía no enviamos a ese país con pago en línea. Escríbenos por WhatsApp y lo coordinamos.":
        "We don’t ship to that country with online payment yet. Message us on WhatsApp and we’ll arrange it.",
      "Todavía no enviamos a ese país con pago en línea.": "We don’t ship to that country with online payment yet.",
      "Completa los campos marcados con *.": "Please fill in the fields marked with *.",
      "Revisa el correo electrónico.": "Please check your email address.",
      "Escribe el código postal (ZIP) de 5 dígitos.": "Enter your 5-digit ZIP code.",
      "Escribe la dirección exacta: número y calle.": "Enter your exact address: number and street.",
      "Elige la provincia de envío.": "Choose the shipping province.",
      "Elige el estado de envío.": "Choose the shipping state.",
      "Faltan datos de la dirección de envío.": "Some shipping address details are missing.",
      "Tu selección está vacía.": "Your bag is empty.",
      "Una prenda ya no está disponible.": "An item is no longer available.",
      "Cantidad no válida.": "Invalid quantity.",
      "El pago con tarjeta todavía no está activo en esta versión de prueba. Puedes enviar tu pedido por WhatsApp.":
        "Card payment isn’t active in this test version yet. You can send your order via WhatsApp.",
      "No pudimos iniciar el pago. Intenta de nuevo o escríbenos por WhatsApp.": "We couldn’t start the payment. Try again or message us on WhatsApp.",
      "Pago seguro": "Secure payment",
      "Cargando el pago seguro…": "Loading secure payment…",
      "¡Gracias por tu compra!": "Thank you for your purchase!",
      "Recibimos tu pago. Te enviamos la confirmación por correo.": "We received your payment. We sent the confirmation to your email.",
      "¿A qué país enviamos tu pedido? *": "Which country are we shipping to? *",
      "Elige el país": "Choose the country",
      "Puerto Rico": "Puerto Rico",
      "Elige el país de envío.": "Choose the shipping country.",
      "Continuar al pago": "Continue to payment",
      "Revisa tu dirección antes de pagar": "Check your address before paying",
      "Enviaremos tu pedido exactamente a esta dirección. Si algo está mal, el paquete puede retrasarse o perderse.": "We’ll ship your order exactly to this address. If something is wrong, the package may be delayed or lost.",
      "Corregir": "Edit",
      "Está correcta · Pagar": "It’s correct · Pay",
      "Por ahora solo enviamos a República Dominicana, Estados Unidos y Puerto Rico.": "For now we only ship to the Dominican Republic, the United States and Puerto Rico.",
      "Coordinar mi entrega por WhatsApp": "Arrange my delivery on WhatsApp",
      "Todavía no enviamos a ese país.": "We don’t ship to that country yet.",
      "Agotado": "Sold out",
      "Agotada": "Sold out",
      "Seguir viendo la tienda": "Keep shopping",
      "Tu número de pedido:": "Your order number:",
      "Guárdalo para consultar tu pedido en “Mi pedido”.": "Save it to check your order in “My order”.",
      "¡Pago recibido! Te enviamos la confirmación por correo.": "Payment received! We sent you a confirmation email.",
      "Pago cancelado. Tu selección sigue guardada.": "Payment canceled. Your bag is still saved.",
      "Escríbenos por WhatsApp desde “Mi selección”.": "Message us on WhatsApp from “My bag”.",
      // Mi pedido
      "Escribe el número de pedido que recibiste al pagar (empieza con ZX-) y el correo que usaste.":
        "Enter the order number you got when paying (it starts with ZX-) and the email you used.",
      "Número de pedido": "Order number",
      "Correo electrónico": "Email",
      "Ver mi pedido": "View my order",
      "Buscando…": "Searching…",
      "Escribe tu número de pedido y tu correo.": "Enter your order number and email.",
      "No pudimos consultar el pedido.": "We couldn’t look up the order.",
      "No pudimos conectar. Intenta de nuevo.": "We couldn’t connect. Please try again.",
      "Pagado": "Paid",
      "Preparando": "Preparing",
      "Enviado": "Shipped",
      "Entregado": "Delivered",
      "Rastreo:": "Tracking:",
      "Este pedido fue cancelado. Escríbenos si tienes dudas.": "This order was canceled. Message us if you have questions.",
      "Tu número de rastreo llegará pronto.": "Your tracking number is coming soon.",
      "Se envía a:": "Ships to:",
      "Pedido de prueba (no se cobró dinero real).": "Test order (no real money was charged).",
      // Guía de tallas
      "Mujer (cm)": "Women (cm)",
      "Hombre (cm)": "Men (cm)",
      "Talla ": "Size ",
      "Busto": "Bust",
      "Cintura": "Waist",
      "Cadera": "Hips",
      "Pecho": "Chest",
      "Medidas del cuerpo, de referencia. Entre dos tallas, elige la mayor si prefieres más soltura. Gorra: talla única ajustable.":
        "Body measurements, for reference. Between two sizes, choose the larger one for a looser feel. Cap: one adjustable size.",
      // Envíos (zonas y países)
      "República Dominicana": "Dominican Republic",
      "Estados Unidos y Puerto Rico": "United States & Puerto Rico",
      "Estados Unidos": "United States",
      "Latinoamérica": "Latin America",
      "México": "Mexico",
      "Panamá": "Panama",
      "Perú": "Peru",
      "Canadá y España": "Canada & Spain",
      "Canadá": "Canada",
      "España": "Spain",
      "2–4 días hábiles": "2–4 business days",
      "3–6 días hábiles": "3–6 business days",
      "7–12 días hábiles": "7–12 business days",
      "8–15 días hábiles": "8–15 business days",
      // Descripciones de prendas
      "Playera esencial de secado rápido para entrenar todos los días.": "Essential quick-dry tee for everyday training.",
      "Compresión ligera y tacto premium para sesiones intensas.": "Light compression and a premium feel for intense sessions.",
      "Ligero y libre de hombros para entrenar sin límites.": "Lightweight with free shoulders to train without limits.",
      "Short atlético ligero con cintura elástica y cordón.": "Lightweight athletic shorts with elastic waist and drawcord.",
      "Jogger tapered con tobillo ajustado para entrenar y salir.": "Tapered joggers with cuffed ankles for training and going out.",
      "Para calentar, viajar y vivir. Estructura limpia, sin ruido.": "To warm up, travel and live. Clean structure, no noise.",
      "Manga larga ligera con puño largo para correr y entrenar.": "Lightweight long sleeve with long cuffs for running and training.",
      "Compresión media que se queda en su sitio. Opaca y resistente.": "Medium compression that stays in place. Opaque and durable.",
      "Performance Legging con bolsillo": "Performance Legging with pocket",
      "Todo lo del Performance Legging, con bolsillo lateral para el teléfono.": "Everything in the Performance Legging, plus a side phone pocket.",
      "Performance Shorts con bolsillo": "Performance Shorts with pocket",
      "Short ajustado de largo medio con bolsillo para el teléfono.": "Fitted mid-length shorts with a phone pocket.",
      "Soporte medio con banda firme y tacto suave.": "Medium support with a firm band and a soft feel.",
      "Segunda piel de manga larga con thumbhole.": "Second-skin long sleeve with thumbholes.",
      "Tank ligero y suave que se mueve contigo.": "Light, soft tank that moves with you.",
      "Cintura alta, compresión media y squat-proof.": "High waist, medium compression and squat-proof.",
      "Pierna flare y cintura alta, del gym a la calle.": "Flared leg and high waist, from the gym to the street.",
      "Hoodie de corte limpio para entrenar y para todo lo demás.": "Clean-cut hoodie for training and everything else.",
      "Biker de cintura alta y compresión media. No se enrolla.": "High-waist biker with medium compression. Doesn’t roll down.",
      "Chaqueta ligera de cuello alto con cierre frontal.": "Lightweight high-neck jacket with a front zip.",
      "Relaxed y cómodo para antes y después de entrenar.": "Relaxed and comfy for before and after training.",
      "Top manga larga con cutout frontal + legging. Un set completo.": "Long-sleeve top with front cut-out + leggings. A complete set.",
      "Calcetines con compresión ligera y soporte en el arco. Se venden por par: elige cada color que quieras.": "Socks with light compression and arch support. Sold per pair: pick each color you want.",
      "Set sin costuras: top manga larga + legging. Moldea y no se transparenta.": "Seamless set: long-sleeve top + leggings. Sculpting and not see-through.",
      "Espalda deportiva racerback con soporte medio.": "Sporty racerback with medium support.",
      "Vestido deportivo con short interno. Del court a la calle.": "Sport dress with built-in shorts. From the court to the street.",
      "Cinta deportiva antideslizante que absorbe el sudor.": "Non-slip, sweat-wicking sports headband.",
      "Calcetines altos con compresión ligera. Se venden por par: elige cada color que quieras.": "High socks with light compression. Sold per pair: pick each color you want.",
      "Gorra ligera y ajustable con logo bordado.": "Lightweight adjustable cap with embroidered logo.",
      // Fichas (tela, ajuste, beneficios)
      "88% poliéster / 12% elastano, jersey técnico": "88% polyester / 12% elastane, technical jersey",
      "Athletic fit, manga corta, cuello redondo": "Athletic fit, short sleeve, crew neck",
      "Transpirable, absorbe el sudor, secado rápido, elasticidad en 4 direcciones, acabado mate, tratamiento anti-olor":
        "Breathable, sweat-wicking, quick-dry, 4-way stretch, matte finish, anti-odor treatment",
      "80% nylon / 20% elastano": "80% nylon / 20% elastane",
      "Athletic/slim fit, manga corta raglán": "Athletic/slim fit, raglan short sleeve",
      "Compresión ligera-media, recuperación excelente, tacto premium, secado rápido": "Light-to-medium compression, excellent recovery, premium feel, quick-dry",
      "88% poliéster / 12% elastano": "88% polyester / 12% elastane",
      "Athletic fit, sisa deportiva, largo medio": "Athletic fit, sporty armholes, mid length",
      "Ligero, transpirable, secado rápido, libertad de movimiento": "Lightweight, breathable, quick-dry, freedom of movement",
      "88% poliéster / 12% elastano, tejido plano stretch": "88% polyester / 12% elastane, stretch woven",
      "Short atlético, entrepierna 7\" (18 cm)": "Athletic shorts, 7\" (18 cm) inseam",
      "Ligero, secado rápido, transpirable, elasticidad en 4 direcciones": "Lightweight, quick-dry, breathable, 4-way stretch",
      "85% nylon / 15% elastano": "85% nylon / 15% elastane",
      "Tapered/athletic, tobillo con puño ajustado": "Tapered/athletic, cuffed ankle",
      "Cómodo, transpirable, secado rápido, para entrenar y salir": "Comfortable, breathable, quick-dry, for training and going out",
      "French terry técnico (algodón/poliéster con 3–5% elastano)": "Technical French terry (cotton/polyester with 3–5% elastane)",
      "Estructura limpia, abrigo ligero para calentar y uso diario": "Clean structure, light warmth for warm-ups and daily wear",
      "Athletic/slim fit, manga larga": "Athletic/slim fit, long sleeve",
      "Transpirable, secado rápido, elasticidad en 4 direcciones": "Breathable, quick-dry, 4-way stretch",
      "78% nylon / 22% elastano": "78% nylon / 22% elastane",
      "Compresión media, largo completo": "Medium compression, full length",
      "Opaca (prueba de sentadilla), recuperación excelente, absorbe el sudor, anti-pilling": "Opaque (squat-tested), excellent recovery, sweat-wicking, anti-pilling",
      "Todo lo del M08 + bolsillos laterales para teléfono": "Everything in the M08 + side phone pockets",
      "Ajustado/compresivo, entrepierna 9\" (23 cm)": "Fitted/compression, 9\" (23 cm) inseam",
      "Secado rápido, transpirable, recuperación excelente": "Quick-dry, breathable, excellent recovery",
      "75% algodón peinado / 22% poliamida / 3% elastano": "75% combed cotton / 22% polyamide / 3% elastane",
      "Tallas 39–42 y 43–46": "Sizes 39–42 and 43–46",
      "Compresión ligera y transpirables. Se venden por par, en el color que elijas": "Light compression and breathable. Sold per pair, in the color you choose",
      "78% nylon / 22% elastano, doble capa": "78% nylon / 22% elastane, double layer",
      "Soporte medio, tirantes deportivos": "Medium support, sporty straps",
      "Soft-touch, recuperación excelente, acabado mate": "Soft-touch, excellent recovery, matte finish",
      "Second-skin, manga larga, largo crop": "Second-skin, long sleeve, cropped length",
      "Tacto suave, transpirable, secado rápido": "Soft feel, breathable, quick-dry",
      "88% poliéster / 12% elastano, jersey ligero": "88% polyester / 12% elastane, lightweight jersey",
      "Relaxed fit, sisa amplia, largo a la cadera": "Relaxed fit, wide armholes, hip length",
      "Ligero, suave, absorbe el sudor": "Lightweight, soft, sweat-wicking",
      "Cintura alta (10–12 cm), compresión media, largo completo": "High waist (10–12 cm), medium compression, full length",
      "Squat-proof (no transparenta), recuperación, absorbe el sudor, anti-pilling": "Squat-proof (not see-through), recovery, sweat-wicking, anti-pilling",
      "Cintura alta, ajustado hasta la rodilla, pierna flare": "High waist, fitted to the knee, flared leg",
      "Tacto premium, opaca, recuperación, cómoda para el día a día": "Premium feel, opaque, recovery, comfortable for everyday",
      "Estructura limpia, uso en entrenamiento y día a día": "Clean structure, for training and everyday wear",
      "Cintura alta, entrepierna 6\" (15 cm)": "High waist, 6\" (15 cm) inseam",
      "Squat-proof, compresión media, absorbe el sudor, recuperación": "Squat-proof, medium compression, sweat-wicking, recovery",
      "88% nylon / 12% elastano, tejido ligero": "88% nylon / 12% elastane, lightweight fabric",
      "Cropped athletic fit, cuello alto": "Cropped athletic fit, high neck",
      "Ligera, cortaviento suave, movilidad total": "Lightweight, soft windbreaker, full mobility",
      "Relaxed/tapered, cintura elástica": "Relaxed/tapered, elastic waist",
      "Cómodo, para antes y después de entrenar": "Comfortable, for before and after training",
      "Set ajustado: top manga larga con cutout frontal + legging": "Fitted set: long-sleeve top with front cut-out + leggings",
      "Tacto suave, absorbe el sudor, recuperación": "Soft feel, sweat-wicking, recovery",
      "90% nylon / 10% elastano, tejido circular sin costuras (seamless)": "90% nylon / 10% elastane, seamless circular knit",
      "Set ajustado: top manga larga crop + legging": "Fitted set: cropped long-sleeve top + leggings",
      "Máxima elasticidad, moldea, a prueba de sentadillas": "Maximum stretch, sculpting, squat-proof",
      "Soporte medio, espalda racerback": "Medium support, racerback",
      "Tela suave, transpirable, absorbe el sudor": "Soft, breathable, sweat-wicking fabric",
      "Ajustado arriba, falda con movimiento; largo medio muslo": "Fitted on top, flowing skirt; mid-thigh length",
      "Elástico y suave, no se transparenta, movimiento sin límites": "Stretchy and soft, not see-through, unlimited movement",
      "85% poliéster / 15% elastano": "85% polyester / 15% elastane",
      "Elástica, talla única": "Stretchy, one size",
      "Antideslizante, absorbe el sudor, cómoda": "Non-slip, sweat-wicking, comfortable",
      "Tallas 35–38 y 39–42": "Sizes 35–38 and 39–42",
      "100% poliéster técnico ligero (o nylon)": "100% lightweight technical polyester (or nylon)",
      "Talla única con ajuste trasero de hebilla metálica mate": "One size with matte metal back buckle",
      "Ligera, transpirable, ajustable": "Lightweight, breathable, adjustable",
      // Showroom
      "ZEVIX · Showroom": "ZEVIX · Showroom",
      "Volver a la tienda ZEVIX": "Back to the ZEVIX store",
      "Categorías": "Categories",
      "Ver mi bolsa": "View my bag",
      "Acciones": "Actions",
      "Pruébatelo tú": "Try it on",
      "Probar": "Try on",
      "Guardar": "Save",
      "Comparar con el look anterior": "Compare with the previous look",
      "Comparar": "Compare",
      "Compartir": "Share",
      "Prendas": "Items",
      "Prenda anterior": "Previous item",
      "Prenda siguiente": "Next item",
      "Prenda elegida": "Selected item",
      "Agregar a la bolsa": "Add to bag",
      "Muy pronto podrás subir tu foto y verte con la prenda puesta, sin salir del showroom.":
        "Soon you’ll be able to upload your photo and see yourself wearing the item, without leaving the showroom.",
      "Mientras tanto, elige tu color y talla, y si tienes dudas sobre el ajuste revisa la guía de tallas en la tienda.":
        "Meanwhile, choose your color and size, and if you’re unsure about the fit, check the size guide in the store.",
      "Ver la guía de la tienda": "View the store guide",
      "Entendido": "Got it",
      "Guardado en tus favoritos": "Saved to your favorites",
      "Quitado de favoritos": "Removed from favorites",
      "Elige otra prenda o color para comparar": "Pick another item or color to compare",
      "Modo demo: recorre el catálogo solo": "Demo mode: browses the catalog on its own",
      "Modo demo apagado": "Demo mode off",
    },
  };

  // Frases con partes variables (números, nombres)
  const PATRONES = {
    en: [
      [/^(\d+) prendas?$/, (m, n) => `${n} ${n === "1" ? "item" : "items"}`],
      [/^· (\d+) colores$/, (m, n) => `· ${n} colors`],
      [/^Color (.+)$/, (m, c) => `Color ${tr(c)}`],
      [/^Ver línea (.+)$/, (m, x) => `View ${x} line`],
      [/^Ver prendas de la línea (.+)$/, (m, x) => `View ${x} line items`],
      [/^Publicación ZEVIX: (.+)$/, (m, x) => `ZEVIX post: ${x}`],
      [/^(.+) color (.+)$/, (m, x, c) => `${x} in ${tr(c)}`],
      [/^Antes: (.+)$/, (m, x) => `Before: ${tr(x)}`],
      [/^(.+) — en tu bolsa$/, (m, x) => `${tr(x)} — in your bag`],
      [/^Talla (.+)$/, (m, x) => `Size ${tr(x)}`],
      [/^Ver (.+?)( →)?$/, (m, x, f) => `View ${x}${f || ""}`],
      [/^Envío gratis — (.+)$/, (m, x) => `Free shipping — ${tr(x)}`],
      [/^Envío — (.+)$/, (m, x) => `Shipping — ${tr(x)}`],
      [/^Color no disponible para (.+)\.$/, (m, x) => `Color not available for ${x}.`],
      [/^Talla no disponible para (.+)\.$/, (m, x) => `Size not available for ${x}.`],
    ],
  };

  const params = new URLSearchParams(location.search);
  let guardado = null;
  try { guardado = localStorage.getItem(CLAVE); } catch (e) {}
  const pedido = params.get("lang");
  const nav = (navigator.language || "es").slice(0, 2);
  const idioma = IDIOMAS[pedido] ? pedido : IDIOMAS[guardado] ? guardado : IDIOMAS[nav] ? nav : "es";
  if (IDIOMAS[pedido]) try { localStorage.setItem(CLAVE, pedido); } catch (e) {}
  document.documentElement.lang = idioma;

  const D = TEXTOS[idioma] || {};
  const P = PATRONES[idioma] || [];
  const MAYUS = {};
  Object.keys(D).forEach((k) => { MAYUS[k.toUpperCase()] = D[k].toUpperCase(); });

  function tr(texto) {
    if (idioma === "es" || texto == null) return texto;
    const s = String(texto);
    const limpio = s.replace(/\s+/g, " ").trim();
    if (!limpio) return s;
    let r = D[limpio];
    if (r == null && limpio === limpio.toUpperCase()) r = MAYUS[limpio];
    if (r == null) {
      for (const [re, fn] of P) {
        const m = limpio.match(re);
        if (m) { r = fn(...m); break; }
      }
    }
    // Frases con separador " · " (por ejemplo "FLEX · Sets")
    if (r == null && limpio.includes(" · ")) {
      const partes = limpio.split(" · ");
      const t = partes.map((x) => tr(x));
      if (t.some((x, i) => x !== partes[i])) r = t.join(" · ");
    }
    if (r == null || r === limpio) return s;
    const ini = s.match(/^\s*/)[0], fin = s.match(/\s*$/)[0];
    return ini + r + fin;
  }

  const ATRIBUTOS = ["placeholder", "aria-label", "title", "alt", "label"];
  function traducir(nodo) {
    if (idioma === "es" || !nodo) return;
    if (nodo.nodeType === 3) {
      const p = nodo.parentNode;
      if (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return;
      if (p && p.closest && p.closest("[data-no-traducir]")) return;
      const n = tr(nodo.nodeValue);
      if (n !== nodo.nodeValue) nodo.nodeValue = n;
      return;
    }
    if (nodo.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(nodo.nodeName)) return;
    if (nodo.hasAttribute("data-no-traducir")) return;
    const lista = [nodo, ...nodo.querySelectorAll("*")];
    for (const el of lista) {
      for (const a of ATRIBUTOS) {
        if (el.hasAttribute(a)) {
          const v = el.getAttribute(a), n = tr(v);
          if (n !== v) el.setAttribute(a, n);
        }
      }
    }
    const w = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
    const textos = [];
    while (w.nextNode()) textos.push(w.currentNode);
    textos.forEach(traducir);
  }

  function cambiarIdioma(nuevo) {
    try { localStorage.setItem(CLAVE, nuevo); } catch (e) {}
    const u = new URL(location.href);
    u.searchParams.delete("lang");
    location.replace(u.toString());
  }

  // Botones ES / EN (cualquier elemento con data-idiomas)
  function pintarSelector() {
    document.querySelectorAll("[data-idiomas]").forEach((box) => {
      box.setAttribute("data-no-traducir", "");
      box.innerHTML = Object.keys(IDIOMAS).map((c) =>
        `<button type="button" class="${c === idioma ? "activo" : ""}" data-idioma="${c}" aria-pressed="${c === idioma}" title="${IDIOMAS[c]}" lang="${c}">${c.toUpperCase()}</button>`).join("");
      box.setAttribute("aria-label", idioma === "es" ? "Idioma" : "Language");
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-idioma]");
    if (b && b.dataset.idioma !== idioma) cambiarIdioma(b.dataset.idioma);
  });

  window.ZEVIX_IDIOMA = idioma;
  window.ZEVIX_T = tr;

  function iniciar() {
    pintarSelector();
    if (idioma === "es") return;
    document.title = tr(document.title);
    traducir(document.body);
    new MutationObserver((cambios) => {
      for (const c of cambios) {
        if (c.type === "characterData") traducir(c.target);
        else if (c.type === "attributes") {
          const v = c.target.getAttribute(c.attributeName), n = tr(v);
          if (v != null && n !== v) c.target.setAttribute(c.attributeName, n);
        } else c.addedNodes.forEach(traducir);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
