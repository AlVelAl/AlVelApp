import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, json, sys, shapely
s3 = fs.S3FileSystem(anonymous=True, region="us-west-2")
rel = "2026-11-18.0"
d = ds.dataset(f"overturemaps-us-west-2/release/{rel}/theme=transportation/type=segment/", filesystem=s3, format="parquet")
f = ((pc.field("bbox", "xmin") > -3.45) & (pc.field("bbox", "xmax") < -1.55) & (pc.field("bbox", "ymin") > 37.05) & (pc.field("bbox", "ymax") < 38.35)
     & (pc.field("subtype") == "road") & pc.field("class").isin(["motorway", "trunk", "primary", "secondary", "tertiary", "track", "unclassified"]))
t = d.to_table(columns=["class", "names", "geometry", "routes"] if "routes" in d.schema.names else ["class", "names", "geometry"], filter=f)
print(t.num_rows, file=sys.stderr)
feats = []
for row in t.to_pylist():
    g = shapely.from_wkb(row["geometry"])
    nm = (row.get("names") or {}).get("primary")
    ref = None
    for r in (row.get("routes") or []) or []:
        if r and r.get("ref"): ref = r["ref"]; break
    feats.append({"type": "Feature", "properties": {"class": row["class"], "name": nm, "ref": ref},
                  "geometry": {"type": "LineString", "coordinates": [[round(x, 5), round(y, 5)] for x, y in g.coords]}})
json.dump({"type": "FeatureCollection", "features": feats}, open("/tmp/art/roads_raw.geojson", "w"))
