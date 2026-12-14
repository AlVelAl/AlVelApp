"""Carreteras del territorio para el mapa (data/mapa/carreteras.geojson).

Datos: OpenStreetMap a través de Overture Maps (tema transportation, ODbL), descargados una vez:
  python3 mapa_carreteras.py <roads_raw.geojson>
roads_raw.geojson = segmentos de Overture en el rectángulo del territorio (ver la nota del final).
Se recorta al contorno del territorio (mapa-datos/territorio-ign.geojson, un poco ampliado),
se unen los tramos seguidos y se simplifica a unos 40 m.
"""
import json, sys
from pathlib import Path
import shapely
from shapely.geometry import shape, mapping
from shapely.ops import linemerge, unary_union

HERE = Path(__file__).parent
raw = json.load(open(sys.argv[1]))["features"]
terr = shape(json.load(open(HERE / "mapa-datos/territorio-ign.geojson"))["geometry"]).buffer(-0.002)
NIVEL = {"motorway": "autovia", "trunk": "autovia", "primary": "principal", "secondary": "principal", "tertiary": "secundaria"}
by = {}
for f in raw:
    n = NIVEL.get(f["properties"]["class"])
    if not n: continue
    g = shape(f["geometry"])
    if not g.intersects(terr): continue
    by.setdefault(n, []).append(g.intersection(terr))
feats = []
for n, gs in by.items():
    m = linemerge(unary_union(gs))
    m = shapely.simplify(m, 0.0004, preserve_topology=False)
    lines = list(m.geoms) if hasattr(m, "geoms") else [m]
    for l in lines:
        if l.length < 0.004 and n != "autovia": continue
        feats.append({"type": "Feature", "properties": {"tipo": n},
                      "geometry": {"type": "LineString", "coordinates": [[round(x, 4), round(y, 4)] for x, y in l.coords]}})
out = {"type": "FeatureCollection",
       "_nota": "Carreteras de OpenStreetMap (vía Overture Maps, ODbL) recortadas al territorio. Generado con scripts/art/mapa_carreteras.py.",
       "features": feats}
json.dump(out, open(HERE / "../../data/mapa/carreteras.geojson.json", "w"), separators=(",", ":"))
import collections
print(collections.Counter(f["properties"]["tipo"] for f in feats), sum(len(f["geometry"]["coordinates"]) for f in feats), "puntos")
# Nota: la descarga se hizo con pyarrow sobre s3://overturemaps-us-west-2/release/2026-11-18.0/theme=transportation/type=segment/
# filtrando bbox (-3.45, 37.05, -1.55, 38.35) y class en motorway/trunk/primary/secondary/tertiary.
