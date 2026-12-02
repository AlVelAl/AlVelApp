"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Lo que se mueve en el paisaje del inicio:
 * - un tractor que va y viene despacio por una calle entre las hileras de almendros;
 * - de vez en cuando, una bandada de pájaros que cruza el cielo.
 * Se coloca encima de la imagen del paisaje, a su misma escala de píxel.
 * Con "reducir movimiento", el tractor se queda quieto y no salen pájaros.
 */

// Datos de las dos versiones del paisaje (salen de scripts/art/landscape.py):
// a y b son las hileras entre las que va el tractor; t, cuánto se acerca a la de delante.
const VARIANTES = {
  ancho: { w: 480, h: 270, hz: 172, a: { ry: 233.31, ri: 9 }, b: { ry: 247.92, ri: 10 }, t: 0.6 },
  alto: { w: 240, h: 440, hz: 290, a: { ry: 383.75, ri: 11 }, b: { ry: 405.49, ri: 12 }, t: 0.65 },
};
const TRACTOR = { w: 10, h: 10 }; // tamaño del dibujo en píxeles del paisaje
const VELOCIDAD = 3.5; // píxeles del paisaje por segundo
const PAJARO = { w: 7, h: 4 };

type Variante = (typeof VARIANTES)["ancho"];

// La misma curva que siguen las hileras en landscape.py
function hilera(v: Variante, row: { ry: number; ri: number }, x: number) {
  const d = (row.ry - v.hz) / (v.h - v.hz);
  return row.ry + Math.sin((x / v.w) * 2.2 + row.ri * 0.5) * (4 + d * 10) * 0.5 - (x / v.w) * d * 10;
}

type Bandada = { id: number; top: number; dur: number; dir: 1 | -1; aves: { dx: number; dy: number; flap: number }[] };

export function VidaPaisaje() {
  const box = useRef<HTMLDivElement>(null);
  const tractor = useRef<HTMLDivElement>(null);
  const [u, setU] = useState(0);
  const [bandadas, setBandadas] = useState<Bandada[]>([]);

  // Tractor
  useEffect(() => {
    const el = box.current!;
    const tr = tractor.current!;
    const ancho = window.matchMedia("(min-aspect-ratio: 4/5)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let v: Variante = VARIANTES.alto;
    let scale = 1;
    let offX = 0;
    let offY = 0;
    const measure = () => {
      v = ancho.matches ? VARIANTES.ancho : VARIANTES.alto;
      const W = el.clientWidth;
      const H = el.clientHeight;
      scale = Math.max(W / v.w, H / v.h); // como object-cover
      offX = (W - v.w * scale) / 2; // centrado en horizontal
      offY = H - v.h * scale; // pegado abajo
      setU(scale);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ancho.addEventListener("change", measure);

    let x = v.w * 0.3;
    let dir = 1;
    let raf = 0;
    let prev = performance.now();
    const place = () => {
      const y = hilera(v, v.a, x + TRACTOR.w / 2) * (1 - v.t) + hilera(v, v.b, x + TRACTOR.w / 2) * v.t;
      const px = offX + x * scale;
      const py = offY + (y - TRACTOR.h) * scale;
      tr.style.transform = `translate3d(${Math.round(px)}px, ${Math.round(py)}px, 0) scaleX(${dir})`;
    };
    const tick = (now: number) => {
      const dt = Math.min(100, now - prev) / 1000;
      prev = now;
      if (!document.hidden) {
        x += dir * VELOCIDAD * dt;
        if (x > v.w + 6) dir = -1;
        if (x < -TRACTOR.w - 6) dir = 1;
      }
      place();
      raf = requestAnimationFrame(tick);
    };
    if (reduced) place();
    else raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      ancho.removeEventListener("change", measure);
    };
  }, []);

  // Pájaros: una bandada cada bastante tiempo
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    let timer = 0;
    const lanzar = () => {
      const n = 3 + Math.floor(Math.random() * 3);
      const b: Bandada = {
        id: ++id,
        top: 6 + Math.random() * 22,
        dur: 20 + Math.random() * 8,
        dir: Math.random() > 0.5 ? 1 : -1,
        aves: Array.from({ length: n }, (_, i) => ({
          dx: i * (14 + Math.random() * 10),
          dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (6 + Math.random() * 6),
          flap: 0.28 + Math.random() * 0.14,
        })),
      };
      setBandadas((l) => [...l, b]);
      window.setTimeout(() => setBandadas((l) => l.filter((x) => x.id !== b.id)), b.dur * 1000 + 500);
      timer = window.setTimeout(lanzar, 35000 + Math.random() * 40000);
    };
    timer = window.setTimeout(lanzar, 6000 + Math.random() * 6000);
    return () => clearTimeout(timer);
  }, []);

  const pajaro = Math.max(2, Math.round(u)); // tamaño de píxel de los pájaros

  return (
    <div ref={box} className="absolute inset-0">
      {bandadas.map((b) => (
        <div
          key={b.id}
          className="vuelo absolute left-0"
          style={{ top: `${b.top}%`, animationDuration: `${b.dur}s`, animationDirection: b.dir === 1 ? "normal" : "reverse" }}
        >
          {b.aves.map((a, i) => (
            <span
              key={i}
              className="aleteo pixelated absolute block"
              style={{
                left: -a.dx * b.dir,
                top: a.dy,
                width: PAJARO.w * pajaro,
                height: PAJARO.h * pajaro,
                backgroundImage: "url(/art/pajaro.png)",
                backgroundSize: `${PAJARO.w * 2 * pajaro}px ${PAJARO.h * pajaro}px`,
                animationDuration: `${a.flap}s`,
              }}
            />
          ))}
        </div>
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
