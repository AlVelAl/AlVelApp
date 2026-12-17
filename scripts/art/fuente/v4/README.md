# AlVelAl sprites v4: train and greenways

- `plano_tren/`:
  - `plano_tren.json`: the routes of the active railway (Guadix – La Calahorra – Huéneja) and of the two greenways (Baza – Almanzora, Caravaca – Bullas), on the same grid as `plano_carreteras.json`, with crossings and stations.
  - `plano_tren_sobre_mapa.jpg` and `detalle_*.jpg`: visual check over the current map.
- `via_tren/`, `via_verde/`: autotiling tiles (x1 / x2), same convention as `caminos.json` (NE=1, SE=2, SO=4, NO=8).
- `cruces/`: level crossing, greenway crossing over a road, and train viaduct over the motorway.
- `estaciones/`: `estacion_guadix_*` (active station, animated) and `antigua_estacion_*` (greenways).
- `tren/`: the train (head and tail, 4 directions) and the cyclist (4 directions).
- `tren_y_vias_verdes.json`: index of every piece.
- `laminas/`: previews only.
- `fuente/`: generator scripts.
- `PROMPT_CLAUDE_CODE_tren_y_vias_verdes.md`: prompt for Claude Code.
- `camiones/`: 4 truck models (box, tanker, livestock, tipper) in 2 cab colours each, 4 directions. Index: `camiones.json`.
- `baldosas_tractor/`: animated tractor tiles in 5 colours. Olive grove with sprayer, almond grove with trailer, and fallow ploughing. Index: `baldosas_tractor.json`.
- The prompt also covers the traffic changes: spawning only at the map edge, crossing towns, U-turns, the vehicle mix and where trucks and 4×4s can go.
