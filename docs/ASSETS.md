# Arte de Alvelapp: qué hay y qué hace falta

Todo el arte actual es **provisional**: está dibujado con código (cuadrículas de texto) o derivado del logo de AlVelAl. Miguel quiere dibujar parte del arte. Esta lista dice qué hace falta y en qué tamaño.

Reglas generales:
- Pixel art, paleta del altiplano (ocres, verdes de almendro y encina, cielo azul). Colores en `src/app/globals.css`.
- Formato PNG con fondo transparente, sin suavizado (bordes duros).
- Dibujar al tamaño indicado (1 píxel = 1 píxel). La app los amplía sin difuminar.
- Si son varios fotogramas, en una sola imagen en fila (atlas).

## Ya existe (provisional)

| Pieza | Dónde está | Origen |
|---|---|---|
| Logo de AlVelAl (el logo "AlVelApp" pixel se descartó el 10-12-2026) | `public/brand/alvelal-blanco.webp` | Logo oficial de AlVelAl |
| Iconos de la app (pantalla de inicio del móvil, pestaña del navegador) | `public/icons/`, `src/app/icon.png`, `src/app/apple-icon.png` | Isotipo oficial de AlVelAl sobre verde |
| Sello de la certificación ecorregenerativa | `public/brand/certificacion-ecorregenerativa.png` | Logo oficial que mandó Miguel |
| Iconos de secciones, interfaz y categorías | `src/components/pixel/bitmaps.ts` | Dibujados como texto: se pueden editar ahí mismo |
| Burbujas del hub (16×16) | `src/components/pixel/PixelSphere.tsx` | Fórmula del prototipo |
| Nube (20×10) | `src/components/pixel/Cloud.tsx` | Dibujada como texto |

## Hace falta (por fase)

| Pieza | Tamaño | Fase | Notas |
|---|---|---|---|
| Logo "alvelapp" definitivo en pixel art | 160×50 aprox. | 1 | Repasar a mano el provisional, sobre todo las dos P |
| Iconos de las 5 secciones | 16×16 | 1–2 | Tablón, AlVelAl, Mapa, Productos, Mi espacio |
| Nubes de la pantalla de carga | 32×16, 2–3 variantes | 1–2 | |
| Iconos de categorías del tablón | 16×16 | 2 | Producto, Servicio, Empleo, Otros (+ subcategorías si se quiere) |
| Distintivos | 12×12 | 2 | Socio, Homologada 4R, Ecorregenerativa |
| Iconos de los 4 Retornos | 16×16 | 3 | Natural, Económico, Social, Inspiración |
| Mapa ilustrado del territorio | 640×480 base, por capas | 4 | Contorno desde `TERRITORIO_ALVELAL_DEF.geojson` |
| Marcadores del mapa | 16×16 | 4 | Uno por tipo de la leyenda oficial 2026 |
| Avatar: base + pelo, ropa, sombrero, accesorio | 16×24 por pieza, 4 direcciones × 2 pasos | 4 | |
| Edificios de la aldea por nivel | 48×48, 3–5 niveles × 4 retornos | 5 | Vivero/bosque, mercado, plaza/cobertizo, escenario |
| Monumentos de financiadores | 32×32 | 5 | |
