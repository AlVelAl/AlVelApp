import P from "@/lib/mapa/proyeccion.json";
import ATLAS from "@/lib/mapa/cerca-atlas.json";

/**
 * Vista de cerca del mapa, con el estilo de las hojas de referencia de Miguel.
 *
 * Al ampliar mucho, el terreno ya no se toma de las baldosas dibujadas de
 * antemano: se pinta aquí, en trozos («chunks») de 64×32 celdas, a partir de
 * unos datos muy ligeros (public/art/mapa/d/*.png) que dicen, para cada celda
 * de 15 m, qué hay (cultivo, monte, pueblo…), a qué parcela pertenece y en qué
 * bancal está. Encima se estampan plantas por filas, árboles, casas, cortijos,
 * colmenas… y la vida de cerca: rebaños con pastor y mastín, gallinas en los
 * cortijos, apicultoras, fauna en el monte, tractores y coches.
 *
 * Unidades: «mapa» = píxeles del mapa a escala 1 (los de proyeccion.json).
 * Una celda de datos mide 1 píxel de mapa de ancho y K de alto; cada trozo se
 * pinta a D píxeles por píxel de mapa.
 */

export const D = 8;
/** Escala a partir de la cual se ve el mapa de cerca. */
export const DETAIL_S = 4;

type Rect = [number, number, number, number];
const A = ATLAS as unknown as Record<string, Rect>;
const DD = P.detail;
const S = P.s, K = P.k, EX = P.exag, H0 = P.h0, OY = P.oy, OX = P.ox, TV = DD.tu, TER = DD.ter;
const ROWH = (S * K) / TV; // alto (mapa) de una fila de celdas
const CLIFF = 0.45 * EX * S; // corte de la isla
const CW = 64, CH = 32; // celdas por trozo
const M = 6; // margen lateral (celdas) para que los árboles no se corten

// Clases (las mismas que scripts/art/mapa.py)
const AGUA = 1, ROCA = 2, NIEVE = 3, BOSQUE = 4, MATORRAL = 5, CARCAVA = 6, ARIDO = 7, CULTIVO = 8, DEHESA = 9,
  PUEBLO = 10, RIBERA = 11, POLIGONO = 12, RIO = 13, CARRETERA = 14, RAMBLA = 15;
// Cultivos
const ALMENDRO = 1, OLIVO = 2, VINA = 3, CEREAL = 4, CEREAL_V = 5, BARBECHO = 6, LAVANDA = 7, HUERTA = 8, SALVIA = 9, TOMILLO = 10,
  ROMERO = 11, AZAFRAN = 12;
const NATURAL = new Set([ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, RIBERA, RAMBLA]);

const yRow = (ti: number) => (ti / TV - DD.v1) * S * K + OY;
const hy = (L: number) => -((L * TER - H0) / 1000) * EX * S;
/** Lado oeste (hoya de Guadix-Baza): tierra roja y casas cueva. */
const WEST_X = OX - 0.35 * P.kx * S;

function hh(a: number, b: number, k: number) {
  let x = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(k, 83492791)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) & 0xffff) / 65536;
}

const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return 0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff); // ABGR (little endian)
};
const pal = (...c: string[]) => c.map(rgb);

const C = {
  tierra: pal("#D09058", "#C88850", "#D89A62"),
  surco: rgb("#B47040"), surcoL: rgb("#E4A870"),
  roja: pal("#C87850", "#BC6C46", "#D0845A"), surcoR: rgb("#A85A3A"),
  hierba: pal("#6CB83C", "#8CCC48", "#58A43A", "#7AC244"),
  pasto: pal("#8CC048", "#A4CC5A", "#78B040", "#B4C870"),
  bosque: pal("#2E6A48", "#3C8136", "#22633C", "#336E3E"),
  mat: pal("#9AA45E", "#8D9A55", "#A8AE6A", "#B49A6A"),
  roca: pal("#A8A8B4", "#9898A6", "#B8B8C4", "#D8D8E0"),
  nieve: pal("#F6F8FC", "#E6EEF8", "#DDE6F2"),
  carcava: pal("#E2B98E", "#D9A87A", "#C99064", "#ECC8A0"),
  arido: pal("#E6D5AE", "#DECBA0", "#D3BE90"),
  calle: pal("#E8DCC2", "#E0D2B4", "#D6C8AA"),
  poli: pal("#A8A8B0", "#9C9CA6", "#B2B2BA"),
  ribera: pal("#50AC48", "#3FA56F", "#84D048"),
  agua: pal("#3C7CC8", "#4488D0", "#3A78C2"), aguaD: rgb("#2C5CA8"), aguaL: rgb("#CFFFF9"), aguaM: rgb("#74ACE8"),
  rambla: pal("#E4D6B6", "#D8C8A4", "#EADFC4", "#A8A8B4"),
  asfalto: pal("#6E6E78", "#66666F", "#74747E"), arcen: rgb("#D8D2C4"),
  camino: pal("#B48050", "#A87040", "#C49060"),
  orilla: pal("#6E4A2E", "#5A3A24"), espuma: rgb("#A8DBF7"),
  tabla: pal("#AB7E54", "#9C6C42"), tablaD: rgb("#5A3420"),
  linde: pal("#8A4A34", "#9C5A3C"),
  lindeV: pal("#3C8136", "#2E6A48"),
  pared: pal("#B47040", "#A86838", "#BC7848"), paredD: rgb("#8A4A34"),
  paredR: pal("#8E8070", "#7E7062", "#9A8C7B"), paredRD: rgb("#5E5448"),
  estrato: pal("#8B5E3A", "#9A6A42", "#7D5233", "#A57650", "#6E4A2E"),
};

// ------------------------------------------------------------------ datos
type TileState = Uint8ClampedArray | "loading" | "none";
const tiles = new Map<string, TileState>();
const HAVE = new Set(DD.tiles);
let onData: (() => void) | null = null;

function loadTile(tx: number, ty: number) {
  const k = `${tx}_${ty}`;
  if (tiles.has(k)) return;
  if (!HAVE.has(k)) { tiles.set(k, "none"); return; }
  tiles.set(k, "loading");
  const im = new Image();
  im.onload = () => {
    const c = document.createElement("canvas");
    c.width = im.width; c.height = im.height;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) { tiles.set(k, "none"); return; }
    ctx.drawImage(im, 0, 0);
    tiles.set(k, ctx.getImageData(0, 0, im.width, im.height).data);
    onData?.();
  };
  im.onerror = () => tiles.set(k, "none");
  im.src = `/art/mapa/d/${k}.png`;
}

/** Celda (r | g<<8 | b<<16); 0 = fuera; -1 = aún cargando. */
function cell(tj: number, ti: number): number {
  if (tj < 0 || ti < 0 || tj >= DD.tw || ti >= DD.th) return 0;
  const tx = Math.floor(tj / DD.tile), ty = Math.floor(ti / DD.tile);
  const t = tiles.get(`${tx}_${ty}`);
  if (t === undefined) { loadTile(tx, ty); return -1; }
  if (t === "loading") return -1;
  if (t === "none") return 0;
  const i = ((ti - ty * DD.tile) * DD.tile + (tj - tx * DD.tile)) * 4;
  return t[i] | (t[i + 1] << 8) | (t[i + 2] << 16);
}
const clsOf = (c: number) => c & 15;
const cropOf = (c: number) => (c >> 4) & 15;
const parcel = (c: number) => (c >> 8) & 127;
const isPath = (c: number) => (c >> 15) & 1;
const lev = (c: number) => (c >> 16) & 255;

/** De un punto del mapa a su celda (teniendo en cuenta la altura). */
export function cellAtMap(x: number, y: number): { tj: number; ti: number; c: number } | null {
  const tj = Math.round(x);
  let L = H0 / TER;
  let ti = 0;
  for (let i = 0; i < 4; i++) {
    ti = Math.floor(((y - OY - hy(L)) / (S * K) + DD.v1) * TV);
    const c = cell(tj, ti);
    if (c <= 0) return null;
    L = lev(c);
  }
  const c = cell(tj, ti);
  return c > 0 ? { tj, ti, c } : null;
}

/** Posición en el mapa (pie de la figura) de un punto en coordenadas de celda. */
export function mapPos(tj: number, ti: number): { x: number; y: number } | null {
  const c = cell(Math.floor(tj), Math.floor(ti));
  if (c <= 0) return null;
  return { x: tj, y: yRow(ti) + hy(lev(c)) };
}

// ------------------------------------------------------------------ atlas
let atlasImg: HTMLImageElement | null = null;
let atlasPx: Uint32Array | null = null;
let atlasW = 0;
const atlasReady = new Promise<void>((res) => {
  if (typeof window === "undefined") return;
  const im = new Image();
  im.onload = () => {
    const c = document.createElement("canvas");
    c.width = im.width; c.height = im.height;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(im, 0, 0);
    atlasPx = new Uint32Array(ctx.getImageData(0, 0, im.width, im.height).data.buffer.slice(0));
    atlasW = im.width;
    atlasImg = im;
    res();
  };
  im.src = "/art/mapa/cerca/atlas.png";
});

// ------------------------------------------------------------------ trozos
export type CritterKind = string;
export type Critter = {
  sp: string; tj: number; ti: number; hx: number; hy: number; tx: number; ty: number; speed: number; radius: number;
  allow: number; // máscara de clases por las que puede andar
  lev: number; flip: boolean; wait: number; frame: number;
  follow?: Critter; fdx?: number; fdy?: number; // ovejas: siguen al rebaño
  road?: boolean; prev?: [number, number]; // coches por la carretera
  row?: boolean; // tractor: va y viene por el surco
  fly?: number; // abejas: vuelan alrededor
};
type Chunk = {
  key: string; cx: number; cy: number; canvas: HTMLCanvasElement | null; x: number; y: number; w: number; h: number;
  critters: Critter[]; used: number;
};

const chunks = new Map<string, Chunk>();
const MAX_CHUNKS = 220;
let towns: { x: number; y: number; size: number }[] = [];

export function setTowns(t: { x: number; y: number; size: number }[]) {
  towns = t;
}
export function setOnData(fn: (() => void) | null) {
  onData = fn;
}

const bit = (c: number) => 1 << c;

function buildChunk(cx: number, cy: number): Chunk | null {
  if (!atlasPx) return null;
  const c0 = cx * CW, c1 = c0 + CW, r0 = cy * CH, r1 = r0 + CH;
  const gx0 = c0 - M, gx1 = c1 + M; // suelo
  const ox0 = c0 - 2 * M, ox1 = c1 + 2 * M; // objetos
  // ¿están todos los datos?
  let any = false;
  for (let ti = r0 - 1; ti <= r1 + 1; ti += 1) {
    for (let tj = ox0 - 1; tj <= ox1 + 1; tj += 16) {
      const v = cell(tj, ti);
      if (v < 0) return null;
    }
    const v = cell(ox1 + 1, ti);
    if (v < 0) return null;
  }
  // límites verticales
  let ymin = Infinity, ymax = -Infinity;
  for (let ti = r0; ti < r1; ti++) {
    for (let tj = gx0; tj < gx1; tj++) {
      const v = cell(tj, ti);
      if (v <= 0) continue;
      any = true;
      const L = lev(v);
      const top = yRow(ti) + hy(L);
      ymin = Math.min(ymin, top);
      const s = cell(tj, ti + 1);
      const face = s === 0 ? CLIFF : Math.max(0, hy(lev(s)) - hy(L));
      ymax = Math.max(ymax, top + ROWH + face);
    }
  }
  const key = `${cx}_${cy}`;
  if (!any) return { key, cx, cy, canvas: null, x: 0, y: 0, w: 0, h: 0, critters: [], used: 0 };
  ymin -= 84 / D; // sitio para árboles y casas que asoman por arriba
  ymax += 1;
  const W = (gx1 - gx0) * D, H = Math.ceil((ymax - ymin) * D);
  const buf = new Uint32Array(W * H);
  const X0 = gx0;
  const px = (x: number, y: number, col: number) => {
    if (x >= 0 && x < W && y >= 0 && y < H) buf[y * W + x] = col;
  };
  const stamp = (name: string, ax: number, ay: number, flip = false) => {
    const r = A[name];
    if (!r || !atlasPx) return;
    const [sx, sy, w, h] = r;
    const x0 = Math.round(ax - w / 2), y0 = Math.round(ay - h);
    for (let j = 0; j < h; j++) {
      const yy = y0 + j;
      if (yy < 0 || yy >= H) continue;
      for (let i = 0; i < w; i++) {
        const xx = x0 + i;
        if (xx < 0 || xx >= W) continue;
        const p = atlasPx[(sy + j) * atlasW + sx + (flip ? w - 1 - i : i)];
        const a = p >>> 24;
        if (a === 0) continue;
        const o = yy * W + xx;
        if (a === 255) buf[o] = p;
        else {
          const q = buf[o];
          if ((q >>> 24) === 0) continue; // sombras solo sobre el suelo
          const f = a / 255;
          const r_ = (q & 255) * (1 - f) + (p & 255) * f;
          const g_ = ((q >> 8) & 255) * (1 - f) + ((p >> 8) & 255) * f;
          const b_ = ((q >> 16) & 255) * (1 - f) + ((p >> 16) & 255) * f;
          buf[o] = 0xff000000 | (b_ << 16) | (g_ << 8) | r_;
        }
      }
    }
  };

  // iglesias: en el centro de los pueblos medianos y grandes
  const churches: [number, number][] = [];
  for (const t of towns) {
    if (t.size < 2 || t.x < ox0 - 4 || t.x > ox1 + 4) continue;
    const p = cellAtMap(t.x, t.y);
    if (p && p.ti >= r0 && p.ti < r1) churches.push([p.tj, p.ti]);
  }
  const nearChurch = (tj: number, ti: number) => churches.some(([a, b]) => Math.abs(a - tj) < 7 && Math.abs(b - ti) < 12);

  const critters: Critter[] = [];
  const counts = new Map<number, [number, number][]>();
  const note = (k: number, tj: number, ti: number) => {
    if (tj < c0 || tj >= c1) return;
    let l = counts.get(k);
    if (!l) counts.set(k, (l = []));
    l.push([tj, ti]);
  };
  const farms: [number, number, number][] = [];
  const hives: [number, number, number][] = [];
  const stills: [number, number, number][] = [];

  for (let ti = r0; ti < r1; ti++) {
    const yr = yRow(ti);
    const Yw = Math.floor(ti * ROWH * D); // fila «del mundo» para las texturas
    // ---------- suelo de esta fila ----------
    for (let tj = gx0; tj < gx1; tj++) {
      const v = cell(tj, ti);
      if (v <= 0) continue;
      const cls = clsOf(v), crop = cropOf(v), L = lev(v), pid = parcel(v);
      const yt = (yr + hy(L) - ymin) * D;
      const ya = Math.floor(yt), yb = Math.floor(yt + ROWH * D);
      const xa = (tj - X0) * D;
      const n = cell(tj, ti - 1), w = cell(tj - 1, ti), e = cell(tj + 1, ti);
      const isCul = cls === CULTIVO;
      const sC = clsOf(cell(tj, ti + 1));
      const wet = (q: number) => q > 0 && (clsOf(q) === RIO || clsOf(q) === AGUA);
      const bankS = cls !== RIO && cls !== AGUA && cls !== CARRETERA && (sC === RIO || sC === AGUA);
      const bankW = cls !== RIO && cls !== AGUA && cls !== CARRETERA && (wet(w) || wet(e));
      const bridge = cls === CARRETERA && (wet(n) || wet(cell(tj, ti + 1)) || wet(w) || wet(e));
      const edgeN = isCul && n > 0 && clsOf(n) === CULTIVO && parcel(n) !== pid;
      const edgeW = isCul && w > 0 && clsOf(w) === CULTIVO && parcel(w) !== pid;
      const path = isCul && isPath(v);
      const red = tj < WEST_X;
      const cover = (pid & 3) === 0; // cubierta vegetal entre los árboles
      for (let y = ya; y < yb; y++) {
        const Y = Yw + (y - ya);
        for (let i = 0; i < D; i++) {
          const X = tj * D + i;
          const r = hh(X, Y, 1);
          let col: number;
          switch (cls) {
            case CULTIVO:
              if (path) col = C.camino[(r * 3) | 0];
              else if (crop === CEREAL || crop === CEREAL_V || crop === AZAFRAN || crop === HUERTA || crop === BARBECHO || crop === 0) {
                const f = (Y + (crop === BARBECHO ? (X >> 3) : 0)) % 3;
                const t = red ? C.roja : C.tierra;
                col = f === 0 ? (red ? C.surcoR : C.surco) : f === 1 && r > 0.6 ? C.surcoL : t[(r * 3) | 0];
              } else if ((crop === ALMENDRO || crop === OLIVO) && cover) {
                col = C.hierba[(r * 4) | 0];
              } else {
                const t = red ? C.roja : C.tierra;
                col = Y % 4 === 0 && r > 0.3 ? (red ? C.surcoR : C.surco) : t[(r * 3) | 0];
              }
              if ((edgeN && y === ya) || (edgeW && i === 0)) col = (pid & 4) ? C.lindeV[(r * 2) | 0] : C.linde[(r * 2) | 0];
              break;
            case DEHESA: col = C.pasto[(r * 4) | 0]; break;
            case BOSQUE: col = C.bosque[(r * 4) | 0]; break;
            case MATORRAL: col = r > 0.93 ? C.tierra[0] : C.mat[(r * 4) | 0]; break;
            case ROCA: col = Y % 6 === 0 ? C.roca[1] : C.roca[(r * 4) | 0]; break;
            case NIEVE: col = C.nieve[(r * 3) | 0]; break;
            case CARCAVA: {
              const b = (X * 0.35 + Math.sin(Y * 0.25 + X * 0.05) * 3) | 0;
              col = C.carcava[(b + (r > 0.85 ? 1 : 0)) & 3];
              break;
            }
            case ARIDO: col = C.arido[(r * 3) | 0]; break;
            case PUEBLO: col = X % 7 === 0 || Y % 5 === 0 ? C.calle[2] : C.calle[(r * 2) | 0]; break;
            case POLIGONO: col = C.poli[(r * 3) | 0]; break;
            case RIBERA: col = C.ribera[(r * 3) | 0]; break;
            case AGUA: case RIO: {
              const shore = (y === ya && n > 0 && clsOf(n) !== cls && clsOf(n) !== AGUA && clsOf(n) !== RIO);
              const wave = Y % 4 === 0 && hh(X >> 3, Y >> 2, 21) > 0.55;
              col = shore ? C.aguaL : wave ? (hh(X >> 1, Y, 22) > 0.85 ? C.aguaL : C.aguaM) : hh(X >> 2, Y >> 1, 23) < 0.15 ? C.aguaD : C.agua[(r * 3) | 0];
              break;
            }
            case RAMBLA: col = C.rambla[r > 0.94 ? 3 : (r * 3) | 0]; break;
            case CARRETERA: {
              const edge = (i === 0 && w > 0 && clsOf(w) !== CARRETERA) || (i === D - 1 && e > 0 && clsOf(e) !== CARRETERA);
              col = edge ? C.arcen : C.asfalto[(r * 3) | 0];
              break;
            }
            default: col = C.tierra[0];
          }
          if (bankS && y >= yb - 2) col = C.orilla[(y === yb - 1 ? 1 : 0)];
          else if (bankW && ((wet(w) && i === 0) || (wet(e) && i === D - 1))) col = C.orilla[1];
          if (bridge) col = i === 0 || i === D - 1 ? C.tablaD : (X + (Y >> 1)) % 3 === 0 ? C.tablaD : C.tabla[(r * 2) | 0];
          if ((cls === RIO || cls === AGUA) && ((i === 0 && w > 0 && !wet(w)) || (i === D - 1 && e > 0 && !wet(e)))) col = C.espuma;
          buf[y * W + xa + i] = col;
        }
      }
      // ---------- cara del bancal (o corte de la isla) ----------
      const s = cell(tj, ti + 1);
      if (s === 0) {
        const fh = Math.floor(CLIFF * D);
        for (let d = 0; d < fh; d++) {
          const y = yb + d;
          const band = Math.floor(d / (0.09 * EX * S * D * 0.25)) % C.estrato.length;
          for (let i = 0; i < D; i++) {
            const r = hh(tj * D + i, y, 3);
            px(xa + i, y, d < 3 ? C.hierba[2] : r > 0.9 ? C.estrato[(band + 1) % 5] : C.estrato[band]);
          }
        }
      } else if (s > 0 && lev(s) < L) {
        const fh = Math.floor((hy(lev(s)) - hy(L)) * D);
        const rock = NATURAL.has(cls) && cls !== RIBERA;
        const grassy = cls === DEHESA || cls === BOSQUE || cls === RIBERA || cls === MATORRAL || (isCul && cover);
        for (let d = 0; d < fh; d++) {
          const y = yb + d;
          for (let i = 0; i < D; i++) {
            const X = tj * D + i;
            const r = hh(X, y, 5);
            let col: number;
            if (d === 0) col = grassy ? C.hierba[2] : rock ? C.paredRD : C.paredD;
            else if (d < 3 && grassy && hh(X, 7, 9) > 0.4) col = C.hierba[2]; // hierba que cuelga
            else if (rock) col = (Math.floor((y + (X >> 2)) / 4) % 3 === 0) ? C.paredRD : C.paredR[(r * 3) | 0];
            else col = d > fh - 3 ? C.paredD : (y % 5 === 0 && r > 0.5) ? C.paredD : C.pared[(r * 3) | 0];
            px(xa + i, y, col);
          }
        }
      }
    }
    // ---------- plantas y objetos anclados en esta fila ----------
    for (let tj = ox0; tj < ox1; tj++) {
      const v = cell(tj, ti);
      if (v <= 0) continue;
      const cls = clsOf(v), crop = cropOf(v), L = lev(v), pid = parcel(v);
      const by = Math.round((yr + hy(L) - ymin) * D + ROWH * D) - 1; // pie, abajo de la celda
      const bx = (tj - X0) * D;
      const r = hh(tj, ti, 11), r2 = hh(tj, ti, 12);
      note(cls, tj, ti);
      switch (cls) {
        case CULTIVO: {
          if (isPath(v)) break;
          const n = cell(tj, ti - 1), w = cell(tj - 1, ti), e = cell(tj + 1, ti), s = cell(tj, ti + 1);
          const inner = [n, w, e, s].every((q) => q > 0 && parcel(q) === pid && clsOf(q) === CULTIVO);
          if (!inner && (crop === HUERTA || (pid & 24) === 24) && n > 0 && parcel(n) !== pid && clsOf(n) === CULTIVO) {
            stamp("valla", bx + 4, by - 3);
            break;
          }
          if (!inner) {
            if (r < 0.012) stamp("majano", bx + 4, by);
            else if (r > 0.985 && (pid & 4)) stamp(`mata${(r2 * 3) | 0}`, bx + 4, by);
            break;
          }
          // cortijo con su era, de vez en cuando
          if (r < 0.0004 && r2 < 0.35) {
            stamp(r2 < 0.12 ? "granero" : r2 < 0.24 ? "cortijo1" : "cortijo", bx + 4, by); stamp("paja", bx + 50, by + 3); farms.push([tj, ti, L]); break;
          }
          switch (crop) {
            case CEREAL: stamp(r < 0.5 ? "p_trigo0" : "p_trigo1", bx + 2, by); stamp(r2 < 0.5 ? "p_trigo1" : "p_trigo0", bx + 6, by);
              if (r > 0.997) stamp("paja", bx + 4, by + 1);
              break;
            case CEREAL_V: stamp(r < 0.5 ? "p_cebada0" : "p_cebada1", bx + 2, by); stamp(r2 < 0.5 ? "p_cebada1" : "p_cebada0", bx + 6, by); break;
            case LAVANDA: case SALVIA:
              if (ti % 2 === 0) stamp(crop === LAVANDA ? "p_lavanda" : "p_salvia", bx + 4, by);
              else if (r < 0.006) { stamp("colmenas", bx + 4, by); hives.push([tj, ti, L]); }
              else if (r > 0.9985 && crop === LAVANDA) { stamp("alambique", bx + 4, by); stills.push([tj, ti, L]); }
              break;
            case TOMILLO: stamp("p_tomillo", bx + 2 + (ti % 2) * 4, by);
              if (r < 0.004) { stamp("colmenas", bx + 4, by); hives.push([tj, ti, L]); }
              break;
            case ROMERO: if (ti % 2 === 0) stamp("p_romero", bx + 4, by);
              else if (r < 0.005) { stamp("colmenas", bx + 4, by); hives.push([tj, ti, L]); }
              break;
            case AZAFRAN: stamp("p_azafran", bx + 3 + ((r * 3) | 0), by); break;
            case VINA: if (ti % 2 === 0) stamp("p_vina", bx + 4, by); break;
            case HUERTA: {
              const k = ti % 3;
              if (k === 0) { stamp("p_lechuga", bx + 2, by); stamp("p_lechuga", bx + 6, by); }
              else if (k === 1) stamp(r < 0.5 ? "p_calabaza" : "p_lechuga", bx + 4, by);
              else stamp("p_tomate", bx + 4, by);
              break;
            }
            case ALMENDRO: case OLIVO: {
              const ou = pid % 4, ov = (pid >> 2) % 5;
              if ((tj + ou) % 4 === 0 && (ti + ov) % 5 === 0) {
                if (crop === OLIVO) stamp(`olivo${(r * 2) | 0}`, bx + 4, by);
                else stamp(`${pid % 3 === 0 ? "almendro_flor" : "almendro"}${(r * 2) | 0}`, bx + 4, by);
              } else if ((pid & 3) === 0 && r < 0.05) stamp(`p_flor${(r2 * 3) | 0}`, bx + 4, by);
              else if ((pid & 3) === 0 && r > 0.85) stamp("p_hierba", bx + 4, by);
              break;
            }
            case BARBECHO: if (r < 0.006) stamp("p_piedra", bx + 4, by); break;
          }
          if (r > 0.99993 && crop !== ALMENDRO) stamp("charca", bx + 4, by);
          else if (r > 0.99985 && r2 < 0.3) stamp("molino", bx + 4, by);
          break;
        }
        case DEHESA:
          if (r < 0.03) stamp(`encina${(r2 * 3) | 0}`, bx + 4, by);
          else if (r < 0.0301 && r2 < 0.5) { stamp("cortijo", bx + 4, by); farms.push([tj, ti, L]); }
          else if (r > 0.9) stamp(r2 < 0.5 ? "p_hierba" : `p_flor${(r2 * 6) % 3 | 0}`, bx + 4, by);
          else if (r > 0.9996) stamp("charca", bx + 4, by);
          break;
        case BOSQUE: {
          if (r < 0.24) {
            const high = L * TER > 1500;
            const zone = hh(tj >> 4, ti >> 4, 13);
            const name = high && r2 < 0.6 ? `abeto${(r2 * 4) & 1}` : zone < 0.55 ? `pino${(r2 * 2) | 0}` : `encina${(r2 * 3) | 0}`;
            stamp(name, bx + 4, by, r2 > 0.5);
          } else if (r > 0.9) stamp("p_hierba", bx + 4, by);
          break;
        }
        case MATORRAL:
          if (r < 0.06) stamp(`mata${(r2 * 3) | 0}`, bx + 4, by, r2 > 0.5);
          else if (r < 0.07) stamp(`pino${(r2 * 2) | 0}`, bx + 4, by);
          else if (r > 0.75) stamp("p_esparto", bx + 4, by);
          else if (r > 0.72) stamp("p_piedra", bx + 4, by);
          break;
        case ROCA:
          if (r < 0.1) stamp("p_piedra", bx + 4, by);
          else if (r < 0.14) stamp("p_piedra2", bx + 4, by);
          else if (r > 0.985) stamp("mata0", bx + 4, by);
          break;
        case CARCAVA:
          if (r < 0.012) stamp("mata1", bx + 4, by);
          else if (r > 0.96) stamp("p_esparto", bx + 4, by);
          else if (r > 0.9) { /* nada */ } else if (tj < WEST_X && r < 0.02) stamp("cueva", bx + 4, by);
          break;
        case ARIDO:
          if (r < 0.08) stamp("p_esparto", bx + 4, by);
          else if (r < 0.1) stamp("p_piedra", bx + 4, by);
          break;
        case PUEBLO: {
          const ch = churches.find(([a, b]) => a === tj && b === ti);
          if (ch) { stamp("iglesia", bx + 4, by); break; }
          if (nearChurch(tj, ti)) break;
          const row = Math.floor(ti / 9);
          if (ti % 9 === 0 && (tj + (row % 2) * 3) % 6 === 0 && r < 0.92) stamp(`casa${(r2 * 8) | 0}`, bx + 4, by);
          break;
        }
        case POLIGONO:
          if (ti % 10 === 0 && tj % 9 === 0) stamp("nave", bx + 4, by);
          break;
        case RIBERA:
          if (r < 0.1) stamp(`chopo${(r2 * 2) | 0}`, bx + 4, by);
          else if (r > 0.75) stamp(r2 < 0.3 ? "p_junco" : "p_hierba", bx + 4, by);
          break;
        case RAMBLA:
          if (r < 0.04) stamp("p_piedra", bx + 4, by);
          break;
      }
    }
  }

  // ---------- vida de este trozo ----------
  const rr = (k: number) => hh(cx, cy, k);
  const pickCell = (mask: number, k: number): [number, number] | null => {
    const all: [number, number][] = [];
    for (const [c, l] of counts) if (mask & bit(c)) all.push(...l);
    if (!all.length) return null;
    return all[Math.floor(hh(cx * 7 + k, cy, 77) * all.length)];
  };
  const add = (sp: string, at: [number, number], allow: number, o: Partial<Critter> = {}) => {
    const v = cell(at[0], at[1]);
    const cr: Critter = {
      sp, tj: at[0] + 0.5, ti: at[1] + 0.5, hx: at[0] + 0.5, hy: at[1] + 0.5, tx: at[0] + 0.5, ty: at[1] + 0.5,
      speed: 0.05, radius: 4, allow, lev: lev(v), flip: hh(at[0], at[1], 3) < 0.5, wait: Math.floor(hh(at[0], at[1], 4) * 30), frame: 0, ...o,
    };
    critters.push(cr);
    return cr;
  };
  const cnt = (mask: number) => { let n = 0; for (const [c, l] of counts) if (mask & bit(c)) n += l.length; return n; };
  const FIELD = bit(CULTIVO), PASTO = bit(CULTIVO) | bit(DEHESA), MONTE = bit(BOSQUE) | bit(MATORRAL) | bit(DEHESA);
  for (const [tj, ti] of farms) {
    const near: [number, number] = [tj + 3, ti + 2];
    const any_ = PASTO | bit(PUEBLO);
    add("gallina", near, any_, { radius: 3, speed: 0.04 });
    add("gallo", [tj + 4, ti + 3], any_, { radius: 3, speed: 0.04 });
    add(["burro", "caballo", "cerdo", "vaca"][Math.floor(hh(tj, ti, 5) * 4)], [tj - 3, ti + 3], any_, { radius: 4, speed: 0.03 });
    if (hh(tj, ti, 6) < 0.4) add("mastin", [tj + 1, ti + 4], any_, { radius: 3, speed: 0.06 });
  }
  for (const [tj, ti] of hives) {
    for (let k = 0; k < 4; k++) add("abeja", [tj, ti], 0xffff, { fly: k * 1.6, speed: 0 });
    if (hh(tj, ti, 8) < 0.5) add("apicultora", [tj + 2, ti + 1], FIELD, { radius: 2, speed: 0.03 });
  }
  for (const [tj, ti] of stills) add("destiladora", [tj + 2, ti + 1], FIELD, { radius: 2, speed: 0.03 });
  if (cnt(FIELD) > 300 && rr(1) < 0.35) {
    const p = pickCell(FIELD, 1);
    if (p) add(["agricultora", "agricultor", "tecnica", "agricultor"][Math.floor(rr(2) * 4)], p, FIELD, { radius: 6, speed: 0.04 });
  }
  if (cnt(FIELD) > 400 && rr(3) < 0.3) {
    const p = pickCell(FIELD, 3);
    if (p && [CEREAL, CEREAL_V, BARBECHO].includes(cropOf(cell(p[0], p[1])))) add("tractor", p, FIELD, { row: true, speed: 0.07, radius: 14 });
  }
  if (cnt(PASTO) > 500 && rr(4) < 0.3) {
    const p = pickCell(bit(DEHESA) | FIELD, 4);
    if (p) {
      const lead = add("pastor", p, PASTO | bit(MATORRAL), { radius: 16, speed: 0.025 });
      const n = 4 + Math.floor(rr(5) * 5);
      for (let k = 0; k < n; k++) {
        const sp = k === 0 && rr(6) < 0.5 ? "oveja_negra" : k % 3 === 2 ? "cordero" : "oveja";
        add(sp, p, PASTO | bit(MATORRAL), { follow: lead, fdx: 3 + (hh(k, cx, 7) - 0.2) * 9, fdy: (hh(k, cy, 8) - 0.5) * 7, speed: 0.04 });
      }
      add("mastin", p, PASTO | bit(MATORRAL), { follow: lead, fdx: -3, fdy: 2, speed: 0.08 });
    }
  }
  if (cnt(bit(MATORRAL)) > 300 && rr(7) < 0.25) {
    const p = pickCell(bit(MATORRAL), 7);
    if (p) for (let k = 0; k < 3 + Math.floor(rr(8) * 3); k++) add(k % 2 ? "cabra_negra" : "cabra", [p[0] + k, p[1] + (k % 2)], MONTE, { radius: 8, speed: 0.04 });
  }
  if (cnt(bit(DEHESA) | bit(RIBERA)) > 200 && rr(9) < 0.12) {
    const p = pickCell(bit(DEHESA) | bit(RIBERA), 9);
    if (p) add(rr(10) < 0.5 ? "vaca" : "caballo", p, bit(DEHESA) | bit(RIBERA) | FIELD, { radius: 6, speed: 0.03 });
  }
  const wild: [number, string, number, number][] = [
    [bit(BOSQUE), "jabali", 0.2, 200], [bit(BOSQUE), "ardilla", 0.25, 150], [bit(BOSQUE) | bit(MATORRAL), "zorro", 0.12, 200],
    [bit(BOSQUE) | bit(MATORRAL), "lince", 0.04, 300], [bit(MATORRAL) | bit(ARIDO) | bit(CARCAVA), "conejo", 0.35, 150],
    [bit(MATORRAL) | bit(ARIDO) | FIELD, "perdiz", 0.3, 200], [bit(MATORRAL) | bit(DEHESA), "abubilla", 0.15, 150],
    [bit(ROCA) | bit(MATORRAL), "cabra_montes", 0.3, 150],
  ];
  wild.forEach(([mask, sp, prob, min], k) => {
    if (cnt(mask) > min && rr(20 + k) < prob * 0.6) {
      const p = pickCell(mask, 20 + k);
      if (p) add(sp, p, mask | bit(MATORRAL), { radius: 8, speed: sp === "conejo" || sp === "ardilla" ? 0.07 : 0.04 });
    }
  });
  if (cnt(bit(PUEBLO)) > 40) {
    const n = Math.min(2, Math.ceil(cnt(bit(PUEBLO)) / 500));
    for (let k = 0; k < n; k++) {
      const p = pickCell(bit(PUEBLO), 40 + k);
      if (p) add(["abuelo", "nina", "agricultora", "agricultor", "tecnica"][Math.floor(rr(41 + k) * 5)], p, bit(PUEBLO) | bit(CARRETERA), { radius: 6, speed: 0.035 });
    }
  }
  if (cnt(bit(CARRETERA)) > 8 && rr(50) < 0.5) {
    const p = pickCell(bit(CARRETERA), 50);
    if (p) add(["coche", "coche2", "coche3", "furgoneta"][Math.floor(rr(51) * 4)], p, bit(CARRETERA), { road: true, speed: 0.18, wait: 0 });
  }

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), W, H), 0, 0);
  return { key, cx, cy, canvas, x: X0, y: ymin, w: W / D, h: H / D, critters, used: 0 };
}

// ------------------------------------------------------------------ animación
function walkable(cr: Critter, tj: number, ti: number) {
  const v = cell(Math.floor(tj), Math.floor(ti));
  return v > 0 && (cr.allow & bit(clsOf(v))) !== 0 && lev(v) === cr.lev;
}

let tick = 0;
function stepCritter(cr: Critter, rnd: () => number) {
  if (cr.fly !== undefined) { cr.fly += 0.35; return; }
  if (cr.road) {
    // de celda en celda de carretera, sin dar media vuelta si se puede seguir
    const d = Math.hypot(cr.tx - cr.tj, cr.ty - cr.ti);
    if (d < 0.05) {
      const cj = Math.floor(cr.tj), ci = Math.floor(cr.ti);
      const opts: [number, number][] = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const v = cell(cj + dx, ci + dy);
        if (v > 0 && clsOf(v) === CARRETERA && !(cr.prev && cr.prev[0] === cj + dx && cr.prev[1] === ci + dy)) opts.push([cj + dx, ci + dy]);
      }
      if (!opts.length && cr.prev) opts.push(cr.prev);
      if (!opts.length) return;
      const dir = cr.prev ? [cj - cr.prev[0], ci - cr.prev[1]] : [1, 0];
      opts.sort((a, b) => (b[0] - cj) * dir[0] + (b[1] - ci) * dir[1] - ((a[0] - cj) * dir[0] + (a[1] - ci) * dir[1]));
      const nx = opts[0];
      cr.prev = [cj, ci];
      cr.tx = nx[0] + 0.5; cr.ty = nx[1] + 0.5;
      const v = cell(nx[0], nx[1]);
      if (v > 0) cr.lev = lev(v);
    }
    const dd = Math.max(1e-6, Math.hypot(cr.tx - cr.tj, cr.ty - cr.ti));
    const st = Math.min(dd, cr.speed);
    if (Math.abs(cr.tx - cr.tj) > 0.01) cr.flip = cr.tx < cr.tj;
    cr.tj += ((cr.tx - cr.tj) / dd) * st; cr.ti += ((cr.ty - cr.ti) / dd) * st;
    return;
  }
  if (cr.follow) {
    const f = cr.follow;
    cr.tx = f.tj + (cr.fdx ?? 0); cr.ty = f.ti + (cr.fdy ?? 0);
    if (rnd() < 0.02) { cr.fdx = (cr.fdx ?? 0) + (rnd() - 0.5) * 2; cr.fdy = (cr.fdy ?? 0) + (rnd() - 0.5); }
  } else if (cr.wait > 0) { cr.wait--; return; }
  const d = Math.hypot(cr.tx - cr.tj, cr.ty - cr.ti);
  if (d < 0.1) {
    if (cr.follow) return;
    for (let k = 0; k < 6; k++) {
      const tx = cr.row ? cr.hx + (rnd() < 0.5 ? -1 : 1) * cr.radius : cr.hx + (rnd() - 0.5) * 2 * cr.radius;
      const ty = cr.row ? cr.ti : cr.hy + (rnd() - 0.5) * 2 * cr.radius;
      if (walkable(cr, tx, ty)) { cr.tx = tx; cr.ty = ty; break; }
    }
    cr.wait = cr.row ? 4 : Math.floor(rnd() * 40);
    return;
  }
  const st = Math.min(d, cr.speed);
  const nx = cr.tj + ((cr.tx - cr.tj) / d) * st, ny = cr.ti + ((cr.ty - cr.ti) / d) * st;
  if (walkable(cr, nx, ny)) { cr.tj = nx; cr.ti = ny; } else { cr.tx = cr.tj; cr.ty = cr.ti; }
  if (Math.abs(cr.tx - cr.tj) > 0.02) cr.flip = cr.tx < cr.tj;
  if (tick % 2 === 0) cr.frame = 1 - cr.frame;
}

// ------------------------------------------------------------------ dibujo
export type View = { s: number; x: number; y: number };

/** Prepara trozos que faltan (con un tope de tiempo) y dice si hay alguno nuevo. */
export function pump(view: View, cw: number, chh: number, budgetMs = 10): boolean {
  if (!atlasPx) return false;
  const vis = visibleChunks(view, cw, chh);
  const t0 = performance.now();
  let made = false;
  // del centro hacia fuera
  const ccx = (-view.x + cw / 2) / view.s, ccy = (-view.y + chh / 2) / view.s;
  vis.sort((a, b) => dist(a, ccx, ccy) - dist(b, ccx, ccy));
  for (const [cx, cy] of vis) {
    const k = `${cx}_${cy}`;
    if (chunks.has(k)) continue;
    if (performance.now() - t0 > budgetMs) break;
    const ch = buildChunk(cx, cy);
    if (ch) { chunks.set(k, ch); made = true; }
  }
  if (chunks.size > MAX_CHUNKS) {
    const keep = new Set(vis.map(([a, b]) => `${a}_${b}`));
    const old = [...chunks.values()].filter((c) => !keep.has(c.key)).sort((a, b) => a.used - b.used);
    for (const c of old.slice(0, chunks.size - MAX_CHUNKS)) chunks.delete(c.key);
  }
  return made;
}

function dist([cx, cy]: [number, number], x: number, y: number) {
  return Math.abs((cx + 0.5) * CW - x) + Math.abs(yRow((cy + 0.5) * CH) - y) * 1.5;
}

function visibleChunks(view: View, cw: number, chh: number): [number, number][] {
  const x0 = -view.x / view.s, x1 = x0 + cw / view.s;
  const y0 = -view.y / view.s, y1 = y0 + chh / view.s;
  // las filas se ven más arriba cuanto más alto el terreno: margen de sobra
  const tiA = Math.floor(((y0 - OY - 120) / (S * K) + DD.v1) * TV);
  const tiB = Math.ceil(((y1 - OY + 80) / (S * K) + DD.v1) * TV);
  const out: [number, number][] = [];
  for (let cy = Math.max(0, Math.floor(tiA / CH)); cy <= Math.min(Math.floor(DD.th / CH), Math.floor(tiB / CH)); cy++) {
    for (let cx = Math.max(0, Math.floor((x0 - M) / CW)); cx <= Math.min(Math.floor(DD.tw / CW), Math.floor((x1 + M) / CW)); cx++) out.push([cx, cy]);
  }
  return out;
}

let frameNo = 0;
/** Pinta el terreno de cerca (ctx ya con el encuadre del mapa). Devuelve los trozos visibles. */
export function drawGround(ctx: CanvasRenderingContext2D, view: View, cw: number, chh: number): Chunk[] {
  frameNo++;
  const vis = visibleChunks(view, cw, chh);
  const x0 = -view.x / view.s, x1 = x0 + cw / view.s, y0 = -view.y / view.s, y1 = y0 + chh / view.s;
  const out: Chunk[] = [];
  ctx.imageSmoothingEnabled = view.s < 6;
  // fundido con las baldosas lejanas al cruzar el umbral
  ctx.globalAlpha = Math.min(1, 0.3 + (view.s - DETAIL_S) * 0.7);
  for (const [cx, cy] of vis) {
    const ch = chunks.get(`${cx}_${cy}`);
    if (!ch || !ch.canvas) continue;
    ch.used = frameNo;
    if (ch.x > x1 || ch.x + ch.w < x0 || ch.y > y1 || ch.y + ch.h < y0) continue;
    ctx.drawImage(ch.canvas, ch.x, ch.y, ch.w, ch.h);
    out.push(ch);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  return out;
}

export function stepLife(vis: Chunk[], rnd: () => number) {
  tick++;
  for (const ch of vis) for (const cr of ch.critters) stepCritter(cr, rnd);
}

/** Lista de cosas a pintar (para ordenarlas por y junto con el resto de la vida). */
export function lifeSprites(vis: Chunk[], out: { y: number; fn: (ctx: CanvasRenderingContext2D) => void }[]) {
  for (const ch of vis) for (const cr of ch.critters) {
    const p = mapPos(cr.tj, cr.ti);
    if (!p) continue;
    if (cr.fly !== undefined) {
      const a = cr.fly;
      const x = p.x + Math.cos(a) * 1.6, y = p.y - 3.2 + Math.sin(a * 1.3) * 0.9;
      out.push({ y: p.y + 2, fn: (ctx) => drawSprite(ctx, "abeja", x, y, Math.cos(a) < 0) });
      continue;
    }
    const moving = Math.hypot(cr.tx - cr.tj, cr.ty - cr.ti) > 0.1;
    const bob = moving && cr.frame ? -1 / D : 0;
    out.push({ y: p.y, fn: (ctx) => drawSprite(ctx, cr.sp, p.x, p.y + bob, cr.flip) });
  }
}

export function drawSprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, flip = false) {
  const r = A[name];
  if (!r || !atlasImg) return;
  const [sx, sy, w, h] = r;
  const dw = w / D, dh = h / D;
  const dx = Math.round((x - dw / 2) * D) / D, dy = Math.round((y - dh) * D) / D;
  if (flip) {
    ctx.save();
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(atlasImg, sx, sy, w, h, 0, 0, dw, dh);
    ctx.restore();
  } else ctx.drawImage(atlasImg, sx, sy, w, h, dx, dy, dw, dh);
}

export const ready = () => atlasReady;
