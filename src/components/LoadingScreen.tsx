"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Cloud } from "./pixel/Cloud";

const MIN_MS = 1500;
const OPEN_MS = 900;
const HOLD_MS = 600;
const FADE_MS = 400;

export const SEEN_KEY = "alvelapp-carga-vista";

type Phase = "loading" | "opening" | "fading" | "done";

// [top en %, izquierda en %, ancho en %] para las nubes de la mitad izquierda.
const CLOUD_PX = 240; // ancho aproximado de cada nube en pantalla

/** Reparte nubes en una cuadrícula que cubre media pantalla, sea cual sea su tamaño. */
function cloudGrid(w: number, h: number) {
  const half = w * 0.5;
  const cols = Math.max(1, Math.round(half / (CLOUD_PX * 0.7)));
  const cw = (half * 1.5) / cols; // sobresalen del borde para encajar como algodón
  const rows = Math.ceil(h / (cw * 0.42)) + 1;
  const out: { top: number; left: number; width: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const jitter = r % 2 ? -0.12 : 0.06;
      out.push({
        top: (r / (rows - 1)) * 100 - 8,
        left: ((c + jitter) * cw * 0.66 / half) * 100 - (cols > 1 ? 10 : 0),
        width: (cw / half) * 100,
      });
    }
  }
  return out;
}

/**
 * Pantalla de carga real: nubes pixel art que se abren y dejan ver el logo.
 * Dura lo que tarde en cargar la página (mínimo 1,5 s) y se puede saltar
 * con un toque en cuanto todo está listo.
 */
export function LoadingScreen() {
  const t = useTranslations("loading");
  const [phase, setPhase] = useState<Phase>("loading");
  const [ready, setReady] = useState(false);
  const timers = useRef<number[]>([]);
  const [clouds, setClouds] = useState(() => cloudGrid(390, 844));

  useEffect(() => {
    const update = () => setClouds(cloudGrid(window.innerWidth, window.innerHeight));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    // Solo se muestra en la primera carga de cada visita.
    try {
      if (sessionStorage.getItem(SEEN_KEY)) {
        setPhase("done");
        return;
      }
    } catch {}
    const pending = timers.current;
    const start = performance.now();
    const pageLoaded = new Promise<void>((resolve) => {
      if (document.readyState === "complete") resolve();
      else window.addEventListener("load", () => resolve(), { once: true });
    });
    const fontsLoaded = document.fonts?.ready ?? Promise.resolve();
    let cancelled = false;
    Promise.all([pageLoaded, fontsLoaded]).then(() => {
      if (cancelled) return;
      const wait = Math.max(0, MIN_MS - (performance.now() - start));
      pending.push(window.setTimeout(() => setReady(true), wait));
    });
    return () => {
      cancelled = true;
      pending.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    if (!ready || phase !== "loading") return;
    setPhase("opening");
    timers.current.push(window.setTimeout(() => setPhase("fading"), OPEN_MS + HOLD_MS));
    timers.current.push(window.setTimeout(() => setPhase("done"), OPEN_MS + HOLD_MS + FADE_MS));
  }, [ready, phase]);

  const skip = useCallback(() => {
    if (!ready) return;
    timers.current.forEach(clearTimeout);
    setPhase("done");
  }, [ready]);

  useEffect(() => {
    if (phase !== "done") return;
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
  }, [phase]);

  if (phase === "done") return null;
  const open = phase !== "loading";

  return (
    <div
      data-loading-screen
      role="status"
      aria-live="polite"
      aria-label={ready ? t("ready") : t("loading")}
      onClick={skip}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " " || e.key === "Escape") && skip()}
      tabIndex={-1}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#BFE3F8] transition-opacity"
      style={{ opacity: phase === "fading" ? 0 : 1, transitionDuration: `${FADE_MS}ms`, cursor: ready ? "pointer" : "progress" }}
    >
      <noscript>
        <style>{`[role=status]{display:none!important}`}</style>
      </noscript>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6">
        <Image
          src="/brand/logo-pixel-oliva.png"
          alt="Alvelapp"
          width={159 * 2}
          height={50 * 2}
          priority
          className="pixelated h-auto w-[min(78vw,360px)]"
        />
        <p className="font-pixel text-lg text-oliva-osc">{t("tagline")}</p>
      </div>

      {(["left", "right"] as const).map((side) => (
        <div
          key={side}
          aria-hidden
          className="absolute inset-y-0 bg-white transition-transform"
          style={{
            [side]: 0,
            width: "50%",
            transform: open
              ? `translateX(${side === "left" ? "-190%" : "190%"})`
              : "translateX(0)",
            transitionDuration: `${OPEN_MS}ms`,
            transitionTimingFunction: "steps(9, end)",
          }}
        >
          {clouds.map(({ top, left, width }, i) => (
            <Cloud
              key={i}
              width={100}
              className="nube absolute h-auto"
              style={{
                top: `${top}%`,
                [side === "left" ? "left" : "right"]: `${left}%`,
                width: `${width}%`,
                transform: side === "right" ? "scaleX(-1)" : undefined,
                animationDelay: `${(i % 6) * 0.25}s`,
              }}
            />
          ))}
        </div>
      ))}

      <p
        className="absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] text-center font-pixel text-base text-oliva-osc transition-opacity"
        style={{ opacity: ready && !open ? 1 : 0 }}
      >
        {t("tapToSkip")}
      </p>

      <style>{`
        @keyframes nube-flota { 0%,100% { translate: 0 0 } 50% { translate: 0 -6px } }
        .nube { animation: nube-flota 2.4s steps(4, jump-none) infinite; }
        @media (prefers-reduced-motion: reduce) { .nube { animation: none } }
      `}</style>
    </div>
  );
}
