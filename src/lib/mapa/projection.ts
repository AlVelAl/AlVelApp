import P from "./proyeccion.json";

/**
 * Proyección del mapa (la misma que scripts/art/mapa_iso.py): vista
 * isométrica con el norte arriba. En horizontal, A píxeles por km; en
 * vertical, la mitad. Cada bancal sube el terreno LP píxeles.
 * Pasa una latitud/longitud a píxeles del mapa (public/art/mapa/t, a tamaño real).
 */

const G = P.grid;
export const MAP_W = P.width;
export const MAP_H = P.height;
/** Trozos del mapa a tamaño real (public/art/mapa/t/{col}_{fila}.webp) y la vista de lejos (mapa.webp, más pequeña). */
/** Rectángulo del mapa sin huecos [x0, y0, x1, y1]: al alejar o mover, la pantalla no sale de él. */
export const MAP_SAFE = (P as { safe?: number[] }).safe ?? [0, 0, P.width, P.height];
export const MAP_TILES = P.tiles as { size: number; cols: number; rows: number; list: string };

function ground(lat: number, lng: number) {
  const u = (lng - P.lngO) * P.kx;
  const v = (lat - P.latO) * P.ky;
  return { gx: (u - P.u0) * P.a, gy: ((P.v1 - v) * P.a) / 2 };
}

/** Bancal del suelo en ese punto (-1 = fuera del territorio). */
function levelAt(gx: number, gy: number): number {
  const c = Math.floor(gx / G.k), r = Math.floor(gy / G.k);
  if (c < 0 || r < 0 || c >= G.cols || r >= G.rows) return -1;
  const ch = G.d.charCodeAt(r * G.cols + c);
  return ch === 48 ? -1 : ch - 49;
}

/** ¿Cae el punto dentro del territorio AlVelAl? */
export function insideTerritory(lat: number, lng: number): boolean {
  const { gx, gy } = ground(lat, lng);
  return levelAt(gx, gy) >= 0;
}

export function project(lat: number, lng: number): { x: number; y: number } {
  const { gx, gy } = ground(lat, lng);
  const L = Math.max(0, levelAt(gx, gy));
  return { x: gx + P.mx, y: gy + P.rt - L * P.lp };
}

/** Inversa aproximada: de un píxel del mapa a latitud/longitud (iterando con el bancal). */
export function unproject(x: number, y: number): { lat: number; lng: number } {
  const gx = x - P.mx;
  let L = 0, gy = 0;
  for (let i = 0; i < 6; i++) {
    gy = y - P.rt + L * P.lp;
    L = Math.max(0, levelAt(gx, gy));
  }
  const u = gx / P.a + P.u0;
  const v = P.v1 - (gy * 2) / P.a;
  const lat = P.latO + v / P.ky, lng = P.lngO + u / P.kx;
  return { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 };
}

/** Dónde ha quedado dibujado un pueblo (a veces se aparta un poco para no montarse con el vecino). */
const TOWNS = (P as { towns?: Record<string, number[]> }).towns ?? {};
export function townXY(name: string, lat: number, lng: number): { x: number; y: number } {
  const t = TOWNS[name];
  return t ? { x: t[0], y: t[1] } : project(lat, lng);
}
/** ¿Está dibujado ese pueblo en el mapa? (sin datos de pueblos, todos) */
export function hasTown(name: string): boolean {
  return Object.keys(TOWNS).length === 0 || name in TOWNS;
}

/** Como project(), pero si el punto cae justo fuera del territorio dibujado toma la altura de la
 *  casilla buena más cercana (para líneas: carreteras, parques, comarcas), así no hacen picos. */
export function projectLine(lat: number, lng: number): { x: number; y: number } {
  const { gx, gy } = ground(lat, lng);
  let L = levelAt(gx, gy);
  if (L < 0) {
    const c0 = Math.floor(gx / G.k), r0 = Math.floor(gy / G.k);
    let best = Infinity;
    for (let rad = 1; rad <= 12 && best === Infinity; rad++) {
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        const l = levelAt((c0 + dc + 0.5) * G.k, (r0 + dr + 0.5) * G.k);
        const d = dr * dr + dc * dc;
        if (l >= 0 && d < best) { best = d; L = l; }
      }
    }
  }
  return { x: gx + P.mx, y: gy + P.rt - Math.max(0, L) * P.lp };
}

/**
 * Casillas de cárcavas: alrededor de unos centros, las casillas del mapa con el relieve más
 * quebrado (mayor salto de bancal con sus vecinas). Devuelve la esquina de arriba de cada
 * baldosa (160×104 px, la de las piezas del mapa) y una variante 1..4.
 */
export function carcavaCells(centers: { lat: number; lng: number }[], radiusKm: number, perCenter: number) {
  const out = new Map<string, { x: number; y: number; v: number }>();
  const R = radiusKm * P.a;
  const lv = (gx: number, gy: number) => levelAt(gx, gy + 40);
  for (const c of centers) {
    const g = ground(c.lat, c.lng);
    const cand: { m: number; n: number; s: number; L: number }[] = [];
    const m0 = Math.round(g.gx / 80), n0 = Math.round(g.gy / 40);
    const dm = Math.ceil(R / 80), dn = Math.ceil(R / 80);
    for (let n = n0 - dn; n <= n0 + dn; n++) for (let m = m0 - dm; m <= m0 + dm; m++) {
      if (((m + n) & 1) !== 0) continue;
      const gx = m * 80, gy = n * 40;
      if ((gx - g.gx) ** 2 + ((gy - g.gy) * 2) ** 2 > R * R) continue;
      const L = lv(gx, gy);
      if (L < 0) continue;
      let s = 0;
      for (const [ax, ay] of [[80, 40], [-80, 40], [80, -40], [-80, -40]]) {
        const l2 = lv(gx + ax, gy + ay);
        if (l2 >= 0) s = Math.max(s, Math.abs(l2 - L));
      }
      if (s >= 1) cand.push({ m, n, s, L });
    }
    cand.sort((a, b) => b.s - a.s || ((a.m * 7 + a.n * 13) % 5) - ((b.m * 7 + b.n * 13) % 5));
    for (const k of cand.slice(0, perCenter)) {
      const v = 1 + (((k.m * 73856093) ^ (k.n * 19349663)) >>> 0) % 4;
      out.set(`${k.m}_${k.n}`, { x: k.m * 80 + P.mx - 80, y: k.n * 40 + P.rt - k.L * P.lp, v });
    }
  }
  return [...out.values()].sort((a, b) => a.y - b.y);
}
