# Alvelapp · Revisión del prototipo y plan de la Fase 1

*1 de diciembre de 2026. Nada de esto está construido todavía: espera el visto bueno de Miguel.*

---

## 1. Qué hay hecho hoy

Lo único que existe es el prototipo **"Alvelopedia"**, un diseño interactivo hecho en el lienzo de diseño de Claude (https://claude.ai/artifact/9e1NeqBk44QTBfavqdqJfw). No he encontrado ningún otro código: ni repositorio en GitHub ni carpetas en tu ordenador conectadas a este proyecto. Si tienes algo más en otro sitio, dímelo.

### Las tres pantallas

| Pantalla | Qué se ve |
|---|---|
| **1 · Inicio** | Cabecera verde con el nombre "alvelopedia", tu pueblo (Vélez-Blanco) y un buscador. Pestañas para elegir tipo de anuncio. En el centro, 8 **burbujas pixel art que flotan** (Frutos secos, Ganadería, Aromáticas, Aceite, Vino, Miel, Servicios, Otros). Al tocar una se abren sus subcategorías (por ejemplo Almendra, Pistacho, Nuez). Debajo, un botón amarillo "Publica tu anuncio" y la lista "Cerca de ti" con anuncios de ejemplo. Abajo, una barra con Inicio, Mapa, "+", Mensajes y Perfil. |
| **2 · Ficha de producto** | Un anuncio de ejemplo ("Almendra ecológica en cáscara", Finca El Chaparral): foto, precio orientativo, cantidad, variedad, cosecha, descripción, ficha del vendedor, mapita de "ubicación aproximada" y botones de Chat y WhatsApp. |
| **3 · Publicar anuncio** | Formulario: Ofrezco / Busco, categoría con iconos, producto, cantidad y unidad, precio o "a convenir", ubicación, prácticas (ecológico, regenerativo, variedad local) y fotos. |

### Con qué está hecho

Es un **boceto de diseño, no una app de verdad**. Funciona como una maqueta muy realista: se puede tocar, los botones responden y las burbujas se mueven, pero:

- No guarda nada. Los anuncios están escritos a mano dentro del propio diseño.
- No hay cuentas, ni base de datos, ni servidor.
- Está en un formato propio del lienzo de diseño de Claude, que solo funciona ahí. No se puede instalar en un móvil ni publicar como web.

Por dentro usa HTML y CSS (el lenguaje con el que se dibujan las páginas web) y un poco de JavaScript (el que las hace interactivas). Los iconos pixel art están "dibujados" como pequeñas cuadrículas de texto, y las burbujas se generan con una fórmula.

### Qué se puede aprovechar

Mucho, aunque no como código tal cual:

- **El estilo visual entero**: la paleta (verde oliva #3E5C2F, crema #F7F2E8, ocre #D9A441, tierra #9A4124), los bordes gruesos con sombra dura, las fuentes pixel. Encaja con el brief.
- **Las burbujas pixel art**: son casi exactamente lo que pide el **hub orbital**. Las 5 secciones del hub pueden ser estas burbujas, girando alrededor del logo en lugar de flotar sueltas.
- **Los iconos pixel** (casa, mapa, campana, lupa, usuario, "+"...) se pueden copiar a la app real.
- **Los recorridos y la distribución de las pantallas** (lista → ficha → publicar) sirven de guía para el tablón.
- **Los textos y datos de ejemplo** (Finca El Chaparral, almendra Guara...) sirven de semilla para los datos ficticios.

### Lo que choca con el brief nuevo y habrá que cambiar

| En el prototipo | Lo que dice el brief |
|---|---|
| Nombre "Alvelopedia" | "Alvelapp" |
| Botón **Chat** y pestaña **Mensajes** | No hay chat interno: formulario de contacto por correo y WhatsApp opcional |
| Categorías por producto (Almendra, Cereal, Vino...) | Producto / Servicio / Empleo / Otros, con subcategorías gestionadas desde el panel. Las del prototipo pasan a ser subcategorías (por ejemplo, Producto › Alimentación) |
| "a 3 km" de distancia | Solo municipio. Nunca ubicación exacta de personas |
| Hasta 6 fotos | Máximo 3 |
| Barra inferior: Inicio, Mapa, +, Mensajes, Perfil | Las 5 secciones (Tablón, AlVelAl, Mapa, Productos, Mi espacio) |
| Sin caducidad, distintivos ni denuncias | Caducidad 30/60/90 días, distintivos, botón Denunciar (Fase 2) |
| Solo en español | Español e inglés desde el principio |

---

## 2. ¿Mantener la tecnología o cambiarla?

**Recomendación: construir la app con la propuesta del brief.** No es "cambiar" nada, porque el prototipo no tiene una tecnología de app que conservar: es un boceto. Lo que sí conservamos es su aspecto.

Explicado sin jerga, cada pieza es:

| Pieza | Qué es | Por qué esta |
|---|---|---|
| **Next.js + React** | El "armazón" con el que se construyen las pantallas de la app. | Es de lo más usado del mundo: cualquier programador que contrate AlVelAl mañana lo conocerá. Permite que la app se instale en el móvil como si fuera una app normal (PWA). |
| **TypeScript** | Una forma más estricta de escribir el código, que avisa de errores antes de que lleguen al usuario. | Menos fallos tontos y más fácil de mantener. |
| **Tailwind** | Un sistema para dar estilo (colores, tamaños) de forma ordenada. | Mantiene la paleta del altiplano en un único sitio. |
| **Supabase** | El "almacén": guarda usuarios, anuncios, documentos y fotos, y se encarga del inicio de sesión. | Gratis para el piloto. Aplica los permisos en la propia base de datos, que es lo que pide el brief para los documentos de socios. Los datos se pueden alojar en Europa. |
| **Vercel** | El "escaparate": publica la app en internet con un enlace. | Cada cambio se publica solo y genera un enlace de prueba. Gratis para el piloto. |
| **GitHub** | El "archivo": guarda todo el código y su historial de cambios. | Estándar del sector. Nada se pierde y se puede volver atrás. |
| **Phaser o PixiJS** | El "motor de videojuego" para el mapa vivo y la aldea. | Solo hace falta a partir de la Fase 4. En la Fase 1 el hub se puede hacer sin él. |

---

## 3. Plan de la Fase 1 (Base)

Objetivo: al terminar tendrás un enlace que abres en el móvil, ves las nubes abrirse, llegas al hub con las 5 burbujas girando, puedes crear una cuenta, entrar al tablón con anuncios ficticios y publicar uno. Tú, como admin, tendrás un panel donde dar roles y editar los enlaces de "Hazte socio" y "Dona".

### Paso 0 · Cuentas (lo haces tú, con mis instrucciones)
Crear GitHub, Supabase, Vercel y Resend (ver docs/DECISIONES.md y la lista de abajo). Me das acceso al repositorio y me pasas las claves por el sitio seguro que te indique, nunca por el chat.

### Paso 1 · El esqueleto
- Proyecto Next.js con la paleta y las fuentes del prototipo.
- Español e inglés: todos los textos en dos archivos de traducción, con un selector de idioma.
- Que se pueda "instalar" en la pantalla de inicio del móvil (PWA), con icono provisional.
- Primera publicación en Vercel con su enlace, aunque esté casi vacía.

### Paso 2 · Pantalla de carga
- Nubes pixel art que se abren y dejan ver el logo "alvelapp" (provisional, hasta que tengas el definitivo).
- Dura lo que tarde en cargar, mínimo 1,5 s; se puede saltar con un toque; sin animación si el móvil tiene activado "reducir movimiento".

### Paso 3 · Hub orbital y barra inferior
- Logo en el centro y 5 burbujas (reaprovechando las del prototipo) orbitando despacio.
- Se pueden arrastrar para girarlas, con inercia; un arrastre no abre la sección por error.
- Las tres llamadas a la acción siempre visibles: Crear cuenta, Hazte socio, Apoya / Dona (las dos últimas llevan a los enlaces que pongas en el panel).
- Barra inferior fija con las 5 secciones. AlVelAl, Mapa y Productos muestran de momento una pantalla bonita de "Próximamente".

### Paso 4 · Cuentas y Mi espacio básico
- Registro como persona o como entidad/empresa, con correo y contraseña o con enlace mágico al correo.
- Datos: nombre público (puede ser alias), municipio (de una lista cerrada del territorio), casilla de "tengo 14 años o más" y aceptación de la privacidad.
- Mi espacio: ver y editar mi perfil, mis anuncios, cerrar sesión, enlace al portal actual de socios (landscape.computer). Botones de "exportar mis datos" y "borrar mi cuenta" (el borrado completo puede quedar para la Fase 6, pero el botón y la petición estarán).

### Paso 5 · Roles y permisos
- Separados como pide el brief: tipo de perfil (persona/entidad), estado de socio (no socio, pendiente, verificado) y rol (usuario, equipo, admin).
- Los permisos se aplican en la base de datos, no solo ocultando botones. Prepararé una prueba que lo demuestre: un usuario normal intentando leer algo que no le toca y fallando.

### Paso 6 · Panel de gestión mínimo (/admin)
- Usuarios: buscar, cambiar rol, marcar como socio.
- Configuración: enlaces de "Hazte socio" y "Dona", texto de portada.
- Categorías y subcategorías del tablón (lista editable sencilla; la gestión completa es Fase 2).
- Registro de actividad: quién cambió qué y cuándo.

### Paso 7 · Tablón adaptado
- Lista cronológica de anuncios con el estilo del prototipo, "Busco" en tonos tierra y "Ofrezco" en verdes.
- Filtros por tipo, categoría y subcategoría, municipio y texto.
- Ficha del anuncio (como la del prototipo, sin chat ni distancia).
- Publicar: título, descripción, tipo, categoría, subcategoría, municipio y hasta 3 fotos ligeras.
- Se puede leer sin cuenta; publicar exige cuenta.
- **Queda para la Fase 2**: contacto por correo, denuncias y moderación, caducidad, distintivos y límite diario.

### Paso 8 · Datos de ejemplo y textos legales provisionales
- Unos 25–30 anuncios ficticios repartidos por el territorio, varios usuarios de ejemplo (uno de cada rol) para que puedas probarlo todo.
- Plantillas de aviso legal, privacidad, cookies y condiciones del tablón, marcadas "PENDIENTE DE REVISIÓN LEGAL".
- docs/ASSETS.md con la lista de dibujos que hacen falta y su tamaño, por si quieres dibujar alguno.

### Paso 9 · Entrega
- Enlace de prueba y una guía paso a paso para probarlo en tu móvil y en el ordenador.

Iré publicando un enlace de prueba al final de cada paso para que veas el avance, y no pasaré a la Fase 2 sin tu visto bueno.

---

## 4. Cuentas que tienes que crear y su coste

Precios aproximados a fecha de hoy; los confirmamos al crear cada cuenta.

| Cuenta | Para qué | Coste en el piloto | Coste si crece |
|---|---|---|---|
| **GitHub** (organización de AlVelAl) | Guardar el código | Gratis | Gratis para lo que necesitamos |
| **Supabase** | Base de datos, cuentas, fotos y documentos | Gratis (500 MB de datos, 1 GB de archivos, 50.000 usuarios al mes). Ojo: el proyecto gratuito se "duerme" si pasa una semana sin uso; se despierta con un clic. | Plan Pro, unos 25 $/mes |
| **Vercel** | Publicar la app con un enlace | Gratis (plan Hobby) | Plan Pro, unos 20 $/mes por persona. Las condiciones del plan gratuito no permiten uso comercial; para el piloto vale, para el lanzamiento oficial de AlVelAl habrá que decidir. |
| **Resend** | Enviar los correos (enlace mágico, contacto del tablón, avisos) | Gratis (3.000 correos al mes, 100 al día) | Unos 20 $/mes a partir de 50.000 correos |
| **Dominio** (opcional) | Una dirección propia, tipo alvelapp.org, y poder enviar correos a cualquier persona | 10–15 €/año, o gratis si AlVelAl presta un subdominio (app.alvelal.org) | Igual |

**Total del piloto: 0 €**, o 10–15 €/año si compras un dominio.
