"use client";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { HubOrbit } from "./HubOrbit";

export const SEEN_KEY = "alvelapp-carga-vista";

/**
 * Inicio de Alvelapp.
 * Primera visita de la sesión: el cielo está cubierto de nubes; se abren hacia
 * los lados y aparecen el logo de AlVelAl y el lema. Después el logo sube y,
 * sobre el mismo paisaje, salen las burbujas y las opciones de siempre.
 * Se puede saltar con un toque. Con "reducir movimiento", va directo al menú.
 */
type Phase = "cubierto" | "abriendo" | "logo" | "menu";

const MIN_COVER_MS = 900;
const MAX_WAIT_MS = 3000;
const OPEN_MS = 1900;
const LOGO_MS = 1300;

// Nubes que tapan el cielo: 8 filas x 5. Posiciones fijas (iguales en servidor y navegador).
const NUBES = Array.from({ length: 40 }, (_, i) => {
  const row = Math.floor(i / 5);
  const col = i % 5;
  const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const left = -14 + col * 22 + (row % 2 ? 9 : 0) + (r(1) - 0.5) * 8;
  const center = left + 22;
  return {
    sprite: (i * 3 + row) % 8 + 1,
    top: -8 + row * 13.5 + (r(2) - 0.5) * 5,
    left,
    side: center < 50 ? -1 : 1,
    dur: 1.25 + r(3) * 0.7,
    delay: r(4) * 0.35 + Math.abs(center - 50) / 50 * -0.1 + 0.1,
    flip: r(5) > 0.5,
    lift: (r(6) - 0.5) * 6,
  };
});

export function HubScene({ top, panel }: { top: React.ReactNode; panel: React.ReactNode }) {
  const t = useTranslations("hub");
  const [phase, setPhase] = useState<Phase>("cubierto");
  const [heroShift, setHeroShift] = useState(0);
  const hero = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  // Cuánto hay que bajar el logo para que quede en el centro de la pantalla durante la intro.
  useLayoutEffect(() => {
    const measure = () => {
      const el = hero.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setHeroShift(window.innerHeight / 2 - (r.top + window.scrollY + r.height / 2));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    let seen = false;
    try {
      seen = Boolean(sessionStorage.getItem(SEEN_KEY));
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (seen || reduced) {
      setPhase("menu");
      return;
    }
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    const start = performance.now();
    const open = () => {
      const wait = Math.max(0, MIN_COVER_MS - (performance.now() - start));
      at(wait, () => {
        setPhase("abriendo");
        at(OPEN_MS, () => {
          setPhase("logo");
          at(LOGO_MS, () => setPhase("menu"));
        });
      });
    };
    if (document.readyState === "complete") open();
    else {
      const onLoad = () => open();
      window.addEventListener("load", onLoad, { once: true });
      at(MAX_WAIT_MS, () => {
        window.removeEventListener("load", onLoad);
        open();
      });
    }
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  const skip = () => {
    if (phase === "menu") return;
    timers.current.forEach(clearTimeout);
    setPhase("menu");
  };

  const intro = phase !== "menu";
  const cloudsGone = phase === "logo" || phase === "menu";
  const ease = "cubic-bezier(.62,.04,.28,1)";

  return (
    <>
      {/* Capa de nubes que se abre */}
      {phase !== "menu" ? (
        <div
          data-loading-screen
          role="button"
          tabIndex={0}
          aria-label={t("skip")}
          onClick={skip}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && skip()}
          className="fixed inset-0 z-50 cursor-pointer overflow-hidden"
          style={{ pointerEvents: cloudsGone ? "none" : "auto" }}
        >
          <div
            className="absolute inset-0 bg-[linear-gradient(#DDE9F5,#F2F6FA_55%,#E4ECF4)]"
            style={{ opacity: phase === "cubierto" ? 1 : 0, transition: `opacity 900ms ease-out 150ms` }}
          />
          {NUBES.map((c, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={`/art/nube-${c.sprite}.png`}
              alt=""
              draggable={false}
              className="pixelated absolute will-change-transform"
              style={{
                top: `${c.top}%`,
                left: `${c.left}%`,
                width: "clamp(230px, 58vw, 520px)",
                transform:
                  phase === "cubierto"
                    ? `translate3d(0,0,0) scale(${c.flip ? "-1.15, 1.15" : "1.15"})`
                    : `translate3d(${c.side * (70 + Math.abs(c.left - 40))}vw, ${c.lift}vh, 0) scale(${c.flip ? "-1, 1" : "1"})`,
                transition: `transform ${c.dur}s ${ease} ${c.delay}s`,
              }}
            />
          ))}
          <p className="sr-only" aria-live="polite">{t("loading")}</p>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-2" onClick={intro ? skip : undefined}>
        <div
          data-intro-menu
          className="transition-[opacity,transform] duration-700"
          style={{ opacity: intro ? 0 : 1 }}
        >
          {top}
        </div>

        {/* Logo de AlVelAl y lema: centrados durante la intro, arriba en el menú */}
        <div
          ref={hero}
          data-intro-hero
          className="flex flex-col items-center gap-1 text-center"
          style={{
            transform: intro ? `translateY(${heroShift}px) scale(1.45)` : "none",
            opacity: phase === "cubierto" ? 0 : 1,
            transition: `transform 1100ms ${ease}, opacity 900ms ease-out ${phase === "abriendo" ? "500ms" : "0ms"}`,
          }}
        >
          <Image
            src="/brand/alvelal-blanco.webp"
            alt="AlVelAl"
            width={900}
            height={349}
            priority
            className="h-auto w-[min(62vw,280px)] drop-shadow-[0_2px_10px_rgb(25_55_100/0.45)]"
          />
          <p className="font-pixel text-[19px] leading-tight text-white drop-shadow-[0_1px_6px_rgb(25_55_100/0.7)]">
            {t("motto")}
          </p>
        </div>

        <div
          data-intro-menu
          className="flex flex-col gap-4"
          style={{
            opacity: intro ? 0 : 1,
            transform: intro ? "translateY(24px)" : "none",
            transition: `opacity 800ms ease-out 250ms, transform 900ms ${ease} 250ms`,
          }}
        >
          <HubOrbit />
          {panel}
        </div>
      </div>
    </>
  );
}
