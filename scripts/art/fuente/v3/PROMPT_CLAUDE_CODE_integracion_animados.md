# Prompt para Claude Code — Integrar bien lo animado en el Mapa del territorio (y sprites v3)

Te paso `AlVelAl_sprites_v3.zip`, que trae tres hitos rehechos y dos vehículos nuevos. También te adjunto una imagen con dónde va la Cueva de los Letreros. El orden en que tienes que hacerlo todo está en «Orden de trabajo». Pero el trabajo principal de este encargo es **arreglar cómo se pintan en el mapa las cosas animadas**: baldosas animadas, pueblos animados, hitos especiales 2×2, molinos, etc.

## El problema

Ahora mismo lo animado se nota «cargado aparte» del resto del mapa y no encaja con las baldosas:

- a veces aparece **hundido**;
- otras veces **superpuesto** a lo que tiene delante;
- otras, con **bordes raros**, en escalones de 4 px.

Además, el mapa parece más pesado de cerca. Tengo capturas de Albox y de una baldosa de ovejas con el redil.

## Lo que hay ahora en el código (repasado el 16-12)

- **El mapa está horneado.** `scripts/art/mapa_voxel.py` genera `public/art/mapa/t/*.webp` (≈13.800 trozos), la profundidad por píxel en `public/art/mapa/z/` y `data/mapa/colocados.json`. Las animaciones de cada casilla se pintan en tiempo de ejecución en `src/components/mapa/Vida.tsx`, en dos lienzos encima del mapa horneado.
- **Baldosas animadas** (`COL.animadas`):
  - El mapa lleva debajo la baldosa *quieta de su cultivo*, que no es el fotograma 0 de la animación. Encima se pinta la tira completa, con su propio bloque de suelo y sus laterales de tierra.
  - La posición se calcula con `y_ - (fh - (TH_ + SIDE))`, que da por hecho que el borde de abajo del fotograma es el lateral estándar de la casilla. Esto deja de cumplirse en dos casos: cuando la casilla horneada tiene un lateral más alto o más bajo (por un desnivel con su vecina), o cuando el encuadre común de los fotogramas cambia (con la v2 se doblaron los fotogramas).
  - Resultado: dos dibujos distintos apilados, lo que produce los **bordes raros** y lo **superpuesto**.
- **Oclusión:**
  - `pintaTapado`, `pintaFijo` y `pintaBaldosa` borran bloques enteros de **4×4 px** donde la profundidad del mapa es mayor que una **única** profundidad `d0` para todo el sprite.
  - Con 4×4 salen escalones; con una sola `d0`, los sprites altos o de 2×2 casillas pierden trozos que no deberían, o tapan lo que tienen delante. De ahí lo **hundido**.
- **Pueblos animados:** van recortados al trozo que cambia (`pueblos_animados_recorte.py`), lo cual está bien, pero se pintan a ×2 y pasan por la misma máscara de 4×4.
- **Rendimiento:**
  - `bdraws` repinta *todas* las baldosas animadas visibles cada vez que cambia la cadena `firma`. Como cada casilla lleva su propio desfase, eso ocurre prácticamente en cada fotograma (~30 por segundo).
  - Cada repintado son varios `drawImage` y una composición con máscara por casilla, más la cadena `firma` que se construye de nuevo cada vez.
  - Con la v2 hay el doble de fotogramas, así que se repinta aún más.
  - **Sí: es muy probable que esto sea lo que hace el mapa más pesado de cerca.** El mapa horneado en sí está bien, porque se cargan solo los trozos que se ven.

Antes de cambiar nada, **compruébalo tú**:

- mide en Chrome DevTools (Performance) los fps y el tiempo por fotograma de `Vida`, a zoom cercano sobre Baza, Albox y una zona de cultivo;
- cuenta cuántas veces por segundo se repinta el lienzo de baldosas;
- haz capturas de 5 sitios donde se vea el fallo (Albox, un redil, un hito 2×2, un pueblo en ladera y una baldosa animada en un desnivel).

Corrige el diagnóstico si algo no es como lo cuento.

## La solución: que lo animado salga del mismo horneado que el resto

1. **Una sola fuente de verdad.** En `mapa_voxel.py`, hornea en el mapa el **fotograma 0** de cada cosa animada:
   - baldosas animadas, pueblos animados, hitos especiales 2×2, molinos, cabras…;
   - con su suelo, sus laterales y su nivel reales, igual que cualquier otra baldosa.

   Así, de lejos, lo quieto y lo animado son el mismo dibujo, píxel a píxel.
2. **Superponer solo lo que se mueve, ya recortado al hornear.** Generaliza `pueblos_animados_recorte.py` a todo lo animado colocado:
   - para cada elemento, saca el rectángulo de píxeles que cambian respecto al fotograma 0;
   - **aplica la oclusión al hornear, píxel a píxel y no por bloques de 4×4**. El horneado conoce la profundidad final de cada píxel del mapa, así que puede borrar de cada fotograma lo que queda detrás de árboles, casas o terreno más alto;
   - guarda esos recortes en **pocas hojas (atlas)**, por zona del mapa o por categoría, en lugar de una imagen por tipo;
   - escribe en un JSON, por cada elemento: `[atlas, sx, sy, w, h, frames, ms, mapX, mapY, desfase]`.

   En tiempo de ejecución solo hay que hacer un `drawImage` del fotograma que toca en `(mapX, mapY)`:
   - sin `profundidadEn` y sin máscaras;
   - sin volver a pintar suelo ni laterales.

   Con esto se acaba lo hundido, lo superpuesto y los bordes raros.
3. **Casillas planas bajo los hitos de varias casillas.** Usa los `bloques` que ya existen para dejar los 2×2 al mismo nivel, y hornea los laterales del bloque como los de cualquier casilla. Lo mismo para cualquier sprite de más de una casilla.
4. **Pintado barato:**
   - un único reloj para todo lo animado;
   - cada elemento cambia de fotograma según su `ms` y su `desfase`;
   - repinta **solo los rectángulos sucios**: borra el rectángulo y repinta lo que lo toca, de atrás adelante. Como alternativa, divide el lienzo en trozos de ~512 px y repinta solo los trozos donde algo ha cambiado;
   - quita la cadena `firma`;
   - limita las baldosas animadas a ~12 fps aunque el resto vaya a 30;
   - no anima nada fuera de pantalla, con la pestaña oculta ni por debajo del zoom mínimo (ahí ya se ve el fotograma 0 horneado);
   - con `prefers-reduced-motion` no pinta ninguna superposición.
5. **Lo que se mueve libremente** (coches, gente, cabras, vehículos de los técnicos) sí necesita oclusión en tiempo de ejecución:
   - mantenla, pero con más resolución: por píxel o por bloques de 2×2, y solo dentro del rectángulo del sprite;
   - ánclalo al **centro de la base** sobre la cara de arriba de su casilla, a la altura `nivel × LP`;
   - ordénalo por profundidad junto con los demás.
6. **Misma escala y rejilla para todo:**
   - posiciones enteras e `imageSmoothingEnabled = false`;
   - el mismo grano que el mapa: ×2 donde el mapa está a ×2, nunca escalados intermedios como el ×1,5 actual de AlVelAl 8000;
   - ningún sprite escalado por CSS.

## Sprites nuevos de este zip (v3)

- `hitos_especiales/` sustituye a los anteriores con el mismo nombre. Los cuatro ocupan 2×2 casillas, tienen 16 fotogramas y van anclados al borde inferior:
  - `centro_interpretacion_chirivel`: rehecho según el edificio real (El Villar). Es un volumen blanco de cubierta plana con banda de cristal, cuerpo de azulejo oscuro con el rótulo, plaza de losas y parterres de grava con bordillo de ladrillo.
  - `paisajes_sonoros`: dos personas tocando la guitarra en el campo y un equipo de grabación (cámara con piloto rojo, pértiga y técnica de sonido).
  - `banco_de_maquinaria`: sustituye al de la v2. Tiene una nave a un lado y las máquinas reales del banco paradas al aire libre: el esparcidor de estiércol, las dos palas autocargables (rejón y disco esparcidor), la trituradora y las desbrozadoras de 2100 y 2300. Un encargado las revisa con su carpeta.
  - `festival_cortijos_film`: sustituye al sprite antiguo del Cortijos Film Festival. La pantalla ahora mira al público y a quien ve el mapa, y en ella se proyecta una peli.
- `vehiculos_tecnicos/` (índice `vehiculos_tecnicos.json`). Son 4 direcciones con 4 fotogramas (ruedas y luces), con el mismo formato y convención de direcciones que `coches.json`:
  - `todoterreno_tecnico_campo`: verde, con rotativo naranja. Es el **técnico de zonas naturales**. El nombre del archivo se queda como está.
  - `furgoneta_tecnico_agricola`: naranja, con plantones en la baca. Es el **técnico agrícola**.
  - Pon **uno de cada** circulando por la red:
    - que prefieran las carreteras y los caminos, no la autovía;
    - que vayan de un punto a otro y se paren unos segundos al llegar: el técnico de zonas naturales en espacios naturales, el geoparque y fincas con zonas de regeneración; el técnico agrícola en fincas, almazaras, cooperativas y procesamiento.
  - No cuentan dentro del tráfico normal.
  - **Cada uno es un hito propio, y un hito en movimiento por todo el mapa.** Funcionan como la ruta del Estraperlo:
    - un cartel o icono que va encima del vehículo;
    - un globo o ficha al tocarlo;
    - una entrada en la pestaña «En el mapa»; al elegirla, la cámara sigue al vehículo.
  - Textos:
    - Furgoneta: título **«Técnico agrícola de AlVelAl»**, subtítulo **«Seguro que va a un asesoramiento…»**.
    - Todoterreno: título **«Técnico de zonas naturales de AlVelAl»**, subtítulo **«Seguro que va a un monitoreo…»**.

## Orden de trabajo

1. Primero, los puntos **1 y 2** de «La solución» (hornear el fotograma 0 y superponer solo lo que se mueve, ya recortado).
2. Después, **todos los demás cambios** de este prompt: los puntos 4 a 6 de «La solución», los sprites v3 y las secciones «Cambios en el mapa» y «Fuera del mapa».
3. Por último, el punto **3** de «La solución» (casillas planas bajo los hitos de varias casillas).

## Cambios en el mapa

1. **Doble clic en un hito de la pestaña «En el mapa»:** al hacer doble clic en un hito individual de la lista, la cámara va hasta él (centrado y con zoom cercano) y abre su ficha.
2. **Lo seleccionado siempre resaltado:** cuando hay un hito o una categoría de hitos seleccionada en la pestaña «En el mapa», sus puntos se ven **resaltados en el mapa a cualquier zoom, también en el más alejado**.
   - Por ejemplo, con un halo o un marcador que no se esconda al alejar, y por encima de los demás iconos.
   - Ahora, al alejar del todo, se pierden.
3. **Carteles de las salidas de carretera** (cambia lo que se pedía en el prompt de los sprites v2):
   - más **pequeños** y **discretos**: menos contraste y sin un marco llamativo;
   - **pegados al final de la carretera**, justo por fuera del borde del territorio;
   - las carreteras **no se prolongan ni se difuminan fuera del mapa**: acaban exactamente donde acaba el territorio;
   - siguen sin verse en el zoom más alejado.
4. **Ruta del Estraperlo:** solo hay **una**, la fila que se mueve. Quita cualquier otro punto, cartel o sprite quieto de la ruta que haya por el mapa.
5. **Ruta del Estraperlo, gente más diversa:** que la fila no sean personas casi iguales.
   - Mezcla edades: mayores con bastón, jóvenes con mochila, alguna niña o niño. También tonos de piel, peinados, sombreros y ropa.
   - Usa los distintos perfiles de `GENTE` en lugar de repetir los mismos.
   - Si los sprites actuales de la fila no dan para tanto, genera vistas en marcha para varios perfiles de `GENTE` con las cuatro orientaciones, como el resto de gente animada.
6. **Coloquio de Suflí:** no se ve la baldosa.
   - Revisa por qué: falta el sprite, el nombre no coincide, la casilla está ocupada o fuera del territorio, o queda tapado.
   - Haz que se vea en su casilla, como los demás hitos.
7. **Certificación regenerativa:** le pasa lo mismo. Revísalo y arréglalo igual.
8. **Cueva de los Letreros:** muévela a donde la marco en la **imagen que te adjunto** con este prompt. La cueva real está en el cerro del Maimón, junto a Vélez-Blanco (Almería). Ajusta las coordenadas en los datos y vuelve a hornear su sitio.
9. **Texto de AlVelAl 8000:** cambia la ficha por este:
   > **AlVelAl 8000** es un indalo gigante plantado con aromáticas para los polinizadores en Los Vélez. Es también un proyecto de inclusión: lo han plantado personas con discapacidad. Y es una propuesta de turismo que une las aromáticas, la naturaleza y el patrimonio cultural de Los Vélez, empezando por el propio indalo, el símbolo que nació en la Cueva de los Letreros.

10. **Calasparra rediseñada y su río:** en `v3/pueblos/` (x1 y x3) y `v3/pueblos_animados/` va Calasparra nueva. Sustituye a la anterior en las piezas del mapa (`scripts/art/piezas/`) y en los pueblos animados, y pasa otra vez `pueblos_animados_recorte.py`.
    - El Segura cruza ahora la pieza **de la esquina de abajo a la esquina de la derecha**. En la rejilla, esas esquinas son la casilla `(i0+na−1, j0+nb−1)` y la casilla `(i0+na−1, j0)` del bloque del pueblo. Más allá del río quedan los arrozales.
    - **Integra el río del mapa con este río:**
      - el río del mapa (`mapa_rios.py` / `scripts/art/mapa-datos`) debe **llegar a la esquina de abajo** de la pieza y **salir por la esquina de la derecha**, sin huecos ni escalones de nivel, con el mismo color de agua y la misma altura de lámina;
      - las casillas de río inmediatamente fuera del bloque, tocando esas dos esquinas, deben estar conectadas con el agua de la pieza;
      - no debe quedar ningún tramo de río del mapa cruzando el bloque por otro sitio ni pasando por debajo de las casas.
    - Si el trazado real del Segura no encaja del todo con esas esquinas, desvíalo lo mínimo en las casillas cercanas para que entre y salga por ellas.
    - Haz una captura de Calasparra de cerca y otra a media distancia para comprobar que el río se lee continuo.

11. **Quita los buitres** del mapa: el `buitre_planeando` de `Vida.tsx` y cualquier otro buitre que haya en el cielo. Las bandadas de pájaros se quedan.

## Fuera del mapa

- **Banco de maquinaria compartida:** en su ficha y su página, la lista de máquinas tiene que ser exactamente esta, con estos nombres:
  - Esparcidor de estiércol con sónar de gran capacidad
  - Pala autocargable – Rejón
  - Pala autocargable – Disco esparcidor
  - Trituradora
  - Desbrozadora 2100
  - Desbrozadora 2300

  Si en la ficha hay imagen o icono de las máquinas, que corresponda con esta lista. El sprite nuevo ya las muestra.
- **Técnicos:** sus fichas, con los textos de arriba, salen también en la lista de hitos y en el buscador, igual que el resto de hitos.

## Comprobaciones finales

1. Repite las mismas medidas y capturas que al principio y enséñame el antes y el después.
2. Objetivo: ≥55 fps en escritorio y ≥30 en un móvil medio a zoom cercano, y que el lienzo de baldosas solo se repinte donde algo cambia.
3. Compara la vista lejana con el fotograma 0 de cerca: no puede haber «saltos» al cruzar el umbral de zoom.
4. Revisa a mano Albox, un redil, los 2×2 (Almendrehesa en Zújar y el centro de interpretación en Chirivel), un pueblo en ladera y los molinos de La Calahorra.
5. Prueba uno a uno los puntos de «Cambios en el mapa» y de «Fuera del mapa», y dime cuáles has podido comprobar.
6. Dime qué archivos has tocado, qué has medido y cualquier cosa en la que te hayas tenido que desviar de este plan.
