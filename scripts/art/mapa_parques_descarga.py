import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, json, sys, shapely
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
d = ds.dataset("overturemaps-us-west-2/release/2026-11-18.0/theme=base/type=land_use/", filesystem=s3, format="parquet")
f = ((pc.field("bbox", "xmax") > -3.45) & (pc.field("bbox", "xmin") < -1.55) & (pc.field("bbox", "ymax") > 37.05) & (pc.field("bbox", "ymin") < 38.35)
     & (pc.field("subtype") == "protected"))
t = d.to_table(columns=["class", "names", "geometry"], filter=f)
print(t.num_rows, file=sys.stderr)
out = []
for r in t.to_pylist():
    g = shapely.from_wkb(r["geometry"]); nm = (r.get("names") or {}).get("primary")
    out.append({"type": "Feature", "properties": {"class": r["class"], "name": nm, "area": g.area}, "geometry": shapely.geometry.mapping(g)})
json.dump({"type": "FeatureCollection", "features": out}, open("/tmp/art/parks_raw.geojson", "w"))
for o in sorted(out, key=lambda o: -o["properties"]["area"])[:25]: print(o["properties"]["class"], o["properties"]["name"], round(o["properties"]["area"], 4))
