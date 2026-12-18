"use client";
import { useEffect, useRef } from "react";
import { ANIMS, SP } from "./sprites";
import ANIMADAS from "../../../public/art/mapa/sprites/animadas/animadas.json";
import COLOCADOS from "@data/mapa/colocados.json";
import COCHES from "../../../public/art/mapa/sprites/coches/coches.json";
import CAMIONES_J from "../../../public/art/mapa/sprites/camiones/camiones.json";
import ANIMADOS from "@data/mapa/animados.json";
import TECNICOS from "../../../public/art/mapa/sprites/tecnicos/tecnicos.json";
import TREN_J from "../../../public/art/mapa/sprites/tren/tren.json";
import {
  T, NI, NJ, cargarSuelo, casillaDe, bloqueLibre, centro, cima, dentro, idx, prof, profundidadEn, type Suelo,
} from "@/lib/mapa/suelo";
import { conV } from "@/lib/mapa/projection";

/**
 * La vida del mapa, pintada en un lienzo encima del terreno:
 * - coches por la red de carreteras del plano (más por la autovía, muy pocos por los caminos; salen del territorio
 *   por una salida y vuelven a entrar por otra),
 * - lo que se mueve de lo que ya va horneado en el mapa (baldosas animadas, pueblos con gente, molinos, dibujos de
 *   proyectos): solo el trozo que cambia, ya tapado por lo que tiene delante (data/mapa/animados.json), en el lienzo
 *   de abajo, y solo donde cambia algo,
 * - la fila de la ruta del Estraperlo,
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
  /** turismo, todoterreno, furgoneta o camion; oculto: cruzando un pueblo o esperando para entrar por el borde */
  modelo?: string; oculto?: boolean;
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
// camiones (v4): caja, cisterna, ganado y volquete, con dos colores de cabina cada uno
type CamionSp = CocheSp & { archivo: string; color_cabina: string };
const CAM_SP = (CAMIONES_J as unknown as { camiones: Record<string, CamionSp> }).camiones;
const CAMIONES = [...new Set(Object.keys(CAM_SP).map((k) => k.replace(/_(SE|SO|NO|NE)$/, "")))];
/** El dibujo de un vehículo del tráfico en una dirección: sus medidas y su tira. */
const dibujoVeh = (coche: string, dir: string): { a: CocheSp; src: string } | null => {
  const k = `${coche}_${dir}`;
  if (COCHES_SP[k]) return { a: COCHES_SP[k], src: `coches/${k}_tira.png` };
  if (CAM_SP[k]) return { a: CAM_SP[k], src: CAM_SP[k].archivo };
  return null;
};
/** Dirección del dibujo según el lado por el que sale: SE = i+, SO = j+, NO = i−, NE = j−. */
const DIR_BIT: Record<number, string> = { 1: "NO", 2: "SE", 4: "NE", 8: "SO" };
/** Por cada clase de vía: casillas de vía por coche (la jerarquía se tiene que notar), velocidad relativa,
 *  parte de todoterrenos y lo que se aparta del centro hacia su carril derecho (píxeles del mapa; 0 = centrado).
 *  Miguel (18-12): había muy pocos (unos 60 en todo el mapa); ahora unos 2,5 veces más, sin saturar. */
const TRAFICO: Record<number, { casillas: number; vel: number; todoterreno: number; carril: number }> = {
  [T.AUTOVIA]: { casillas: 12, vel: 1.25, todoterreno: 0.12, carril: 13 },
  [T.CARRETERA]: { casillas: 45, vel: 1, todoterreno: 0.3, carril: 8 },
  [T.LOCAL]: { casillas: 160, vel: 0.55, todoterreno: 0.85, carril: 0 },
};
/** En un cruce o rotonda, probabilidad de seguir por la misma clase de vía. */
const SEGUIR_CLASE = 0.8;
/** En móvil (pantalla táctil o pocos núcleos), menos coches en la misma proporción. */
const FACTOR_MOVIL = 0.6;
/** Lo animado horneado (scripts/art/mapa_animados.py): [atlas, sx, sy, w, h, fotogramas, columnas, ms, mapX, mapY,
 *  desfase, meses, zmin×1000, orden]. Cada entrada es un solo drawImage a ×2. */
const AN = ANIMADOS as unknown as { atlas: string[]; e: number[][] };
const CUBO = 4096;
const CUBOS = (() => {
  const m = new Map<number, number[]>();
  AN.e.forEach((e, n) => {
    const [, , , w, h, , , , x, y] = e;
    for (let cx = Math.floor(x / CUBO); cx <= Math.floor((x + w * 2) / CUBO); cx++)
      for (let cy = Math.floor(y / CUBO); cy <= Math.floor((y + h * 2) / CUBO); cy++) {
        const k = cx * 1000 + cy;
        if (!m.has(k)) m.set(k, []);
        m.get(k)!.push(n);
      }
  });
  return m;
})();
/** Las baldosas animadas cambian como mucho unas 12 veces por segundo; el resto de la vida, a 30. */
const MS_ANIMADOS = 83;
const TEC_SP = (TECNICOS as unknown as { vehiculos: Record<string, { frame_w: number; frame_h: number; frames: number; ms_por_frame: number }> }).vehiculos;
/** Los técnicos van por carreteras y caminos (nunca por la autovía), a esta velocidad (casillas por segundo). */
const TEC_VIAS = new Set<number>([T.CARRETERA, T.LOCAL, T.ROTONDA, T.CAMINO]);
const TEC_VEL = 1.3;
const MEDIR = typeof window !== "undefined" && window.location.search.includes("pruebas");
const ANIM_TILES = ANIMADAS as Record<string, { frame_w: number; frame_h: number; frames: number; ms_por_frame: number }>;
/** Las líneas de tren y vías verdes, como las dejó mapa_voxel.py: casillas en orden y estaciones. */
type LineaTren = { nombre: string; clase: string; celdas: [number, number][]; estaciones: [number, number, string, number, number, number][] };
const LINEAS = ((COLOCADOS as unknown as { tren?: Record<string, LineaTren> }).tren ?? {});
const TREN_SP = (TREN_J as unknown as { tren: Record<string, CocheSp> }).tren;
/** Paradas del tren (segundos), por estación: Guadix más larga. */
const PARADA_TREN = (nombre: string) => (nombre.includes("Guadix") ? 6 : 3);
const VEL_TREN = 1.1;          // casillas por segundo, como un coche por la autovía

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
/** Pinta un fotograma en (mx, my) del mapa; los trozos de 2×2 cuyo píxel del mapa está delante (más profundidad) se borran
 *  (solo dentro del rectángulo del dibujo).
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
  const ox = ((-Math.floor(mx)) % 2 + 2) % 2, oy = ((-Math.floor(my)) % 2 + 2) % 2;
  for (let by = oy - 2; by < dh; by += 2) {
    for (let bx = ox - 2; bx < dw; bx += 2) {
      const z = profundidadEn(mx + bx + 1, my + by + 1);
      if (z < 0) { ok = false; continue; }
      if (z > d0) g.clearRect(bx, by, 2, 2);
    }
  }
  dst.drawImage(scratch, 0, 0, dw, dh, mx, my, dw, dh);
  return ok;
}

export type TecnicoVida = {
  id: string;
  /** Su vehículo (public/art/mapa/sprites/tecnicos/<veh>_<dirección>_tira.png). */
  veh: string;
  /** Sitios a los que va (píxeles del mapa): de uno a otro, parándose un poco en cada uno. */
  destinos: [number, number][];
  /** Su icono (lo mueve Vida encima del vehículo) y dónde va ahora (para que la cámara lo siga). */
  icono: { current: HTMLElement | null };
  pos: { current: { x: number; y: number } | null };
};

export function Vida({ view, size, fijos, rutas, zl, estraperlo, iconoRuta, globoRuta, lider: liderOut, celdas, tecnicos }: {
  /** Los técnicos de AlVelAl, cada uno en su vehículo (Miguel, 16-12). */
  tecnicos?: TecnicoVida[];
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
  const tecRef = useRef(tecnicos);
  tecRef.current = tecnicos;
  const estrRef = useRef(estraperlo);
  estrRef.current = estraperlo;

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    let S: Suelo | null = null;
    const ents: Ent[] = [];
    /** Por cada pueblo (bloque de casillas T.PUEBLO), sus bocas: casilla de vía que lo toca y el lado hacia el pueblo. */
    const bocasPueblo = new Map<number, [number, number, number][]>();
    let grupo = new Int32Array(0);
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
    // Miguel (16-12, v4): los camiones solo por autovía, carretera y rotondas; los todoterrenos se meten por
    // carreteras locales y caminos la mitad de las veces que pueden; turismos y furgonetas, una de cada diez.
    const PRINCIPAL = new Set<number>([T.AUTOVIA, T.CARRETERA, T.ROTONDA]);
    const puedeIr = (e: Ent, t: number) => PRINCIPAL.has(t) || (e.modelo !== "camion" && (t === T.LOCAL || (t === T.CAMINO && e.modelo === "todoterreno")));
    const elige = (e: Ent) => {
      const b = bitsDe(e.i, e.j);
      const main: number[] = [], menor: number[] = [], misma: number[] = [];
      let alPueblo = 0;
      for (const bit of [1, 2, 4, 8]) {
        if (!(b & bit) || bit === e.from) continue;
        const [di, dj] = STEP[bit];
        const ni = e.i + di, nj = e.j + dj;
        const tn = dentro(ni, nj) ? S!.typ[idx(ni, nj)] : T.FUERA;
        if (tn === T.PUEBLO || tn === T.FUERA) { alPueblo = bit; continue; }
        if (!puedeIr(e, tn)) continue;
        (PRINCIPAL.has(tn) ? main : menor).push(bit);
        if (tn === e.cls) misma.push(bit);
      }
      const pMenor = e.modelo === "todoterreno" ? 0.5 : 0.1;
      let opts = main.length && menor.length ? (R() < pMenor ? menor : main) : main.length ? main : menor;
      if (alPueblo && (!opts.length || R() < 0.5)) opts = [alPueblo];        // la vía sigue hasta el pueblo o el borde
      const suyas = opts.filter((x) => misma.includes(x));
      const de = suyas.length && suyas.length < opts.length && R() < SEGUIR_CLASE ? suyas : opts;
      if (de.length) { e.to = de[Math.floor(R() * de.length)]; return; }
      // callejón sin salida (o vía por la que no puede seguir): media vuelta, con una pausa corta
      e.to = e.from || 1; e.wait = 0.8 + R() * 1.2;
    };
    /** Entra por el borde del territorio, por una salida de su clase de vía si la hay. */
    const naceBorde = (e: Ent, noEsta?: [number, number]) => {
      const ok = salidas.filter(([i, j]) => puedeIr(e, S!.typ[idx(i, j)]) && (!noEsta || i !== noEsta[0] || j !== noEsta[1]));
      const suyas = ok.filter(([i, j]) => S!.typ[idx(i, j)] === e.cls);
      const de = suyas.length ? suyas : ok.length ? ok : salidas;
      if (!de.length) return;
      const [i, j, bit] = de[Math.floor(R() * de.length)];
      e.i = i; e.j = j; e.from = bit; e.t = 0; e.oculto = false;
      elige(e);
    };
    /** Cruza el pueblo: sale por otra de sus carreteras (mejor de su clase); si no tiene otra, vuelve por donde vino. */
    const cruzaPueblo = (e: Ent, g: number) => {
      const bocas = (bocasPueblo.get(g) ?? []).filter(([i, j]) => (i !== e.i || j !== e.j) && puedeIr(e, S!.typ[idx(i, j)]));
      let b: [number, number, number] | undefined;
      if (bocas.length) {
        const peso = bocas.map(([i, j]) => (S!.typ[idx(i, j)] === e.cls ? 3 : 1));
        let r = R() * peso.reduce((x, y) => x + y, 0);
        b = bocas.find((_, n) => (r -= peso[n]) < 0) ?? bocas[0];
      }
      if (b) { e.i = b[0]; e.j = b[1]; e.from = b[2]; } else { e.from = e.to; }
      e.t = 0; elige(e);
    };
    const crea = () => {
      const s0 = S!;
      const roadTiles: number[] = [];
      const pisables: number[] = [];
      const campo: number[] = [];
      const cercaPueblo = new Uint8Array(NI * NJ);
      for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
        const k = idx(i, j), t = s0.typ[k];
        if (t === T.PUEBLO) {
          for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) if (dentro(i + a, j + b)) cercaPueblo[idx(i + a, j + b)] = 1;
        }
      }
      // los pueblos (y cortijos, naves…): bloques de casillas T.PUEBLO juntas
      grupo = new Int32Array(NI * NJ).fill(-1);
      let ng = 0;
      for (let k0 = 0; k0 < NI * NJ; k0++) {
        if (s0.typ[k0] !== T.PUEBLO || grupo[k0] >= 0) continue;
        const pila = [k0]; grupo[k0] = ng;
        while (pila.length) {
          const k = pila.pop()!, i = Math.floor(k / NJ), j = k % NJ;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (!dentro(i + di, j + dj)) continue;
            const n = idx(i + di, j + dj);
            if (s0.typ[n] === T.PUEBLO && grupo[n] < 0) { grupo[n] = ng; pila.push(n); }
          }
        }
        ng++;
      }
      const bocas: [number, number, number][] = [];
      for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
        const k = idx(i, j), t = s0.typ[k];
        if (ROAD.has(t) || t === T.CAMINO) {
          roadTiles.push(k);
          const b = bitsDe(i, j);
          for (const bit of [1, 2, 4, 8]) {
            if (!(b & bit)) continue;
            const [di, dj] = STEP[bit];
            const ni = i + di, nj = j + dj;
            if (!dentro(ni, nj) || s0.typ[idx(ni, nj)] === T.FUERA) bocas.push([i, j, bit]);
            else if (s0.typ[idx(ni, nj)] === T.PUEBLO) {
              const g = grupo[idx(ni, nj)];
              if (!bocasPueblo.has(g)) bocasPueblo.set(g, []);
              bocasPueblo.get(g)!.push([i, j, bit]);
            }
          }
        }
        if (PISABLE.has(t) && cercaPueblo[k]) pisables.push(k);
        if ((t === T.CULTIVO || t === T.LLANO) && !cercaPueblo[k]) campo.push(k);
      }
      // las salidas del territorio, que miran hacia dentro (por ahí se entra)
      salidas = bocas.filter(([i, j]) => ROAD.has(s0.typ[idx(i, j)]));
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
          // Miguel (16-12, v4): la mitad turismos, 15 % todoterrenos, 10 % furgonetas y 25 % camiones (en la
          // autovía, algo más de camiones; por las carreteras locales, ninguno)
          const mezcla = cls === T.AUTOVIA ? [0.45, 0.1, 0.1, 0.35] : cls === T.LOCAL ? [0.45, 0.45, 0.1, 0] : [0.5, 0.15, 0.1, 0.25];
          let r = R(), m = 0;
          while (m < 3 && (r -= mezcla[m]) >= 0) m++;
          const modelo = ["turismo", "todoterreno", "furgoneta", "camion"][m];
          const ops = modelo === "camion" ? CAMIONES : MODELOS.filter((x) => x.startsWith(modelo));
          const e = base("veh", ""); e.cls = cls; e.modelo = modelo; e.coche = pick(ops.length ? ops : MODELOS);
          e.speed = tr.vel * (0.9 + R() * 0.2) * (modelo === "camion" ? 0.8 : 1);
          const k = pick(suyas);
          e.i = Math.floor(k / NJ); e.j = k % NJ;
          const b = bitsDe(e.i, e.j);
          const bs = [1, 2, 4, 8].filter((x) => b & x);
          e.from = bs.length ? pick(bs) : 1; e.t = R(); elige(e); e.wait = 0;
          ents.push(e);
        }
      }
    };

    // --- movimiento
    const mueveVeh = (e: Ent, dt: number) => {
      if (e.wait > 0) {
        e.wait -= dt;
        if (e.wait > 0) return;
        if (e.oculto && e.to === 0) naceBorde(e, e.home);     // le toca volver a entrar por el borde
        else e.oculto = false;
      }
      const t = S!.typ[idx(e.i, e.j)];
      const v = (VEL[t] ?? 20) * e.speed;
      e.t += (v * dt) / 180;
      while (e.t >= 1) {
        e.t -= 1;
        const [di, dj] = STEP[e.to];
        const ni = e.i + di, nj = e.j + dj;
        const tn = dentro(ni, nj) ? S!.typ[idx(ni, nj)] : T.FUERA;
        if (tn === T.FUERA) {
          // sale del territorio: al rato vuelve a entrar por otra salida
          e.oculto = true; e.wait = 1 + R() * 5; e.to = 0; e.t = 0; e.home = [e.i, e.j]; return;
        }
        if (tn === T.PUEBLO) {
          // entra en el pueblo, lo cruza (1–4 s) y sale por otra de sus carreteras
          cruzaPueblo(e, grupo[idx(ni, nj)]);
          e.oculto = true; e.wait = 1 + R() * 3; return;
        }
        // no puede seguir por ahí (camino, vía local para un camión…): vuelve a la casilla y coge otra salida
        if (!esVia(ni, nj) || !puedeIr(e, tn)) { e.from = e.to; e.t = 0; elige(e); if (!e.wait) e.wait = 0.5; break; }
        e.i = ni; e.j = nj; e.from = OPP[e.to];
        elige(e);
        if (e.wait > 0) { e.t = 0.5; break; }        // media vuelta en el centro de la casilla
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

    // --- lo animado horneado: en el lienzo de abajo, un drawImage por elemento, y solo se repinta donde cambia algo
    const bctxA = cvB.current!.getContext("2d")!;
    let vistaA = "", ultimoA = -1e9;
    const pintadoA = new Map<number, number>();
    const atlasA = (n: number) => img(conV(`/art/mapa/animados/${AN.atlas[n]}`));
    const pintaAnimados = (now: number, v: View, dpr: number) => {
      const bc = cvB.current;
      if (!bc) return;
      const firmaVista = `${v.s},${v.x},${v.y},${canvas.width},${canvas.height}`;
      const cambiaVista = firmaVista !== vistaA;
      if (!cambiaVista && now - ultimoA < MS_ANIMADOS) return;
      ultimoA = now;
      if (bc.width !== canvas.width || bc.height !== canvas.height) { bc.width = canvas.width; bc.height = canvas.height; }
      const g = bctxA;
      // con «menos movimiento» no se pinta nada encima: se ve lo horneado (el fotograma 0)
      if (quieto) { if (cambiaVista) { vistaA = firmaVista; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bc.width, bc.height); } return; }
      const W = bc.width / dpr, H = bc.height / dpr;
      const x0 = -v.x / v.s, y0 = -v.y / v.s, x1 = (W - v.x) / v.s, y1 = (H - v.y) / v.s;
      const mes = 1 << new Date().getMonth();
      const vis: number[] = [];
      const vistos = new Set<number>();
      for (let cx = Math.floor(x0 / CUBO); cx <= Math.floor(x1 / CUBO); cx++) for (let cy = Math.floor(y0 / CUBO); cy <= Math.floor(y1 / CUBO); cy++) {
        for (const n of CUBOS.get(cx * 1000 + cy) ?? []) {
          if (vistos.has(n)) continue;
          vistos.add(n);
          const e = AN.e[n];
          if (v.s * 1000 < e[12] || (e[11] && !(e[11] & mes))) continue;
          if (e[8] > x1 || e[9] > y1 || e[8] + e[3] * 2 < x0 || e[9] + e[4] * 2 < y0) continue;
          if (!atlasA(e[0])) continue;
          vis.push(n);
        }
      }
      vis.sort((a, b) => AN.e[a][13] - AN.e[b][13]);
      const fotograma = (e: number[]) => (Math.floor(now / e[7]) + e[10]) % e[5];
      const pinta = (n: number) => {
        const e = AN.e[n], fr = fotograma(e), im = atlasA(e[0])!;
        g.drawImage(im, e[1] + (fr % e[6]) * e[3], e[2] + Math.floor(fr / e[6]) * e[4], e[3], e[4], e[8], e[9], e[3] * 2, e[4] * 2);
        pintadoA.set(n, fr);
      };
      const ver = () => { g.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.x * dpr, v.y * dpr); g.imageSmoothingEnabled = false; };
      if (cambiaVista) {
        vistaA = firmaVista;
        pintadoA.clear();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, bc.width, bc.height);
        ver();
        for (const n of vis) pinta(n);
        if (MEDIR) (window as unknown as { __repintes?: number }).__repintes = ((window as unknown as { __repintes?: number }).__repintes ?? 0) + 1;
        return;
      }
      // solo lo que ha cambiado de fotograma: se borra su rectángulo (en píxeles de la pantalla, enteros) y se vuelve a
      // pintar todo lo que lo pisa, en su orden
      const sucios: number[][] = [];
      for (const n of vis) {
        const e = AN.e[n];
        if (pintadoA.get(n) === fotograma(e)) continue;
        const ax = Math.floor((v.x + e[8] * v.s) * dpr) - 1, ay = Math.floor((v.y + e[9] * v.s) * dpr) - 1;
        const bx = Math.ceil((v.x + (e[8] + e[3] * 2) * v.s) * dpr) + 1, by = Math.ceil((v.y + (e[9] + e[4] * 2) * v.s) * dpr) + 1;
        sucios.push([ax, ay, bx, by]);
      }
      if (!sucios.length) return;
      if (MEDIR) (window as unknown as { __repintes?: number }).__repintes = ((window as unknown as { __repintes?: number }).__repintes ?? 0) + sucios.length / Math.max(1, vis.length);
      for (const [ax, ay, bx, by] of sucios) {
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.beginPath(); g.rect(ax, ay, bx - ax, by - ay); g.clip();
        g.clearRect(ax, ay, bx - ax, by - ay);
        ver();
        const mx0 = (ax / dpr - v.x) / v.s, my0 = (ay / dpr - v.y) / v.s, mx1 = (bx / dpr - v.x) / v.s, my1 = (by / dpr - v.y) / v.s;
        for (const n of vis) {
          const e = AN.e[n];
          if (e[8] > mx1 || e[9] > my1 || e[8] + e[3] * 2 < mx0 || e[9] + e[4] * 2 < my0) continue;
          pinta(n);
        }
        g.restore();
      }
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
    // (Miguel, 16-12) gente variada: mayores con bastón, jóvenes con mochila, niños, pastores… (perfiles GENTE de v3)
    const FILA_GENTE = ["gente_pastora_panuelo", "gente_abuelo_boina_baston", "gente_joven_coleta_mochila", "gente_nina_coletas",
      "gente_hombre_barba_chaleco", "pastor", "gente_abuela_panuelo_cesta", "gente_chico_gorra_turista", "gente_nino_rizado",
      "gente_mujer_rizado_mochila", "gente_agricultor_paja_botijo", "gente_chica_largo_vestido", "gente_joven_rizado",
      "gente_abuela_rodete_bolso", "gente_nina_rubia_mochila"];
    const FILA = 15, HUECO = 0.3, VEL_FILA = 0.24;          // casillas entre uno y otro; casillas por segundo (~21 px/s)
    const enCamino = (d: number) => {
      d = ((d % caminoTotal) + caminoTotal) % caminoTotal;
      let lo = 0, hi = caminoAcc.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (caminoAcc[m] <= d) lo = m; else hi = m; }
      const a = camino[lo], b = camino[hi], f = (d - caminoAcc[lo]) / ((caminoAcc[hi] - caminoAcc[lo]) || 1);
      return { fi: a.fi + (b.fi - a.fi) * f, fj: a.fj + (b.fj - a.fj) * f, di: b.fi - a.fi, dj: b.fj - a.fj };
    };

    // --- los técnicos (Miguel, 16-12): cada uno va de un sitio a otro por carreteras y caminos (no por la autovía),
    // por el camino más corto, y se para unos segundos al llegar. No cuentan como tráfico.
    // Miguel (17-12): no van como los demás coches y nunca se quedan atascados en un pueblo: rodean los pueblos siempre
    // que pueden; si no hay más remedio que cruzarlo, lo cruzan deprisa y sin pararse; nunca se paran dentro de uno;
    // y si no encuentran camino o llevan rato sin avanzar, aparecen en otro de sus sitios.
    type Tec = { t: TecnicoVida; ruta: number[]; k: number; f: number; espera: number; dir: string; x: number; y: number; lv: number; c: number;
      fallos: number; quieto: number; px: number; py: number };
    let tecs: Tec[] = [];
    const prev = new Int32Array(NI * NJ).fill(-1);
    const esTecVia = (k: number) => TEC_VIAS.has(S!.typ[k]) && (!red || red[k] === 1);
    // Miguel (18-12): que puedan ir por todo el mapa. La red de vías está hecha de trozos (y algún tramo suelto sin
    // salida), así que se busca el trozo grande por el que se puede ir y volver de cualquier casilla a cualquier otra,
    // y los técnicos solo aparecen y van a casillas de ese trozo: siempre hay camino y nunca se quedan encerrados.
    let red: Uint8Array | null = null;
    let redVias: number[] = [];     // casillas de carretera, autovía o camino del trozo grande (no de pueblo)
    const calculaRed = () => {
      const N = NI * NJ, todas: number[] = [];
      for (let k = 0; k < N; k++) { const t = S!.typ[k]; if (ROAD.has(t) || t === T.CAMINO) todas.push(k); }
      if (!todas.length) return;
      const alcance = (sem: number, atras: boolean) => {
        const v = new Uint8Array(N), pila = [sem]; v[sem] = 1;
        while (pila.length) {
          const k = pila.pop()!;
          for (const bit of [1, 2, 4, 8]) {
            let n: number;
            if (!atras) n = paso(k, bit);
            else {       // hacia atrás: casillas desde las que se pasa a k
              const i = Math.floor(k / NJ), j = k % NJ, [di, dj] = STEP[bit];
              n = dentro(i + di, j + dj) ? idx(i + di, j + dj) : -1;
              if (n >= 0 && paso(n, OPP[bit]) !== k) n = -1;
            }
            if (n >= 0 && !v[n]) { v[n] = 1; pila.push(n); }
          }
        }
        return v;
      };
      let mejor: Uint8Array | null = null, nMejor = 0;
      for (let n = 0; n < 6; n++) {
        const sem = todas[Math.floor(R() * todas.length)];
        if (mejor && mejor[sem]) continue;
        const f = alcance(sem, false), b = alcance(sem, true), m = new Uint8Array(N);
        let c = 0;
        for (let k = 0; k < N; k++) if (f[k] && b[k]) { m[k] = 1; c++; }
        if (c > nMejor) { mejor = m; nMejor = c; }
      }
      red = mejor;
      redVias = todas.filter((k) => red![k] === 1);
    };
    /** Una casilla al azar del trozo grande, lejos de los pueblos (y, si se pide, lejos de (x, y)). */
    const casillaAlAzar = (lejosDe?: { x: number; y: number }) => {
      for (let n = 0; n < 200 && redVias.length; n++) {
        const k = redVias[Math.floor(R() * redVias.length)];
        if (cercaPueblo(k)) continue;
        if (lejosDe) { const p = centro(S!, Math.floor(k / NJ), k % NJ); if (Math.hypot(p.x - lejosDe.x, p.y - lejosDe.y) < 3000) continue; }
        return k;
      }
      return redVias.length ? redVias[Math.floor(R() * redVias.length)] : -1;
    };
    /** Sus sitios, al día (los puntos del mapa pueden llegar después de que arranque). */
    const destinosDe = (e: Tec) => (tecRef.current ?? []).find((t) => t.id === e.t.id)?.destinos ?? e.t.destinos;
    /** ¿Hay alguna casilla de pueblo a menos de r casillas? (los pueblos tapan la vía de al lado con su dibujo) */
    const cercaPueblo = (k: number, r = 3) => {
      const i0 = Math.floor(k / NJ), j0 = k % NJ;
      for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
        const i = i0 + di, j = j0 + dj;
        if (dentro(i, j) && S!.typ[idx(i, j)] === T.PUEBLO) return true;
      }
      return false;
    };
    // Miguel (17-12): la casilla a la que va (y donde se para) nunca está en un pueblo ni pegada a uno, para que
    // no parezca que se ha quedado atrapado dentro. Si no hay ninguna a menos de 40 casillas, la vía más cercana.
    const cercana = (x: number, y: number) => {
      const c = casillaDe(S!, x, y);
      let cual = -1;
      for (let r = 0; r < 40; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = c.i + di, j = c.j + dj;
        if (!dentro(i, j) || !esTecVia(idx(i, j))) continue;
        if (!cercaPueblo(idx(i, j))) return idx(i, j);
        if (cual < 0) cual = idx(i, j);
      }
      return cual;
    };
    // La red sin autovía está partida en trozos (los pueblos cortan las carreteras), así que se busca el camino
    // más barato pasando por dentro de los pueblos (el coche no se ve ahí) y con la autovía muy cara: solo se
    // coge si no hay otra forma de llegar.
    const coste = new Float64Array(NI * NJ).fill(Infinity);
    const costeCasilla = (t: number) => t === T.AUTOVIA ? 12 : t === T.CAMINO ? 1.2 : 1;
    /** La casilla a la que se puede pasar desde k hacia el lado bit (-1 si no se puede). */
    const paso = (k: number, bit: number) => {
      const i = Math.floor(k / NJ), j = k % NJ, [di, dj] = STEP[bit], ni = i + di, nj = j + dj;
      if (!dentro(ni, nj)) return -1;
      const enPueblo = S!.typ[k] === T.PUEBLO, bk = bitsDe(i, j), n = idx(ni, nj), tn = S!.typ[n];
      if (tn === T.PUEBLO) return enPueblo || (bk & bit) !== 0 ? n : -1;
      if (ROAD.has(tn) || tn === T.CAMINO) return enPueblo || (bk & bit) !== 0 || (bitsDe(ni, nj) & OPP[bit]) !== 0 ? n : -1;
      return -1;
    };
    const rutaTec = (a: number, b: number): number[] => {
      if (a < 0 || b < 0) return [];
      const vistos: number[] = [a]; coste[a] = 0; prev[a] = a;
      // montículo binario de [coste, casilla]
      const hc: number[] = [0], hk: number[] = [a];
      const sube = (n: number) => { while (n > 0) { const p = (n - 1) >> 1; if (hc[p] <= hc[n]) break; [hc[p], hc[n]] = [hc[n], hc[p]]; [hk[p], hk[n]] = [hk[n], hk[p]]; n = p; } };
      const saca = () => {
        const c = hc[0], k = hk[0], lc = hc.pop()!, lk = hk.pop()!;
        if (hc.length) {
          hc[0] = lc; hk[0] = lk; let n = 0;
          for (;;) { const l = 2 * n + 1, r = l + 1; let m = n;
            if (l < hc.length && hc[l] < hc[m]) m = l; if (r < hc.length && hc[r] < hc[m]) m = r;
            if (m === n) break; [hc[m], hc[n]] = [hc[n], hc[m]]; [hk[m], hk[n]] = [hk[n], hk[m]]; n = m; }
        }
        return [c, k];
      };
      let ok = false;
      while (hc.length) {
        const [c, k] = saca();
        if (c > coste[k]) continue;
        if (k === b) { ok = true; break; }
        for (const bit of [1, 2, 4, 8]) {
          const n = paso(k, bit);
          if (n < 0) continue;
          const tn = S!.typ[n];
          const nc = c + (tn === T.PUEBLO ? 25 : costeCasilla(tn));
          if (nc >= coste[n]) continue;
          if (coste[n] === Infinity) vistos.push(n);
          coste[n] = nc; prev[n] = k; hc.push(nc); hk.push(n); sube(hc.length - 1);
        }
      }
      const out: number[] = [];
      if (ok) for (let k = b; ; k = prev[k]) { out.push(k); if (k === a) break; }
      for (const k of vistos) { prev[k] = -1; coste[k] = Infinity; }
      return out.reverse();
    };
    if (MEDIR) Object.assign(window, { __rutaTec: rutaTec, __cercana: cercana, __cercaPueblo: cercaPueblo, __tecObjs: () => tecs, __casillaDe: (x: number, y: number) => casillaDe(S!, x, y), __typ: (k: number) => S!.typ[k], __NJ: NJ });
    const nuevoViaje = (e: Tec) => {
      // de los sitios a los que puede ir, uno de los más cercanos (así no tarda diez minutos en cruzar el mapa)
      // y de vez en cuando (o si no tiene sitios), a cualquier punto de la red, para que recorra todo el mapa
      const ds = destinosDe(e);
      const cand = Array.from({ length: Math.min(8, ds.length) }, () => ds[Math.floor(R() * ds.length)])
        .map((d) => ({ d, k: Math.hypot(d[0] - e.x, d[1] - e.y) })).filter((o) => o.k > 1500).sort((p, q) => p.k - q.k);
      const metas = R() < 0.3 || !cand.length ? [casillaAlAzar(e)] : [];
      for (const { d } of cand) metas.push(cercana(d[0], d[1]));
      metas.push(casillaAlAzar(e));
      for (const m of metas) {
        const r = rutaTec(e.c, m);
        if (r.length > 3) { e.ruta = r; e.k = 0; e.f = 0; e.fallos = 0; e.quieto = 0; return; }
      }
      e.ruta = []; e.espera = 2;
      if (++e.fallos >= 2) saltaTec(e);
    };
    /** Lo pone en otro de sus sitios (cuando se ha quedado sin camino o atascado). */
    const saltaTec = (e: Tec) => {
      const c = casillaAlAzar();
      if (c < 0) return;
      const p = centro(S!, Math.floor(c / NJ), c % NJ);
      Object.assign(e, { c, x: p.x, y: p.y, lv: S!.lev[c], ruta: [], k: 0, f: 0, espera: 1 + R() * 2, fallos: 0, quieto: 0, px: p.x, py: p.y });
    };
    const creaTecs = () => {
      // Miguel (18-12): al cargar el mapa, cada uno aparece en un punto al azar de la red y arranca desde ahí
      calculaRed();
      tecs = (tecRef.current ?? []).map((t) => {
        const c = casillaAlAzar();
        const e: Tec = { t, ruta: [], k: 0, f: 0, espera: R() * 3, dir: "SE", x: 0, y: 0, lv: 0, c, fallos: 0, quieto: 0, px: 0, py: 0 };
        if (c >= 0) { const p = centro(S!, Math.floor(c / NJ), c % NJ); e.x = p.x; e.y = p.y; e.lv = S!.lev[c]; }
        return e;
      }).filter((e) => e.c >= 0);
    };
    // --- el tren (Miguel, 16-12, v4): uno cada 2–3 minutos, alternando el sentido, de borde a borde; se para en sus
    // estaciones (6 s en Guadix, 3 en las otras), frenando y arrancando suave. Cabeza y cola por el mismo trazado.
    type Tren = { s: number; sentido: 1 | -1; parada: number; hecha: Set<number>; v: number } | null;
    const FERRO = LINEAS["ferrocarril"];
    let tren: Tren = null, proximoTren = 8, sentidoTren: 1 | -1 = 1;
    /** Punto del trazado a una distancia s (en casillas desde la primera) y hacia dónde va. */
    const enLinea = (l: LineaTren, s: number, sentido: number) => {
      const n = l.celdas.length;
      const sc = Math.max(0, Math.min(n - 1, s));
      const k = Math.min(n - 2, Math.floor(sc)), f = sc - k;
      const [ai, aj] = l.celdas[k], [bi, bj] = l.celdas[k + 1];
      const pa = centro(S!, ai, aj), pb = centro(S!, bi, bj);
      let di = bi - ai, dj = bj - aj;
      if (sentido < 0) { di = -di; dj = -dj; }
      const dir = di > 0 ? "SE" : di < 0 ? "NO" : dj > 0 ? "SO" : "NE";
      const [ci, cj] = f < 0.5 ? [ai, aj] : [bi, bj];
      return { x: pa.x + (pb.x - pa.x) * f, y: pa.y + (pb.y - pa.y) * f, dir, i: ci, j: cj };
    };
    const mueveTren = (dt: number) => {
      if (!FERRO || FERRO.celdas.length < 3) return;
      const n = FERRO.celdas.length;
      if (!tren) {
        proximoTren -= dt;
        if (proximoTren > 0) return;
        tren = { s: sentidoTren > 0 ? -2 : n + 1, sentido: sentidoTren, parada: 0, hecha: new Set(), v: VEL_TREN };
        sentidoTren = sentidoTren > 0 ? -1 : 1;
        proximoTren = 120 + R() * 60;          // el siguiente, a los 2–3 minutos de este
        return;
      }
      if (tren.parada > 0) { tren.parada -= dt; tren.v = 0; return; }
      // la estación de delante que no ha hecho aún: frena al acercarse y arranca suave al salir
      let dist = Infinity, est = -1, dAtras = Infinity;
      for (const [, , , pos] of FERRO.estaciones) {
        const d = (pos - tren.s) * tren.sentido;
        if (d >= -0.01 && !tren.hecha.has(pos) && d < dist) { dist = d; est = pos; }
        if (d < 0) dAtras = Math.min(dAtras, -d);
      }
      const FRENA = 3, ARRANCA = 3;
      let v = VEL_TREN;
      if (dist < FRENA) v = Math.min(v, VEL_TREN * Math.max(0.08, Math.sqrt(dist / FRENA)));
      if (dAtras < ARRANCA) v = Math.min(v, VEL_TREN * Math.max(0.12, Math.sqrt(dAtras / ARRANCA)));
      tren.v = v;
      const paso = v * dt;
      if (est >= 0 && dist <= paso) {
        tren.s = est; tren.hecha.add(est);
        const nom = FERRO.estaciones.find((e) => e[3] === est)?.[2] ?? "";
        tren.parada = PARADA_TREN(nom);
        return;
      }
      tren.s += paso * tren.sentido;
      if (tren.s < -3 || tren.s > n + 2) tren = null;          // ha salido del territorio
    };
    // --- ciclistas y caminantes en las vías verdes: despacio, de punta a punta, en los dos sentidos; a veces se paran
    // un rato en una antigua estación
    type Paseante = { l: LineaTren; s: number; sentido: 1 | -1; v: number; para: number; quien: string; ph: number; hecha: number };
    const paseantes: Paseante[] = [];
    const GENTE_VV = ["gente_joven_coleta_mochila", "gente_hombre_barba_chaleco", "gente_mujer_rizado_mochila", "gente_chico_gorra_turista",
      "gente_abuelo_boina_baston", "gente_joven_rizado"];
    for (const [k, l] of Object.entries(LINEAS)) {
      if (l.clase !== "via_verde" || l.celdas.length < 4) continue;
      const nC = 2 + Math.floor(R() * 2), nA = 1 + Math.floor(R() * 2);
      for (let q = 0; q < nC + nA; q++) {
        const bici = q < nC;
        paseantes.push({ l, s: R() * (l.celdas.length - 1), sentido: R() < 0.5 ? 1 : -1, v: bici ? 0.45 + R() * 0.15 : 0.16 + R() * 0.05,
          para: 0, quien: bici ? "ciclista" : GENTE_VV[(q + k.length) % GENTE_VV.length], ph: R() * 10, hecha: -1 });
      }
    }
    const muevePaseante = (p: Paseante, dt: number) => {
      if (p.para > 0) { p.para -= dt; return; }
      const n = p.l.celdas.length;
      const s1 = p.s + p.v * dt * p.sentido;
      for (const [, , , pos] of p.l.estaciones) {
        if (pos !== p.hecha && (pos - p.s) * (pos - s1) <= 0) {
          p.hecha = pos;
          if (R() < 0.35) { p.s = pos; p.para = 3 + R() * 6; return; }
        }
      }
      p.s = s1;
      if (p.s <= 0) { p.s = 0; p.sentido = 1; p.para = 1 + R() * 3; }
      if (p.s >= n - 1) { p.s = n - 1; p.sentido = -1; p.para = 1 + R() * 3; }
    };
    const mueveTec = (e: Tec, dt: number) => {
      if (e.espera > 0) { e.espera -= dt; if (e.espera <= 0) nuevoViaje(e); return; }
      if (e.ruta.length < 2) { e.espera = 3; return; }
      // dentro de un pueblo va cuatro veces más deprisa (no se ve: solo su icono, que lo cruza sin pararse)
      e.f += TEC_VEL * dt * (S!.typ[e.c] === T.PUEBLO ? 4 : 1);
      while (e.f >= 1 && e.k < e.ruta.length - 1) { e.f -= 1; e.k++; }
      if (e.k >= e.ruta.length - 1) {
        e.c = e.ruta[e.ruta.length - 1]; e.ruta = []; e.espera = 3 + R() * 4;     // ha llegado: se para un rato
        if (cercaPueblo(e.c)) { e.espera = 0.3; }                                  // pero nunca en un pueblo ni pegado a uno
        return;
      }
      // si lleva 20 s sin moverse de sitio, a otro de sus sitios
      if (Math.hypot(e.x - e.px, e.y - e.py) > 60) { e.px = e.x; e.py = e.y; e.quieto = 0; }
      else if ((e.quieto += dt) > 20) { saltaTec(e); return; }
      const a = e.ruta[e.k], b = e.ruta[e.k + 1];
      const ai = Math.floor(a / NJ), aj = a % NJ, bi = Math.floor(b / NJ), bj = b % NJ;
      const pa = centro(S!, ai, aj), pb = centro(S!, bi, bj);
      e.x = pa.x + (pb.x - pa.x) * e.f; e.y = pa.y + (pb.y - pa.y) * e.f;
      e.dir = bi > ai ? "SE" : bi < ai ? "NO" : bj > aj ? "SO" : "NE";
      e.c = e.f < 0.5 ? a : b;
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
      const t0Medida = MEDIR ? performance.now() : 0;
      if (MEDIR) queueMicrotask(() => { const w = window as unknown as { __vidaMs?: number; __vidaN?: number }; w.__vidaMs = (w.__vidaMs ?? 0) + performance.now() - t0Medida; w.__vidaN = (w.__vidaN ?? 0) + 1; });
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
        if (MEDIR) (window as unknown as { __fijos?: unknown }).__fijos = fijosRef.current;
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
      // Puntos de la leyenda que no van horneados en el mapa (los que no estaban al dibujarlo): con su baldosa animada
      if (zlNow >= 2 && v.s >= MIN_S_BALDOSAS && tapa) for (const c of celdasRef.current ?? []) {
        if (!seVe(c.mx, c.my)) continue;
        const a = ANIM_TILES[c.k], im = img(`${SP}animadas/${c.k}_tira.png`);
        if (!a || !im) continue;
        const fr = fotogramaCasilla(now, a.ms_por_frame * LENTO_ANIMADAS, a.frames, c.mx, c.my, quieto);
        draws.push({ d: c.d, y: c.my + a.frame_h, f: () => pintaBaldosa(ctx, `c${c.mx}_${c.my}_${c.k}`, im, fr, a.frame_w, a.frame_h, c.mx, c.my, c.d) });
      }
      pintaAnimados(now, v, dpr);
      if (v.s >= MIN_S_VIDA && !quieto) {
        if (S) {
          for (const e of ents) {
            if (!seVe(e.x, e.y)) continue;
            if (e.k === "veh" && e.coche) {
              if (e.oculto) continue;
              const dv = dibujoVeh(e.coche, DIR_BIT[e.axis] ?? "SE");
              const a = dv?.a, im = dv ? img(`${SP}${dv.src}`) : null;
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
            if (r.id === "estraperlo") continue;      // (Miguel, 16-12) de la ruta solo queda la fila que anda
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
          const src = vista(`animados/${FILA_GENTE[k % FILA_GENTE.length]}`, sx < 0, sy < 0);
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
      if (MEDIR && S) {
        // tráfico: cuántos hay en la vía (y cuántos cruzando un pueblo o esperando en el borde), y por qué vías van
        const w = window as unknown as { __trafico?: Record<string, number> };
        const tr: Record<string, number> = w.__trafico ?? {};
        tr.enVia = 0; tr.ocultos = 0;
        for (const e of ents) {
          if (e.k !== "veh") continue;
          if (e.oculto) { tr.ocultos++; continue; }
          tr.enVia++;
          const k = `${e.modelo}@${S.typ[idx(e.i, e.j)]}`;
          tr[k] = (tr[k] ?? 0) + 1;            // acumulado: modelo@tipo de casilla, una vez por imagen
        }
        w.__trafico = tr;
        (window as unknown as { __tren?: unknown }).__tren = tren ? { s: tren.s, sentido: tren.sentido, v: tren.v, parada: tren.parada } : { proximo: proximoTren };
      }
      if (MEDIR) (window as unknown as { __tecs?: unknown }).__tecs = tecs.map((e) => [e.x, e.y, e.ruta.length, e.espera, e.t.destinos.length, e.t.destinos.slice(0, 3), S?.typ[e.c], e.k, e.c]);
      // el tren y los de las vías verdes (no salen en el zoom más alejado; con menos movimiento, no circulan)
      if (S && !quieto) {
        mueveTren(dt);
        for (const p of paseantes) muevePaseante(p, dt);
        if (v.s >= MIN_S_VIDA) {
          const pinta = (src: string, a: { frame_w: number; frame_h: number; frames: number; ms_por_frame: number }, x: number, y: number, i: number, j: number, anda: boolean, ph: number) => {
            const im = img(`${SP}${src}`);
            if (!im || !seVe(x, y)) return;
            const fr = anda ? Math.floor((now + ph * 1000) / a.ms_por_frame) % a.frames : 0;
            const w = a.frame_w * ESC, h = a.frame_h * ESC, d = prof(i, j) + 2;
            const mx = Math.round(x - w / 2), my = Math.round(y - h + 4);
            draws.push({ d, y, f: () => pintaTapado(ctx, im, fr * a.frame_w, 0, a.frame_w, a.frame_h, mx, my, ESC, d, tapa) });
          };
          if (tren && FERRO) {
            const n = FERRO.celdas.length;
            for (const [parte, off] of [["cabeza", 0], ["cola", -1.05]] as const) {
              const st = tren.s + off * tren.sentido;
              if (st < 0 || st > n - 1) continue;          // fuera del territorio
              const p = enLinea(FERRO, st, tren.sentido), a = TREN_SP[`tren_${parte}_${p.dir}`];
              if (a) pinta(`tren/tren_${parte}_${p.dir}_tira.png`, a, p.x, p.y, p.i, p.j, tren.v > 0.05, 0);
            }
          }
          for (const p of paseantes) {
            const q = enLinea(p.l, p.s, p.sentido);
            if (p.quien === "ciclista") {
              const a = TREN_SP[`ciclista_${q.dir}`];
              if (a) pinta(`tren/ciclista_${q.dir}_tira.png`, a, q.x, q.y, q.i, q.j, p.para <= 0, p.ph);
            } else {
              const sx = q.dir === "SE" || q.dir === "NE" ? 1 : -1, sy = q.dir === "NO" || q.dir === "NE" ? -1 : 1;
              const src = vista(`animados/${p.quien}`, sx < 0, sy < 0), a = ANIMS[src];
              if (a) pinta(tira(src).replace(SP, ""), a, q.x, q.y, q.i, q.j, p.para <= 0, p.ph);
            }
          }
        }
      }
      // los técnicos, con su icono encima
      for (const e of tecs) {
        if (S && !quieto) mueveTec(e, dt);
        e.t.pos.current = { x: e.x, y: e.y };
        const el = e.t.icono.current;
        if (el) {
          if (zlNow >= 1) { el.style.display = "block"; el.style.transform = `translate(${Math.round(v.x + e.x * v.s)}px, ${Math.round(v.y + (e.y - 50) * v.s)}px)`; }
          else el.style.display = "none";
        }
        if (!(v.s >= MIN_S_VIDA) || !seVe(e.x, e.y) || S?.typ[e.c] === T.PUEBLO) continue;
        const key = `${e.t.veh}_${e.dir}`, a = TEC_SP[key], im = img(`${SP}tecnicos/${key}_tira.png`);
        if (!a || !im) continue;
        const fr = quieto ? 0 : Math.floor(now / a.ms_por_frame) % a.frames;
        const w = a.frame_w * ESC, h = a.frame_h * ESC;
        const mx = Math.round(e.x - w / 2), my = Math.round(e.y - h + 4), d = prof(Math.floor(e.c / NJ), e.c % NJ) + 2;
        draws.push({ d, y: e.y, f: () => pintaTapado(ctx, im, fr * a.frame_w, 0, a.frame_w, a.frame_h, mx, my, ESC, d, tapa) });
      }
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

    cargarSuelo().then((s0) => { if (stop) return; S = s0; crea(); creaTecs(); }).catch(() => {});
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
