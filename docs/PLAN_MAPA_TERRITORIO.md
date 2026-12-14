# Prompt para Claude Code: rediseño del «Mapa del territorio» de Alvelapp

> Copia este prompt entero en Claude Code, dentro del repositorio de Alvelapp, y pon la carpeta de sprites (`AlVelAl_sprites/`) accesible en el repositorio (por ejemplo en `public/sprites/`).

---

## 0. Contexto

Alvelapp es la app de la asociación AlVelAl (agricultura regenerativa y restauración del paisaje en el Altiplano estepario: Altiplano de Granada, Guadix, Los Vélez, Alto Almanzora y Noroeste de Murcia). La ruta `/mapa` ya tiene:
- un mapa isométrico en pixel art con relieve real;
- capas por retorno;
- tres zonas del paisaje;
- puntos con una ficha al pulsarlos.

Hay que rediseñarlo para que esté más completo, sea más legible y encaje con el estilo de los sprites de vóxeles que te paso.

**Antes de tocar nada:**
1. Lee el código de `/mapa` y averigua:
   - cómo se pinta el mapa (canvas, WebGL, Leaflet, Pixi…);
   - de dónde salen los datos;
   - cómo se definen las capas y la leyenda.
2. Lee `AlVelAl_sprites/fuente/README_pueblos.md`: explica cómo están hechos los sprites, sus tamaños y la rejilla isométrica 2:1.
3. Propón un plan corto y luego impleméntalo por fases (sección 12). Haz un commit por fase.

---

## 1. Cambios rápidos

- Cambia el nombre «Mapa vivo» por **«Mapa del territorio»** en el título, la pestaña, los metadatos y la navegación.
- Quita la pestaña **«Proyectos»**: cada proyecto pasa a ser una categoría dentro de su retorno (sección 3).
- Cambia el nombre de la zona «Agrícola» por **«Zona combinada»**, el término del marco de las 3 zonas de Commonland. Deja el nombre en un único sitio (constante o i18n) para poder cambiarlo con facilidad.

---

## 2. Nueva interfaz

La idea central es que los 4 retornos sean la puerta de entrada: cada retorno es a la vez una **capa del mapa** y un **panel de objetivos**.

### 2.1 Barra superior mínima
- A la izquierda: «Mapa del territorio».
- En el centro: **4 medallones** (`interfaz/retornos/{natural,economico,social,inspiracion}.png`), cada uno con su cifra principal debajo (árboles plantados, empresas asociadas, personas asociadas, personas en eventos).
- A la derecha: el botón **Noticias** con un número cuando haya avisos activos.
- En el móvil, la barra ocupa una sola fila y los medallones se reducen a 32 px.

### 2.2 Al pulsar un retorno
- **En el mapa:** se resaltan sus puntos y los demás bajan al 25 % de opacidad. Si se vuelve a pulsar el mismo retorno, se desactiva. Habrá un botón «Todos».
- **Se abre un panel lateral** (hoja inferior en el móvil) con dos pestañas:
  1. **Objetivos:** una fila por indicador, con su icono, nombre, valor actual y un **camino de hitos**. Los hitos alcanzados aparecen rellenos con un ✓, el siguiente con un pulso suave y los futuros apagados. Ejemplo: `Árboles plantados · 294.000 —●100K ✓ —●250K ✓ —○500K`. No uses porcentajes.
  2. **En el mapa:** las categorías del retorno, cada una con su cartel sin poste (`interfaz/carteles_sin_poste/`), el número de puntos y un interruptor para mostrarla u ocultarla. Esto sustituye a la leyenda de ahora.

### 2.3 Zonas del paisaje
- Selector de tres segmentos abajo a la izquierda: **Natural | Combinada | Económica**.
- Al pulsar una zona, esa parte del mapa se ilumina y el resto se oscurece (como ahora). Debajo aparece una línea explicativa con el texto de la leyenda actual.

### 2.4 Noticias
- Panel aparte con la lista de jornadas, eventos y plantaciones puntuales.
- Las que tienen lugar y fecha se pintan en el mapa como una **banderita morada temporal** (`interfaz/carteles/{jornada,evento,plantacion}.png`) que desaparece cuando pasa la fecha.

### 2.5 Estilo (todo el chrome de la interfaz)
- **Paneles:**
  - fondo papel `#faf4e4`;
  - borde de píxel de 2 px `#5c3c2c`, con esquinas en escalón (borde biselado con `clip-path` o `border-image` de 9 cortes);
  - sombra dura de 2 px, sin desenfoque.
- **Colores de los retornos** (iguales que en los sprites):

  | Retorno | Color |
  |---|---|
  | Natural | `#6c9c44` |
  | Económico | `#d49a3c` |
  | Social | `#c45c44` |
  | Inspiración | `#4c74b0` |
  | Noticias | `#8c6cb0` |

- **Tipografía:** una pixelada **solo** para los títulos y las cifras (por ejemplo, Pixelify Sans o Silkscreen) y una legible para los textos (por ejemplo, Nunito o Inter).
- **Botones:** planos con borde de píxel, que se hunden 2 px al pulsarlos.
- **Sprites:** todos los sprites y los iconos se pintan con `image-rendering: pixelated`, a escala entera (×1, ×2, ×3) y en coordenadas de píxel enteras, para que no salgan borrosos.

---

## 3. Modelo de datos

Crea (o adapta) estos ficheros de datos, editables sin tocar código, por ejemplo en `data/mapa/*.json` o en la base de datos si ya existe un panel:

**`retornos.json`:** indicadores e hitos de cada retorno. Valores de partida, de la infografía «Impacto 2015-2025»:

| Retorno | Indicadores |
|---|---|
| Natural | Árboles y plantas autóctonas plantadas: 294.000 (hitos 100K, 250K, 500K, 1M) · Semillas autóctonas: 799.000 · Ha en mejora de manejo: 11.560 · Ha influenciadas positivamente: 42.000 · Ha de zona natural con intervención: 267 · Balsas o charcas de biodiversidad: valor por rellenar · Análisis de suelo: 370 |
| Económico | Empresas asociadas: 86 · Empresas homologadas 4R: 23 · Empresas con certificación ecorregenerativa: 3 · Empresas de agroturismo: 26 · Casos de negocio impulsados: 4 · Inversión movilizada: 7,5 M€ |
| Social | Personas asociadas: 606 · Usuarios del banco de maquinaria: 76 · Personas apoyadas con fondos: 401 · Evaluaciones 4R en fincas: 127 · Explotaciones agrícolas: 419 · Cursos impartidos: valor por rellenar |
| Inspiración | Personas involucradas en eventos: 6.000 · Festivales celebrados, coloquios, participantes en AlVelAl 8000: valores por rellenar |

Los hitos de cada indicador se definen en el JSON: `{ "id", "nombre", "unidad", "valor", "hitos": [..], "icono" }`.

**`categorias.json`:** cada categoría de la leyenda con su retorno, su icono, si se agrupa al alejar y si tiene sprite especial:
- **Natural:** finca agrícola, ganadera, apícola, turística, de educación y bodega; certificación regenerativa; restauración en zona natural.
- **Económico:** Almendrehesa, Hábitat, centro de procesamiento, empresa asociada.
- **Inspiración:** AlVelAl 8000, Rutas del Estraperlo, Festival del Orgullo Rural, coloquios, Festival Re-generación, Cortijos Film Festival, Paisajes sonoros de la resiliencia, centro de interpretación.
- **Social:** banco de maquinaria, alianza de educación regenerativa, manifiesto, cursos y talleres, socio sin finca.
- **Noticias:** plantación, jornada, evento.

Los antiguos «Proyectos» pasan a la categoría que les corresponda.

**`empresas.json`:** empresas asociadas del retorno económico, con sprite o cartel propio (sección 8).

**`hitos_territorio.json`** y **`proyectos_destacados.json`:** con coordenadas, sprite, texto de la ficha y enlace (secciones 7 y 9).

**Esquema común de un punto:**
```json
{ "id", "nombre", "retorno", "categoria", "lat", "lon", "municipio",
  "sprite": "vida/proyectos/....png" | null,
  "descripcion", "enlace", "foto",
  "verificar_ubicacion": true }
```

---

## 4. Iconos y agrupación de puntos

- Sustituye los iconos actuales por los **carteles con poste** de `interfaz/carteles/<categoria>.png`. El ancla está en la base del poste.
- **Agrupación al alejar:** se agrupan los puntos que queden a menos de unos 40 px en pantalla.
  - Cada grupo se pinta con la burbuja de su retorno (`interfaz/burbujas/<retorno>.png`) y el número encima, en la fuente pixelada, blanco con sombra de 1 px.
  - Si un grupo mezcla retornos, se pinta con el color del retorno mayoritario.
  - Al pulsar un grupo, el mapa se acerca a esa zona.
- Las fincas (que son la mayoría) **no llevan sprite**: solo su cartel y se agrupan.

---

## 5. Lo que se ve según el zoom

| Nivel | Qué se ve |
|---|---|
| **Z0 (alejado del todo; permite alejar un poco más que ahora)** | Límites de las 5 comarcas (línea punteada de 2 px `#5c3c2c` al 60 %) y su nombre en grande (fuente pixelada con contorno de papel). Nubes. Burbujas por retorno y comarca. Sin pueblos pequeños. |
| **Z1** | Parques naturales (relleno con trama suave y nombre en cursiva), pueblos grandes con su sprite, carreteras principales, hitos del territorio y proyectos destacados con sprite. |
| **Z2** | Todos los pueblos (los 44 con modelo propio y el resto con los genéricos), carreteras secundarias y caminos, carteles individuales y la vida (animales, vehículos, personas). |

- **Límites de comarca:** salen del GeoJSON oficial `TERRITORIO_ALVELAL_DEF.geojson`, si incluye las comarcas; si no, de los límites municipales de IGN o CNIG agrupados por comarca.
- **Carreteras:** extrae de OpenStreetMap (con Overpass, una vez, en tiempo de compilación) y simplifica las vías `motorway|trunk|primary|secondary` dentro del territorio. Como mínimo deben aparecer:
  - A-92N (Guadix – Baza – Cúllar – Chirivel – Vélez-Rubio);
  - A-92 hacia Guadix;
  - A-330 y A-317 (Huéscar – Puebla de Don Fadrique – María);
  - A-334 (Almanzora);
  - RM-714 y RM-730 (Caravaca – Cehegín – Bullas – Moratalla);
  - la Autovía del Noroeste (RM-15).

  Se pintan como cintas pixeladas: asfalto `#8c8a94` con borde `#6c6a74` y línea central discontinua `#f0e8c8` en autovías. Los caminos se pintan con `camino` de tierra clara. Guarda el resultado en `data/mapa/carreteras.geojson`.

---

## 6. Pueblos

- Sustituye los nombres sueltos de los pueblos por sus sprites (`pueblos/x1/<pueblo>.png`, 44 pueblos), anclados en el centro de la base del rombo y escalados a ×1 o ×2 según el zoom.
- **Modelo propio** para:
  - Guadix, Baza, Vélez Blanco, Vélez Rubio, Caravaca, Cehegín, Huéscar, Orce, María, Moratalla y Chirivel;
  - los 30 de `pueblos_comarcas.py`, cuya lista con su comarca está en el README.
- **Resto de municipios:** usa los genéricos `pueblo_pequeno_iglesia`, `pueblo_pequeno_torre` y `cortijada`, alternándolos de forma determinista por el id del municipio.
- El nombre del pueblo va en una etiqueta pequeña bajo el sprite y solo aparece desde Z1 (pueblos grandes) o Z2 (todos).

---

## 7. Sprites de AlVelAl interactivos (proyectos destacados)

Todos los sprites de AlVelAl son **interactivos**:
- **Al pasar el ratón** (o al primer toque en el móvil): contorno de 1 px en el color del retorno, una subida de 2 px y el cursor de mano.
- **Al pulsar:** se abre una **ventanita** anclada al sprite, con el estilo del punto 2.5 (si no cabe, centrada en la pantalla), que muestra:
  - el cartel de su categoría y una franja con el color del retorno;
  - nombre, municipio y una descripción corta;
  - foto opcional;
  - los botones «Saber más» (enlace) y «Acercar».
- **Detección del clic** sobre los píxeles opacos del sprite (máscara alfa), no sobre su rectángulo, para que los sprites solapados se puedan pulsar bien.
- **Animaciones:** los sprites animados usan `vida/animaciones.json` (tamaño de fotograma, número de fotogramas y milisegundos por fotograma) y la tira `_tira.png`.

| Proyecto | Sprite | Dónde |
|---|---|---|
| Restauración en zona natural | `vida/proyectos/replantacion_tira.png` (gente plantando, animado) | **Solo en 4–6 puntos destacados**, no en todos los de restauración; el resto, con cartel |
| AlVelAl 8000 | `vida/proyectos/alvelal_8000_indalo_lavandas.png` (indalo de lavandas) | Coordenada del punto actual de AlVelAl 8000 |
| Rutas del Estraperlo | `vida/animados/ruta_estraperlo_fila_tira.png` (y `_hacia_izquierda`) | Una fila de caminantes que **recorre en bucle** el camino Chirivel → Cúllar → Oria → Chirivel siguiendo carreteras o caminos (polilínea en `rutas.json`). Velocidad lenta, unos 20 px/s a ×1. Voltea el sprite según la dirección |
| Festivales (Orgullo Rural, Re-generación, Cortijos Film Festival, Paisajes sonoros) | `vida/proyectos/festival_*_tira.png` | En sus puntos actuales, con ambiente animado |
| Coloquios | `vida/proyectos/coloquios_tira.png` | En sus puntos |
| Centro de interpretación de la agricultura regenerativa | `vida/proyectos/centro_interpretacion_chirivel.png` (edificio blanco cúbico con fachada de pizarra) | **Pegado al pueblo de Chirivel** (Avenida de Andalucía), algo más grande que las casas para que destaque |
| Banco de maquinaria compartida | `vida/proyectos/banco_de_maquinaria_tira.png` (nave con tres tractores) | En su punto actual |
| Almendrehesa | `vida/proyectos/almendrehesa_tira.png` | En su punto actual |
| Hábitat (cooperativa de aceite) | `vida/proyectos/habitat_almazara.png` (almazara) | Ubicación por confirmar (sección 8) |
| Centro de procesamiento | `vida/proyectos/centro_procesamiento.png` | En su punto actual |
| Certificación regenerativa | `vida/proyectos/certificacion_regenerativa_tira.png` (técnica de campo con papeles inspeccionando una finca) | En su punto actual |
| Alianza de educación, manifiesto, cursos y talleres | `vida/proyectos/{alianza_educacion,manifiesto,cursos_y_talleres}_tira.png` | En sus puntos actuales |
| **Esencias del Paisaje** (retorno económico) | `vida/proyectos/esencias_del_paisaje_chirivel.png` (destilería de aceites esenciales con alambique y campos de lavanda y romero) | **Chirivel**, en las afueras del pueblo |

---

## 8. Empresas asociadas (retorno económico)

Añade estas empresas al retorno económico con su cartel de empresa asociada. Si tienen sprite especial, el de la tabla. He buscado su ubicación; las marcadas **⚠️** no se han podido confirmar o no se han encontrado.

**Si en el repositorio hay datos de socios con coordenadas, usa esos primero.** Para el resto, geocodifica el municipio indicado. Pon `verificar_ubicacion: true` en las que estén marcadas, para que AlVelAl las revise desde el panel.

| Empresa | Qué es | Ubicación encontrada | Coordenadas aproximadas |
|---|---|---|---|
| Esencias del Paisaje | Aceites esenciales de aromáticas | Chirivel (Almería) | 37.596, -2.268 |
| La Almendrehesa | Comercializadora de almendra regenerativa de AlVelAl | ⚠️ Chirivel (sede de AlVelAl, C/ Paseo 1); confirmar | 37.596, -2.268 |
| Hábitat | Cooperativa de aceite de oliva regenerativo | ⚠️ No encontrada | — |
| Arkilakis | Aceite ecológico (olivar a unos 1.250 m) | Puebla de Don Fadrique (Granada), C/ Jesús Morante 1 | 37.957, -2.437 |
| LaSolana2 (La Solana 2) | Aceite de oliva ecológico (finca familiar de unas 60 ha) | ⚠️ «Campo de Cisnares (Almería)»; confirmar paraje y municipio | — |
| Vallés Operé | Aceite de oliva virgen extra | Campo Cámara, Cortes de Baza (Granada) | 37.655, -2.772 |
| Bodegas Jabalcón | Bodega | Baza (Granada), Ctra. de Granada km 3 | 37.477, -2.800 |
| Bodega Balcona | Bodega ecológica (DO Bullas) | Bullas (Murcia), Paraje Aceniche, Ctra. Avilés km 10 | ⚠️ unos 10 km de Bullas; geocodificar |
| Bodegas Monastrell | Bodega ecológica y vegana (DO Bullas) | Bullas (Murcia) | 38.047, -1.670 |
| Vegavilanos | Patés y cremas vegetales ecológicas | ⚠️ «Avenida de Andalucía 141», municipio sin confirmar | — |
| Cortijo Los Gorros | — | ⚠️ No encontrada | — |
| Cortesano | Aceite de oliva regenerativo | ⚠️ No encontrada | — |
| Santiaga Sánchez | — | ⚠️ No encontrada | — |
| Pistasol | Pistachos | ⚠️ No encontrada | — |
| Pistachos Luna (Ramón L. R.) | Pistachos | ⚠️ No encontrada | — |
| El Zariz | — | ⚠️ No encontrada | — |
| Guatazales (Miguel Á. Campoy) | — | ⚠️ No encontrada | — |
| Campo de Aviación | — | ⚠️ No encontrada | — |
| Ecointegrasol | — | ⚠️ No encontrada | — |
| Cecilia Lorenzo López «La Ramblilla» | — | ⚠️ No encontrada | — |

**Sprites sugeridos:**
- **Bodegas** (Jabalcón, Balcona, Monastrell): cartel de bodega más una baldosa `baldosas/arboles_variantes/x1/vinedo` o `elementos/naves/x1/almazara` recoloreada, si hace falta destacarlas.
- **Aceites** (Arkilakis, Vallés Operé, LaSolana2, Cortesano): cartel más olivos (`baldosas/arboles_variantes/x1/olivo_*`).
- **Pistachos:** cartel.
- **Resto:** cartel de empresa asociada.

---

## 9. Hitos del territorio (no son de AlVelAl, pero destacan en el paisaje)

Se ven desde Z1 y son interactivos como en la sección 7, con una ficha informativa. Coordenadas aproximadas; **verifícalas** con OSM o Wikipedia y ajústalas.

| Hito | Sprite | Coordenadas aproximadas | Texto de la ficha (orientativo) |
|---|---|---|---|
| Sabina milenaria (Monumento natural Sabina Albar) | `vida/hitos/sabina_milenaria.png` | 37.64, -2.24 (Chirivel, Sierra de María, más de 1.600 m) | Ejemplar milenario de sabina albar (*Juniperus thurifera*), único en la provincia de Almería |
| Santuario de Nuestra Señora del Saliente | `vida/hitos/santuario_del_saliente.png` | 37.47, -2.13 (Monte Roel, Sierra de las Estancias, Albox) | Santuario del siglo XVIII en lo alto del Monte Roel; romería cada 8 de septiembre |
| Cueva de los Letreros | `vida/hitos/cueva_de_los_letreros.png` | 37.69, -2.10 (Vélez Blanco) | Abrigo con pinturas rupestres, entre ellas el Indalo |
| Dólmenes de Gorafe | `vida/hitos/dolmenes_de_gorafe.png` | 37.48, -3.03 (Gorafe) | Uno de los mayores conjuntos megalíticos de la península |
| Cárcavas del Geoparque de Granada | `vida/hitos/carcavas_del_geoparque.png` y baldosas `baldosas/terrenos/x1/carcavas_1..4.png` | Hoya de Guadix-Baza | Paisaje de *badlands* del Geoparque mundial de la UNESCO. Además del sprite, **extiende las cárcavas** cubriendo con las baldosas `carcavas_*` (alternadas al azar) las celdas de relieve más quebrado de la Hoya de Guadix-Baza: entorno de Gorafe, Fonelas, Benamaurel, Castilléjar y Galera. Que se vea como una mancha de terreno, no como un icono suelto |
| Yacimientos de Orce | `vida/hitos/yacimientos_de_orce.png` | 37.73, -2.47 (Venta Micena, Orce) | Yacimientos del Pleistoceno inferior, de los más antiguos de Europa |
| Pico de La Sagra | `vida/hitos/pico_de_la_sagra.png` | 37.954, -2.565 | Techo del Altiplano (2.382 m) |

---

## 10. Vida: animación ligera

Sin ciclo de día y noche. Todo en `vida/` (tiras con su `animaciones.json`).

- **Nubes** (`vida/cielo/nube_1..4.png` y `_sombra.png`):
  - **solo en Z0**, 2 o 3 a la vez, muy lentas (unos 4 px/s);
  - pasan **por encima del relieve pero por debajo de la interfaz**;
  - opacidad baja (≤ 0,85) y la sombra al 15 %;
  - **nunca tapan** un panel ni la ventanita abierta.
- **Pájaros** (`bandada`, `buitre_planeando`): una bandada que cruza cada 20–40 s y algún buitre planeando en círculo sobre las sierras (Sagra, Sierra de María, Sierra de Baza).
- **Abejas** (`abejas`) junto a las fincas apícolas, en Z2.
- **Ganado:** `rebano_con_pastor` y `ovejas_pastando` en la zona combinada y en las fincas ganaderas (máximo 6 rebaños en pantalla), moviéndose despacio dentro de un radio de unos 30 px. `cabras` en laderas de sierra.
- **Vehículos:**
  - `coche_*`, `furgoneta` y `camion_cooperativa` circulan por las carreteras (sección 5) siguiendo la polilínea, con la orientación según el tramo;
  - `tractor_*` y `tractor_rojo_arando` sobre parcelas de cultivo;
  - `cosechadora` solo de junio a julio.
- **Personas:** `caminante`, `agricultor_azada` y `pastor` cerca de pueblos y fincas.
- **Rendimiento:**
  - máximo unos 40 sprites animados en pantalla;
  - solo se animan los visibles;
  - si `prefers-reduced-motion` está activo, todo queda parado;
  - un único bucle `requestAnimationFrame`, con los fotogramas avanzando según el tiempo y no por cada frame.
- **Direcciones:** los sprites con dos direcciones (`_tira` y `_hacia_izquierda_tira`) cubren las 4 diagonales isométricas volteando en horizontal.

---

## 11. Assets (carpeta `AlVelAl_sprites/`)

| Ruta | Contenido |
|---|---|
| `interfaz/carteles/`, `carteles_sin_poste/`, `retornos/`, `burbujas/` | Iconos de la interfaz |
| `pueblos/x1/` | 44 pueblos y 3 genéricos (`x3/` ampliados) |
| `vida/animados/`, `vida/cielo/` | Personas, ganado, vehículos, pájaros y nubes (tiras y GIF de vista previa) |
| `vida/proyectos/` | Proyectos destacados de AlVelAl |
| `vida/hitos/` | Hitos del territorio |
| `vida/animaciones.json` | Tamaño de fotograma, número de fotogramas y ms por fotograma de cada animación |
| `baldosas/` | Terrenos (incluidas `carcavas_1..4`), cereal, aromáticas y árboles en baldosas de 80 px, más `baldosas_atlas.png` y `.json` |
| `elementos/` | Árboles, casas sueltas y naves |
| `fuente/` | Generadores en Python, para crear sprites nuevos con el mismo estilo. Lee `README_pueblos.md` |

Si necesitas un sprite que no existe, **genéralo con los scripts de `fuente/`** siguiendo el README (misma paleta, vóxeles 2:1, sin contornos, `render(S=2)`). No dibujes un estilo distinto.

---

## 12. Fases y criterios de aceptación

1. **Nombre e interfaz base:** barra de 4 retornos, panel con Objetivos y En el mapa, selector de zonas, noticias aparte y Proyectos eliminado. Se acepta si al pulsar un retorno se filtra el mapa y se ven sus hitos sin porcentajes.
2. **Datos:** JSON de retornos, categorías, empresas, hitos, proyectos destacados y rutas, con los valores de la sección 3 y las empresas de la sección 8.
3. **Iconos y agrupación:** carteles nuevos y burbujas por retorno. Se acepta si en Z0 no hay más de unos 30 elementos de interfaz encima del mapa.
4. **Zoom por niveles:** comarcas, parques, pueblos con sprite y carreteras de OSM. Se acepta si en Z0 los nombres de comarca son lo más visible y en Z2 aparecen todos los pueblos.
5. **Sprites interactivos:** proyectos destacados, hitos y Esencias del Paisaje en Chirivel, todos con ficha al pulsar, ruta del Estraperlo en movimiento y cárcavas extendidas.
6. **Vida:** nubes (solo en Z0), pájaros, ganado, vehículos y personas, respetando el rendimiento y `prefers-reduced-motion`.
7. **Pulido:** estilo de la sección 2.5 en toda la interfaz, prueba en móvil (375 px) y escritorio, y sprites nítidos a escala entera.

Al terminar cada fase, haz un resumen corto de lo hecho y de lo que queda pendiente de datos (por ejemplo, las ubicaciones con ⚠️).
