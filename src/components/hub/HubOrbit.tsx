"use client";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SECTIONS } from "@/lib/sections";
import { SERVICES } from "@/lib/services";

const AUTO_DEG_PER_SEC = 2.2; // una vuelta cada casi 3 minutos: "muy despacio"
const TAP_THRESHOLD_PX = 10; // por debajo es un toque; por encima, un arrastre
const FRICTION = 0.94; // inercia: cuánto tarda en frenar tras soltar
const RADIUS = 0.36; // radio de la órbita, en proporción al tamaño del hub
const SPHERE = 0.27; // diámetro de cada burbuja, en proporción
const CENTER = 0.31; // diámetro de la burbuja del centro
// Con «Servicios» abierto: las demás se apartan y salen los servicios alrededor
const OPEN_RADIUS = 0.53;
const OPEN_SCALE = 0.6;
const OPEN_OPACITY = 0.3;
const SUB_RADIUS = 0.34;
// Un ángulo por servicio, repartidos en círculo empezando arriba
const SUB_ANGLES = SERVICES.map((_, i) => -90 + (360 / SERVICES.length) * i);
const SUB_SPHERE = 0.21;
const OPEN_MS = 650;

// La asociación va en el centro; el resto, girando alrededor.
const CENTRO = SECTIONS.find((s) => s.id === "alvelal")!;
const ORBITA = SECTIONS.filter((s) => s.id !== "alvelal");
const SERV = ORBITA.findIndex((s) => s.id === "servicios");

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Menú principal: la burbuja de «La asociación» en el centro (con el logo de AlVelAl)
 * y las demás girando despacio. Se pueden arrastrar para girarlas (con inercia).
 * Un toque abre la sección. «Servicios» no abre página: para la órbita, se pone en
 * el centro y saca alrededor una burbuja por servicio.
 */
export function HubOrbit({
  intro = false,
  logo,
  centerRef,
}: {
  /** Durante la apertura solo se ve el logo (lo mueve HubScene). */
  intro?: boolean;
  logo?: ReactNode;
  centerRef?: RefObject<HTMLDivElement | null>;
}) {
  const t = useTranslations("sections");
  const ts = useTranslations("servicios");
  const ring = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const subs = useRef<(HTMLLIElement | null)[]>([]);
  const center = useRef<HTMLDivElement>(null);
  const dashed = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const state = useRef({
    angle: -90,
    velocity: 0, // grados por fotograma tras soltar
    dragging: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastAngle: 0,
    lastTime: 0,
    moved: false,
    reduced: false,
    size: 0,
    open: false,
    progress: 0, // 0 cerrado, 1 abierto
  });

  useEffect(() => {
    state.current.open = open;
    if (state.current.reduced) state.current.progress = open ? 1 : 0;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const s = state.current;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    s.reduced = mq.matches;
    const onMq = () => (s.reduced = mq.matches);
    mq.addEventListener("change", onMq);

    const el = ring.current!;
    const ro = new ResizeObserver(() => {
      s.size = el.clientWidth;
      place();
    });
    ro.observe(el);

    function put(li: HTMLElement | null, x: number, y: number, d: number, scale: number, opacity: number) {
      if (!li) return;
      li.style.transform = `translate3d(${Math.round(x - d / 2)}px, ${Math.round(y - d / 2)}px, 0) scale(${scale.toFixed(3)})`;
      li.style.width = li.style.height = `${d}px`;
      li.style.opacity = opacity.toFixed(3);
    }

    function place() {
      const size = s.size;
      const c = size / 2;
      const p = ease(s.progress);
      const d = size * SPHERE;
      ORBITA.forEach((sec, i) => {
        const a = ((s.angle + i * (360 / ORBITA.length)) * Math.PI) / 180;
        const ox = c + size * RADIUS * Math.cos(a);
        const oy = c + size * RADIUS * Math.sin(a);
        if (i === SERV) {
          // Servicios viaja al centro
          put(items.current[i], lerp(ox, c, p), lerp(oy, c, p), lerp(d, size * CENTER, p), 1, 1);
        } else {
          const r = size * lerp(RADIUS, OPEN_RADIUS, p);
          put(items.current[i], c + r * Math.cos(a), c + r * Math.sin(a), d, lerp(1, OPEN_SCALE, p), lerp(1, OPEN_OPACITY, p));
        }
      });
      subs.current.forEach((li, i) => {
        // un poco escalonadas al salir
        const q = Math.min(1, Math.max(0, (s.progress - i * 0.08) / 0.68));
        const a = (SUB_ANGLES[i] * Math.PI) / 180;
        const r = size * SUB_RADIUS * lerp(0.4, 1, ease(q));
        put(li, c + r * Math.cos(a), c + r * Math.sin(a), size * SUB_SPHERE, lerp(0.3, 1, ease(q)), ease(q));
        if (li) li.style.visibility = q > 0 ? "visible" : "hidden";
      });
      if (center.current) {
        center.current.style.opacity = (1 - p).toFixed(3);
        center.current.style.transform = `scale(${lerp(1, 0.6, p).toFixed(3)})`;
        center.current.style.visibility = p >= 1 ? "hidden" : "visible";
      }
      if (dashed.current) dashed.current.style.opacity = (1 - p).toFixed(3);
    }

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - prev) / 1000;
      prev = now;
      // abrir / cerrar Servicios
      const target = s.open ? 1 : 0;
      if (s.progress !== target) {
        const step = (dt * 1000) / OPEN_MS;
        s.progress = s.open ? Math.min(1, s.progress + step) : Math.max(0, s.progress - step);
      }
      if (!s.dragging && !s.open && s.progress === 0) {
        if (Math.abs(s.velocity) > 0.02) {
          s.angle += s.velocity;
          s.velocity *= FRICTION;
        } else if (!s.reduced && !document.hidden) {
          s.angle += AUTO_DEG_PER_SEC * dt;
        }
      }
      place();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mq.removeEventListener("change", onMq);
    };
  }, []);

  function pointerAngle(e: React.PointerEvent) {
    const rect = ring.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2)) * 180) / Math.PI;
  }

  function onPointerDown(e: React.PointerEvent) {
    const s = state.current;
    if (e.button !== 0 || s.open) return;
    s.pointerId = e.pointerId;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.lastAngle = pointerAngle(e);
    s.lastTime = performance.now();
    s.moved = false;
    s.velocity = 0;
  }

  function onPointerMove(e: React.PointerEvent) {
    const s = state.current;
    if (e.pointerId !== s.pointerId) return;
    if (!s.dragging) {
      if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) < TAP_THRESHOLD_PX) return;
      s.dragging = true;
      s.moved = true;
      ring.current!.setPointerCapture(e.pointerId);
    }
    const a = pointerAngle(e);
    let delta = a - s.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    s.angle += delta;
    const now = performance.now();
    const frames = Math.max(1, (now - s.lastTime) / 16.7);
    s.velocity = delta / frames;
    s.lastAngle = a;
    s.lastTime = now;
  }

  function onPointerUp(e: React.PointerEvent) {
    const s = state.current;
    if (e.pointerId !== s.pointerId) return;
    s.dragging = false;
    s.pointerId = -1;
    if (s.reduced) s.velocity = 0;
    if (performance.now() - s.lastTime > 80) s.velocity = 0;
  }

  const bubble = "pixelated absolute inset-0 h-full w-full drop-shadow-[0_6px_8px_rgb(20_50_90/0.35)] transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95";
  const label = "absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 font-pixel leading-tight shadow-[0_3px_10px_-4px_rgb(20_50_90/0.5)]";
  const fade = { opacity: intro ? 0 : 1, transition: "opacity 800ms ease-out 200ms" };

  return (
    <div
      ref={ring}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        // Si ha sido un arrastre, que no se abra la sección.
        if (state.current.moved) {
          e.preventDefault();
          e.stopPropagation();
          state.current.moved = false;
        }
      }}
      className="relative mx-auto aspect-square w-full max-w-[420px] touch-none select-none lg:max-w-[500px]"
    >
      {/* Al tocar fuera de las burbujas con Servicios abierto, se cierra */}
      {open ? <button type="button" aria-label={ts("close")} onClick={() => setOpen(false)} className="absolute -inset-4 cursor-default" /> : null}
      <div data-intro-menu style={fade} className="pointer-events-none absolute inset-0">
        <div
          ref={dashed}
          aria-hidden
          className="absolute rounded-full border-2 border-dashed border-white/55"
          style={{ inset: `${(0.5 - RADIUS) * 100}%` }}
        />
      </div>

      {/* La asociación, en el centro, con el logo de AlVelAl */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div ref={center} className="relative aspect-square" style={{ width: `${CENTER * 100}%` }}>
          <a
            href="#asociacion"
            onClick={(e) => {
              const el = document.getElementById("asociacion");
              if (!el) return;
              e.preventDefault();
              const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              el.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
            }}
            draggable={false}
            tabIndex={open ? -1 : undefined}
            className={`group absolute inset-0 block rounded-full ${open ? "pointer-events-none" : "pointer-events-auto"}`}
            aria-label={t(`${CENTRO.id}.long`)}
          >
            <div ref={centerRef} className="absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/burbuja-asociacion.png" alt="" draggable={false} className={bubble} data-intro-menu style={fade} />
            </div>
            {logo}
            <span className={`${label} bg-oliva text-[15px] text-crema`} data-intro-menu style={fade}>
              AlVelAl
            </span>
          </a>
        </div>
      </div>

      <ul aria-label={t("navLabel")} data-intro-menu style={fade}>
        {ORBITA.map((sec, i) => (
          <li
            key={sec.id}
            ref={(el) => {
              items.current[i] = el;
            }}
            className="absolute left-0 top-0 z-10 will-change-transform"
            style={{ width: 0, height: 0 }}
          >
            {sec.id === "servicios" ? (
              <button
                type="button"
                aria-expanded={open}
                aria-controls="hub-servicios"
                onClick={() => setOpen((o) => !o)}
                className="group relative block h-full w-full rounded-full"
                aria-label={open ? ts("close") : t(`${sec.id}.long`)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/art/burbuja-${sec.id}.png`} alt="" draggable={false} className={bubble} />
                <span className={`${label} bg-papel/95 text-[16px] text-tinta`}>
                  {t(`${sec.id}.short`)}
                  {open ? " ✕" : ""}
                </span>
              </button>
            ) : (
              <Link
                href={sec.href}
                draggable={false}
                tabIndex={open ? -1 : undefined}
                className={`group relative block h-full w-full rounded-full ${open ? "pointer-events-none" : ""}`}
                aria-label={t(`${sec.id}.long`)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/art/burbuja-${sec.id}.png`} alt="" draggable={false} className={bubble} />
                <span className={`${label} bg-papel/95 text-[16px] text-tinta`}>{t(`${sec.id}.short`)}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>

      <ul id="hub-servicios" aria-label={t("servicios.long")}>
        {SERVICES.map((sv, i) => (
          <li
            key={sv.id}
            ref={(el) => {
              subs.current[i] = el;
            }}
            className="absolute left-0 top-0 z-20 will-change-transform"
            style={{ width: 0, height: 0, visibility: "hidden" }}
          >
            <Link href={sv.href} draggable={false} tabIndex={open ? undefined : -1} className="group relative block h-full w-full rounded-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/art/burbuja-${sv.id}.png`} alt="" draggable={false} className={bubble} />
              <span className={`${label} bg-papel/95 text-[14px] text-tinta`}>{ts(`${sv.id}.label`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
