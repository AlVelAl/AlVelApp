// Genera las claves de traducción del recorrido del inicio a partir de su arte
// (public/art/inicio/viaje: ui.json de cada escena y manifest.json).
//   - data/viaje/textos.json: { "texto en castellano": "clave" } (lo usa el recorrido para llamar a t()).
//   - messages/es.json → viaje.textos.<clave> = texto. En los demás idiomas se añade la clave con el
//     texto en castellano si aún no existe (pendiente de traducir).
// Uso: node scripts/viaje-textos.mjs  (vuelve a ejecutarlo si cambia el arte o el manifest).
import fs from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "..");
const VIAJE = path.join(RAIZ, "public/art/inicio/viaje");
const manifest = JSON.parse(fs.readFileSync(path.join(VIAJE, "manifest.json"), "utf8"));

const claves = new Map(); // texto → clave
const usadas = new Set();
const slug = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").slice(0, 4).join("_") || "texto";
function add(texto, prefijo) {
  if (!texto || claves.has(texto)) return;
  let k = `${prefijo}_${slug(texto)}`;
  for (let n = 2; usadas.has(k); n++) k = `${prefijo}_${slug(texto)}_${n}`;
  usadas.add(k);
  claves.set(texto, k);
}

for (const esc of manifest.escenas) {
  const pre = esc.id.split("_")[0];
  const ui = JSON.parse(fs.readFileSync(path.join(VIAJE, esc.ui), "utf8"));
  for (const fr of ui) for (const [tipo, args] of fr) {
    if (tipo === "ptext" || tipo === "tag") add(args[0], pre);
  }
}
const it = manifest.interacciones;
for (const c of it.cartas.cartas) { add(c.titulo, "carta"); add(c.reverso, "carta"); }
for (const v of Object.values(it.iconos_retornos.nombres)) add(v, "retorno");
for (const v of Object.values(it.iconos_retornos.textos)) add(v, "retorno");
for (const z of Object.values(it.zonas.chapas_960)) { add(z.nombre, "zona"); add(z.texto, "zona"); }
for (const c of manifest.cifras) add(c.etiqueta, "cifra");

const dict = Object.fromEntries(claves);
fs.writeFileSync(path.join(RAIZ, "data/viaje/textos.json"), JSON.stringify(dict, null, 1) + "\n");

for (const lang of fs.readdirSync(path.join(RAIZ, "messages"))) {
  const file = path.join(RAIZ, "messages", lang);
  const msgs = JSON.parse(fs.readFileSync(file, "utf8"));
  msgs.viaje ??= {};
  msgs.viaje.textos ??= {};
  for (const [texto, k] of claves) {
    if (lang === "es.json" || !(k in msgs.viaje.textos)) msgs.viaje.textos[k] = texto;
  }
  fs.writeFileSync(file, JSON.stringify(msgs, null, 2) + "\n");
}
console.log(`${claves.size} textos`);
