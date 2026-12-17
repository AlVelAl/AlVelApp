/** Saca la lista de puntos del mapa tal como la ve la app (con los datos de ejemplo, sin Supabase) para que
 *  mapa_voxel.py hornee en el mapa los dibujos y las baldosas de la leyenda de cada punto.
 *  Uso: npx tsx --conditions react-server scripts/art/mapa_puntos.mts <salida.json> */
import { writeFileSync } from "node:fs";
import { getMapItems } from "../../src/lib/data-mapa";

const out = process.argv[2] ?? "/tmp/mapa_puntos.json";
const items = await getMapItems();
writeFileSync(out, JSON.stringify(items.map((i) => ({ key: i.key, clave: i.clave, kind: i.kind, x: i.x, y: i.y, sprite: i.sprite, title: i.title }))));
console.log(items.length, "puntos ->", out);
