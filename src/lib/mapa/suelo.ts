/**
 * Lo que hay en cada casilla del mapa voxel (public/art/mapa/suelo.png, lo escribe mapa_voxel.py)
 * y la profundidad de cada trozo de 4×4 píxeles (public/art/mapa/z/*.webp), para que la gente,
 * los coches y los animales vayan pegados al suelo y pasen por detrás de árboles y casas.
 */
import P from "./proyeccion.json";
import { conV } from "./projection";

export const T = {
  FUERA: 0, AGUA: 1, AUTOVIA: 2, CARRETERA: 3, LOCAL: 4, CAMINO: 5, LLANO: 6, CULTIVO: 7, MONTE: 8,
  PUEBLO: 9, RAMBLA: 10, NIEVE: 11, ANIMADA: 12, ROTONDA: 13, GEOPARQUE: 14,
} as const;

const G = (P as unknown as { casillas: { oj: number; ni: number; nj: number } }).casillas;
export const OJ = G.oj, NI = G.ni, NJ = G.nj;
export const RT = P.rt, LP = P.lp;
const TILE = P.tiles.size;

export type Suelo = { typ: Uint8Array; lev: Uint8Array; conn: Uint8Array };

let cargando: Promise<Suelo> | null = null;
export function cargarSuelo(): Promise<Suelo> {
  if (!cargando) {
    cargando = new Promise((ok, ko) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas");
        c.width = im.width; c.height = im.height;
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, im.width, im.height).data;
        const n = im.width * im.height;
        const typ = new Uint8Array(n), lev = new Uint8Array(n), conn = new Uint8Array(n);
        for (let k = 0; k < n; k++) { typ[k] = d[k * 4]; lev[k] = d[k * 4 + 1]; conn[k] = d[k * 4 + 2]; }
        ok({ typ, lev, conn });
      };
      im.onerror = ko;
      im.src = conV("/art/mapa/suelo.png");
    });
  }
  return cargando;
}

export const idx = (i: number, j: number) => i * NJ + j;
export const dentro = (i: number, j: number) => i >= 0 && j >= 0 && i < NI && j < NJ;

/** Vértice de arriba del rombo de una casilla, en píxeles del mapa. */
export function cima(i: number, j: number, lv: number) {
  return { x: (i - (j - OJ)) * 80, y: (i + (j - OJ)) * 40 + RT - lv * LP };
}
/** Centro del rombo (donde se pisa). */
export function centro(S: Suelo, i: number, j: number) {
  const c = cima(i, j, S.lev[idx(i, j)]);
  return { x: c.x, y: c.y + 40 };
}
/** Casilla bajo un punto del mapa (se ajusta a la altura de la casilla). */
export function casillaDe(S: Suelo, x: number, y: number) {
  let lv = 0, i = 0, j = 0;
  for (let n = 0; n < 3; n++) {
    const u = x / 80, v = (y - RT + lv * LP) / 40;
    i = Math.floor((u + v) / 2); j = Math.floor((v - u) / 2) + OJ;
    if (!dentro(i, j)) break;
    lv = S.lev[idx(i, j)];
  }
  return { i, j };
}
/** Profundidad de dibujo de una casilla (la misma escala que los trozos z/). */
export const prof = (i: number, j: number) => Math.round((i + j) * 4) + 8;

// --- profundidad por píxel (trozos de 256×256, un valor por cada 2×2 píxeles; los antiguos, 128×128 por 4×4)
const Z = new Map<string, { d: Uint16Array; w: number; paso: number } | null | "cargando">();
const HAY = new Set(P.tiles.list.split(","));
export function profundidadEn(x: number, y: number): number {
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  const k = `${c}_${r}`;
  const z = Z.get(k);
  if (z === undefined) {
    if (!HAY.has(k)) { Z.set(k, null); return 0; }
    Z.set(k, "cargando");
    const im = new Image();
    im.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = im.width; cv.height = im.height;
      const g = cv.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, im.width, im.height).data;
      const out = new Uint16Array(im.width * im.height);
      for (let n = 0; n < out.length; n++) out[n] = (d[n * 4] << 8) | d[n * 4 + 1];
      Z.set(k, { d: out, w: im.width, paso: TILE / im.width });
    };
    im.onerror = () => Z.set(k, null);
    im.src = conV(`/art/mapa/z/${k}.webp`);
    return -1;
  }
  if (z === "cargando") return -1;
  if (!z) return 0;
  const px = Math.floor((x - c * TILE) / z.paso), py = Math.floor((y - r * TILE) / z.paso);
  return z.d[py * z.w + px] ?? 0;
}

/** Casilla llana y libre más cercana (para poner encima un dibujo con forma de baldosa).
 *  Si cae en un pueblo, se busca en sus afueras; nunca encima de carreteras ni caminos. */
export function casillaLibre(S: Suelo, i0: number, j0: number, ocupadas: Set<number>, radio = 14) {
  const lejosDePueblo = (i: number, j: number) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (dentro(i + a, j + b) && S.typ[idx(i + a, j + b)] === T.PUEBLO) return false;
    }
    return true;
  };
  for (let r = 0; r <= radio; r++) {
    let best: { i: number; j: number; d: number } | null = null;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const i = i0 + a, j = j0 + b;
      if (!dentro(i, j)) continue;
      const k = idx(i, j);
      if (S.typ[k] !== T.LLANO || ocupadas.has(k) || !lejosDePueblo(i, j)) continue;
      const d = a * a + b * b;
      if (!best || d < best.d) best = { i, j, d };
    }
    if (best) return best;
  }
  return null;
}

/** Bloque de 2 × 2 casillas llanas a la misma altura, libre y lejos de los pueblos, para un dibujo a ×2.
 *  Primero se busca uno sin árboles ni casas delante (que no lo tapen); si no hay, cualquiera. */
export function bloqueLibre(S: Suelo, i0: number, j0: number, ocupadas: Set<number>, radio = 16) {
  const lejos = (i: number, j: number) => {
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      if (dentro(i + a, j + b) && S.typ[idx(i + a, j + b)] === T.PUEBLO) return false;
    }
    return true;
  };
  const TAPA = new Set<number>([T.MONTE, T.CULTIVO, T.PUEBLO]);
  const ok = (i: number, j: number, estricto: boolean) => {
    if (!dentro(i, j) || !dentro(i + 3, j + 3)) return false;
    const lv = S.lev[idx(i, j)];
    for (let a = -1; a <= 2; a++) for (let b = -1; b <= 2; b++) if (ocupadas.has(idx(i + a, j + b))) return false;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const k = idx(i + a, j + b);
      if (S.typ[k] !== T.LLANO || S.lev[k] !== lv || !lejos(i + a, j + b)) return false;
    }
    if (estricto) {
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
        if (a < 2 && b < 2) continue;
        if (TAPA.has(S.typ[idx(i + a, j + b)])) return false;
      }
    }
    return true;
  };
  for (const estricto of [true, false]) {
    for (let r = 0; r <= radio; r++) {
      let best: { i: number; j: number; d: number } | null = null;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const i = i0 + a, j = j0 + b;
        if (!ok(i, j, estricto)) continue;
        const d = a * a + b * b;
        if (!best || d < best.d) best = { i, j, d };
      }
      if (best) return best;
    }
  }
  return null;
}
