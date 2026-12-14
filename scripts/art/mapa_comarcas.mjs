// Límites de las 5 comarcas de AlVelAl a partir de los términos municipales del IGN
// (paquete npm es-atlas, CC-BY 4.0 IGN). Une los municipios de cada comarca y guarda:
//   data/mapa/comarcas.json → { comarcas: [{ id, nombre, lineas: [[[lat,lng],...]], centro: [lat,lng] }] }
// Uso: node scripts/art/mapa_comarcas.mjs <ruta a es-atlas/es/municipalities.json> <ruta a topojson-client>
import fs from "node:fs";
import { createRequire } from "node:module";

const [, , atlasPath, clientPath] = process.argv;
const require = createRequire(import.meta.url);
const topo = require(clientPath);
const T = JSON.parse(fs.readFileSync(atlasPath, "utf8"));

const src = fs.readFileSync(new URL("../../src/lib/demo/municipalities.ts", import.meta.url), "utf8");
const raw = [...src.matchAll(/\["([^"]+)", "([^"]+)", "([^"]+)"\]/g)].map((m) => ({ name: m[1], comarca: m[2], prov: m[3] }));
const NO_MAP = new Set(["Darro", "Diezma", "La Peza", "Gobernador", "Morelábor", "Pedro Martínez"]);
const PROV = { Almería: "04", Granada: "18", Murcia: "30" };
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
// Nombres que el IGN escribe distinto
const ALIAS = { "valledelzalabi": "valledelzalabi" };

const geoms = T.objects.municipalities.geometries;
const byKey = new Map();
for (const g of geoms) byKey.set(g.id.slice(0, 2) + norm(g.properties.name), g);
const comOf = new Map();
const missing = [];
for (const m of raw) {
  if (NO_MAP.has(m.name)) continue;
  const k = PROV[m.prov] + (ALIAS[norm(m.name)] ?? norm(m.name));
  let g = byKey.get(k);
  if (!g) { // «Vélez-Blanco» / «Velez Blanco», «Las Tres Villas» / «Tres Villas, Las»…
    g = geoms.find((x) => x.id.startsWith(PROV[m.prov]) && (norm(x.properties.name).includes(norm(m.name)) || norm(m.name).includes(norm(x.properties.name))));
  }
  if (!g) { missing.push(m.name); continue; }
  comOf.set(g, m.comarca);
}
if (missing.length) console.error("Sin encontrar:", missing.join(", "));

const slug = (s) => norm(s.replace(/ /g, "-"));
const comarcas = [...new Set(raw.map((m) => m.comarca))].map((nombre) => {
  const mine = geoms.filter((g) => comOf.get(g) === nombre);
  // Bordes de la comarca: arcos entre un municipio suyo y otro que no lo es (o el exterior)
  const mesh = topo.mesh(T, T.objects.municipalities, (a, b) => {
    const ca = comOf.get(a), cb = comOf.get(b);
    return (ca === nombre) !== (cb === nombre) || (a === b && ca === nombre);
  });
  const merged = topo.merge(T, mine);
  // centro: media de los vértices del polígono mayor
  let best = null, bestN = 0;
  for (const poly of merged.coordinates) if (poly[0].length > bestN) { best = poly[0]; bestN = poly[0].length; }
  const c = best.reduce((a, p) => [a[0] + p[1] / best.length, a[1] + p[0] / best.length], [0, 0]);
  const r5 = (v) => Math.round(v * 1e5) / 1e5;
  return {
    id: slug(nombre), nombre, municipios: mine.length,
    centro: [r5(c[0]), r5(c[1])],
    lineas: mesh.coordinates.map((line) => line.map(([lng, lat]) => [r5(lat), r5(lng)])),
  };
});
// Polígono de cada comarca (para saber a qué comarca va cada casilla del mapa)
fs.writeFileSync(new URL("../../scripts/art/mapa-datos/comarcas-ign.geojson", import.meta.url), JSON.stringify({
  type: "FeatureCollection",
  features: [...new Set(raw.map((m) => m.comarca))].map((nombre) => ({
    type: "Feature", properties: { id: slug(nombre), nombre },
    geometry: topo.merge(T, geoms.filter((g) => comOf.get(g) === nombre)),
  })),
}));
// Contorno de todo el territorio (para recortar carreteras y demás)
const todo = topo.merge(T, geoms.filter((g) => comOf.has(g)));
fs.writeFileSync(new URL("../../scripts/art/mapa-datos/territorio-ign.geojson", import.meta.url), JSON.stringify({ type: "Feature", properties: {}, geometry: todo }));
fs.writeFileSync(new URL("../../data/mapa/comarcas.json", import.meta.url),
  JSON.stringify({ _nota: "Límites de comarca a partir de los términos municipales del IGN (es-atlas, CC-BY 4.0). Generado con scripts/art/mapa_comarcas.mjs.", comarcas }));
for (const c of comarcas) console.log(c.nombre, c.municipios, "municipios,", c.lineas.length, "líneas", c.centro);
