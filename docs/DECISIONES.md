# Decisiones de Alvelapp

Cada decisión tomada, con su motivo. Las que aún esperan respuesta de Miguel están en [PENDIENTE.md](PENDIENTE.md).

## Tomadas

| Fecha | Decisión | Motivo | Quién |
|---|---|---|---|
| 2026-12-01 | El brief (`docs/VISION.md`) sustituye al alcance anterior, que solo cubría el tablón. | Lo pidió Miguel. | Miguel |
| 2026-12-01 | Alvelapp será una web instalable (PWA), primero para móvil, sin App Store ni Google Play en esta fase. | Una sola versión, se comparte con un enlace, sin revisiones de las tiendas. | Brief |
| 2026-12-01 | Sin pagos dentro de la app: donaciones y compras por enlaces externos. | Brief. | Brief |
| 2026-12-01 | El piloto usa solo datos ficticios. | Hasta que AlVelAl lo apruebe. | Brief |
| 2026-12-01 | Alvelapp sustituirá con el tiempo al portal alvelal.landscape.computer; mientras tanto, Mi espacio enlaza a él. | Brief, sección 7. | Brief |
| 2026-12-01 | Tecnología: Next.js + TypeScript + Tailwind, Supabase, Vercel y GitHub. Phaser o PixiJS solo desde la Fase 4. | No hay tecnología previa que conservar; es la propuesta del brief, muy extendida y bien documentada. | Miguel |
| 2026-12-01 | No existe organización de GitHub de AlVelAl: Miguel crea una gratuita para el piloto; la propiedad se podrá dar a AlVelAl más adelante. | Brief: el código no debe vivir en una cuenta personal. | Miguel |
| 2026-12-01 | Las cuentas (GitHub, Supabase, Vercel, Resend) se crean con el correo de AlVelAl de Miguel. | Que no dependan de un correo personal. | Miguel |
| 2026-12-01 | Correos de la app: se pedirá a AlVelAl un subdominio (tipo app.alvelal.org). Mientras tanto, acceso con contraseña. | Sin dominio propio los correos solo llegan a Miguel. | Miguel |
| 2026-12-01 | En los anuncios, el precio y todos los datos extra (cantidad, variedad, prácticas...) son opcionales. | Publicar debe ser rápido. | Miguel |
| 2026-12-01 | Barra inferior con las 5 secciones (Tablón, AlVelAl, Mapa, Productos, Mi espacio); tocar el logo vuelve al hub. | Coincide con el brief. | Miguel |
| 2026-12-01 | Logo "alvelapp": el logo de AlVelAl con la última L cambiada por dos P, redibujado en pixel art. | Variante reconocible del logo de AlVelAl. | Miguel |
| 2026-12-01 | Fuentes: Pixelify Sans para títulos y una fuente muy legible (Atkinson Hyperlegible o DM Sans) para el texto. | Brief: fuente pixel solo para títulos. | Miguel |
| 2026-12-01 | Código en GitHub `AlVelAl/alvelapp` (privado). | La organización la creó Miguel. | Miguel |
| 2026-12-01 | Sin claves de Supabase la app funciona en "modo demostración" con datos ficticios. | Se puede enseñar aunque falle la base de datos. | Claude |
| 2026-12-01 | La pantalla de carga solo se ve en la primera visita de cada sesión. | Verla en cada página cansaría. | Claude |
| 2026-12-01 | Fotos de anuncios: se reducen a 1280 px en WebP en el propio móvil antes de subirse. | Cobertura rural. | Claude |
| 2026-12-01 | Límite de 5 anuncios al día por persona (el equipo no tiene límite). | Anti-spam, pedido por el brief. Ajustable. | Claude |
| 2026-12-01 | El borrado de cuenta (RGPD) borra de verdad cuenta, perfil, anuncios y fotos. | Obligatorio por RGPD. | Claude |
| 2026-12-01 | Territorio: las 5 comarcas de AlVelAl (Altiplano de Granada, Guadix, Los Vélez, Alto Almanzora y Noroeste de Murcia), 82 municipios. | Confirmado por Miguel. | Miguel |
| 2026-12-01 | Contacto por correo: el anunciante ve el correo de quien le escribe (se avisa antes de enviar). Quien escribe nunca ve el del anunciante. | Para poder responder sin chat. | Miguel |
| 2026-12-01 | Al publicar, teléfono opcional (llamada y WhatsApp), visible para quien tenga cuenta. | Contacto directo para quien no le importe. | Miguel |
| 2026-12-01 | Límites: 10 mensajes al día, 5 anuncios al día por persona (el equipo sin límite), 3 denuncias ocultan un anuncio hasta revisión, aviso 5 días antes de caducar. Editables en el panel. | Anti-spam. | Miguel |
| 2026-12-01 | Motivos de denuncia sin "fuera del territorio". | Miguel no lo quiere. | Miguel |
| 2026-12-01 | El prototipo "Alvelopedia" se toma como referencia de diseño, no como código base. No se borra. | Es un boceto en el lienzo de diseño de Claude: no guarda datos ni se puede publicar como app. Su estilo, burbujas e iconos sí se reaprovechan. | Claude (análisis) |

## Aplicadas en la Fase 1 (dime si quieres cambiar alguna)

| Decisión propuesta | Motivo |
|---|---|
| Las 5 burbujas del hub reaprovechan las burbujas pixel art del prototipo. | Ya están hechas y encajan con la estética. |
| Las categorías del prototipo (Almendra, Aceite, Vino...) pasan a ser subcategorías de Producto. | El brief fija Producto / Servicio / Empleo / Otros como primer nivel. |
| Se quitan el Chat, la pestaña Mensajes y la distancia en km del prototipo. | El brief no quiere chat interno ni ubicaciones exactas. |
| Contacto, moderación, caducidad y distintivos del tablón quedan para la Fase 2. | Así lo ordena el brief; la Fase 1 adapta el tablón a la nueva estructura. |

## Aplicadas en la Fase 2 (dime si quieres cambiar alguna)

| Decisión propuesta | Motivo |
|---|---|
| El teléfono del anuncio lo ve solo quien tiene cuenta, y se puede marcar «también por WhatsApp». | Lo pidió Miguel; si se prefiere público es un cambio pequeño. |
| El correo del anunciante solo lo lee el servidor, con una clave secreta que vive en Vercel. | Nadie puede sacar correos desde el navegador. |
| Las denuncias se revisan por anuncio: «descartar y mostrar», «ocultar» u «ocultar y bloquear a quien lo publicó». | Una sola decisión cierra todas las denuncias de ese anuncio. |
| Una cuenta bloqueada no puede publicar, escribir ni denunciar, y sus anuncios dejan de verse. Se desbloquea desde Personas. | Moderación sin borrar nada. |
| Quien publica puede pausar, reanudar, renovar (30/60/90 días) y editar desde Mi espacio. Un anuncio ocultado por el equipo no lo puede volver a mostrar. | Brief. |
| El aviso de caducidad sale por correo una vez al día (8:00 en invierno, 9:00 en verano). | El plan gratuito de Vercel permite una tarea al día. |
| En una categoría, las empresas homologadas 4R o con certificado ecorregenerativo salen primero, marcadas «Destacado». Filtro «Solo socios y empresas verificadas». | Brief. |
| Los 4 límites (anuncios, mensajes, denuncias, días de aviso) se cambian en el panel, en «Enlaces y portada». | Ajustables sin tocar código. |

## Ajustes y avisos (2-12-2026)

| Decisión | Motivo | Quién |
|---|---|---|
| Pestaña Ajustes en Mi espacio: idioma, avisos, teléfono por defecto, contraseña y mis datos. | Lo pidió Miguel. | Miguel |
| Avisos dentro de la app (campanita), personalizables: anuncios nuevos de ninguna, algunas o todas las categorías y subcategorías, y de Ofrezco/Busco; avisos de AlVelAl, mensajes, caducidad y alta de socio. | Lo pidió Miguel («solo determinados productos, solo los avisos de AlVelAl, todo»). | Miguel |
| Por defecto nadie recibe avisos de anuncios nuevos; los de AlVelAl, mensajes, caducidad y socio vienen activados. | Evitar saturar la campanita al registrarse. | Claude |
| El equipo envía avisos de AlVelAl desde el panel (pestaña Avisos); no se pueden editar una vez enviados. | Sencillo y trazable. | Claude |
| Los mensajes por un anuncio siempre llegan por correo (no se pueden desactivar). | Es la única forma de responder. | Claude |
| Avisos al móvil (push) para más adelante. | En iPhone solo funcionan con la app instalada; es lo más laborioso. | Claude (Miguel de acuerdo) |


## Rediseño visual (2-12-2026)

| Decisión | Motivo | Quién |
|---|---|---|
| Pixel art solo en lo ilustrativo (paisaje, nubes, burbujas, iconos de secciones y categorías), más suave y con más colores, al estilo Dave the Diver. La interfaz usa iconos de línea, bordes finos y esquinas redondeadas. | Miguel veía la app «demasiado pixelada». | Miguel |
| Fondo del inicio: paisaje del altiplano en pixel art (sierra caliza, almendros en hileras), con versión vertical para móvil y horizontal para pantallas anchas. | Lo pidió Miguel con su foto. | Miguel |
| Apertura: las nubes (todas distintas) se abren, aparecen el logo de AlVelAl y el lema, y sobre el mismo paisaje salen las burbujas. Solo en el inicio y una vez por visita; se salta con un toque. | Lo pidió Miguel. | Miguel |
| Fuente de títulos: VT323 (licencia libre, de Google Fonts), muy parecida a VCR OSD Mono. | No descargamos VCR OSD Mono sin permiso ni con su licencia sin revisar; si Miguel prefiere la original, puede mandar el archivo. | Claude |
| El arte se genera con los programas de scripts/art, así se puede retocar y volver a generar. | Mantenimiento. | Claude |
| Inicio: la burbuja de AlVelAl va en el centro (sale la de Alvelapp); alrededor giran Tablón, Mapa, Productos, Mi espacio y Colabora, un poco más despacio. | Lo pidió Miguel: la del centro no hacía nada. | Miguel |
| Se quitan los botones del recuadro del inicio (Mi espacio / Crear cuenta, Hazte socio, Apoya/Dona). La burbuja «Colabora» lleva a una página con Hazte socio y Apoya/Dona. La barra de abajo sigue igual. | Una sola forma de entrar (las burbujas), sin repetir opciones. | Miguel |
| Mi espacio se dibuja como la silueta de una persona. | Lo pidió Miguel. | Miguel |
| En el paisaje del inicio, un tractor va y viene despacio entre los almendros y de vez en cuando cruza una bandada de pájaros. Con «reducir movimiento» no se mueven. | Lo pidió Miguel. | Miguel |
| «Productos» pasa a llamarse «Empresas 4R» (misma sección). | Lo pidió Miguel. | Miguel |
| La burbuja del centro es «La asociación», con el logo de AlVelAl dentro, y lleva a una página con quiénes somos, los 4 Retornos, web, redes y contacto. La web, el correo, el teléfono y las redes se editan en el panel (Configuración). | Lo pidió Miguel. | Miguel |
| Nueva burbuja «Servicios»: al tocarla, la órbita se para, Servicios va al centro y salen alrededor Convocatorias, Asesoramiento, Banco de maquinaria y Certificación ecorregenerativa. Cada servicio tiene su página; pedirlos desde la app queda para más adelante. | Lo pidió Miguel: separar lo práctico (servicios) de lo informativo (la asociación). | Miguel |
| Apertura: el logo de AlVelAl se encoge hasta quedar dentro de la burbuja del centro y el lema baja bajo las burbujas. Se quita el recuadro flotante. | Lo pidió Miguel. | Miguel |
| Avisos de AlVelAl con tipo (Aviso, Convocatoria, Jornada), publicados desde el panel. Salen arriba en el tablón (los 3 últimos de 60 días), en un tablón de corcho pixel art en el inicio (al lado en ordenador, debajo en móvil) y las convocatorias en su servicio. Más adelante podrán destacarse ahí anuncios de socios. | Lo pidió Miguel. Se reutilizan los avisos de la campanita en vez de crear un anuncio especial. | Miguel / Claude |
| El icono de la certificación es provisional (árbol con órbitas de átomo dibujado por Claude). | No tenemos el logo oficial; Miguel puede mandarlo. | Claude |
| Intro: el logo y el lema de la apertura van fijos en el centro de la pantalla y vuelan a su sitio al final (antes botaban por los cambios de tamaño de la página). Las nubes son semitransparentes y se desvanecen apartándose poco. | Lo pidió Miguel. | Miguel |
| El tablón de avisos de AlVelAl va debajo de las burbujas y el lema, también en ordenador. | Lo pidió Miguel. | Miguel |
| Paisaje: a la izquierda, el campo de almendros termina en un encinar que sube por una colina. El tractor da la vuelta al llegar al encinar. | Lo pidió Miguel. | Miguel |
| Servicio «CIAR»: Centro de Interpretación de la Agricultura Regenerativa (Chirivel). Ficha escrita con la web del CIAR: qué es, lo que ofrece, dirección y CIAR@alvelal.es para reservar visitas. | Lo pidió Miguel y mandó la web. | Miguel |
| En el inicio, bajo el lema, un rectángulo «Destacados» va pasando en bucle (cada 6 s) los avisos de AlVelAl y los anuncios del tablón que el equipo destaque desde el panel (pestañas Avisos y Anuncios). Si no hay ninguno destacado, salen los 3 últimos avisos. | Lo pidió Miguel. Así más adelante se pueden destacar anuncios de socios. | Miguel |
| Pestañas interiores en pixel art con los colores de AlVelAl: cabecera verde fija en degradado por escalones con trama, fondo crema con grano, tarjetas de papel con grano y borde de madera de 2 px, colores en franjas y botones con bisel. Sin paisaje ni nubes en la cabecera. | Lo pidió Miguel (el paisaje en la cabecera no era lo que buscaba). | Miguel |
| Tablón con primera división: Todo / De la gente / De AlVelAl. «De la gente» tiene los filtros de siempre; «De AlVelAl» filtra por General, Eventos y Convocatorias. En «Todo» salen mezclados por fecha. Los tipos de aviso se llaman ahora General, Evento y Convocatoria. | Lo pidió Miguel. | Miguel |
| Textos que no son títulos en Lato (antes Atkinson Hyperlegible); los títulos siguen en la fuente pixel VT323. | Coherencia con el resto de comunicaciones de AlVelAl (lo pidió Miguel). | Miguel |
| El tablón vuelve a ser solo de la gente (Todos / Ofrezco / Busco y categorías). Las noticias de AlVelAl salen en «Últimas noticias» (inicio y La asociación, en bucle) y en una pantalla nueva con todo el histórico (/noticias), que se abre al pulsar el recuadro. Se quita la opción de «destacar» del panel. | Lo pidió Miguel. | Miguel |
| Barra de abajo con un botón central (burbuja con el logo de AlVelAl) que lleva al inicio; se quita el logo de AlVelApp de arriba a la izquierda. | Lo pidió Miguel. | Miguel |
| Mapa (Fase 4) en pixel art con perspectiva casi isométrica, relieve real (datos abiertos de elevación) y los colores del menú de inicio. El norte queda arriba a la derecha. | Lo pidió Miguel. | Miguel |
| El terreno se divide en tres zonas: natural, mixta y económica, cada una con lo suyo (bosque y sierras; dehesas, laderas y zonas erosionadas; cultivos). Se calculan con los espacios protegidos, la altura y la pendiente. | Lo pidió Miguel. | Miguel / Claude |
| El contorno del territorio y los puntos de ejemplo salen del mapa resumen de AlVelAl 2026, de forma aproximada, hasta tener el GeoJSON oficial. | No hay GeoJSON del territorio todavía. | Claude |
| Las fotos de los globos son de Wikimedia Commons (con su autor); si una no carga, sale el icono. Se cambiarán por fotos propias de AlVelAl. | Lo pidió Miguel (imágenes reales del territorio). | Claude |
| Las noticias con tipo de mapa (plantación, restauración, evento…) salen en el mapa 30 días. | Lo pidió Miguel: que lo que se publica tenga reflejo en el mapa. | Miguel |
| Los avatares de socios pasean cerca de su pueblo, nunca en su finca exacta, y solo si el socio lo activa en Mi espacio. | Privacidad. | Claude |
| Mapa v2: norte arriba y sur abajo, visto desde el sur con el suelo inclinado; mucho más detalle (40 px por km) y zoom hasta ×3, cargando el mapa por baldosas según lo que se ve. | Lo pidió Miguel con imágenes de referencia. | Miguel |
| Zonas del mapa según la filosofía de AlVelAl: natural (lo no cultivado, también cárcavas y zonas degradadas), agrícola (cultivos y pastos) y económica (pueblos y polígonos). Sustituye a «mixta». | Lo pidió Miguel (alvelal.es/nuestra-filosofia). | Miguel |
| El mapa ocupa toda la pantalla, con la información como en un videojuego: barras de los retornos, botones de capas, paneles de Retornos y Leyenda, zonas abajo y globos con marco. | Lo pidió Miguel. | Miguel |
| Mapa v4: al ampliar (zoom ×4 a ×16) el terreno se pinta en la propia app con el estilo de las hojas de referencia de Miguel: cultivos por filas (trigo, cebada, lavanda, salvia, tomillo, romero, azafrán, viña, huerta), almendros en flor, olivos, encinas, pinos, casas, cortijos, iglesia, molino, colmenas, alambique, ríos con orillas y puentes. Los animales y personas son los de sus hojas; lo demás se dibuja con su paleta. Los colores del mapa de lejos se igualan a los de cerca. | Lo pidió Miguel con hojas de sprites y escenas de referencia. Los tamaños entre sprites no son proporcionales (estilo de juego). | Miguel |
| Mapa v5 (borrón y cuenta nueva): una sola imagen pequeña (unos 1.460×800 px, 9 px por km) con el estilo de la escena del río de Miguel tal cual: vista isométrica con el norte arriba, hierba lima, bancales de tierra oscura, río azul con orillas de arena, caminos, parcelas en rombo, árboles redondos, casas con tejados de colores, molinos. El zoom va del territorio completo a ×3 y solo amplía la misma imagen: no cambia de estilo. De momento sin animales ni personas. | Lo pidió Miguel: que al ampliar no cambie el estilo, sprites de tamaño intermedio y algo representativo, no hiperdetallado. | Miguel |
| El viaje del inicio (v6) se dibuja en vivo en un solo lienzo a pantalla completa, en vez de con fotogramas: el scroll mueve la cámara y los textos, y la vida (viento, animales, gente) no se para. El mismo lienzo es el fondo del menú. Motor en `src/components/hub/viaje/motor` (ritmos en `TRAMOS` y `RITMO` de `viaje.js`; las 17 cifras en `datos-cifras.js`); textos en `messages` → `viaje`. Pendiente: composición para móvil en vertical e inglés. | Lo pidió Miguel (23-12-2026). | Miguel |
