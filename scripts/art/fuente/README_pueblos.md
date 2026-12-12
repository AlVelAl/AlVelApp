# Pueblos del Altiplano – guía para generar más con el mismo estilo

Fuente: `pueblos.py` (Python + Pillow).
- `python3 pueblos.py` → todos los pueblos en `pueblos/x1` (≈530 px de ancho con ESC=2) y `pueblos/x3` (ampliado ×2), y la lámina `laminas/pueblos.png`.
- `python3 pueblos.py guadix baza` → solo esos, en `prueba.png` (para iterar).

## Técnica
- **Resolución doble (`ESC=2`):** `render(S=2)` divide cada vóxel en 2×2×2 subvóxeles y les aplica textura con `subdividir()`: hiladas de teja, juntas de sillería y ladrillo, matices en la cal, hierba con flores y alféizar en las ventanas. Con `S=1` se obtiene la versión pequeña. Los vóxeles tapados por sus vecinos no se dibujan.
- Vóxeles isométricos 2:1, sin contornos. Cada vóxel es un bloque de 4×4 px (2 filas de cara superior y 2 de laterales).
  Proyección `sx=(x-y)*2`, `sy=(x+y)-z*2`; orden de pintado `(x+y+z, z)`.
- Cada material del diccionario `M` tiene 3 tonos (arriba, izquierda, derecha); el volumen sale solo de ahí.
  Casi todos tienen una variante `…D` más oscura para pilastras, cornisas y sillares.
- Dos escalas: el pueblo se organiza en una parcela de `N=22` celdas gruesas (con calles automáticas en la zona exterior), y cada celda son `F=3` vóxeles finos.
  Las casas se colocan en celdas; los monumentos se dibujan en coordenadas finas.
- Las caras visibles son **+x** (derecha) y **+y** (izquierda). Las portadas y fachadas importantes miran a +y.

## Cómo se arma un pueblo
1. `suelo(v, seed, alto, calles, roca)`: relieve en bancales (`alto(x,y)` en celdas, por ejemplo un cerro), calles de tierra clara y peñón de roca opcional.
2. Monumento con las piezas:
   - `nave(...)`: templo con contrafuertes, ventanas, tejado, portada y rosetón.
   - `cuerpo_torre(...)`: cuerpos de torre apilables, con pilastras, cornisa y campanario con campanas.
   - `octogono`, `cupula`, `piramide`, `cruz`: remates.
   - `recinto` y `torreon`: murallas y torres almenadas, con pináculos opcionales.
3. `ocupacion_monumentos(v)`: reserva el sitio del monumento y un margen a su alrededor.
4. `rellenar_casas(v, n, seed, tipos=...)`: coloca n casas automáticamente en el suelo libre y llano. Elige al azar entre estos tipos (`TIPOS`), y cada pueblo puede dar más peso a los que le pegan:
   - `dos_aguas`: casa encalada con tejado a dos aguas.
   - `azotea`: casa blanca de terrado plano con pretil, a veces con cuartillo, tendedero, escalera exterior o macetas (Almería, Los Vélez). Es el tipo más frecuente.
   - `azotea2`: azotea con dos volúmenes de distinta altura.
   - `cueva`: casa-cueva, un montículo de tierra con la fachada encalada y chimeneas blancas (Guadix, Baza, Orce, Huéscar).
   - `un_agua`: tejado a una sola vertiente (casas de ladera).
   - `casona`: casa blasonada de 2-3 plantas con esquinas y portada de piedra, escudo, balcones de forja y alero (Murcia, Caravaca, Cehegín).
   - `corral`: casa con patio delantero, tapia con albardilla de teja, portón de carro e higuera o pozo.
   - `camara`: dos plantas con la cámara o granero bajo el tejado y huecos de ventilación.
   
   Todas pueden llevar recercados de color en puertas y ventanas, postigos, puertas marrones, verdes o azules, rejas voladas, macetas, balcones, emparrado y chimenea, con fachadas en cal, albero, almagra, ocre, rosa o añil y zócalos de colores.
5. Extras: `arboles(v, celdas, pino|olivo)`, `chimenea_cueva`, `fachada_cueva`.

## Materiales usados para que los monumentos sean fieles
| Material | Uso |
|---|---|
| `guad` | arenisca rosada (catedral de Guadix) |
| `pied` | piedra dorada (Baza, Huéscar, Cehegín) |
| `ladr` | ladrillo color arcilla sobre basamento de `sillar` (Vélez Rubio) |
| `sillar` | sillería clara (castillo de Vélez Blanco) |
| `jaspe` | mármol rojo de Cehegín (fachada de la Vera Cruz, Caravaca) |
| `tapial` | murallas de tierra (alcazaba de Orce) |
| `muro` | castillos (Caravaca, Moratalla) |

## Pueblos genéricos pequeños
`pueblo_pequeno_iglesia` (iglesia con espadaña), `pueblo_pequeno_torre` (atalaya de tapial con ermita) y `cortijada` (casas de labor alrededor de una era, con torre-palomar). Usan una parcela de 14×14 celdas mediante el decorador `@_pequeno`.

## Elementos sueltos (`elementos.py`)
Ejecútalo con `python3 elementos.py`. Genera, en `elementos/{arboles,casas,naves}`:
- Árboles: almendro en flor, verde y con fruto, olivo, encina, pino carrasco, pino piñonero, pino negral, sabina y viñedo. Están hechos con `copa()` (elipsoides de vóxeles con huecos y motas de flor o fruto) y `tronco()`.
- Casas sueltas: los 8 tipos (incluidas azotea doble y casa-cueva), con una, dos o tres plantas.
- Naves: nave agrícola de chapa, nave ganadera (aprisco con cercado), almacén con silos y almazara con chimenea de ladrillo.

## 30 pueblos más (`pueblos_comarcas.py`)
Ejecútalo con `python3 pueblos_comarcas.py`. Usan una parcela de 16×16 celdas, con unas 25 casas cada uno.

Cada pueblo se define en una sola línea con `generico(semilla, relieve, roca=..., monumentos=[...], cuevas=n, extra=..., nieve=...)`. Piezas disponibles:
- `iglesia(...)`: nave y torre. Remates: `piramide`, `cupula`, `teja_cupula` o `mudejar`.
- `iglesia_fachada`: torre en el centro de la fachada (Bullas).
- `catedralicia`: iglesia de tres portadas con cúpula (Cantoria).
- `torre_neomudejar`: torre de ladrillo con ventanas bipartitas (Serón).
- `santuario_roca`: paredón con portada tallada (Calasparra).
- `sagrado_corazon`: estatua blanca (Castril).
- `rio` y `cantera_bancos`.
- `laderas_de_roca` se aplica solo: pinta de roca los desniveles fuertes.
- `castillo_ruina`: muralla almenada que sigue el terreno, con tramos derruidos y torre del homenaje.
- `calahorra`: cubo con cuatro torres cilíndricas.
- `santuario`: ermita con cúpula y espadaña en lo alto de la sierra.
- Relieves: `pena` (cerro irregular, con semilla para que no salgan todos iguales) y `sierra` (montaña al fondo, nevada con `nieve=`).
- Extras: `cantera` (mármol de Macael), `arrozal` (Calasparra), `vinas` (Bullas) y `huerto`.
- `cuevas=n`: da más peso a las casas-cueva.

| Pueblo | Comarca |
|---|---|
| galera | Altiplano de Granada |
| castril | Altiplano de Granada |
| castillejar | Altiplano de Granada |
| puebla_de_don_fadrique | Altiplano de Granada |
| benamaurel | Altiplano de Granada |
| cullar | Altiplano de Granada |
| zujar | Altiplano de Granada |
| caniles | Altiplano de Granada |
| cortes_de_baza | Altiplano de Granada |
| freila | Altiplano de Granada |
| la_calahorra | Guadix |
| purullena | Guadix |
| gor | Guadix |
| benalua | Guadix |
| jerez_del_marquesado | Guadix |
| fonelas | Guadix |
| seron | Alto Almanzora |
| albox | Alto Almanzora |
| oria | Alto Almanzora |
| purchena | Alto Almanzora |
| macael | Alto Almanzora |
| cantoria | Alto Almanzora |
| tijola | Alto Almanzora |
| olula_del_rio | Alto Almanzora |
| albanchez | Alto Almanzora |
| fines | Alto Almanzora |
| bullas | Noroeste de Murcia |
| calasparra | Noroeste de Murcia |
| archivel | Noroeste de Murcia |
| barranda | Noroeste de Murcia |

Para el resto de municipios usa los genéricos: `pueblo_pequeno_iglesia`, `pueblo_pequeno_torre` y `cortijada`.

## Para añadir un pueblo
Copia una función parecida (por ejemplo `cehegin`), cambia el relieve, el monumento y la semilla, y regístrala en `PUEBLOS`.

## Baldosas, cultivos y variantes de árboles (`baldosas.py`)
Ejecútalo con `python3 baldosas.py` (o, por ejemplo, `python3 baldosas.py cereal` para generar solo un grupo).

Cada baldosa ocupa T×T = 10×10 vóxeles finos y, renderizada con S=2, mide **80 px de ancho**. La superficie está a la misma altura en todas, así que encajan entre sí en una rejilla isométrica 2:1: el paso entre baldosas es de 40 px en horizontal y 20 px en vertical.

Salida en `baldosas/<grupo>/x1` (tamaño real) y `x2`, más `baldosas/baldosas_atlas.png` con su `.json` de coordenadas. Hay dos o más variantes de cada tipo (`_1`, `_2`…) para alternarlas y que el terreno no se vea repetido.

- **terrenos**: prado, prado florido, estepa, espartal, matorral, suelo de pinar, roca, roca caliza, pedregal, tierra, tierra roja, barbecho arado, camino, cruce de caminos, rambla, agua, río, charca y nieve.
- **cereal**: trigo verde, espigado y maduro; cebada verde y madura; avena; centeno; cereal recién nacido; rastrojo; rastrojo con pacas; siega a medias.
- **aromaticas**: lavanda, lavandín, romero, tomillo, salvia, santolina, ajedrea, hisopo, orégano y aromáticas sin flor, plantadas en líneas.
- **arboles_variantes**, sobre su baldosa: almendro (en flor blanca, en flor rosa, verde, con fruto y en invierno), olivo, olivo joven, olivo centenario, encina, pino carrasco, piñonero, pino negral, sabina, enebro, coscoja, retama en flor, chopo, chopo en otoño y nogal. Cada árbol se genera con `arbol_var(especie, semilla, estado, suelo)`: una semilla nueva da un árbol distinto de la misma especie.

Piezas para crear más:
- `losa(v, top, seed)`: base de la baldosa.
- `cereal(tallo, espiga, alto)` y `aromatica(hoja, flor, ...)`: plantillas de cultivo.
- `copa()` y `tronco()`, de `elementos.py`.

## Interfaz: iconos de la leyenda (`iconos.py`)
Salida en `interfaz/`:
- `carteles/`: un poste con cartel por cada categoría de la leyenda, con el color de su retorno. Sirven de marcador en el mapa.
- `carteles_sin_poste/`: los mismos carteles sin poste, para la leyenda y los filtros.
- `retornos/`: los 4 iconos de retorno (Natural, Económico, Social, Inspiración), con y sin fondo.
- `burbujas/`: círculo por retorno para agrupar puntos al alejar. La app escribe el número encima.

Colores de los retornos (`RET`): Natural `#6c9c44`, Económico `#d49a3c`, Social `#c45c44`, Inspiración `#4c74b0` y Noticia `#8c6cb0`. Los glifos son de 11×11 px en ASCII (`G`), así que añadir uno es dibujarlo con X y puntos.

## Vida, proyectos destacados e hitos (`vida.py`)
Salida en `vida/`:
- `animados/`: caminante, agricultor con azada, pastor, fila de la Ruta del Estraperlo, rebaño con pastor y mastín, ovejas pastando, cabras, tractores (rojo arando, verde y azul), cosechadora, coches, furgoneta y camión de la cooperativa.
  Cada uno tiene una tira de fotogramas (`_tira.png`) y una vista previa (`_vista.gif`). Los que se desplazan traen también la versión `_hacia_izquierda`; las otras dos direcciones se sacan volteando la imagen en horizontal.
- `cielo/`: bandada de pájaros, buitre planeando, abejas y 4 nubes, cada una con su sombra aparte (`_sombra.png`).
- `proyectos/`: replantación con gente plantando, festivales (Orgullo Rural, Re-generación, Cortijos Film Festival, Paisajes Sonoros), coloquios, banco de maquinaria, almendrehesa, alianza de educación, manifiesto, cursos y talleres, AlVelAl 8000 (indalo de lavandas), centro de interpretación de Chirivel, centro de procesamiento, certificación regenerativa y Habitat (vivero).
- `hitos/`: sabina milenaria (Chirivel), Santuario del Saliente, Cueva de los Letreros, dólmenes de Gorafe, cárcavas del Geoparque, embalse del Negratín, yacimientos de Orce, pico de La Sagra, Fuentes del Marqués, cañón de Almadenes, Baños de Zújar y pasarela del río Castril.
- `animaciones.json`: tamaño de fotograma, número de fotogramas y milisegundos por fotograma de cada animación.

Las personas, los animales y los vehículos se modelan a resolución de subvóxel (clase `Sub`) para que guarden proporción con las casas. `escena()` mezcla un escenario a escala fina con gente a escala de subvóxel.

## Actualización (dic. 2026)
- Hitos del territorio reducidos a 7: sabina milenaria, Saliente, Cueva de los Letreros, dólmenes de Gorafe, cárcavas del Geoparque (más grandes), yacimientos de Orce, La Sagra.
- Baldosas extra `baldosas/terrenos/x1|x2/carcavas_1..4.png` para extender las cárcavas por la Hoya de Guadix-Baza.
- Proyectos estáticos nuevos: `habitat_almazara`, `esencias_del_paisaje_chirivel` (destilería). El indalo de AlVelAl 8000 tiene ya el arco superior.
- Proyecto animado nuevo: `certificacion_regenerativa` (técnica de campo con papeles inspeccionando una finca).
- Ver `PROMPT_CLAUDE_CODE_mapa_del_territorio.md` en la raíz para la integración en la app.
