"use client";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { HubOrbit } from "./HubOrbit";

export const SEEN_KEY = "alvelapp-carga-vista";

/**
 * Inicio de Alvelapp.
 * Primera visita de la sesión: el cielo está cubierto de nubes; se abren hacia
 * los lados y aparecen el logo de AlVelAl y el lema. Después el logo se encoge
 * hasta quedar dentro de la burbuja del centro («La asociación»), el lema baja
 * bajo las burbujas y salen las demás burbujas y el tablón de avisos.
 * Se puede saltar con un toque. Con "reducir movimiento", va directo al menú.
 */
type Phase = "cubierto" | "abriendo" | "logo" | "menu";

const MIN_COVER_MS = 900;
const MAX_WAIT_MS = 3000;
const OPEN_MS = 1900;
const LOGO_MS = 1300;
const LOGO_IN_SPHERE = 0.8; // ancho del logo dentro de la burbuja del centro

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

export function HubScene({ top, board }: { top: React.ReactNode; board: React.ReactNode }) {
  const t = useTranslations("hub");
  const [phase, setPhase] = useState<Phase>("cubierto");
  const [shift, setShift] = useState({ lx: 0, ly: 0, ls: 2.5, my: 0 });
  const centerRef = useRef<HTMLDivElement>(null);
  const mottoBox = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  // Dónde tienen que estar el logo y el lema durante la intro (en el centro de la pantalla).
  useLayoutEffect(() => {
    const measure = () => {
      const c = centerRef.current?.getBoundingClientRect();
      const m = mottoBox.current?.getBoundingClientRect();
      if (!c || !m || !c.width) return;
      const vw = window.innerWidth;
      const cy = window.innerHeight / 2 - 30;
      const introW = Math.min(vw * 0.78, 380);
      const introH = (introW * 349) / 900;
      setShift({
        lx: vw / 2 - (c.left + c.width / 2),
        ly: cy - (c.top + window.scrollY + c.height / 2),
        ls: introW / (c.width * LOGO_IN_SPHERE),
        my: cy + introH / 2 + 18 - (m.top + window.scrollY),
      });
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
  const heroFade = `opacity 900ms ease-out ${phase === "abriendo" ? "500ms" : "0ms"}`;

  const logo = (
    <span
      data-intro-hero
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      style={{
        transform: intro ? `translate(${shift.lx}px, ${shift.ly}px) scale(${shift.ls})` : "none",
        opacity: phase === "cubierto" ? 0 : 1,
        transition: `transform 1200ms ${ease}, ${heroFade}`,
      }}
    >
      <Image
        src="/brand/alvelal-blanco.webp"
        alt="AlVelAl"
        width={900}
        height={349}
        priority
        className="h-auto drop-shadow-[0_1px_3px_rgb(20_60_20/0.55)]"
        style={{ width: `${LOGO_IN_SPHERE * 100}%` }}
      />
    </span>
  );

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

      <div className="mx-auto flex max-w-3xl flex-col gap-3 overflow-x-clip px-4 pt-2 lg:max-w-6xl" onClick={intro ? skip : undefined}>
        <div data-intro-menu className="mx-auto w-full max-w-3xl transition-opacity duration-700" style={{ opacity: intro ? 0 : 1 }}>
          {top}
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)_minmax(0,1fr)] lg:gap-8">
          <div className="hidden lg:block" />
          <div className="flex flex-col items-center gap-5">
            <HubOrbit intro={intro} logo={logo} centerRef={centerRef} />
            {/* El lema: en el centro con el logo durante la intro; luego, bajo las burbujas */}
            <div ref={mottoBox} className="w-full">
              <p
                data-intro-hero
                className="text-center font-pixel text-[21px] leading-tight lg:whitespace-nowrap lg:text-[24px] text-white drop-shadow-[0_1px_6px_rgb(25_55_100/0.75)]"
                style={{
                  transform: intro ? `translateY(${shift.my}px) scale(1.12)` : "none",
                  opacity: phase === "cubierto" ? 0 : 1,
                  transition: `transform 1200ms ${ease}, ${heroFade}`,
                }}
              >
                {t("motto")}
              </p>
            </div>
          </div>
          <div
            data-intro-menu
            className="lg:mt-4"
            style={{
              opacity: intro ? 0 : 1,
              transition: "opacity 800ms ease-out 450ms",
            }}
          >
            {board}
          </div>
        </div>
      </div>
    </>
  );
}
