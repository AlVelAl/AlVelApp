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
type Phase = "cubierto" | "abriendo" | "logo" | "bajando" | "menu";

// Las nubes hacen de pantalla de carga: se abren cuando la página y lo primero del recorrido
// de abajo están cargados («viaje-listo»), cuanto antes mejor, y como mucho a los MAX_WAIT_MS.
const MIN_COVER_MS = 350;
const MAX_WAIT_MS = 8000;
const OPEN_MS = 2000;
const LOGO_MS = 1300;
const DOWN_MS = 1200;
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
    dur: 1.6 + r(3) * 0.8,
    delay: r(4) * 0.45 + (1 - Math.abs(center - 50) / 50) * 0.25,
    alpha: 0.72 + r(7) * 0.18,
    flip: r(5) > 0.5,
    lift: (r(6) - 0.5) * 6,
  };
});

export function HubScene({ top, board }: { top: React.ReactNode; board: React.ReactNode }) {
  const t = useTranslations("hub");
  const [phase, setPhase] = useState<Phase>("cubierto");
  // Recorrido del logo y del lema desde el centro de la pantalla hasta su sitio en el menú
  const [fly, setFly] = useState({ mx: 0, my: 0, ms: 1 });
  const centerRef = useRef<HTMLDivElement>(null);
  const motto = useRef<HTMLParagraphElement>(null);
  const introLogo = useRef<HTMLDivElement>(null); // hueco del logo grande en el centro de la pantalla
  const logoRef = useRef<HTMLSpanElement>(null); // el logo de verdad, dentro de la burbuja
  const introMotto = useRef<HTMLParagraphElement>(null);
  const timers = useRef<number[]>([]);

  // El logo es una sola pieza: el que está dentro de la burbuja. Mientras dura la intro se
  // agranda y se coloca en el centro de la pantalla (encima del hueco reservado), midiendo en
  // cada fotograma para que no se mueva aunque la página termine de cargar. Al bajar, solo
  // vuelve a su tamaño normal dentro de la burbuja: no hay cambio de pieza ni saltos.
  useLayoutEffect(() => {
    if (phase !== "cubierto" && phase !== "abriendo" && phase !== "logo") return;
    let raf = 0;
    const place = () => {
      const c = centerRef.current?.getBoundingClientRect();
      const il = introLogo.current?.getBoundingClientRect();
      const node = logoRef.current;
      if (c && il && node && c.width) {
        const dx = il.left + il.width / 2 - (c.left + c.width / 2);
        const dy = il.top + il.height / 2 - (c.top + c.height / 2);
        const s = il.width / (c.width * LOGO_IN_SPHERE);
        node.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
      }
      raf = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // Justo antes de bajar, se mide dónde está el lema de la intro y dónde tiene que acabar.
  useLayoutEffect(() => {
    if (phase !== "bajando") return;
    const m = motto.current?.getBoundingClientRect();
    const im = introMotto.current?.getBoundingClientRect();
    if (!m || !im) return;
    const cx = (r: DOMRect) => r.left + r.width / 2;
    const cy = (r: DOMRect) => r.top + r.height / 2;
    setFly({
      mx: cx(m) - cx(im),
      my: cy(m) - cy(im),
      ms: m.height / im.height,
    });
  }, [phase]);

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
    // Solo una vez: si la página carga antes del tiempo máximo, el aviso de "load" y el
    // temporizador de reserva llamarían los dos a open() y la intro se repetiría a medias.
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      const wait = Math.max(0, MIN_COVER_MS - (performance.now() - start));
      at(wait, () => {
        setPhase("abriendo");
        at(OPEN_MS, () => {
          setPhase("logo");
          at(LOGO_MS, () => {
            setPhase("bajando");
            at(DOWN_MS + 80, () => setPhase("menu"));
          });
        });
      });
    };
    let cargada = document.readyState === "complete";
    let viaje = Boolean((window as unknown as { __viajeListo?: boolean }).__viajeListo);
    const probar = () => cargada && viaje && open();
    const onLoad = () => {
      cargada = true;
      probar();
    };
    const onViaje = () => {
      viaje = true;
      probar();
    };
    window.addEventListener("load", onLoad, { once: true });
    window.addEventListener("viaje-listo", onViaje, { once: true });
    at(MAX_WAIT_MS, open);
    probar();
    const list = timers.current;
    return () => {
      list.forEach(clearTimeout);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("viaje-listo", onViaje);
    };
  }, []);

  // Mientras están las nubes no se puede bajar (Miguel, 20-12)
  useEffect(() => {
    if (phase === "menu") return;
    const html = document.documentElement;
    window.scrollTo(0, 0);
    const antes = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = antes;
    };
  }, [phase === "menu"]); // eslint-disable-line react-hooks/exhaustive-deps

  const skip = () => {
    if (phase === "menu") return;
    timers.current.forEach(clearTimeout);
    setPhase("menu");
  };

  const intro = phase !== "menu";
  // Avisa al recorrido de que el menú ya está a la vista (la invitación a bajar sale la última)
  useEffect(() => {
    if (intro) return;
    (window as unknown as { __menuListo?: boolean }).__menuListo = true;
    window.dispatchEvent(new Event("menu-listo"));
  }, [intro]);
  const covered = phase === "cubierto";
  const down = phase === "bajando";
  const ease = "cubic-bezier(.62,.04,.28,1)";
  const soft = "cubic-bezier(.33,0,.2,1)";
  const shown = phase === "abriendo" || phase === "logo" || down;
  // Mientras se ve el menú, logo y lema están en su sitio (dentro de la página)
  const inPlace = { opacity: intro ? 0 : 1 };

  const logo = (
    <span
      ref={logoRef}
      data-intro-hero
      className="pointer-events-none absolute inset-0 z-[45] flex items-center justify-center"
      style={{
        opacity: phase === "cubierto" ? 0 : 1,
        transformOrigin: "center",
        ...(down || !intro ? { transform: "none" } : {}),
        transition: down ? `transform ${DOWN_MS}ms ${ease}` : intro ? "opacity 1000ms ease-out 600ms" : "none",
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
      {phase !== "menu" ? (
        <>
          {/* Capa de nubes que se abre */}
          <div
            data-loading-screen
            role="button"
            tabIndex={0}
            aria-label={t("skip")}
            onClick={skip}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && skip()}
            className="fixed inset-0 z-50 cursor-pointer overflow-hidden"
            style={{ pointerEvents: covered || phase === "abriendo" ? "auto" : "none" }}
          >
            <div
              className="absolute inset-0 bg-[linear-gradient(rgb(221_233_245/0.82),rgb(242_246_250/0.86)_55%,rgb(228_236_244/0.82))]"
              style={{ opacity: covered ? 1 : 0, transition: `opacity 1400ms ${soft} 100ms` }}
            />
            {NUBES.map((c, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={`/art/nube-${c.sprite}.png`}
                alt=""
                draggable={false}
                className="pixelated absolute will-change-[transform,opacity]"
                style={{
                  top: `${c.top}%`,
                  left: `${c.left}%`,
                  width: "clamp(230px, 58vw, 520px)",
                  opacity: covered ? c.alpha : 0,
                  transform: covered
                    ? `translate3d(0,0,0) scale(${c.flip ? "-1.1, 1.1" : "1.1"})`
                    : `translate3d(${c.side * (14 + Math.abs(c.left - 40) * 0.35)}vw, ${c.lift * 0.5}vh, 0) scale(${c.flip ? "-1.25, 1.25" : "1.25"})`,
                  transition: `transform ${c.dur + 0.6}s ${soft} ${c.delay}s, opacity ${c.dur}s ease-in ${c.delay + 0.15}s`,
                }}
              />
            ))}
            <p className="sr-only" aria-live="polite">{t("loading")}</p>
          </div>

          {/* Logo y lema de la intro: fijos en el centro de la pantalla, luego vuelan a su sitio */}
          <div data-loading-screen aria-hidden className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 pb-[60px]">
            {/* Hueco del logo grande: el logo de la burbuja se coloca encima */}
            <div ref={introLogo} className="aspect-[900/349] w-[min(78vw,380px)]" />
            <p
              ref={introMotto}
              className="w-full max-w-3xl px-4 text-center font-pixel text-[21px] leading-tight text-white drop-shadow-[0_1px_6px_rgb(25_55_100/0.75)] sm:text-[24px]"
              style={{
                opacity: shown ? 1 : 0,
                transform: down ? `translate(${fly.mx}px, ${fly.my}px) scale(${fly.ms})` : "none",
                transition: down ? `transform ${DOWN_MS}ms ${ease}` : `opacity 1000ms ease-out 900ms`,
              }}
            >
              {t("motto")}
            </p>
          </div>
        </>
      ) : null}

      <div className="mx-auto flex max-w-3xl flex-col gap-3 overflow-x-clip px-4 pt-2" onClick={intro ? skip : undefined}>
        {/* data-viaje-*: lo que el viaje del inicio apaga o sube al empezar a bajar, y devuelve al final */}
        <div data-viaje-apaga className="w-full">
          <div data-intro-menu className="w-full" style={{ opacity: intro ? 0 : 1, transition: "opacity 700ms ease-out" }}>
            {top}
          </div>
        </div>

        <div className="flex flex-col items-center gap-5">
          {/* Las noticias, encima de las burbujas */}
          <div data-viaje-noticias className="w-full">
            <div
              data-intro-menu
              className="w-full"
              style={{ opacity: intro ? 0 : 1, transition: "opacity 800ms ease-out 350ms" }}
            >
              {board}
            </div>
          </div>
          <div className="w-full">
            <HubOrbit intro={intro && !down} logo={logo} centerRef={centerRef} />
          </div>
          {/* El lema, bajo las burbujas */}
          <div data-viaje-apaga>
          <p
            ref={motto}
            data-intro-hero
            className="text-center font-pixel text-[21px] leading-tight text-white drop-shadow-[0_1px_6px_rgb(25_55_100/0.75)] sm:text-[24px]"
            style={inPlace}
          >
            {t("motto")}
          </p>
          </div>
        </div>
      </div>
    </>
  );
}
