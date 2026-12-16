# Prompt para Claude Code — Tren y vías verdes, tráfico y tractores en el Mapa del territorio

Te paso `AlVelAl_sprites_v4_tren.zip` (lee primero su `README.md`). Este encargo añade al mapa tres cosas, y además cambia el tráfico y da más variedad a las baldosas con tractor (secciones 7 a 9):

- la **línea de tren en servicio** que cruza el territorio, con un tren que pasa de vez en cuando;
- las **dos vías verdes** que ocupan antiguas líneas de tren;
- un **hito** para cada una, con su ficha.

Haz este encargo **después** del de `PROMPT_CLAUDE_CODE_integracion_animados.md`: así el tren, los ciclistas y la estación animada se pintan ya con el sistema nuevo de animados.

## 1. Trazados (`plano_tren/plano_tren.json`)

Usa la misma rejilla y la misma convención de bits que `plano_carreteras.json` (1=i−, 2=i+, 4=j−, 8=j+). Hay tres líneas:

| clave | qué es | clase |
|---|---|---|
| `ferrocarril` | Línea Linares-Baeza – Almería, tramo Guadix – La Calahorra – Huéneja. Entra y sale por el borde del territorio, como las carreteras. | `via_tren` |
| `via_verde_almanzora` | Vía Verde del antiguo ferrocarril Guadix–Almendricos, tramo Baza – Valle del Almanzora (Caniles, Serón, Purchena, Cantoria, Zurgena) | `via_verde` |
| `via_verde_noroeste` | Vía Verde del Noroeste (antiguo ferrocarril Murcia–Caravaca), tramo Caravaca – Cehegín – Bullas | `via_verde` |

- Cada línea trae `celdas` (`[i, j, bits, clase]`) y, en las casillas donde se cruza con una carretera del plano, dos campos más: el tipo de cruce y la clase de la carretera.
- Tipos de cruce:
  - `paso_a_nivel`: tren con carretera o carretera local;
  - `paso_via_verde`: vía verde con carretera;
  - `viaducto_sobre_autovia`: el tren pasa por encima de la A-92N junto a Guadix.
- Cada línea trae también sus `estaciones` con la casilla de cada una.
- **El trazado está simplificado a mano**, como el de las carreteras:
  - sigue la geografía real (el tren por el llano del Marquesado, al norte de la A-92 y por detrás de los molinos; las vías verdes por los valles);
  - solo cruza carreteras en perpendicular y no pisa los molinos ni las rotondas.

  Compruébalo con `plano_tren_sobre_mapa.jpg` y los tres `detalle_*.jpg`.
- Si tienes acceso a los datos de OpenStreetMap del repo, o puedes descargar `railway=rail` y `railway=abandoned` como hiciste con las carreteras, contrasta el trazado y el sitio de las estaciones. Los nombres de estación son los reales: Guadix, La Calahorra-Ferreira, Huéneja-Dólar, y las antiguas de Baza, Caniles, Serón, Purchena, Cantoria, Zurgena, Caravaca, Cehegín y Bullas. Si alguna está claramente mal, corrígela **sin perder la simplificación**: tramos rectos con pocos giros y nada de recorridos que no llevan a ningún sitio.
- Si una casilla de las líneas choca con un pueblo, un hito de 2×2 o una casa, desvíala lo mínimo, manteniendo los cruces en perpendicular.

## 2. Baldosas (`via_tren/`, `via_verde/`, `cruces/`, `estaciones/`)

Mismo formato que las carreteras de `caminos.json`: lados NE/SE/SO/NO y máscara NE=1, SE=2, SO=4, NO=8. Traducido a los bits del plano: **NE=j−, SE=i+, SO=j+, NO=i−**.

- `via_tren_<lados>`: rectas, curvas y final de vía (con topera). Balasto, traviesas y carriles.
- `via_verde_<lados>`: rectas, curvas y finales. Es la antigua plataforma del tren, de tierra clara, con barandilla de madera y algún hito kilométrico verde.
- `cruces/`:
  - `paso_a_nivel_<carretera|carretera_local>_<NE-SO|SE-NO>`, con barreras levantadas;
  - `paso_via_verde_<carretera|carretera_local>_<…>`, con paso de cebra y bolardos;
  - `viaducto_sobre_autovia_<…>`.

  En todos, `<NE-SO|SE-NO>` es la orientación **de la carretera**: la vía la cruza en perpendicular.
- `estaciones/`:
  - `estacion_guadix_<NE-SO|SE-NO>`: la vía pasa por la casilla, con andén, edificio de viajeros ocre con reloj, marquesina y dos viajeros esperando. Es animada: 8 fotogramas a 220 ms; la versión quieta está en `estaciones/<nombre>.png`.
  - `antigua_estacion_<NE-SO|SE-NO>`: antigua estación reconvertida (albergue o centro de la vía verde), con la vía verde por delante, cartel verde y bicis.
  - La orientación sale de los bits de la casilla: si son j− y j+, es `NE-SO`; si son i− e i+, es `SE-NO`.
  - Si una estación cae en una curva, muévela a la casilla recta más cercana de la línea.
  - Usa `estacion_guadix_*` para las **tres** estaciones en servicio y `antigua_estacion_*` para **todas** las antiguas.
- Hornéalo todo en el mapa con `mapa_voxel.py`, igual que las carreteras.
- Al trazar las líneas, el ferrocarril y las vías verdes tienen preferencia sobre los cultivos, pero no sobre pueblos, hitos ni carreteras: en las carreteras solo hay cruces.

## 3. El tren (`tren/tren_cabeza_<dir>_tira.png`, `tren/tren_cola_<dir>_tira.png`)

Es un automotor diésel de dos coches (cabeza y cola), con 4 direcciones y 2 fotogramas de bogies. Las direcciones son las mismas que en `coches.json`.

- **Pasa de vez en cuando**: un tren cada 2–3 minutos de reloj, alternando sentido. Recorre la línea entera de borde a borde y entra y sale del territorio por los extremos, como las carreteras.
- Se para unos 6 segundos en la estación de Guadix y unos 3 en La Calahorra-Ferreira y Huéneja-Dólar.
- Velocidad parecida a la de los coches en la autovía; frena y arranca suave en las estaciones.
- La cola sigue a la cabeza por el mismo trazado, a la distancia de un coche. Cada coche coge el sprite según la dirección de su propio tramo, así que en las curvas cada uno gira cuando le toca.
- Sigue las mismas reglas que los demás vehículos: ancla en el centro de la base, oclusión con lo que tiene delante y orden por profundidad.
- **No es un hito**: no lleva cartel, no se puede pulsar y no aparece en el zoom más alejado.
- Con `prefers-reduced-motion` no circula.

## 4. Ciclistas y caminantes en las vías verdes (`tren/ciclista_<dir>_tira.png`)

- En cada vía verde, 2 o 3 ciclistas y 1 o 2 caminantes (el `caminante` de siempre, mejor con perfiles distintos de `GENTE`).
- Van despacio, en los dos sentidos, de punta a punta, y a veces se paran en una antigua estación.
- Igual que el tren: no son hitos, no se pulsan y no salen en el zoom más alejado.

## 5. Hitos y cómo se señalan

**Se señalan en una estación, no en el tren.** El tren y los ciclistas son decorado en movimiento y no deben llamar la atención; lo que es hito es la línea, y su sitio natural es su estación más representativa.

- Cada línea es **un solo hito**, con su cartel en una sola estación:

  | hito | cartel en | por qué |
  |---|---|---|
  | Línea de tren Linares-Baeza – Almería | Estación de Guadix | es la estación principal de la línea en el territorio |
  | Vía Verde Baza – Valle del Almanzora | Antigua estación de Baza | es donde cada 31 de diciembre se reivindica la vuelta del tren |
  | Vía Verde del Noroeste | Antigua estación de Caravaca de la Cruz | es el final de la vía verde y hoy es albergue |

- Las demás estaciones se ven en el mapa como parte del paisaje, sin cartel.
- **Categoría nueva** en la leyenda y en la pestaña «En el mapa»: **«Tren y vías verdes»**.
  - Usa dos iconos pequeños con el estilo de los demás, que puedes generar con el script de iconos del repo: un tren para la línea en servicio y una bici sobre traviesas para las vías verdes.
  - Que sean carteles discretos, como los demás hitos secundarios.
- Al **seleccionar** el hito (en la lista o en su cartel), se resalta **todo su trazado**, con un halo o un brillo suave a lo largo de las casillas, y sus otras estaciones. Esto se ve a cualquier zoom, también en el más alejado, igual que el resaltado del resto de hitos seleccionados. Al deseleccionarlo, el resaltado desaparece.
- El doble clic en la lista lleva al cartel del hito, como los demás.

## 6. Textos de las fichas

**Línea de tren Linares-Baeza – Almería** (subtítulo: «La única línea de tren en servicio en el territorio»)
> La línea de tren que une Linares-Baeza con Almería cruza el territorio por la comarca de Guadix. En Guadix enlaza, a pocos kilómetros, con la línea de Granada, y desde allí sigue por el llano del Marquesado, pasando por La Calahorra y Huéneja, camino de Almería. La gestiona Adif y por ella circulan trenes de Renfe. Es la única línea de tren que sigue funcionando en estas comarcas.

**Vía Verde Baza – Valle del Almanzora** (subtítulo: «Una antigua vía de tren que hoy es vía verde, y que muchos quieren que vuelva a ser tren»)
> Por aquí pasaba el ferrocarril que unía Guadix y Baza con el valle del Almanzora y Lorca: el enlace directo entre Andalucía oriental y el Levante. Lo cerraron a finales de 1984, tras casi noventa años de servicio, y desmantelaron las vías. Hoy parte de su trazado es la Vía Verde del Ferrocarril Guadix-Almendricos, un camino para andar y pedalear entre Baza y el Almanzora.
>
> **La reivindicación:** los pueblos y colectivos de la comarca (Amigos del Ferrocarril Comarca de Baza, Comarca de Guadix por el Tren y otros) piden que vuelva el tren. Cada 31 de diciembre se concentran en la antigua estación de Baza para recordarlo. En 2021 el Gobierno encargó el estudio informativo de la línea Guadix-Baza-Almanzora-Lorca, y en 2024 alcaldes de las comarcas de Guadix, Baza y Huéscar se reunieron en Baza para seguir reclamándola.

**Vía Verde del Noroeste** (subtítulo: «El antiguo tren de Murcia a Caravaca, hoy camino de peregrinos»)
> La Vía Verde del Noroeste recorre el trazado del antiguo ferrocarril Murcia–Caravaca de la Cruz. Se construyó entre 1925 y 1931, empezó a funcionar en 1933 y cerró en 1971, cuando la carretera le ganó la partida. Hoy es un camino natural de unos 78 km, que en el territorio pasa por Bullas, Cehegín y Caravaca, y que también sirve de camino de peregrinación a Caravaca. Termina en la antigua estación de Caravaca, convertida en albergue.

En la ficha de la Vía Verde del Noroeste **no** hay reivindicación de reapertura: no hay ninguna comparable a la del Almanzora.

## 7. Tráfico: cambiar cómo se mueven los coches

Ahora, en `Vida.tsx`, los vehículos «nacen y mueren» en los pueblos y en el borde (`portals` y `nace`). Al llegar a un pueblo, la mayoría desaparecen y renacen en otro sitio, y en la práctica a los pocos minutos se ven muy pocos coches. Cámbialo así:

- **Nacen y desaparecen solo por el borde del territorio**: en las casillas donde una carretera sale del mapa, que son las `salidas` del plano.
  - Quita los pueblos de `portals`.
  - El que sale por el borde vuelve a entrar al rato por otra salida, en la clase de vía que le toca, de modo que **el número de vehículos se mantiene constante** con las densidades del prompt de los sprites v2: autovía ≈ 1 cada 25 casillas, carretera ≈ 1 cada 120, carretera local o camino muy pocos.
  - Que no aparezcan de golpe en medio de la pantalla: si una salida está a la vista, que entren desde fuera, rodando.
- **En los pueblos no desaparecen**:
  - al llegar a un pueblo, el vehículo «entra», espera un poco (1–4 s, como si cruzara el pueblo) y **sale por otra de las carreteras de ese pueblo**, elegida al azar pero dando más peso a las de su clase;
  - solo si el pueblo no tiene ninguna otra salida, vuelve por donde ha venido;
  - para saber las salidas de cada pueblo, agrupa las casillas de carretera que tocan el mismo bloque `T.PUEBLO`.
- **Callejón sin salida**: si un vehículo llega al final de una vía que no lleva a ningún pueblo ni al borde, **da media vuelta** (con una pausa corta) y vuelve. Nunca desaparece ahí.
- **Mezcla de vehículos**, con los sprites de `v2/coches/` y los camiones nuevos de `camiones/` de este zip: aproximadamente 50 % turismos, 15 % todoterrenos, 10 % furgonetas y **25 % camiones**. En la autovía, un poco más de camiones.
- **Por dónde puede ir cada tipo**:
  - **camiones**: solo autovía, carretera y rotondas; **nunca carretera local ni camino**. Si en un cruce solo les queda una de esas, dan la vuelta;
  - **todoterrenos**: se meten en carreteras locales y caminos bastante más que el resto (≈ 50 % de las veces que tienen la opción, frente al ≈ 10 % de turismos y furgonetas);
  - **los vehículos de los técnicos** siguen con su propio recorrido del prompt anterior.
- Velocidades: los camiones, un 20 % más lentos que los turismos en la misma vía; los todoterrenos en caminos, como ahora.
- Elige el sprite por dirección (SE/SO/NO/NE) según el tramo, como los coches.

## 8. Camiones (`camiones/`, índice `camiones.json`)

Cuatro modelos, cada uno con dos colores de cabina, en 4 direcciones y con 2 fotogramas de ruedas. Mismo formato y anclaje que `coches.json`:

- `camion_caja` (rojo, azul);
- `camion_cisterna` (blanco, rojo);
- `camion_ganado` (verde, azul), con ovejas;
- `camion_volquete` (blanco, verde), con grava.

Sustituyen al `camion_cooperativa` como camiones del tráfico. Ese se puede quedar como uno más.

## 9. Más variedad en las baldosas con tractor (`baldosas_tractor/`, índice `baldosas_tractor.json`)

Son baldosas animadas con 16 fotogramas, del mismo formato que `baldosas/animadas`. Hay cinco colores de tractor (rojo, verde, azul, naranja y amarillo) y tres escenas:

- `olivar_tractor_<color>`: un olivo y un tractor con atomizador que pasa por la calle entre olivos, con su nube de tratamiento.
- `almendral_tractor_<color>`: un almendro y un tractor con remolque de almendra que pasa entre almendros.
- `barbecho_tractor_<color>`: el tractor arando y dejando surcos. Sustituye a la `barbecho_tractor` actual.

En `mapa_voxel.py`, donde hoy se eligen las baldosas animadas:

- **olivar**: en 1 de cada ~30 casillas de olivo adulto (no joven), pon `olivar_tractor_*`. Solo fuera de la temporada de vareo; en noviembre, diciembre y enero manda el vareo.
- **almendral**: en 1 de cada ~30 casillas de almendro con fruto, pon `almendral_tractor_*`. Fuera de agosto y septiembre, que es el vareo.
- **barbecho**: sigue con la proporción de ahora, pero con las variantes de color.
- El color, al azar por casilla (con el hash de su sitio). Que no se repita el mismo color en casillas animadas vecinas.

Así, en un olivar o un almendral grande se verá de vez en cuando un tractor recorriendo una calle entre los árboles.

## 10. Comprobaciones finales

1. Capturas de cerca de:
   - Guadix (estación y viaducto sobre la A-92N);
   - el llano de La Calahorra, donde se tienen que ver a la vez el tren, la A-92 y los molinos;
   - la antigua estación de Baza;
   - un paso de vía verde sobre carretera en el Almanzora;
   - la antigua estación de Caravaca.
2. Una captura del zoom más alejado con el hito de la Vía Verde del Almanzora seleccionado: se tiene que ver su trazado resaltado.
3. Comprueba que:
   - el tren entra y sale por los bordes;
   - se para en las estaciones;
   - la cola sigue a la cabeza también en las curvas;
   - no pasa más de uno a la vez.
4. Deja el mapa 10 minutos abierto y comprueba que el número de coches no baja y que se ven camiones en la autovía.
5. Comprueba que ningún camión pasa por una carretera local ni por un camino, que algún todoterreno sí lo hace, y que en los callejones sin salida dan la vuelta.
6. Haz capturas de un olivar y un almendral grandes con algún tractor de colores.
7. Dime qué archivos has tocado y en qué te has desviado del trazado del plano.
