import { VIAJE } from "./config";
import type { Manifest } from "./tipos";

/** Un fotograma de una escena. */
export type Ref = { s: number; f: number };

/**
 * Un tramo de la línea de scroll: muestra un fotograma (a) o, en la unión entre escenas,
 * dos fundidos por opacidad (a → b con mezcla mix). En una pausa el tramo es más largo.
 */
export type Tramo = { start: number; px: number; a: Ref; b?: Ref; mix: number; pausa?: boolean };

const suave = (t: number) => t * t * (3 - 2 * t);

/** Peso de scroll de un fotograma, con los tramos más lentos de VIAJE.LENTOS. */
function peso(e: Manifest["escenas"][number], f: number) {
  const base = e.peso_scroll[f] ?? 1;
  const l = VIAJE.LENTOS.find(([id, a, b]) => id === e.id && f >= a && f <= b);
  return l ? base * l[3] : base;
}

export type Linea = { tramos: Tramo[]; total: number; pausas: { start: number; end: number; s: number }[] };

/**
 * Construye el mapa «posición de scroll → (escena, fotograma)» a partir de manifest.json:
 * cada fotograma ocupa peso × PX_POR_PESO; los fotogramas de pausa.saltar no entran; la pausa
 * suma PAUSA_PX; entre escenas se funden los FUNDIDO últimos fotogramas con los FUNDIDO primeros.
 */
export function construirLinea(m: Manifest, pxPorPeso: number = VIAJE.PX_POR_PESO, pausaPx: number = VIAJE.PAUSA_PX, fundido: number = VIAJE.FUNDIDO): Linea {
  type Item = { f: number; px: number; pausa: boolean };
  const listas: Item[][] = m.escenas.map((e) => {
    const out: Item[] = [];
    const p = e.pausa;
    for (let f = 0; f < e.fotogramas; f++) {
      const salta = p && p.saltar.length === 2 && f >= p.saltar[0] && f <= p.saltar[1] && f !== p.fotograma;
      if (salta) continue;
      const px = peso(e, f) * pxPorPeso;
      out.push({ f, px: px + (p && f === p.fotograma ? pausaPx : 0), pausa: !!p && f === p.fotograma });
    }
    return out;
  });

  const tramos: Tramo[] = [];
  let pos = 0;
  const push = (t: Omit<Tramo, "start">) => {
    tramos.push({ ...t, start: pos });
    pos += t.px;
  };
  const pesoPx = (it: Item, s: number) => peso(m.escenas[s], it.f) * pxPorPeso;

  let desde = 0; // primer elemento de la escena actual que aún no se ha usado
  listas.forEach((lista, s) => {
    const ultima = s === listas.length - 1;
    const iPausa = lista.findIndex((it) => it.pausa);
    // Hasta dónde va la escena sola: los últimos `fundido` se funden con la siguiente,
    // pero nunca antes de la pausa (si la pausa es el último fotograma, se funde quieta).
    const corte = ultima ? lista.length : Math.max(lista.length - fundido, iPausa + 1);
    for (let i = desde; i < corte; i++) push({ px: lista[i].px, a: { s, f: lista[i].f }, mix: 0, pausa: lista[i].pausa });
    if (ultima) return;
    const sig = listas[s + 1];
    for (let k = 0; k < fundido; k++) {
      const ia = lista[Math.min(corte + k, lista.length - 1)];
      const ib = sig[Math.min(k, sig.length - 1)];
      push({ px: (pesoPx(ia, s) + pesoPx(ib, s + 1)) / 2, a: { s, f: ia.f }, b: { s: s + 1, f: ib.f }, mix: suave((k + 1) / (fundido + 1)) });
    }
    desde = fundido;
  });

  const pausas = tramos.filter((t) => t.pausa).map((t) => ({ start: t.start, end: t.start + t.px, s: t.a.s }));
  return { tramos, total: pos, pausas };
}

/** Tramo en una posición (búsqueda binaria). */
export function tramoEn(l: Linea, pos: number): number {
  let lo = 0;
  let hi = l.tramos.length - 1;
  if (pos <= 0) return 0;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (l.tramos[mid].start <= pos) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
