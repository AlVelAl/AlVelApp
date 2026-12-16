"use client";
import { useEffect, useRef } from "react";
import { ANIMS, SP } from "./sprites";
import ANIMADAS from "../../../public/art/mapa/sprites/animadas/animadas.json";
import COLOCADOS from "@data/mapa/colocados.json";
import PUEBLOS_ANIMADOS from "../../../public/art/mapa/pueblos_animados/pueblos_animados.json";
import COCHES from "../../../public/art/mapa/sprites/coches/coches.json";
import MOLINOS from "@data/mapa/molinos.json";
import {
  T, NI, NJ, cargarSuelo, casillaDe, bloqueLibre, centro, cima, dentro, idx, prof, profundidadEn, type Suelo,
} from "@/lib/mapa/suelo";

/**
 * La vida del mapa, pintada en un lienzo encima del terreno:
 * - coches por la red de carreteras del plano (más por la autovía, muy pocos por los caminos; salen del territorio
 *   por una salida y vuelven a entrar por otra),
 * - molinos eólicos en los Llanos de La Calahorra, con el rotor girando,
 * - tractores en los campos, gente paseando cerca de los pueblos, cabras montesas en la sierra,
 * - las filas de la ruta del Estraperlo, las baldosas animadas del campo y los dibujos de los proyectos,
 * - nubes (alejado) y bandadas de pájaros, atadas al terreno.
 * Todo va pegado al suelo: cada uno sabe en qué casilla está y a qué altura, y lo que tiene delante
 * (árboles, casas) lo tapa, gracias a la profundidad de cada píxel que guarda el mapa.
 */

export type Fijo = { key: string; src: string; x: number; y: number; d: number; dim?: boolean; sc?: number; horneado?: boolean };
export type RutaVida = { id: string; sprite: string; spriteLeft: string; speed: number; pts: [number, number][] };

type View = { s: number; x: number; y: number };
type Ent = {
  k: "veh" | "per" | "cab" | "trac" | "quieto";
  /** coches: clase de vía en la que nace (T.AUTOVIA, T.CARRETERA, T.LOCAL) y su dibujo (modelo_color) */
  cls?: number; coche?: string;
  src: string; srcL: string; sc: number;
  x: number; y: number; left: boolean; up: boolean; d: number;
  // casilla y movimiento
  i: number; j: number; from: number; to: number; t: number; speed: number;
  hx: number; hy: number; tx: number; ty: number; wait: number; home: [number, number]; axis: number; ph: number;
  /** cabras: 0 andando, 1 parada, 2 agachando, 3 comiendo, 4 levantando, 5 cabeza alta un rato */
  fase: number;
};

/** Vista según hacia dónde va: bajando a la derecha (la de siempre), bajando a la izquierda, o subiendo de espaldas. */
function vista(src: string, left: boolean, up: boolean) {
  const n = up ? (left ? `${src}_hacia_atras` : `${src}_hacia_atras_izquierda`) : left ? `${src}_hacia_izquierda` : src;
  if (ANIMS[n]) return n;
  return left && ANIMS[`${src}_hacia_izquierda`] ? `${src}_hacia_izquierda` : src;
}

const ESC = 2;                      // los que se mueven: a ×2 (el grano del mapa)
const MIN_S_VIDA = 0.1; 
const MIN_S_BALDOSAS = 0.3;         // las baldosas animadas, solo de cerca (de lejos se ve la quieta del mapa)
            // por debajo no se ven (demasiado pequeños)
const STEP: Record<number, [number, number]> = { 1: [-1, 0], 2: [1, 0], 4: [0, -1], 8: [0, 1] };
const OPP: Record<number, number> = { 1: 2, 2: 1, 4: 8, 8: 4 };
const ROAD = new Set<number>([T.AUTOVIA, T.CARRETERA, T.LOCAL, T.ROTONDA]);
const VEL: Record<number, number> = { [T.AUTOVIA]: 160, [T.ROTONDA]: 70, [T.CARRETERA]: 100, [T.LOCAL]: 75, [T.CAMINO]: 30 };
/** Las baldosas animadas van algo más despacio que su tira (Miguel las quería más lentas). */
const LENTO_ANIMADAS = 1.5;
/** Fotograma de una baldosa animada: por el reloj, no por imagen; cada casilla con su desfase (un hash de su sitio),
 *  para que no vayan todas a la vez; quietas en el fotograma 0 si se pide menos movimiento. */
export function fotogramaCasilla(now: number, ms: number, frames: number, x: number, y: number, quieto: boolean) {
  if (quieto) return 0;
  let h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (Math.floor(now / ms) + (h % frames)) % frames;
}
/** Temporada de las faenas: vareo del almendro en agosto y septiembre; del olivo, de noviembre a enero. */
const TEMPORADA: Record<string, number[]> = { almendro_vareo: [7, 8], olivo_vareo_y_recogida: [10, 11, 0] };
export const enTemporada = (k: string, mes = new Date().getMonth()) => !TEMPORADA[k] || TEMPORADA[k].includes(mes);
/** Máscaras guardadas como mucho (cada una es un lienzo pequeño). */
const MAX_CACHE = 900;
const PISABLE = new Set<number>([T.LLANO, T.CULTIVO, T.CAMINO, T.LOCAL]);

// --- tráfico (Miguel, 16-12): coches de sprites v2 (turismo y todoterreno, 4 direcciones, 2 fotogramas de ruedas)
type CocheSp = { frame_w: number; frame_h: number; frames: number; ms_por_frame: number; modelo: string; color: string; direccion: string };
const COCHES_SP = (COCHES as unknown as { coches: Record<string, CocheSp> }).coches;
const MODELOS = [...new Set(Object.values(COCHES_SP).map((c) => `${c.modelo}_${c.color}`))];
/** Dirección del dibujo según el lado por el que sale: SE = i+, SO = j+, NO = i−, NE = j−. */
const DIR_BIT: Record<number, string> = { 1: "NO", 2: "SE", 4: "NE", 8: "SO" };
/** Por cada clase de vía: casillas de vía por coche (la jerarquía se tiene que notar), velocidad relativa,
 *  parte de todoterrenos y lo que se aparta del centro hacia su carril derecho (píxeles del mapa; 0 = centrado). */
const TRAFICO: Record<number, { casillas: number; vel: number; todoterreno: number; carril: number }> = {
  [T.AUTOVIA]: { casillas: 25, vel: 1.25, todoterreno: 0.12, carril: 13 },
  [T.CARRETERA]: { casillas: 120, vel: 1, todoterreno: 0.3, carril: 8 },
  [T.LOCAL]: { casillas: 400, vel: 0.55, todoterreno: 0.85, carril: 0 },
};
/** En un cruce o rotonda, probabilidad de seguir por la misma clase de vía. */
const SEGUIR_CLASE = 0.8;
/** En móvil (pantalla táctil o pocos núcleos), menos coches en la misma proporción. */
const FACTOR_MOVIL = 0.6;
const MOL = MOLINOS as unknown as { sprites: Record<string, { archivo: string; frame_w: number; frame_h: number; frames: number; ms_por_frame: number }> };
const ANIM_TILES = ANIMADAS as Record<string, { frame_w: number; frame_h: number; frames: number; ms_por_frame: number }>;
const COL = COLOCADOS as unknown as {
  animadas: [string, number, number, number][]; pueblos?: [string, number, number, number][];
  /** [variante, x, y, profundidad, desfase de fotogramas] */
  molinos?: [string, number, number, number, number][];
};
const PUEBLOS_ANIM = PUEBLOS_ANIMADOS as Record<string, { x: number; y: number; w: number; h: number; frames: number; ms_por_frame: number }>;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// --- imágenes
const IMG = new Map<string, HTMLImageElement>();
function img(path: string) {
  let im = IMG.get(path);
  if (!im) { im = new Image(); im.src = path; IMG.set(path, im); }
  return im.complete && im.naturalWidth ? im : null;
}
const tira = (src: string) => `${SP}vida/${src}_tira.png`;

// --- pintar tapando lo que queda delante
let scratch: HTMLCanvasElement | null = null;
/** Pinta un fotograma en (mx, my) del mapa; los trozos de 4×4 cuyo píxel del mapa está delante (más profundidad) se borran.
 *  Devuelve false si faltaba por cargar algún trozo de profundidad. */
function pintaTapado(dst: CanvasRenderingContext2D, im: CanvasImageSource, sx: number, sy: number, sw: number, sh: number,
  mx: number, my: number, sc: number, d0: number, tapa: boolean): boolean {
  const dw = Math.round(sw * sc), dh = Math.round(sh * sc);
  if (!tapa) { dst.drawImage(im, sx, sy, sw, sh, mx, my, dw, dh); return true; }
  if (!scratch) scratch = document.createElement("canvas");
  if (scratch.width < dw || scratch.height < dh) { scratch.width = Math.max(scratch.width, dw); scratch.height = Math.max(scratch.height, dh); }
  const g = scratch.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, dw, dh);
  g.drawImage(im, sx, sy, sw, sh, 0, 0, dw, dh);
  let ok = true;
  const ox = ((-Math.floor(mx)) % 4 + 4) % 4, oy = ((-Math.floor(my)) % 4 + 4) % 4;
  for (let by = oy - 4; by < dh; by += 4) {
    for (let bx = ox - 4; bx < dw; bx += 4) {
      const z = profundidadEn(mx + bx + 2, my + by + 2);
      if (z < 0) { ok = false; continue; }
      if (z > d0) g.clearRect(bx, by, 4, 4);
    }
  }
  dst.drawImage(scratch, 0, 0, dw, dh, mx, my, dw, dh);
  return ok;
}

export function Vida({ view, size, fijos, rutas, zl, estraperlo, iconoRuta, globoRuta, lider: liderOut, celdas }: {
  view: { current: View };
  /** Puntos de la leyenda pintados en su casilla con su baldosa animada (solo de cerca). */
  celdas?: Celda[];
  /** La ruta del Estraperlo: los pueblos por los que pasa la fila (en orden, en píxeles del mapa). */
  estraperlo?: [number, number][];
  /** El único icono de la ruta: se mueve encima de quien va en cabeza. */
  iconoRuta?: { current: HTMLElement | null };
  /** El globo de información de la ruta, si está abierto: va con el icono. */
  globoRuta?: { current: HTMLElement | null };
  /** Dónde va quien encabeza la fila (píxeles del mapa), para que la cámara pueda seguirla. */
  lider?: { current: { x: number; y: number } | null };
  size: { w: number; h: number };
  /** Dibujos de proyectos e hitos ya colocados en su casilla (píxel de arriba a la izquierda). */
  fijos: Fijo[];
  rutas: RutaVida[];
  zl: number;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const cvB = useRef<HTMLCanvasElement>(null);
  const fijosRef = useRef(fijos);
  fijosRef.current = fijos;
  const celdasRef = useRef(celdas);
  celdasRef.current = celdas;
  const zlRef = useRef(zl);
  zlRef.current = zl;
  const estrRef = useRef(estraperlo);
  estrRef.current = estraperlo;

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    let S: Suelo | null = null;
    const ents: Ent[] = [];
    let portals: [number, number, number][] = [];
    /** Bocas de las salidas del territorio (la vía apunta fuera): por aquí se va y se vuelve a entrar. */
    let salidas: [number, number, number][] = [];
    let raf = 0, last = performance.now(), stop = false;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const R = rng(7);

    const bitsDe = (i: number, j: number) => {
      const k = idx(i, j), t = S!.typ[k];
      return ROAD.has(t) ? S!.conn[k] & 15 : t === T.CAMINO ? S!.conn[k] >> 4 : 0;
    };
    const esVia = (i: number, j: number) => dentro(i, j) && (ROAD.has(S!.typ[idx(i, j)]) || S!.typ[idx(i, j)] === T.CAMINO);
    /** Punto medio del lado `bit` de la casilla, a media altura con la vecina. */
    const lado = (i: number, j: number, bit: number) => {
      const [di, dj] = STEP[bit];
      const l0 = S!.lev[idx(i, j)];
      const l1 = dentro(i + di, j + dj) ? S!.lev[idx(i + di, j + dj)] : l0;
      const c = cima(i, j, (l0 + l1) / 2);
      const off = bit === 1 ? [-40, 20] : bit === 2 ? [40, 60] : bit === 4 ? [40, 20] : [-40, 60];
      return { x: c.x + off[0], y: c.y + off[1] };
    };
    const elige = (e: Ent) => {
      const b = bitsDe(e.i, e.j);
      const opts: number[] = [], misma: number[] = [];
      for (const bit of [1, 2, 4, 8]) {
        if (!(b & bit) || bit === e.from) continue;
        const [di, dj] = STEP[bit];
        const ni = e.i + di, nj = e.j + dj;
        // los caminos de los cortijos no son para los coches
        if (dentro(ni, nj) && S!.typ[idx(ni, nj)] === T.CAMINO) continue;
        opts.push(bit);
        if (dentro(ni, nj) && S!.typ[idx(ni, nj)] === e.cls) misma.push(bit);
      }
      // en los cruces, casi siempre por la misma clase de vía (así se mantiene la jerarquía del tráfico)
      const de = misma.length && misma.length < opts.length && R() < SEGUIR_CLASE ? misma : opts;
      e.to = de.length ? de[Math.floor(R() * de.length)] : e.from;   // sin salida: media vuelta
    };
    /** Vuelve a entrar por otra boca: por otra salida del territorio si venía de una, o por el final de una vía en un
     *  pueblo; mejor de su misma clase de vía. */
    const nace = (e: Ent, deSalida = false, ii = -1, jj = -1) => {
      const lista = deSalida && salidas.length > 1 ? salidas : portals;
      const otras = lista.filter(([i, j]) => i !== ii || j !== jj);
      const suyas = otras.filter(([i, j]) => S!.typ[idx(i, j)] === e.cls);
      const de = suyas.length ? suyas : otras.length ? otras : lista;
      if (!de.length) return;
      const [i, j, bit] = de[Math.floor(R() * de.length)];
      e.i = i; e.j = j; e.from = bit; e.t = 0;
      elige(e);
    };

    const buitres: { x: number; y: number; r: number; ph: number; on: number }[] = [];
    const crea = () => {
      const s0 = S!;
      const roadTiles: number[] = [];
      const pisables: number[] = [];
      const monte: number[] = [];
      const campo: number[] = [];
      const cercaPueblo = new Uint8Array(NI * NJ);
      for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
        const k = idx(i, j), t = s0.typ[k];
        if (t === T.PUEBLO) {
          for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) if (dentro(i + a, j + b)) cercaPueblo[idx(i + a, j + b)] = 1;
        }
      }
      for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
        const k = idx(i, j), t = s0.typ[k];
        if (ROAD.has(t) || t === T.CAMINO) {
          roadTiles.push(k);
          const b = bitsDe(i, j);
          for (const bit of [1, 2, 4, 8]) {
            if (!(b & bit)) continue;
            const [di, dj] = STEP[bit];
            const ni = i + di, nj = j + dj;
            if (!dentro(ni, nj) || s0.typ[idx(ni, nj)] === T.PUEBLO || s0.typ[idx(ni, nj)] === T.FUERA) portals.push([i, j, bit]);
          }
        }
        if (PISABLE.has(t) && cercaPueblo[k]) pisables.push(k);
        if (t === T.MONTE && s0.lev[k] >= 36) monte.push(k);
        if ((t === T.CULTIVO || t === T.LLANO) && !cercaPueblo[k]) campo.push(k);
      }
      portals = portals.filter(([i, j]) => ROAD.has(s0.typ[idx(i, j)]));
      salidas = portals.filter(([i, j, bit]) => { const [di, dj] = STEP[bit]; return !dentro(i + di, j + dj) || s0.typ[idx(i + di, j + dj)] === T.FUERA; });
      const base = (k: Ent["k"], src: string, sc = ESC): Ent => ({
        k, src, srcL: `${src}_hacia_izquierda`, sc, x: 0, y: 0, left: false, up: false, d: 0, i: 0, j: 0, from: 0, to: 0, t: 0, speed: 1,
        hx: 0, hy: 0, tx: 0, ty: 0, wait: 0, home: [0, 0], axis: 0, ph: R() * 10, fase: 0,
      });
      const pick = <X,>(a: X[]) => a[Math.floor(R() * a.length)];
      // Miguel (14-12): casi todo lo que se mueve va ya dentro de su casilla (baldosas animadas). Por las carreteras
      // principales solo quedan unos pocos vehículos (uno o dos a la vista de cerca); nada de gente, tractores ni cabras sueltas.
      // Miguel (16-12): coches según la clase de vía. Cada uno nace en una casilla de su clase, con su modelo y color
      // al azar (en los caminos, sobre todo todoterrenos) y algo más deprisa por la autovía.
      const movil = window.matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency ?? 8) <= 4;
      for (const [clsTxt, tr] of Object.entries(TRAFICO)) {
        const cls = Number(clsTxt);
        const suyas = roadTiles.filter((k) => s0.typ[k] === cls);
        const n = Math.round((suyas.length / tr.casillas) * (movil ? FACTOR_MOVIL : 1));
        for (let q = 0; q < n && suyas.length; q++) {
          const todo = R() < tr.todoterreno;
          const ops = MODELOS.filter((m) => m.startsWith(todo ? "todoterreno" : "turismo"));
          const e = base("veh", ""); e.cls = cls; e.coche = pick(ops.length ? ops : MODELOS);
          e.speed = tr.vel * (0.9 + R() * 0.2);
          const k = pick(suyas);
          e.i = Math.floor(k / NJ); e.j = k % NJ;
          const b = bitsDe(e.i, e.j);
          const bs = [1, 2, 4, 8].filter((x) => b & x);
          e.from = bs.length ? pick(bs) : 1; e.t = R(); elige(e);
          ents.push(e);
        }
      }
      // buitres planeando sobre las sierras (de vez en cuando)
      for (let n = 0; n < 8 && monte.length; n++) {
        const k = pick(monte), c = centro(s0, Math.floor(k / NJ), k % NJ);
        buitres.push({ x: c.x, y: c.y - 500, r: 300 + R() * 300, ph: R() * Math.PI * 2, on: R() * 120 });
      }
    };

    // --- movimiento
    const mueveVeh = (e: Ent, dt: number) => {
      const t = S!.typ[idx(e.i, e.j)];
      const v = (VEL[t] ?? 20) * e.speed;
      e.t += (v * dt) / 180;
      while (e.t >= 1) {
        e.t -= 1;
        const [di, dj] = STEP[e.to];
        const ni = e.i + di, nj = e.j + dj;
        if (!esVia(ni, nj) || S!.typ[idx(ni, nj)] === T.CAMINO) {
          // llega al final de la vía: si sale del territorio, vuelve a entrar por otra salida; en un pueblo, por otra boca
          const sale = !dentro(ni, nj) || S!.typ[idx(ni, nj)] === T.FUERA;
          nace(e, sale, e.i, e.j); return;
        }
        e.i = ni; e.j = nj; e.from = OPP[e.to];
        elige(e);
      }
      const a = e.from ? lado(e.i, e.j, e.from) : centro(S!, e.i, e.j);
      const c = centro(S!, e.i, e.j);
      const b = lado(e.i, e.j, e.to);
      let x0, y0, x1, y1, f;
      if (e.t < 0.5) { x0 = a.x; y0 = a.y; x1 = c.x; y1 = c.y; f = e.t * 2; } else { x0 = c.x; y0 = c.y; x1 = b.x; y1 = b.y; f = e.t * 2 - 1; }
      // hacia dónde mira el coche: el lado por el que entró (al revés) en la primera mitad; el de salida en la segunda
      e.axis = e.t < 0.5 && e.from ? OPP[e.from] : e.to;
      const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1;
      // por su carril (a la derecha); en los caminos, por el centro
      const lane = t === T.ROTONDA ? 6 : TRAFICO[t]?.carril ?? 0;
      e.x = x0 + dx * f - (dy / n) * lane; e.y = y0 + dy * f + (dx / n) * lane;
      // cuatro vistas: bajando a la derecha o a la izquierda, y subiendo (de espaldas) a un lado u otro
      if (Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5) { e.left = dx < 0; e.up = dy < 0; }
      e.d = prof(e.i, e.j) + 2;
    };
    const paseo = (e: Ent, dt: number, ok: (t: number) => boolean, radio: number) => {
      if (e.wait > 0) { e.wait -= dt; return; }
      const dx = e.tx - e.x, dy = e.ty - e.y, n = Math.hypot(dx, dy);
      if (n < 1) {
        // siguiente casilla: una vecina por la que se pueda pisar, sin alejarse de casa
        e.wait = R() < 0.3 ? 1 + R() * 4 : 0;
        const dirs = [1, 2, 4, 8].sort(() => R() - 0.5);
        for (const bit of dirs) {
          const [di, dj] = STEP[bit];
          const ni = e.i + di, nj = e.j + dj;
          if (!dentro(ni, nj) || Math.abs(ni - e.home[0]) > radio || Math.abs(nj - e.home[1]) > radio) continue;
          const k = idx(ni, nj);
          if (!ok(S!.typ[k]) || Math.abs(S!.lev[k] - S!.lev[idx(e.i, e.j)]) > 1) continue;
          e.i = ni; e.j = nj;
          const c = centro(S!, ni, nj);
          e.tx = c.x + (R() - 0.5) * 60; e.ty = c.y + (R() - 0.5) * 28;
          break;
        }
        return;
      }
      const st = Math.min(n, e.speed * dt);
      e.x += (dx / n) * st; e.y += (dy / n) * st;
      if (Math.abs(dx) > 0.3) e.left = dx < 0;
      if (Math.abs(dy) > 0.3) e.up = dy < 0;
    };
    const MONTE_OK = (t: number) => t === T.MONTE || t === T.NIEVE;
    const PAUSAS = [0, 0.4, 0.5, 2.5, 0.5, 2];
    const mueveCab = (e: Ent, dt: number) => {
      // andar · pararse · agachar la cabeza · comer · levantarla · un rato mirando · andar
      if (e.fase > 0) {
        e.wait -= dt;
        if (e.wait > 0) return;
        e.fase = (e.fase + 1) % 6;
        e.wait = PAUSAS[e.fase] * (0.7 + R() * 0.8);
        return;
      }
      if (Math.hypot(e.tx - e.x, e.ty - e.y) < 1) {
        e.wait = 0; paseo(e, 0, MONTE_OK, 5);       // la siguiente casilla del monte
        e.wait = PAUSAS[1]; e.fase = 1;
        return;
      }
      e.wait = 0; paseo(e, dt, MONTE_OK, 5);
    };
    const mueveTrac = (e: Ent, dt: number) => {
      // va y viene por 4 casillas de su parcela
      e.t += (e.speed * dt) / 160 / 4;
      const ph = e.t % 2, f = ph < 1 ? ph : 2 - ph;
      const [hi, hj] = e.home;
      const fi = e.axis === 0 ? hi + f * 4 : hi, fj = e.axis === 0 ? hj : hj + f * 4;
      const i = Math.floor(fi), j = Math.floor(fj);
      if (!dentro(i, j)) return;
      const t = S!.typ[idx(i, j)];
      if (t !== T.CULTIVO && t !== T.LLANO && t !== T.ANIMADA) { e.t += 1; return; }   // fin de la parcela: media vuelta
      const lv = S!.lev[idx(i, j)];
      const c = cima(fi + 0.5 - 0.5, fj + 0.5 - 0.5, lv);
      const nx = c.x, ny = c.y + 40;
      const sube = ph >= 1;   // de vuelta por la fila: de espaldas
      e.up = sube; e.left = e.axis === 1 ? !sube : sube;
      e.x = nx; e.y = ny; e.i = i; e.j = j;
    };

    // --- pintar
    const ctx = canvas.getContext("2d")!;
    const bctx = cvB.current!.getContext("2d")!;
    let ultimaFirma = "";
    const cache = new Map<string, { c: HTMLCanvasElement; ok: boolean }>();
    /** Dibujo quieto (o baldosa animada): su máscara de lo que tiene delante se guarda una vez por fotograma. */
    const pintaFijo = (key: string, im: CanvasImageSource, fr: number, fw: number, fh: number, mx: number, my: number, d0: number, tapa: boolean, sc = 1) => {
      if (!tapa) { ctx.drawImage(im, fr * fw, 0, fw, fh, mx, my, fw * sc, fh * sc); return; }
      const W = fw * sc, H = fh * sc;
      const ck = `${key}:${fr}`;
      let e = cache.get(ck);
      if (!e || !e.ok) {
        const c = e?.c ?? document.createElement("canvas");
        c.width = W; c.height = H;
        const g = c.getContext("2d")!;
        g.imageSmoothingEnabled = false;
        g.clearRect(0, 0, W, H);
        const ok = pintaTapado(g, im, fr * fw, 0, fw, fh, 0, 0, sc, 1e9, false);
        // borrar lo tapado, con las coordenadas del mapa
        let todo = ok;
        const ox = ((-Math.floor(mx)) % 4 + 4) % 4, oy = ((-Math.floor(my)) % 4 + 4) % 4;
        for (let by = oy - 4; by < H; by += 4) for (let bx = ox - 4; bx < W; bx += 4) {
          const z = profundidadEn(mx + bx + 2, my + by + 2);
          if (z < 0) { todo = false; continue; }
          if (z > d0) g.clearRect(bx, by, 4, 4);
        }
        e = { c, ok: todo };
        cache.set(ck, e);
        if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
      }
      ctx.drawImage(e.c, mx, my);
    };

    /** Baldosa animada: se guarda una sola máscara por casilla (lo que tiene delante) y cada fotograma se recorta con ella,
     *  así hay memoria para cientos de casillas animadas a la vista. */
    const mascaras = new Map<string, { c: HTMLCanvasElement; ok: boolean; vacia: boolean }>();
    let tmp: HTMLCanvasElement | null = null;
    const pintaBaldosa = (dst: CanvasRenderingContext2D, key: string, im: CanvasImageSource, fr: number, fw0: number, fh0: number, mx: number, my: number, d0: number, sc = 1) => {
      const fw = fw0 * sc, fh = fh0 * sc;
      let m = mascaras.get(key);
      if (!m || !m.ok) {
        const c = m?.c ?? document.createElement("canvas");
        c.width = fw; c.height = fh;
        const g = c.getContext("2d")!;
        g.clearRect(0, 0, fw, fh);
        g.fillStyle = "#000";
        let ok = true, vacia = true;
        const ox = ((-Math.floor(mx)) % 4 + 4) % 4, oy = ((-Math.floor(my)) % 4 + 4) % 4;
        for (let by = oy - 4; by < fh; by += 4) for (let bx = ox - 4; bx < fw; bx += 4) {
          const z = profundidadEn(mx + bx + 2, my + by + 2);
          if (z < 0) { ok = false; continue; }
          if (z > d0) { g.fillRect(bx, by, 4, 4); vacia = false; }
        }
        m = { c, ok, vacia };
        mascaras.set(key, m);
        if (mascaras.size > 3000) mascaras.delete(mascaras.keys().next().value!);
      }
      if (m.vacia) { dst.drawImage(im, fr * fw0, 0, fw0, fh0, mx, my, fw, fh); return; }     // nada delante: directo
      if (!tmp) tmp = document.createElement("canvas");
      if (tmp.width < fw || tmp.height < fh) { tmp.width = Math.max(tmp.width, fw); tmp.height = Math.max(tmp.height, fh); }
      const g = tmp.getContext("2d")!;
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, fw, fh);
      g.imageSmoothingEnabled = false;
      g.drawImage(im, fr * fw0, 0, fw0, fh0, 0, 0, fw, fh);
      g.globalCompositeOperation = "destination-out";
      g.drawImage(m.c, 0, 0);
      g.globalCompositeOperation = "source-over";
      dst.drawImage(tmp, 0, 0, fw, fh, mx, my, fw, fh);
    };

    const nubes = (() => {
      const r = rng(3);
      return Array.from({ length: 14 }, (_, k) => ({ n: 1 + (k % 4), x: r() * 80000, y: r() * 40000, v: 18 + r() * 14 }));
    })();
    const bandadas = (() => {
      const r = rng(5);
      return Array.from({ length: 10 }, () => ({ x: r() * 80000, y: r() * 40000, v: 110 + r() * 60, dir: r() < 0.5 ? 1 : -1 }));
    })();
    const rutasPx = rutas.map((r) => {
      const acc = [0];
      for (let k = 1; k < r.pts.length; k++) acc.push(acc[k - 1] + Math.hypot(r.pts[k][0] - r.pts[k - 1][0], r.pts[k][1] - r.pts[k - 1][1]));
      return { r, acc, total: acc[acc.length - 1] || 1 };
    });

    // La ruta del Estraperlo (Miguel, 13-12): una fila de 15 personas que va en serpiente de pueblo en pueblo
    // (Chirivel, Oria, Cúllar y vuelta) por un camino fijo que culebrea un poco; más despacio que los coches.
    type Paso = { fi: number; fj: number };
    let camino: Paso[] = [], caminoAcc: number[] = [], caminoTotal = 0;
    const lvFila: number[] = [];
    const hazCamino = () => {
      const pts = estrRef.current;
      if (!S || !pts || pts.length < 2) return;
      const cs = pts.map(([x, y]) => { const c = casillaDe(S!, x, y); return { fi: c.i + 0.5, fj: c.j + 0.5 }; });
      const r = rng(11);
      const out: Paso[] = [];
      for (let k = 0; k < cs.length; k++) {
        const a = cs[k], b = cs[(k + 1) % cs.length];
        const di = b.fi - a.fi, dj = b.fj - a.fj, L = Math.hypot(di, dj) || 1;
        const ni = -dj / L, nj = di / L;                       // perpendicular
        const n = Math.max(2, Math.ceil(L / 0.25));
        const ondas = Math.max(1, Math.round(L / 14)), fase = r() * Math.PI * 2, amp = 2.2 + r() * 1.2;
        for (let q = 0; q < n; q++) {
          const t = q / n;
          const w = amp * Math.sin(Math.PI * t) * Math.sin(t * ondas * Math.PI * 2 + fase) + 0.8 * Math.sin(t * 31 + fase);
          out.push({ fi: a.fi + di * t + ni * w * Math.sin(Math.PI * t), fj: a.fj + dj * t + nj * w * Math.sin(Math.PI * t) });
        }
      }
      out.push(out[0]);
      camino = out;
      caminoAcc = [0];
      for (let k = 1; k < out.length; k++) caminoAcc.push(caminoAcc[k - 1] + Math.hypot(out[k].fi - out[k - 1].fi, out[k].fj - out[k - 1].fj));
      caminoTotal = caminoAcc[caminoAcc.length - 1];
    };
    const FILA = 15, HUECO = 0.3, VEL_FILA = 0.24;          // casillas entre uno y otro; casillas por segundo (~21 px/s)
    const enCamino = (d: number) => {
      d = ((d % caminoTotal) + caminoTotal) % caminoTotal;
      let lo = 0, hi = caminoAcc.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (caminoAcc[m] <= d) lo = m; else hi = m; }
      const a = camino[lo], b = camino[hi], f = (d - caminoAcc[lo]) / ((caminoAcc[hi] - caminoAcc[lo]) || 1);
      return { fi: a.fi + (b.fi - a.fi) * f, fj: a.fj + (b.fj - a.fj) * f, di: b.fi - a.fi, dj: b.fj - a.fj };
    };

    // sin gastar nada mientras el mapa no se ve (otra pestaña, o fuera de la pantalla)
    let enPantalla = true;
    const io = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((es) => { enPantalla = es.some((x) => x.isIntersecting); }) : null;
    io?.observe(canvas);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (stop || document.hidden || !enPantalla) { last = now; return; }
      const dt = Math.min(0.1, (now - last) / 1000);
      if (now - last < 33) return;      // ~30 imágenes por segundo
      last = now;
      const t0Medida = performance.now();
      queueMicrotask(() => { const w = window as unknown as { __vidaMs?: number; __vidaN?: number }; w.__vidaMs = (w.__vidaMs ?? 0) + performance.now() - t0Medida; w.__vidaN = (w.__vidaN ?? 0) + 1; });
      const v = view.current;
      const dpr = window.devicePixelRatio || 1;
      const W = size.w, H = size.h;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.x * dpr, v.y * dpr);
      ctx.imageSmoothingEnabled = false;
      // lo que se ve, en píxeles del mapa (con margen)
      const x0 = -v.x / v.s - 300, y0 = -v.y / v.s - 300, x1 = (W - v.x) / v.s + 300, y1 = (H - v.y) / v.s + 300;
      const seVe = (x: number, y: number) => x > x0 && x < x1 && y > y0 && y < y1;
      const tapa = v.s >= 0.09;
      const zlNow = zlRef.current;

      if (S && !quieto) {
        for (const e of ents) {
          if (e.k === "veh") mueveVeh(e, dt);
          else if (e.k === "per") paseo(e, dt, (t) => PISABLE.has(t), 7);
          else if (e.k === "cab") mueveCab(e, dt);
          else if (e.k === "trac") mueveTrac(e, dt);
        }
      }

      // todo lo que va en el suelo, de atrás adelante
      type D = { d: number; y: number; f: () => void };
      const draws: D[] = [];
      if (zlNow >= 1) {
        for (const f of fijosRef.current) {
          if (!seVe(f.x, f.y)) continue;
          const a = ANIMS[f.src.replace(/^vida\//, "").replace(/_tira\.png$/, "").replace(/\.png$/, "")];
          const im = img(SP + f.src);
          if (!im) continue;
          // solo es tira si la imagen trae todos los fotogramas (un dibujo quieto con el mismo nombre no)
          const tira = a && im.naturalWidth >= a.frame_w * a.frames ? a : null;
          const fw = tira ? tira.frame_w : im.naturalWidth, fh = tira ? tira.frame_h : im.naturalHeight;
          const fr = tira && !quieto ? Math.floor(now / tira.ms_por_frame) % tira.frames : 0;
          // el dibujo se apoya en la casilla: el borde de abajo, en el de la baldosa. Los dibujos anchos (AlVelAl 8000,
          // 240 px) van a ×1,5 para caber en sus 4 casillas sin deformar los píxeles, y centrados
          const sc0 = f.sc ?? 1;
          const sc = sc0 === 2 && fw > 200 ? 1.5 : sc0;
          const mx = sc0 === 2 ? f.x + 160 - (fw * sc) / 2 : f.x, my = f.y - fh * sc;
          // los hitos del territorio ya van pintados en el mapa. Las baldosas nunca cambian al filtrar (Miguel, 14-12):
          // solo los carteles aparecen o desaparecen
          if (f.horneado) continue;
          // las tiras (hitos especiales de 2 × 2, AlVelAl 8000…) con una sola máscara por dibujo, como las baldosas animadas
          if (tira && tapa) draws.push({ d: f.d, y: f.y, f: () => pintaBaldosa(ctx, `f${f.key}`, im, fr, fw, fh, mx, my, f.d, sc) });
          else draws.push({ d: f.d, y: f.y, f: () => pintaFijo(f.key, im, fr, fw, fh, mx, my, f.d, tapa, sc) });
        }
      }
      // Las baldosas animadas van en su propio lienzo, debajo, y solo se repinta cuando cambia algún fotograma o la vista
      const bdraws: D[] = [];
      let firma = `${v.s},${v.x},${v.y},${W},${H}|`;
      // baldosas animadas: solo las que se ven y de bastante cerca; cada una dentro de su casilla
      if (v.s >= MIN_S_BALDOSAS) {
        for (const [k, mx, my, d] of COL.animadas) {
          if (!seVe(mx, my) || !enTemporada(k)) continue;
          const a = ANIM_TILES[k];
          const im = img(`${SP}animadas/${k}_tira.png`);
          if (!a || !im) continue;
          const fr = fotogramaCasilla(now, a.ms_por_frame * LENTO_ANIMADAS, a.frames, mx, my, quieto);
          firma += `${k}${mx},${my}:${fr};`; bdraws.push({ d, y: my + a.frame_h, f: () => pintaBaldosa(bctx, `a${mx}_${my}`, im, fr, a.frame_w, a.frame_h, mx, my, d) });
        }
      }
      // de cerca, la gente que pasea por los pueblos: solo el trozo que cambia, encima del pueblo ya pintado (a ×2)
      if (zlNow >= 2 && v.s >= MIN_S_BALDOSAS) for (const [art, sx, sy, d] of COL.pueblos ?? []) {
        const pa = PUEBLOS_ANIM[art];
        if (!pa) continue;
        const mx = sx + pa.x * 2, my = sy + pa.y * 2;
        if (!(mx + pa.w * 2 > x0 && mx < x1 && my + pa.h * 2 > y0 && my < y1)) continue;
        const im = img(`/art/mapa/pueblos_animados/${art}_tira.png`);      // se carga al verlo de cerca
        if (!im) continue;
        const fr = fotogramaCasilla(now, pa.ms_por_frame, pa.frames, sx, sy, quieto);
        firma += `${art}${sx}:${fr};`; bdraws.push({ d, y: my + pa.h * 2, f: () => pintaBaldosa(bctx, `p${art}${sx}`, im, fr, pa.w, pa.h, mx, my, d, 2) });
      }
      // molinos eólicos (Miguel, 16-12): desde el zoom intermedio, cada uno con su desfase para que no giren a la vez.
      // Van con el resto de baldosas, por profundidad: lo que tienen delante los tapa y ellos tapan lo de detrás.
      if (zlNow >= 1) for (const [k, mx, my, d, des] of COL.molinos ?? []) {
        const a = MOL.sprites[k];
        if (!a || !seVe(mx, my + a.frame_h)) continue;
        const im = img(SP + a.archivo);
        if (!im) continue;
        const fr = quieto ? des % a.frames : (Math.floor(now / a.ms_por_frame) + des) % a.frames;
        firma += `m${mx}:${fr};`; bdraws.push({ d, y: my + a.frame_h, f: () => pintaBaldosa(bctx, `m${mx}_${my}`, im, fr, a.frame_w, a.frame_h, mx, my, d) });
      }
      {
        if (zlNow >= 2) for (const c of celdasRef.current ?? []) {
          if (!seVe(c.mx, c.my)) continue;
          const a = ANIM_TILES[c.k], im = img(`${SP}animadas/${c.k}_tira.png`);
          if (!a || !im) continue;
          const fr = fotogramaCasilla(now, a.ms_por_frame * LENTO_ANIMADAS, a.frames, c.mx, c.my, quieto);
          firma += `${c.key}:${fr};`; bdraws.push({ d: c.d, y: c.my + a.frame_h, f: () => {
            pintaBaldosa(bctx, `c${c.mx}_${c.my}_${c.k}`, im, fr, a.frame_w, a.frame_h, c.mx, c.my, c.d);
          } });
        }
      }
      if (firma !== ultimaFirma) {
        ultimaFirma = firma;
        (window as unknown as { __repintes?: number }).__repintes = ((window as unknown as { __repintes?: number }).__repintes ?? 0) + 1;
        const bc = cvB.current!;
        if (bc.width !== canvas.width || bc.height !== canvas.height) { bc.width = canvas.width; bc.height = canvas.height; }
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.clearRect(0, 0, bc.width, bc.height);
        bctx.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.x * dpr, v.y * dpr);
        bctx.imageSmoothingEnabled = false;
        bdraws.sort((a, b) => a.d - b.d || a.y - b.y);
        for (const d of bdraws) d.f();
      }
      if (v.s >= MIN_S_VIDA && !quieto) {
        if (S) {
          for (const e of ents) {
            if (!seVe(e.x, e.y)) continue;
            if (e.k === "veh" && e.coche) {
              const key = `${e.coche}_${DIR_BIT[e.axis] ?? "SE"}`;
              const a = COCHES_SP[key], im = img(`${SP}coches/${key}_tira.png`);
              if (!a || !im) continue;
              const fr = Math.floor((now + e.ph * 1000) / a.ms_por_frame) % a.frames;
              const w = a.frame_w * ESC, h = a.frame_h * ESC;
              // ancla: el centro de la base del dibujo
              const mx = Math.round(e.x - w / 2), my = Math.round(e.y - h + 4);
              draws.push({ d: e.d, y: e.y, f: () => pintaTapado(ctx, im, fr * a.frame_w, 0, a.frame_w, a.frame_h, mx, my, ESC, e.d, tapa) });
              continue;
            }
            const comiendo = e.k === "cab" && e.fase > 0;
            const src = vista(comiendo ? "animados/cabra_montes_pastando" : e.src, e.left, e.up);
            const a = ANIMS[src];
            const im = img(tira(src));
            if (!a || !im) continue;
            const moving = e.k === "veh" || e.k === "trac" || e.k === "quieto" || (e.wait <= 0);
            const fr = comiendo ? [0, 0, 1, 2, 1, 0][e.fase] : moving ? Math.floor((now + e.ph * 1000) / a.ms_por_frame) % a.frames : 0;
            if (e.k !== "veh") { const c = casillaDe(S, e.x, e.y); e.d = prof(c.i, c.j) + 2; }
            const w = a.frame_w * e.sc, h = a.frame_h * e.sc;
            const mx = Math.round(e.x - w / 2), my = Math.round(e.y - h + 2);
            draws.push({ d: e.d, y: e.y, f: () => pintaTapado(ctx, im, fr * a.frame_w, 0, a.frame_w, a.frame_h, mx, my, e.sc, e.d, true) });
          }
          // la ruta del Estraperlo
          for (const { r, acc, total } of rutasPx) {
            if (r.id === "estraperlo" && camino.length) continue;
            const dist = ((now / 1000) * r.speed) % (2 * total);
            const back = dist > total, dd = back ? 2 * total - dist : dist;
            let k = 1;
            while (k < acc.length - 1 && acc[k] < dd) k++;
            const [ax, ay] = r.pts[k - 1], [bx, by] = r.pts[k];
            const f = Math.min(1, Math.max(0, (dd - acc[k - 1]) / ((acc[k] - acc[k - 1]) || 1)));
            const x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
            if (!seVe(x, y)) continue;
            const left = back ? bx > ax : bx < ax, up = back ? by > ay : by < ay;
            const src = vista(r.sprite.replace(/^vida\//, "").replace(/_tira\.png$/, ""), left, up);
            const a = ANIMS[src], im = img(tira(src));
            if (!a || !im) continue;
            const c = casillaDe(S, x, y), d = prof(c.i, c.j) + 2;
            const fr = Math.floor(now / a.ms_por_frame) % a.frames;
            const w = a.frame_w * ESC, h = a.frame_h * ESC;
            draws.push({ d, y, f: () => pintaTapado(ctx, im, fr * a.frame_w, 0, a.frame_w, a.frame_h, Math.round(x - w / 2), Math.round(y - h + 2), ESC, d, true) });
          }
        }
      }
      // la fila del Estraperlo
      const icono = iconoRuta?.current;
      if (S && !camino.length) hazCamino();
      if (S && camino.length) {
        const cabeza = ((quieto ? 0 : now / 1000) * VEL_FILA) % caminoTotal;
        let lider: { x: number; y: number } | null = null;
        for (let k = 0; k < FILA; k++) {
          const p = enCamino(cabeza - k * HUECO);
          const i = Math.floor(p.fi), j = Math.floor(p.fj);
          if (!dentro(i, j)) continue;
          const lvT = S.lev[idx(i, j)];
          lvFila[k] = lvFila[k] === undefined ? lvT : lvFila[k] + (lvT - lvFila[k]) * Math.min(1, dt * 5);
          const c = cima(p.fi, p.fj, lvFila[k]);
          if (k === 0) lider = c;
          if (!(v.s >= MIN_S_VIDA) || !seVe(c.x, c.y)) continue;
          // hacia dónde va, en pantalla: x crece con i y baja con j; y crece con las dos
          const sx = (p.di - p.dj), sy = (p.di + p.dj);
          const src = vista(k % 3 === 1 ? "animados/pastor" : "animados/caminante", sx < 0, sy < 0);
          const a = ANIMS[src], im = img(tira(src));
          if (!a || !im) continue;
          const d = prof(i, j) + 2;
          const fr = quieto ? 0 : Math.floor((now + k * 137) / a.ms_por_frame) % a.frames;
          const w = a.frame_w * ESC, h = a.frame_h * ESC;
          const mx = Math.round(c.x - w / 2), my = Math.round(c.y - h + 2);
          draws.push({ d, y: c.y, f: () => pintaTapado(ctx, im, fr * a.frame_w, 0, a.frame_w, a.frame_h, mx, my, ESC, d, tapa) });
        }
        if (liderOut) liderOut.current = lider;
        const globo = globoRuta?.current;
        const pon = (el: HTMLElement) => {
          if (lider && zlNow >= 1) {
            el.style.display = "block";
            el.style.transform = `translate(${Math.round(v.x + lider.x * v.s)}px, ${Math.round(v.y + (lider.y - 70) * v.s)}px)`;
          } else el.style.display = "none";
        };
        if (icono) pon(icono);
        if (globo) pon(globo);
      } else if (icono) icono.style.display = "none";
      draws.sort((a, b) => a.d - b.d || a.y - b.y);
      for (const d of draws) d.f();

      // cielo: pájaros (de cerca) y nubes (de lejos), atados al terreno
      if (!quieto) {
        const tt = now / 1000;
        if (zlNow >= 1) {
          const a = ANIMS["cielo/bandada"], im = img(`${SP}vida/cielo/bandada_tira.png`);
          if (a && im) for (const b of bandadas) {
            if ((tt + b.x / 100) % 90 > 25) continue;      // de vez en cuando
            const x = ((b.x + b.dir * b.v * tt) % 80000 + 80000) % 80000, y = b.y - 600;
            if (!seVe(x, y)) continue;
            const fr = Math.floor(now / a.ms_por_frame) % a.frames;
            ctx.save(); ctx.translate(x, y); if (b.dir < 0) ctx.scale(-1, 1);
            ctx.drawImage(im, fr * a.frame_w, 0, a.frame_w, a.frame_h, -a.frame_w * 1.5, -a.frame_h * 1.5, a.frame_w * 3, a.frame_h * 3);
            ctx.restore();
          }
          const ab = ANIMS["cielo/buitre_planeando"], ib = img(`${SP}vida/cielo/buitre_planeando_tira.png`);
          if (ab && ib) for (const b of buitres) {
            if ((tt + b.on) % 120 > 60) continue;           // planea un rato y se va
            const w = tt * 0.12 + b.ph;
            const x = b.x + Math.cos(w) * b.r, y = b.y + Math.sin(w) * b.r * 0.5;
            if (!seVe(x, y)) continue;
            const fr = Math.floor(now / ab.ms_por_frame) % ab.frames;
            ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (Math.sin(w) < 0) ctx.scale(-1, 1);
            ctx.drawImage(ib, fr * ab.frame_w, 0, ab.frame_w, ab.frame_h, -ab.frame_w, -ab.frame_h, ab.frame_w * 2, ab.frame_h * 2);
            ctx.restore();
          }
        } else {
          for (const n of nubes) {
            const im = img(`${SP}vida/cielo/nube_${n.n}.png`), sh = img(`${SP}vida/cielo/nube_${n.n}_sombra.png`);
            if (!im) continue;
            const sc = 2600 / im.naturalWidth;
            const x = ((n.x + n.v * tt) % 84000 + 84000) % 84000 - 2000, y = n.y;
            if (!seVe(x, y) && !seVe(x + 2600, y)) continue;
            if (sh) { ctx.globalAlpha = 0.15; ctx.drawImage(sh, x + 700, y + 1200, sh.naturalWidth * sc, sh.naturalHeight * sc); }
            ctx.globalAlpha = 0.85; ctx.drawImage(im, x, y, im.naturalWidth * sc, im.naturalHeight * sc);
            ctx.globalAlpha = 1;
          }
        }
      }
    };

    cargarSuelo().then((s0) => { if (stop) return; S = s0; crea(); }).catch(() => {});
    raf = requestAnimationFrame(frame);
    return () => { stop = true; cancelAnimationFrame(raf); io?.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h]);

  return (
    <>
      <canvas ref={cvB} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={cv} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
    </>
  );
}

/** Baldosa animada de cada categoría de la leyenda (de cerca, el punto se ve en su casilla). */
export const LEYENDA_ANIMADA: Record<string, string> = {
  finca: "leyenda_finca_agricola", finca_ganadera: "leyenda_finca_agricola_ganadera", finca_apicola: "leyenda_finca_agricola_apicola",
  finca_turistica: "leyenda_finca_agricola_turistica", finca_educacion: "leyenda_finca_agricola_educacion",
  finca_bodega: "leyenda_finca_agricola_bodega", certificacion: "leyenda_certificacion_regenerativa",
  restauracion: "leyenda_restauracion_zona_natural", empresa: "leyenda_empresa_asociada",
};
export type Celda = { key: string; k: string; mx: number; my: number; d: number; cx: number; cy: number; dim?: boolean };
const LIBRE = new Set<number>([T.LLANO, T.CULTIVO, T.MONTE]);
/** Pone cada punto en su casilla; si ya está cogida (o es carretera, pueblo, agua…), en la libre más cercana. */
export function colocaCeldas<X extends { key: string; x: number; y: number; k: string }>(S: Suelo, list: X[]) {
  const usadas = new Set<number>();
  const out: (X & Celda)[] = [];
  for (const it of list) {
    const a = ANIM_TILES[it.k];
    if (!a) continue;
    const c = casillaDe(S, it.x, it.y);
    let best: { i: number; j: number } | null = null;
    for (let r = 0; r <= 6 && !best; r++) {
      let bd = 1e9;
      for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = c.i + di, j = c.j + dj;
        if (!dentro(i, j) || usadas.has(idx(i, j)) || !LIBRE.has(S.typ[idx(i, j)])) continue;
        const dd = di * di + dj * dj;
        if (dd < bd) { bd = dd; best = { i, j }; }
      }
    }
    if (!best) continue;
    usadas.add(idx(best.i, best.j));
    const top = cima(best.i, best.j, S.lev[idx(best.i, best.j)]);
    // la baldosa va pegada al borde de abajo del fotograma, como una baldosa quieta (160 × 104 a ×2)
    out.push({ ...it, mx: top.x - 80, my: top.y + 104 - a.frame_h, d: prof(best.i, best.j), cx: top.x, cy: top.y + 40 });
  }
  return out;
}

/** Coloca los dibujos con forma de baldosa en una casilla llana y libre (fuera de pueblos y carreteras). */
export function colocaFijos<X extends { key: string; x: number; y: number; src: string; dim?: boolean; bloque?: [number, number, number] }>(S: Suelo, list: X[]) {
  const ocupadas = new Set<number>();
  const out: (X & { fx: number; fy: number; d: number; cx: number; cy: number; sc: number })[] = [];
  for (const it of list) {
    const c = casillaDe(S, it.x, it.y);
    // los hitos del territorio ya traen su sitio del mapa (2 × 2 casillas despejadas); el resto lo busca aquí
    const fijo = it.bloque;
    const best = fijo ? { i: fijo[0], j: fijo[1] } : (dentro(c.i, c.j) && bloqueLibre(S, c.i, c.j, ocupadas)) || null;
    if (!best) continue;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) ocupadas.add(idx(best.i + a, best.j + b));
    const top = cima(best.i, best.j, fijo ? fijo[2] : S.lev[idx(best.i, best.j)]);
    // dibujo a ×2 sobre las 4 casillas: 320 de ancho; su borde de abajo, un escalón por encima del de las casillas,
    // como si estuviera sobre un pedestal
    out.push({ ...it, fx: top.x - 160, fy: top.y + 184, d: prof(best.i + 1, best.j + 1), cx: top.x, cy: top.y + 80, sc: 2 });
  }
  return out;
}
