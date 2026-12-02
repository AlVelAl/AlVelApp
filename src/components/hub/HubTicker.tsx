"use client";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { PixelIcon } from "../pixel/PixelIcon";

export type TickerItem = { key: string; href: string; title: string; kindLabel: string; color: string; when: string };

const EVERY_MS = 6000;

/**
 * Rectángulo de «Últimas noticias»: un marco de madera en pixel art donde las noticias de
 * AlVelAl van saliendo una detrás de otra, en bucle. Se para al pasar el ratón o
 * al tocarlo; los puntos de abajo permiten ir a uno concreto.
 */
export function HubTicker({
  items,
  title,
  seeAll,
  seeAllHref = "/noticias",
  goTo,
  prev,
  next,
  id = "hub-board",
}: {
  items: TickerItem[];
  title: string;
  seeAll: string;
  seeAllHref?: string;
  goTo: string;
  prev: string;
  next: string;
  /** id del título, por si hay más de un recuadro en la página */
  id?: string;
}) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % items.length), EVERY_MS);
    return () => clearInterval(id);
  }, [paused, items.length]);

  return (
    <section
      aria-labelledby={id}
      aria-roledescription="carrusel"
      className="mx-auto flex w-full max-w-[440px] flex-col items-center sm:max-w-[560px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <h2
        id={id}
        className="relative z-10 -mb-2 rounded-md bg-[#74502F] px-4 py-1 font-pixel text-[19px] leading-tight text-crema shadow-[0_3px_0_#5E3F25,0_6px_12px_-4px_rgb(40_30_10/0.5)]"
      >
        {title}
      </h2>
      <div className="group relative w-full">
      <div className="tablon-marco w-full overflow-hidden">
        {/* Todas las notas en la misma celda: el rectángulo no cambia de alto al pasar */}
        <div className="grid py-1" aria-live={paused ? "polite" : "off"}>
          {items.map((a, n) => {
            const pos = n === i ? 0 : n === (i - 1 + items.length) % items.length ? -1 : 1;
            return (
              <Link
                key={a.key}
                href={a.href}
                aria-hidden={n !== i}
                tabIndex={n === i ? undefined : -1}
                className="relative block rounded-[3px] bg-[#FBF6E6] px-6 pb-3 pt-3.5 text-tinta shadow-[0_2px_0_rgb(90_60_20/0.25),0_4px_8px_-3px_rgb(60_40_10/0.4)]"
                style={{
                  gridArea: "1 / 1",
                  opacity: pos === 0 ? 1 : 0,
                  transform: `translateX(${pos * 40}px) rotate(${pos === 0 ? -0.4 : pos * 1.5}deg)`,
                  transition: "opacity 600ms ease, transform 700ms cubic-bezier(.33,0,.2,1)",
                  pointerEvents: pos === 0 ? "auto" : "none",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/art/chincheta.png" alt="" aria-hidden className="pixelated absolute -top-1 left-1/2 h-[10px] w-[10px] -translate-x-1/2" />
                <span className="flex items-center gap-2 text-[12px]">
                  <span className="rounded px-1.5 font-bold text-crema" style={{ background: a.color }}>
                    {a.kindLabel}
                  </span>
                  <span className="text-gris">{a.when}</span>
                </span>
                <span className="mt-1 block text-[16px] font-bold leading-snug">{a.title}</span>
              </Link>
            );
          })}
        </div>
      </div>
      {/* Flechas para pasar de un destacado a otro: salen al pasar el ratón (en pantallas
          táctiles, que no tienen ratón, se ven siempre) */}
      {items.length > 1
        ? ([-1, 1] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-label={d < 0 ? prev : next}
              onClick={() => setI((n) => (n + d + items.length) % items.length)}
              className={`ticker-flecha absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[4px] border-2 border-[#5E3F25] bg-[#FBF6E6] text-[#5E3F25] shadow-[0_3px_0_#5E3F25] ${d < 0 ? "-left-4" : "-right-4"}`}
            >
              <span style={d > 0 ? { transform: "scaleX(-1)" } : undefined} className="flex">
                <PixelIcon name="back" px={2} color="#5E3F25" />
              </span>
            </button>
          ))
        : null}
      </div>
      <div className="mt-2 flex items-center gap-3">
        {items.length > 1 ? (
          <div className="flex items-center gap-1 rounded-full bg-papel/85 px-2 py-1 backdrop-blur-sm">
            {items.map((a, n) => (
              <button
                key={a.key}
                type="button"
                onClick={() => setI(n)}
                aria-label={`${goTo} ${n + 1}`}
                aria-current={n === i}
                className="flex h-6 w-6 items-center justify-center"
              >
                <span className={`block h-2 w-2 rounded-full transition-colors ${n === i ? "bg-oliva" : "bg-linea"}`} />
              </button>
            ))}
          </div>
        ) : null}
        <Link href={seeAllHref} className="rounded-full bg-papel/90 px-3 py-1 text-[13px] font-bold text-oliva backdrop-blur-sm">
          {seeAll}
        </Link>
      </div>
    </section>
  );
}
