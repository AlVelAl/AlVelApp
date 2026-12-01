# Alvelapp: brief de producto para Claude Code

> Documento de referencia. Guárdalo en la raíz del proyecto como `docs/VISION.md`.
> Autor: Miguel (Área de Casos de Negocio, AlVelAl). Miguel NO programa: explícale cada decisión técnica en español claro, sin jerga, y pregúntale antes de cualquier decisión difícil de deshacer.

## 1. Qué es

Alvelapp es la app gratuita de AlVelAl, una asociación de agricultura regenerativa del sureste de España (Altiplano de Granada, Los Vélez y Noroeste de Murcia, ~1 millón de ha). Debe servir a la vez para:

1. Captar socios.
2. Dar mejor servicio a los socios actuales.
3. Mover la economía del territorio (oferta y demanda entre personas y empresas).
4. Promocionar AlVelAl fuera del territorio.

No habrá pagos dentro de la app. Las donaciones y las compras se hacen fuera, mediante enlaces externos.

**Fase actual: piloto.** Miguel lo construye solo para comprobar si la idea tiene sentido y después enseñarlo al equipo. Esto tiene tres consecuencias:
- Se prioriza lo que más luce en una demo: el hub, el tablón, el mapa con la aldea y las fichas de servicios.
- Se trabaja con **datos de ejemplo ficticios**, sin datos reales de socios ni documentos reales, hasta que AlVelAl lo apruebe.
- La arquitectura debe estar preparada para crecer sin tener que rehacerla.

## 2. Plataforma y stack (a validar)

- **Web app instalable (PWA), primero para móvil**, que también funcione en ordenador. No se publica en App Store ni Google Play en esta fase. Así hay una sola base de código, se comparte con un enlace y no hay que pasar revisiones de las tiendas.
- Antes de proponer nada, **revisa el proyecto existente** (hoy solo cubre el tablón tipo "mil anuncios"). Conserva su stack si es razonable. Si propones cambiarlo, explica por qué y pide confirmación.
- Propuesta por defecto si no hay nada sólido:
  - Frontend: Next.js (React) + TypeScript + Tailwind.
  - Backend: Supabase (cuentas, base de datos Postgres con Row Level Security, almacenamiento de archivos, correos).
  - Mapa pixel art: Phaser 3 o PixiJS, dentro de un componente React.
  - Despliegue: Vercel. El repositorio va en una cuenta u organización de GitHub **de AlVelAl**, no en una personal.
- Elige tecnologías mayoritarias y bien documentadas para que otra persona pueda mantener la app el día de mañana.
- Idiomas: español e inglés desde el principio (i18n). Todos los textos van en archivos de traducción, nunca escritos directamente en el código.
- Debe ir rápido con mala cobertura rural: imágenes ligeras, sprites en atlas y carga diferida del mapa.

## 3. Estética

- Pixel art amable, al estilo Stardew Valley: legible, cálido y sin saturar. Paleta inspirada en el paisaje del altiplano (ocres, verdes de almendro y encina, cielo azul).
- Fuente pixel solo para títulos. El texto largo va en una fuente legible.
- "Busco" en tonos tierra y "Ofrezco" en tonos verdes.
- Accesibilidad: contraste suficiente, botones grandes y respeto a `prefers-reduced-motion`. Ninguna animación debe bloquear el uso.
- Mientras no haya arte definitivo, usa placeholders con licencia libre (por ejemplo, packs CC0) y documenta en `docs/ASSETS.md` qué sprite hace falta y en qué tamaño. Miguel quiere dibujar parte del arte él mismo.

## 4. Estructura de la app

### 4.1 Pantalla de carga
- Nubes pixel art que se abren y dejan ver el logo "alvelapp" (una variante del logo de AlVelAl).
- **Es la pantalla de carga real**: se muestra mientras se cargan los datos y los sprites, y dura lo que tarde la carga.
  - Duración mínima de ~1,5 s para que la animación se llegue a ver.
  - Si la carga tarda, las nubes se quedan en un bucle suave.
  - Se puede saltar con un toque en cuanto todo esté listo.

### 4.2 Menú principal (hub orbital)
- Logo "alvelapp" en el centro y 5 círculos orbitando muy despacio a su alrededor.
- El usuario puede arrastrar los círculos para girarlos, con inercia. Hay que distinguir bien un arrastre de un toque (umbral de movimiento) para que no se abran secciones sin querer.
- Además del hub, **siempre hay una barra inferior fija** con las mismas secciones y el acceso a la cuenta. El hub es la portada, no la única forma de moverse por la app.
- Las 5 secciones:
  1. Tablón
  2. AlVelAl: servicios y proyectos
  3. Mapa
  4. Productos regenerativos
  5. Mi espacio
- En el hub y en el mapa se ven siempre tres llamadas a la acción: **Crear cuenta**, **Hazte socio** y **Apoya / Dona**. Las dos últimas llevan a enlaces o formularios externos que configura el admin.

### 4.3 Tablón (oferta y demanda)
- Feed cronológico con todos los anuncios.
- Filtros por tipo (Busco / Ofrezco), por categoría (Producto / Servicio / Empleo / Otros) con sus subcategorías, por municipio o comarca, y por texto libre.
- Botón "+" para publicar: título, descripción, tipo, categoría, subcategoría, municipio, fotos opcionales (máximo 3) y caducidad (30, 60 o 90 días; se puede renovar).
- Las subcategorías se gestionan desde el panel de administración, no en el código. Una propuesta inicial:
  - Producto: alimentación, plantas y semillas, ganado, maquinaria y aperos, insumos, artesanía, otros.
  - Servicio: trabajos agrícolas, asesoramiento, formación, turismo, transporte, construcción y oficios, otros.
- Para contactar con el anunciante hay un formulario: el mensaje le llega por correo sin que el remitente vea su dirección. Opcionalmente, el anunciante puede mostrar un enlace de WhatsApp. No hay chat interno.
- Cualquiera puede leer el tablón sin cuenta. Para publicar o contactar hay que tener cuenta.
- Moderación: botón "Denunciar", cola de revisión para el equipo, posibilidad de ocultar anuncios y bloquear usuarios, y límite de publicaciones por día.
- Distintivos en los anuncios: "Socio", "Empresa homologada 4R" y "Certificación ecorregenerativa". Solo los asigna el equipo.
- **Puente con Productos regenerativos:**
  - Los anuncios de empresas verificadas llevan distintivo y pueden aparecer destacados o con prioridad en su categoría.
  - Cuando alguien busca o filtra un producto, el tablón sugiere al final "Productos regenerativos relacionados", que enlaza al directorio.

### 4.4 AlVelAl: servicios y proyectos
No es un único feed. Tiene tres bloques, por este orden:
1. **Convocatorias abiertas**: fondos y ayudas periódicas (por ejemplo, el Fondo Esencias, el Fondo Semilla o el Fondo Seto). Cada una con su estado (próximamente, abierta, cerrada), su fecha límite y una cuenta atrás, un botón "Avísame" que envía una notificación o un correo, y un enlace o formulario para solicitarla.
2. **Servicios permanentes**: catálogo en fichas (banco de maquinaria compartida, asesoramiento técnico, formación y talleres, homologación 4 Retornos, certificación ecorregenerativa, apoyo a la comercialización...). Cada ficha termina en una acción: "Solicitar", "Reservar" o "Contactar". La reserva de maquinaria empieza como un formulario de solicitud que revisa el equipo. Más adelante podrá tener un calendario.
3. **Proyectos**: fichas organizadas por los 4 Retornos (natural, económico, social e inspiración), con fotos, texto e indicadores. Cada proyecto que tenga ubicación aparece también en el mapa.

Una ficha de servicio indica a quién va dirigida: público general, solo socios o socios con condiciones especiales.

Los proyectos se pueden consultar de dos formas, con un interruptor **Mapa / Lista**. En la vista de lista se filtran por retorno, comarca y estado (en marcha o terminado). El mismo interruptor está disponible en la sección Mapa.

### 4.5 Mapa vivo
- Mapa ilustrado en pixel art del territorio de AlVelAl. Es una ilustración estilizada, no un mapa GIS: comarcas, sierras, pueblos principales y espacios naturales.
  - El contorno del territorio sale del GeoJSON oficial (`TERRITORIO_ALVELAL_DEF.geojson`, que Miguel aportará).
  - Los municipios se colocan por coordenadas sobre la ilustración.
- **Capas por los 4 Retornos**, igual que la leyenda del mapa oficial de AlVelAl 2026:
  - Natural: fincas, restauración de zonas naturales.
  - Económico: empresas asociadas, centros de procesamiento.
  - Social: banco de maquinaria, cursos.
  - Inspiración: festivales, coloquios, rutas, centro de interpretación.
- **Barras de objetivos**, una por retorno como mínimo, de estilo "barra de progreso de juego". Los valores los introduce el equipo desde el panel y no se calculan a partir de los usuarios de la app. Ejemplos:
  - Natural: árboles o arbustos plantados, hectáreas en restauración.
  - Económico: empresas homologadas y certificadas.
  - Social: número de socios, reservas de maquinaria.
  - Inspiración: personas en eventos, usuarios de la app.
  - Cada objetivo grande se divide en hitos.
- **La aldea común** (al estilo Clash of Clans): una aldea pixel art en el mapa, compartida por toda la comunidad. Tiene **un edificio o zona por retorno**:
  - Natural: vivero y bosque.
  - Económico: mercado.
  - Social: plaza y cobertizo del banco de maquinaria.
  - Inspiración: escenario de festival.
- Cada hito de la barra de un retorno sube de nivel su edificio, que cambia de sprite y añade detalles.
- El nivel general de la aldea es la suma de los cuatro, y cada subida de nivel lanza una pequeña celebración.
- El resto del mapa también evoluciona con los hitos: más árboles, ríos con agua, animales.
- Todo se configura desde el panel: hitos, niveles y el sprite de cada nivel. No hay lógica escrita a mano para cada hito.
- **Personajes**:
  - Cada usuario puede crear un avatar sencillo: unas pocas combinaciones de pelo, ropa, sombrero, color y accesorio.
  - El avatar pasea dentro de su comarca, **más o menos alrededor de su municipio**: un radio amplio con una posición aproximada que nunca coincide con una ubicación exacta.
  - El nombre que se muestra es el que elija el usuario, que puede ser un alias.
  - Ocultar el avatar del mapa es una opción del perfil.
  - Al tocar un personaje se ve el nombre público y el enlace al perfil público, si existe.
  - Rendimiento: como máximo unos N personajes visibles a la vez, agrupados o muestreados cuando hay muchos.
- **Financiadores**: el equipo los da de alta (no se registran solos) y aparecen con un asset especial: un monumento, un bosquecillo con su nombre...
- Leyenda y botón para ocultar personajes, para quien prefiera ver solo el mapa.

### 4.6 Productos regenerativos
- Directorio curado por el equipo: empresas asociadas, homologadas 4R o certificadas.
- Cada ficha lleva logo, descripción, productos, municipio, distintivos y un **enlace a su tienda web**. No se vende dentro de la app.
- Diferencia con el Tablón: Productos es el **escaparate** que AlVelAl quiere promocionar (curado, permanente y también pensado para público de fuera del territorio). El Tablón es el **intercambio** espontáneo entre personas.
- No compiten, se alimentan entre sí:
  - La ficha de cada empresa muestra sus anuncios activos en el Tablón.
  - El Tablón dirige al escaparate (ver 4.3).
  - Una empresa que publica mucho en el Tablón es candidata a homologarse 4R.
- Si una empresa tiene cuenta en la app, su ficha queda enlazada a su perfil.
- Hay espacio para "Destacados" que gestiona el equipo: producto del mes, campaña de Navidad...

### 4.7 Mi espacio
- Crear cuenta como **persona** o como **entidad o empresa**, con correo y contraseña o con enlace mágico al correo.
- Perfil:
  - Privado: datos de contacto, preferencias, consentimientos.
  - Público, opcional: nombre, descripción, actividad regenerativa, foto y avatar.
- Mis anuncios y mis solicitudes (servicios, reservas, convocatorias).
- **Área de socio**, visible solo para socios verificados: documentos que el equipo sube para ese socio (facturas de cuota, certificados, informes de homologación, contratos), avisos y ventajas de socio.
- "Hazte socio": formulario o enlace externo. Cuando AlVelAl confirma el alta, el equipo marca al usuario como socio en el panel.
- Exportar mis datos y borrar mi cuenta (obligatorio por RGPD).

## 5. Roles y permisos

Hay que separar tres cosas que no son lo mismo: **tipo de perfil** (persona o entidad), **estado de socio** (no socio, socio pendiente, socio verificado) y **rol** (qué puede hacer en la app).

| Rol | Qué puede hacer |
|---|---|
| Visitante (sin cuenta) | Ver hub, tablón, servicios, proyectos, mapa y productos |
| Usuario | Publicar y contactar en el tablón, solicitar servicios, tener avatar y perfil |
| Socio (atributo verificado) | Lo anterior, más el área de socio, documentos, distintivo y ventajas |
| Equipo | Panel de gestión: subir documentos a socios, verificar socios, moderar el tablón, gestionar convocatorias, servicios, proyectos, productos e indicadores, responder solicitudes |
| Admin | Todo lo anterior, más gestionar roles, categorías, enlaces externos, textos legales y configuración de la app |

- Los permisos se aplican **en la base de datos** (Row Level Security), no solo ocultando botones. Un documento de un socio solo lo ven ese socio, el equipo y el admin.
- **Panel de gestión** (`/admin`) dentro de la misma app, con formularios sencillos y sin código. Todo lo que es contenido se edita desde ahí: servicios, convocatorias, proyectos, indicadores, hitos, productos, categorías, enlaces de "Hazte socio" y "Dona", y textos de portada.
- Los cambios de diseño o funcionalidad no se hacen desde el panel: se hacen en el código, con Claude Code, y se publican.
- Registro de actividad del equipo (quién subió o cambió qué y cuándo).

## 6. Legal y privacidad (España/UE)

- AlVelAl es la responsable del tratamiento. Hacen falta textos de aviso legal, privacidad y cookies, y condiciones de uso del tablón (contenido prohibido, procedimiento de denuncia). Prepara plantillas marcadas "PENDIENTE DE REVISIÓN LEGAL".
- Edad mínima de 14 años para crear cuenta.
- Al registrarse, el usuario indica solo su municipio, y el avatar aparece en una posición aproximada alrededor de él. Nunca se guardan ni se muestran coordenadas exactas de personas. Ocultar el avatar es opcional.
- Los documentos de socios se guardan en almacenamiento privado, con URLs firmadas de corta duración.
- Sin cookies de terceros ni analítica invasiva. Si hace falta analítica, una que respete la privacidad.

## 7. Plataforma de socios actual

AlVelAl usa hoy un portal en `alvelal.landscape.computer`. Ofrece perfil privado del socio, documentación, perfil público en un mapa (Leaflet) y KPIs.

**Decisión tomada:** Alvelapp lo sustituirá con el tiempo.
- Mientras tanto, Mi espacio enlaza al portal actual.
- Diseña el modelo de datos para poder importar más adelante perfiles y documentos, por ejemplo desde un CSV o una exportación.
- En el piloto, el área de socio funciona solo con datos ficticios.

## 7 bis. Socios: categorías y recompensas

Las ventajas concretas se definirán con el equipo. La app debe soportar dos ejes **independientes y configurables desde el panel**:

1. **Categorías de socio por cuota** (los nombres y el número de niveles los fija el admin, por ejemplo Básico, Colaborador, Impulsor).
   - Cada categoría tiene su lista de ventajas: pack de bienvenida, merchandising, caja de Navidad, acceso a servicios, condiciones especiales.
   - En la app, la diferencia es solo un detalle cosmético: el marco del avatar o un distintivo. **Ningún usuario debe sentirse de segunda.**
2. **Recompensas colectivas** ligadas a los hitos de las barras de los retornos. Al cumplirse un hito se desbloquea algo para todos. Puede ser dentro de la app (ropa o accesorios de avatar, decoraciones de la aldea, insignias) o fuera de ella (una fiesta o una plantación conjunta). Cada recompensa tiene una descripción, el hito que la desbloquea y a quién llega (todos los usuarios, o solo socios).

El pack de bienvenida al hacerse socio es una ventaja más, configurable como el resto.

## 8. Fases

1. **Base**: revisar el código existente, decidir el stack, montar cuentas, roles, panel de administración mínimo, i18n (ES/EN), layout con hub orbital y barra inferior, pantalla de carga. Adaptar el tablón existente a esta estructura.
2. **Tablón completo**: categorías desde el panel, contacto por correo, moderación, caducidad, distintivos.
3. **AlVelAl y Productos**: convocatorias con "Avísame", servicios con solicitud, proyectos por retornos con vista mapa/lista, directorio de productos y puente con el tablón.
4. **Mapa v1**: ilustración base, capas de proyectos, cuatro barras de objetivos editables, avatares sencillos.
5. **Mapa v2**: aldea común con niveles por retorno, recompensas colectivas, financiadores, más personalización.
6. **Área de socio**: categorías y ventajas, documentos con datos ficticios y preparación para migrar desde landscape.computer.

Al terminar la fase 4 debe haber una **demo presentable** al equipo, con datos de ejemplo bien cuidados.

En cada fase:
- Cuéntale a Miguel qué vas a hacer, hazlo y dale instrucciones paso a paso para probarlo en su navegador o móvil.
- Despliega una versión de prueba con su enlace.
- Haz commit con mensajes claros.
- Datos de ejemplo realistas (seed) para que la app no parezca vacía.

## 9. Forma de trabajar con Miguel

- Habla en español y explica como a alguien que no sabe programar: qué es cada pieza y por qué.
- Antes de instalar servicios externos o crear cuentas (Supabase, Vercel, GitHub), explica qué son y cuánto cuestan, y deja que Miguel las cree él.
- Nunca pongas contraseñas ni claves en el código. Van en variables de entorno, y explica cómo configurarlas.
- Mantén `docs/DECISIONES.md` con cada decisión tomada y su motivo, y `docs/PENDIENTE.md` con las dudas abiertas.
