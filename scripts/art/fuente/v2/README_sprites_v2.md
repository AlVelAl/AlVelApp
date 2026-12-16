# AlVelAl sprites v2: Mapa del territorio

This folder is a new set that **replaces or adds to** parts of `AlVelAl_sprites`. Do not mix the two: when a v2 file has the same name as one in the old set, the v2 file wins.

Conventions (same as before):

- Voxel isometric pixel art with no outlines.
- One baldosa of the map is 80 px wide (grid step 40×20).
- Every sprite is **anchored at the bottom centre** of its footprint.
- Animations come as a horizontal strip (`*_tira.png`), and each set has a JSON with `frame_w`, `frame_h`, `frames` and `ms_por_frame`. `*_vista.gif` files are previews only.

## Folders

| Folder | Contents | Change from v1 |
|---|---|---|
| `coches/` | Cars that drive along the roads. Two models (turismo, todoterreno) in several colours, each in 4 directions (SE, SO, NO, NE), with 2 frames of moving wheels. Index: `coches.json`. | New |
| `casas_cueva/` | New cave-house set with **bigger houses and fewer per baldosa**: one large facade per escarpment face, about the size of the big houses. `x1/` and `x2/` hold the pieces; the tiling rule is in the `nota` field of `casas_cueva.json`. | Replaces the small cave houses |
| `naves/` | Ordinary nave agrícola, nave ganadera, almacén con silos and almazara, about 70% of their previous size (192 px wide → 144 px). | Replaces the v1 naves |
| `baldosas_animadas/` | All the animated legend baldosas with **twice as many frames** (in-between frames) at half the ms, so the motion is smoother. Index: `animadas.json`. | Replaces v1 |
| `proyectos/` | AlVelAl 8000 (indalo + lavandas) with **fewer bugs**: 7 bees and 3 butterflies. | Replaces v1 |
| `hitos_especiales/` | **Large animated baldosas** for the single-instance hitos that are not fincas. Each one has a **2×2-baldosa footprint** (160 px wide) and 16 frames. Index: `hitos_especiales.json`. | New; replaces the static sprites of these hitos |
| `pueblos_animados/` | Animated villages with smoother animation (32 frames at 110 ms). | Replaces v1 |
| `molinos/` | Wind turbines: 2 variants, 1 baldosa each, 12 frames with the rotor turning. `molinos.json` holds the **10 cells** where they go (Llanos de La Calahorra, upper margin of the A-92), the variant for each one and a frame offset per turbine. `molinos_ubicacion.jpg` shows the placement. | New |
| `plano_carreteras/` | Simplified road plan to rebuild the map's roads on (see below). | New |
| `laminas/` | Preview sheets, not used in the app. | — |
| `fuente/` | The Python generator scripts (Pillow). | — |

## Special hitos: mapping to categories

| Sprite | `demo-puntos` category / project |
|---|---|
| `almendrehesa_zujar` | almendrehesa (there is only one, in **Zújar**): nave with almonds inside, cracker and conveyor belt, tractor with a trailer, a worker carrying sacks, and almond trees beside it |
| `habitat_almazara` | habitat |
| `centro_de_procesamiento` | procesamiento |
| `centro_interpretacion_chirivel` | centro_interpretacion |
| `banco_de_maquinaria` | maquinaria |
| `festival_regeneracion` | regeneracion |
| `paisajes_sonoros` | paisajes_sonoros |
| `cursos_y_talleres` | cursos |
| `alianza_educacion` | alianza_educacion |
| `manifiesto` | manifiesto |
| `esencias_del_paisaje_chirivel` | Esencias del Paisaje (company) |

Integration notes:

- Each hito takes up **2×2 cells**. Place the strip with its bottom edge on the bottom vertex of the 2×2 block, centred horizontally.
- Mark the other 3 cells as occupied so no trees, roads or other sprites are drawn on them.
- AlVelAl 8000 keeps its own sprite in `proyectos/`.

## Road plan (`plano_carreteras/`)

- `plano_carreteras_sobre_mapa.jpg` and `..._recorte.jpg`: the plan drawn over the current `mapa.webp`, as a visual check.
- `plano_carreteras_esquema.png`: a clean schematic version.
- `plano_carreteras.json`: the data to build from. It uses the same grid as `src/lib/mapa/proyeccion.json` (cells `i, j`, with `casillas.oj/ni/nj`).
  - `celdas`: `[i, j, bits, clase]`. The bits follow `scripts/art/mapa_red.py`: **1=i−, 2=i+, 4=j−, 8=j+**. `clase` is `autovia`, `carretera` or `carretera_local`.
  - `rotondas`: `[i, j]` cells where a roundabout goes (junctions of 3 or more branches away from towns, plus towns on the autovía).
  - `rutas`: `[nombre, clase, [paradas]]`. The network is defined town to town using the real topology: A-92, A-92N, A-334, RM-15 and the main regional roads.
  - `locales`: towns joined to the network only by a short local road.
  - `salidas`: the cell where each road leaves the territory, with its label (Granada, Almería, Puerto Lumbreras, Murcia, Huércal-Overa, Jaén, Albacete).
- Guarantees of the plan:
  - every road joins two towns or a town and a territory exit, so there are no dead-end spurs;
  - there are no 2×2 squares of road;
  - turns are made as Z shapes (straight – turn – straight), with a maximum straight length of 9 cells on autovías and 7 on other roads.

Suggested approach: **replace** the current road cells with `celdas`, generate the sprites by `bits` (the existing road and path tiles) using the autovía/carretera tile for each `clase`, and add the roundabout tile at the `rotondas` cells.
