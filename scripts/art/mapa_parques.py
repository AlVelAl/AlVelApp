"""Parques naturales y nacionales del territorio (data/mapa/parques.geojson).
Datos: espacios protegidos de OpenStreetMap vía Overture Maps (tema base/land_use, subtipo protected).
Uso: python3 mapa_parques.py <parks_raw.geojson>"""
import json, sys
from pathlib import Path
import shapely
from shapely.geometry import shape, mapping

HERE = Path(__file__).parent
terr = shape(json.load(open(HERE / "mapa-datos/territorio-ign.geojson"))["geometry"]).buffer(-0.004)
out = []
for f in json.load(open(sys.argv[1]))["features"]:
    nm = f["properties"]["name"] or ""
    if not nm.startswith(("Parque Natural", "Parque Nacional", "Parque Regional")): continue
    g = shape(f["geometry"]).buffer(0)
    if not g.intersects(terr): continue
    c = g.intersection(terr)
    if c.area < 0.002: continue          # solo los que entran de verdad en el territorio
    c = shapely.simplify(c, 0.002)
    lp = c.representative_point() if c.geom_type == "Polygon" else max(c.geoms, key=lambda p: p.area).representative_point()
    corto = nm.replace("Parque Natural de la ", "").replace("Parque Natural de ", "").replace("Parque Natural ", "").replace("Parque Nacional de ", "")
    geo = mapping(c)
    def rnd(o):
        return [rnd(x) for x in o] if isinstance(o, (list, tuple)) and o and isinstance(o[0], (list, tuple)) else [round(o[0], 4), round(o[1], 4)]
    out.append({"type": "Feature", "properties": {"nombre": nm, "corto": corto, "etiqueta": [round(lp.y, 4), round(lp.x, 4)]},
                "geometry": {"type": geo["type"], "coordinates": rnd(geo["coordinates"])}})
    print(nm, round(c.area, 4))
json.dump({"type": "FeatureCollection", "_nota": "Parques de OpenStreetMap (vía Overture Maps, ODbL) recortados al territorio. Generado con scripts/art/mapa_parques.py.", "features": out},
          open(HERE / "../../data/mapa/parques.geojson.json", "w"), separators=(",", ":"), ensure_ascii=False)
