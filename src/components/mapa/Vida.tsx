"use client";
import { useEffect, useMemo, useRef } from "react";
import type { MapItem } from "@/lib/data-mapa";
import { SP, SpriteImg, spriteScale } from "./sprites";

/**
 * La vida del mapa: nubes, pájaros, ganado, vehículos y gente.
 * Un solo bucle de requestAnimationFrame mueve todo por tiempo, tocando el DOM directamente
 * (sin repintar React). Solo se animan los que se ven, como mucho 40. Con «reducir movimiento»
 * todo se queda quieto.
 */

type Road = { t: "autovia" | "principal" | "secundaria"; p: string };
type Pt = { x: number; y: number };
type Actor = {
  id: string;
  src: string;          // tira hacia la derecha
  srcL?: string;        // tira hacia la izquierda (si no hay, se voltea)
  zl: number;           // nivel de zoom desde el que aparece
  /** Movimiento: por un camino (ida y vuelta), dando vueltas, o paseando cerca de un punto. */
  mode: "path" | "circle" | "wander";
  path?: { pts: Pt[]; acc: number[]; total: number };
  cx: number; cy: number; r: number;
  speed: number;        // píxeles del mapa por segundo
  phase: number;
  scale?: number;       // escala fija en pantalla (pájaros)
};

const MAX_VISIBLE = 40;

/** Generador pseudoaleatorio con semilla: el mapa sale igual cada vez. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function parsePath(p: string): { pts: Pt[]; acc: number[]; total: number } {
  const pts = p.split(" ").map((xy) => { const [x, y] = xy.split(",").map(Number); return { x, y }; });
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, acc, total: acc[acc.length - 1] };
}

function along(path: NonNullable<Actor["path"]>, d: number): { x: number; y: number; left: boolean } {
  const { pts, acc } = path;
  let i = 1;
  while (i < acc.length - 1 && acc[i] < d) i++;
  const a = pts[i - 1], b = pts[i];
  const seg = acc[i] - acc[i - 1] || 1;
  const f = Math.min(1, Math.max(0, (d - acc[i - 1]) / seg));
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, left: b.x < a.x };
}

export function Vida({ s, zl, view, size, roads, items, towns, sierras, buitres }: {
  s: number;
  zl: number;
  view: { current: { s: number; x: number; y: number } };
  size: { w: number; h: number };
  roads: Road[];
  items: MapItem[];
  towns: { x: number; y: number; size: number }[];
  /** Laderas de sierra (para las cabras). */
  sierras: Pt[];
  /** Cumbres donde planean los buitres. */
  buitres: Pt[];
}) {
  const actors = useMemo<Actor[]>(() => {
    const R = rng(2026);
    const out: Actor[] = [];
    const A = "vida/animados/", C = "vida/cielo/";
    const month = new Date().getMonth(); // 0 = enero
    // Vehículos por las carreteras (ida y vuelta)
    const long = roads.filter((r) => r.t !== "secundaria").map((r) => parsePath(r.p)).filter((p) => p.total > 4000);
    const veh = ["coche_rojo", "coche_azul", "furgoneta", "camion_cooperativa", "coche_rojo", "coche_azul"];
    long.sort(() => R() - 0.5).slice(0, 24).forEach((p, k) => {
      const v = veh[k % veh.length];
      out.push({ id: `v${k}`, src: `${A}${v}_tira.png`, srcL: `${A}${v}_hacia_izquierda_tira.png`, zl: 2, mode: "path", path: p, cx: 0, cy: 0, r: 0, speed: 260 + R() * 160, phase: R() * p.total * 2 });
    });
    // En las fincas: tractores, ganado, abejas y gente
    const fincas = items.filter((i) => i.kind.startsWith("finca"));
    fincas.slice(0, 160).forEach((f, k) => {
      const r = R();
      if (f.kind === "finca_ganadera" && r < 0.6) {
        out.push({ id: `g${k}`, src: `${A}${R() < 0.5 ? "rebano_con_pastor" : "ovejas_pastando"}_tira.png`, zl: 2, mode: "wander", cx: f.x + 120, cy: f.y + 60, r: 260, speed: 0.05 + R() * 0.05, phase: R() * 10 });
      } else if (f.kind === "finca_apicola") {
        out.push({ id: `a${k}`, src: `${C}abejas_tira.png`, zl: 2, mode: "wander", cx: f.x - 90, cy: f.y + 20, r: 80, speed: 0.4, phase: R() * 10 });
      } else if (r < 0.35) {
        const tr = month >= 5 && month <= 6 && R() < 0.4 ? "cosechadora" : ["tractor_rojo_arando", "tractor_verde", "tractor_azul"][Math.floor(R() * 3)];
        const dx = 220, dy = 110;   // a lo largo de la diagonal de la parcela
        const pts = [{ x: f.x + 150 - dx, y: f.y + 80 - dy }, { x: f.x + 150 + dx, y: f.y + 80 + dy }];
        out.push({ id: `t${k}`, src: `${A}${tr}_tira.png`, srcL: `${A}${tr}_hacia_izquierda_tira.png`, zl: 2, mode: "path", path: parsePath(pts.map((q) => `${q.x},${q.y}`).join(" ")), cx: 0, cy: 0, r: 0, speed: 30, phase: R() * 1000 });
      } else if (r < 0.5) {
        out.push({ id: `p${k}`, src: `${A}agricultor_azada_tira.png`, srcL: `${A}agricultor_azada_hacia_izquierda_tira.png`, zl: 2, mode: "wander", cx: f.x + 60, cy: f.y + 40, r: 120, speed: 0.08, phase: R() * 10 });
      }
    });
    // Cerca de los pueblos: caminantes y pastores
    towns.filter((t) => t.size >= 2).forEach((t, k) => {
      const who = R() < 0.7 ? "caminante" : "pastor";
      out.push({ id: `c${k}`, src: `${A}${who}_tira.png`, srcL: `${A}${who}_hacia_izquierda_tira.png`, zl: 2, mode: "wander", cx: t.x + (R() - 0.5) * 600, cy: t.y + 200 + R() * 200, r: 220, speed: 0.07, phase: R() * 10 });
    });
    // Cabras en las laderas
    sierras.forEach((p, k) => {
      for (let n = 0; n < 3; n++) out.push({ id: `k${k}_${n}`, src: `${A}cabras_tira.png`, zl: 2, mode: "wander", cx: p.x + (R() - 0.5) * 2400, cy: p.y + (R() - 0.5) * 1200, r: 200, speed: 0.05, phase: R() * 10 });
    });
    // Buitres planeando en círculo sobre las sierras
    buitres.forEach((p, k) => {
      out.push({ id: `b${k}`, src: `${C}buitre_planeando_tira.png`, zl: 1, mode: "circle", cx: p.x, cy: p.y - 900, r: 700, speed: 0.12 + R() * 0.05, phase: R() * 6, scale: 2 });
    });
    return out;
  }, [roads, items, towns, sierras, buitres]);

  const els = useRef<(HTMLSpanElement | null)[]>([]);
  const zlRef = useRef(zl);
  zlRef.current = zl;
  const sizeRef = useRef(size);
  sizeRef.current = size;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = (now - t0) / 1000;
      const v = view.current, sz = sizeRef.current;
      let shown = 0;
      actors.forEach((a, k) => {
        const el = els.current[k];
        if (!el) return;
        if (a.zl > zlRef.current) { el.style.display = "none"; return; }
        let x = a.cx, y = a.cy, left = false;
        const tt = reduce ? 0 : t;
        if (a.mode === "path" && a.path) {
          const T = a.path.total;
          const d = (a.phase + tt * a.speed) % (2 * T);
          const fwd = d < T;
          const p = along(a.path, fwd ? d : 2 * T - d);
          x = p.x; y = p.y; left = fwd ? p.left : !p.left;
        } else if (a.mode === "circle") {
          const ang = a.phase + tt * a.speed;
          x = a.cx + Math.cos(ang) * a.r; y = a.cy + Math.sin(ang) * a.r * 0.5;
          left = Math.sin(ang) > 0;
        } else {
          // paseo lento: dos senos desfasados, siempre dentro de su radio
          const u = a.phase + tt * a.speed;
          x = a.cx + Math.sin(u) * a.r; y = a.cy + Math.sin(u * 0.7 + 1.3) * a.r * 0.5;
          left = Math.cos(u) < 0;
        }
        const sx = x * v.s + v.x, sy = y * v.s + v.y;
        const vis = sx > -80 && sx < sz.w + 80 && sy > -80 && sy < sz.h + 120 && shown < MAX_VISIBLE;
        if (!vis) { el.style.display = "none"; return; }
        shown++;
        el.style.display = "";
        el.style.left = `${Math.round(x)}px`;
        el.style.top = `${Math.round(y)}px`;
        const wrap = el.firstElementChild as HTMLElement | null;
        const r = wrap?.firstElementChild as HTMLElement | null, l = wrap?.lastElementChild as HTMLElement | null;
        if (a.srcL && r && l && r !== l) { r.style.display = left ? "none" : ""; l.style.display = left ? "" : "none"; }
        else if (r) r.style.transform = left ? "scaleX(-1)" : "";
      });
      if (!reduce) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // con «reducir movimiento» se coloca una vez y se repite al mover el mapa
    const iv = reduce ? window.setInterval(() => requestAnimationFrame(step), 400) : 0;
    return () => { cancelAnimationFrame(raf); if (iv) window.clearInterval(iv); };
  }, [actors, view]);

  // Las personas, animales y vehículos se ven al menos a ×1 para que se distingan
  const k = s < 0.375 ? 1 : spriteScale(s);
  return (
    <>
      {actors.map((a, i) => (
        <span key={a.id} ref={(el) => { els.current[i] = el; }} data-vida={a.id} className="pointer-events-none absolute" style={{ display: "none", zIndex: 20 }}>
          <span className="absolute bottom-0 left-0 block" style={{ transform: `scale(${(a.scale ?? k) / s}) translateX(-50%)`, transformOrigin: "0 100%" }}>
            <span className="block"><SpriteImg src={a.src} /></span>
            {a.srcL ? <span className="block" style={{ display: "none" }}><SpriteImg src={a.srcL} /></span> : null}
          </span>
        </span>
      ))}
    </>
  );
}

/** Nubes (solo de lejos) y bandadas que cruzan la pantalla. Van sobre el mapa y bajo la interfaz. */
export function Cielo({ zl, size }: { zl: number; size: { w: number; h: number } }) {
  const nubes = useRef<(HTMLDivElement | null)[]>([]);
  const bandada = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const conf = useMemo(() => [
    { n: 1, y: 0.22, x0: 0.1, v: 4 },
    { n: 3, y: 0.55, x0: 0.55, v: 3.4 },
    { n: 4, y: 0.38, x0: 0.85, v: 4.6 },
  ], []);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    let next = 6 + Math.random() * 10, start = -1, dir = 1, by = 0.3;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const t = (now - t0) / 1000, { w, h } = sizeRef.current;
      conf.forEach((c, k) => {
        const el = nubes.current[k];
        if (!el) return;
        const span = w + 500;
        const x = ((c.x0 * span + t * c.v) % span) - 250;
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(c.y * h)}px)`;
      });
      // una bandada cada 20–40 s
      const b = bandada.current;
      if (!b) return;
      if (start < 0 && t > next) { start = t; dir = Math.random() < 0.5 ? 1 : -1; by = 0.15 + Math.random() * 0.5; }
      if (start >= 0) {
        const p = (t - start) * 70;
        const x = dir > 0 ? -120 + p : w + 120 - p;
        b.style.display = "";
        b.style.transform = `translate(${Math.round(x)}px, ${Math.round(by * h - p * 0.12)}px) scaleX(${dir})`;
        if (p > w + 240) { start = -1; next = t + 20 + Math.random() * 20; b.style.display = "none"; }
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [conf]);
  return (
    <div className="pointer-events-none absolute inset-0 z-[52] overflow-hidden" aria-hidden>
      {zl === 0 ? conf.map((c, k) => (
        <div key={c.n} ref={(el) => { nubes.current[k] = el; }} className="absolute left-0 top-0" style={{ transform: `translate(${c.x0 * size.w}px, ${c.y * size.h}px)` }}>
          {/* la sombra cae en el suelo, un poco más abajo */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${SP}vida/cielo/nube_${c.n}_sombra.png`} alt="" className="pixelated absolute max-w-none" style={{ left: 20, top: 70, opacity: 0.15, transform: "scale(2)", transformOrigin: "0 0" }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${SP}vida/cielo/nube_${c.n}.png`} alt="" className="pixelated absolute max-w-none" style={{ left: 0, top: 0, opacity: 0.85, transform: "scale(2)", transformOrigin: "0 0" }} />
        </div>
      )) : null}
      <div ref={bandada} className="absolute left-0 top-0" style={{ display: "none" }}>
        <span className="block" style={{ transform: "scale(2)", transformOrigin: "0 0" }}><SpriteImg src="vida/cielo/bandada_tira.png" /></span>
      </div>
    </div>
  );
}
