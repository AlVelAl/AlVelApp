"use client";
import { useEffect, useRef, useState } from "react";
import { encajeAlto, encajeAncho } from "@/lib/paisaje-geo";

/**
 * Lo que se mueve en el paisaje del inicio:
 * - un tractor que va y viene despacio por una calle entre las hileras de almendros;
 * - de vez en cuando, una bandada de pájaros que cruza el cielo;
 * - un rebaño de ovejas pastando más al fondo, que se mueven poco y a ratos levantan la cabeza.
 * Se coloca encima de la imagen del paisaje, a su misma escala de píxel, y todo se
 * mueve a píxeles enteros para que el pixel art no tiemble.
 * Con "reducir movimiento", el tractor se queda quieto y no salen pájaros.
 */

// Datos de las dos versiones del paisaje (salen de scripts/art/landscape.py):
// a y b son las hileras entre las que va el tractor; t, cuánto se acerca a la de delante;
// xmin, dónde empieza el campo en esa calle (a la izquierda está el encinar).
// rebano.n = 0: desde el 20-12 las ovejas vienen pintadas en el propio fondo (con el cortijo y la
// mesa), igual que en el recorrido del inicio; las animadas se quitan para que no haya dos rebaños.
const VARIANTES = {
  ancho: { w: 480, h: 270, hz: 172, a: { ry: 233.31, ri: 9 }, b: { ry: 247.92, ri: 10 }, t: 0.6, xmin: 44, rebano: { ri: 6, x: 372, ancho: 20, t0: 0.3, t1: 0.75, n: 0 } },
  alto: { w: 240, h: 440, hz: 290, a: { ry: 383.75, ri: 11 }, b: { ry: 405.49, ri: 12 }, t: 0.65, xmin: 30, rebano: { ri: 11, x: 198, ancho: 10, t0: 0.08, t1: 0.32, n: 0 } },
};
const TRACTOR = { w: 12, h: 11 }; // tamaño del dibujo en píxeles del paisaje
const VELOCIDAD = 3.5; // píxeles del paisaje por segundo
const PAJARO = { w: 7, h: 4, frames: 6 }; // tira de 6 fotogramas (scripts/art/sprites.py)
const OVEJA = { w: 6, h: 6 }; // 2 fotogramas: pastando y con la cabeza levantada
const N_OVEJAS = 7;

// Las hileras de almendros, igual que en landscape.py (cada vez más separadas hacia delante)
function hileras(v: Variante) {
  const out: number[] = [];
  let y = v.hz + 6;
  let step = 2;
  while (y < v.h + 6) {
    out.push(y);
    step *= 1.22;
    y += step;
  }
  return out;
}

// Rebaño: posiciones fijas (iguales en servidor y navegador), entre dos hileras
const OVEJAS = Array.from({ length: N_OVEJAS }, (_, i) => {
  const r = (k: number) => ((Math.sin(i * 91.7 + k * 37.1) * 43758.5453) % 1 + 1) % 1;
  // repartidas a lo ancho (con algo de desorden) y a distinta altura dentro de la calle
  const orden = [3, 0, 5, 2, 6, 1, 4][i];
  return { u: (orden / (N_OVEJAS - 1)) * 2 - 1 + (r(1) - 0.5) * 0.15, t: r(2), dir: r(3) > 0.5 ? 1 : -1 };
});

type Variante = (typeof VARIANTES)["ancho"];

// La misma curva que siguen las hileras en landscape.py
function hilera(v: Variante, row: { ry: number; ri: number }, x: number) {
  const d = (row.ry - v.hz) / (v.h - v.hz);
  return row.ry + Math.sin((x / v.w) * 2.2 + row.ri * 0.5) * (4 + d * 10) * 0.5 - (x / v.w) * d * 10;
}

type Ave = { dx: number; dy: number; fase: number; ritmo: number };
type Bandada = { id: number; start: number; top: number; dur: number; dir: 1 | -1; aves: Ave[] };

export function VidaPaisaje() {
  const box = useRef<HTMLDivElement>(null);
  const tractor = useRef<HTMLDivElement>(null);
  const aves = useRef(new Map<string, HTMLSpanElement>());
  const ovejas = useRef<(HTMLSpanElement | null)[]>([]);
  const vivas = useRef<Bandada[]>([]);
  const [u, setU] = useState(0);
  const [bandadas, setBandadas] = useState<Bandada[]>([]);

  useEffect(() => {
    const el = box.current!;
    const tr = tractor.current!;
    const ancho = window.matchMedia("(min-aspect-ratio: 4/5)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let v: Variante = VARIANTES.alto;
    let scale = 1;
    let offX = 0;
    let offY = 0;
    let W = 0;
    let H = 0;
    const measure = () => {
      v = ancho.matches ? VARIANTES.ancho : VARIANTES.alto;
      W = el.clientWidth;
      H = el.clientHeight;
      // Igual que el fondo (src/lib/paisaje-geo.ts)
      ({ scale, offX, offY } = ancho.matches ? encajeAncho(W, H, v.w, v.h) : encajeAlto(W, H, v.w, v.h));
      setU(scale);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ancho.addEventListener("change", measure);

    // --- tractor ---
    let x = v.w * 0.3;
    let dir = 1;
    const placeTractor = () => {
      const mid = x + TRACTOR.w / 2;
      const y = hilera(v, v.a, mid) * (1 - v.t) + hilera(v, v.b, mid) * v.t;
      const px = Math.round(offX + x * scale);
      const py = Math.round(offY + (y - TRACTOR.h) * scale);
      tr.style.transform = `translate3d(${px}px, ${py}px, 0) scaleX(${dir})`;
    };

    // --- pájaros ---
    const placeBirds = (now: number) => {
      const px = Math.max(2, Math.round(scale));
      const fw = PAJARO.w * px;
      for (const b of vivas.current) {
        const p = (now - b.start) / (b.dur * 1000);
        const from = -0.15 * W;
        const to = 1.15 * W;
        const bx = b.dir === 1 ? from + (to - from) * p : to - (to - from) * p;
        const by = (b.top / 100) * H;
        b.aves.forEach((a, i) => {
          const node = aves.current.get(`${b.id}-${i}`);
          if (!node) return;
          const tt = now / 1000 + a.fase;
          // aletea un rato y planea otro (fotograma con las alas extendidas)
          const planea = Math.sin(tt * 0.9) > 0.55;
          const frame = planea ? 2 : Math.floor(tt * a.ritmo) % PAJARO.frames;
          const bob = Math.round(Math.sin(tt * 1.7) * px);
          node.style.transform = `translate3d(${Math.round(bx - a.dx * px * b.dir)}px, ${Math.round(by + a.dy * px) + bob}px, 0)`;
          node.style.backgroundPosition = `${-frame * fw}px 0`;
        });
      }
    };

    // --- ovejas ---
    // Cada una pasta casi quieta; a veces da unos pasitos y a veces levanta la cabeza un rato.
    const rebano = OVEJAS.map((o) => ({ ...o, dx: 0, goal: 0, cabeza: 0, frame: 0 }));
    const placeSheep = (now: number, dt: number) => {
      const rows = hileras(v);
      const ri = v.rebano.ri;
      const row = (k: number) => ({ ry: rows[k], ri: k });
      const levantadas = rebano.filter((o) => o.frame === 1).length;
      rebano.forEach((o, i) => {
        const node = ovejas.current[i];
        if (!node) return;
        // en móvil caben menos: se ven solo las primeras
        node.style.display = i < v.rebano.n ? "block" : "none";
        if (dt > 0) {
          // pasitos: muy de vez en cuando elige un sitio a 1-3 píxeles y va despacio
          if (Math.random() < dt / 14) o.goal = Math.max(-3, Math.min(3, o.dx + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 2)));
          if (Math.abs(o.goal - o.dx) > 0.05) {
            const s = Math.sign(o.goal - o.dx);
            o.dir = s as 1 | -1;
            o.dx += s * Math.min(Math.abs(o.goal - o.dx), 0.8 * dt);
          }
          // cabeza arriba: rara vez, y como mucho dos a la vez
          if (o.frame === 0 && levantadas < 2 && Math.random() < dt / 30) {
            o.frame = 1;
            o.cabeza = now + 1500 + Math.random() * 2000;
          } else if (o.frame === 1 && now > o.cabeza) o.frame = 0;
        }
        const k = v.rebano.n === N_OVEJAS ? o.u : ((i + 0.5) / v.rebano.n) * 2 - 1;
        const x = v.rebano.x + k * v.rebano.ancho + o.dx;
        const tt = v.rebano.t0 + o.t * (v.rebano.t1 - v.rebano.t0);
        const mid = x + OVEJA.w / 2;
        const y = hilera(v, row(ri), mid) * (1 - tt) + hilera(v, row(ri + 1), mid) * tt;
        const px = Math.round(offX + Math.round(x) * scale);
        const py = Math.round(offY + (Math.round(y) - OVEJA.h + 1) * scale);
        node.style.transform = `translate3d(${px}px, ${py}px, 0) scaleX(${o.dir})`;
        node.style.backgroundPosition = `${-o.frame * OVEJA.w * scale}px 0`;
      });
    };

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(100, now - prev) / 1000;
      prev = now;
      if (!document.hidden) {
        x += dir * VELOCIDAD * dt;
        if (x > v.w + 6) dir = -1;
        if (x < v.xmin) dir = 1;
      }
      placeTractor();
      placeBirds(now);
      placeSheep(now, document.hidden ? 0 : dt);
      raf = requestAnimationFrame(tick);
    };
    if (reduced) {
      placeTractor();
      placeSheep(0, 0);
    }
    else raf = requestAnimationFrame(tick);

    // Una bandada cada bastante tiempo (y nunca si la pestaña no se ve).
    let id = 0;
    let timer = 0;
    const lanzar = () => {
      timer = window.setTimeout(lanzar, 35000 + Math.random() * 40000);
      if (document.hidden || vivas.current.length) return;
      const n = 3 + Math.floor(Math.random() * 3);
      const b: Bandada = {
        id: ++id,
        start: performance.now(),
        top: 7 + Math.random() * 20,
        dur: 22 + Math.random() * 8,
        dir: Math.random() > 0.5 ? 1 : -1,
        aves: Array.from({ length: n }, (_, i) => ({
          // en forma de uve: cada pájaro un poco por detrás y a un lado del anterior
          dx: i * (9 + Math.random() * 4),
          dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (3 + Math.random() * 2),
          fase: Math.random() * 10,
          ritmo: 9 + Math.random() * 4,
        })),
      };
      vivas.current = [...vivas.current, b];
      setBandadas(vivas.current);
      window.setTimeout(() => {
        vivas.current = vivas.current.filter((x) => x.id !== b.id);
        setBandadas(vivas.current);
      }, b.dur * 1000 + 300);
    };
    if (!reduced) timer = window.setTimeout(lanzar, 6000 + Math.random() * 6000);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro.disconnect();
      ancho.removeEventListener("change", measure);
    };
  }, []);

  const px = Math.max(2, Math.round(u)); // tamaño de píxel de los pájaros

  return (
    <div ref={box} className="absolute inset-0">
      {bandadas.map((b) =>
        b.aves.map((_, i) => (
          <span
            key={`${b.id}-${i}`}
            ref={(node) => {
              const k = `${b.id}-${i}`;
              if (node) aves.current.set(k, node);
              else aves.current.delete(k);
            }}
            className="pixelated absolute left-0 top-0 block will-change-transform"
            style={{
              width: PAJARO.w * px,
              height: PAJARO.h * px,
              backgroundImage: "url(/art/pajaro.png)",
              backgroundSize: `${PAJARO.w * PAJARO.frames * px}px ${PAJARO.h * px}px`,
              transform: "translate3d(-200px, -200px, 0)",
            }}
          />
        )),
      )}
      {/* Ovejas detrás del tractor (más lejos) */}
      {OVEJAS.map((_, i) => (
        <span
          key={i}
          ref={(node) => {
            ovejas.current[i] = node;
          }}
          className="pixelated absolute left-0 top-0 block will-change-transform"
          style={{
            width: OVEJA.w * u,
            height: OVEJA.h * u,
            backgroundImage: "url(/art/oveja.png)",
            backgroundSize: `${OVEJA.w * 2 * u}px ${OVEJA.h * u}px`,
            transformOrigin: "center",
            visibility: u ? "visible" : "hidden",
          }}
        />
      ))}
      <div
        ref={tractor}
        className="absolute left-0 top-0 will-change-transform"
        style={{ width: TRACTOR.w * u, height: TRACTOR.h * u, transformOrigin: "center", visibility: u ? "visible" : "hidden" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/tractor.png" alt="" className="traqueteo pixelated h-full w-full" />
      </div>
    </div>
  );
}
