"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SECTIONS } from "@/lib/sections";
import { PixelIcon } from "./pixel/PixelIcon";
import { PixelSphere } from "./pixel/PixelSphere";

const AUTO_DEG_PER_SEC = 3; // una vuelta cada 2 minutos: "muy despacio"
const TAP_THRESHOLD_PX = 10; // por debajo es un toque; por encima, un arrastre
const FRICTION = 0.94; // inercia: cuánto tarda en frenar tras soltar
const RADIUS = 0.36; // radio de la órbita, en proporción al tamaño del hub
const SPHERE = 0.27; // diámetro de cada burbuja, en proporción

/**
 * Menú principal: el logo en el centro y 5 burbujas girando despacio.
 * Se pueden arrastrar para girarlas (con inercia). Un toque abre la sección.
 */
export function HubOrbit() {
  const t = useTranslations("sections");
  const ring = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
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
  });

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

    function place() {
      const size = s.size;
      const r = size * RADIUS;
      const d = size * SPHERE;
      items.current.forEach((li, i) => {
        if (!li) return;
        const a = ((s.angle + i * (360 / SECTIONS.length)) * Math.PI) / 180;
        const x = size / 2 + r * Math.cos(a) - d / 2;
        const y = size / 2 + r * Math.sin(a) - d / 2;
        li.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
        li.style.width = li.style.height = `${d}px`;
      });
    }

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - prev) / 1000;
      prev = now;
      if (!s.dragging) {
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
    if (e.button !== 0) return;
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
      className="relative mx-auto aspect-square w-full max-w-[440px] touch-none select-none"
      style={{
        backgroundImage: "radial-gradient(#E2D6BC 1.5px, transparent 1.6px)",
        backgroundSize: "14px 14px",
      }}
    >
      <div
        aria-hidden
        className="absolute rounded-full border-[3px] border-dashed border-[#D8CAA9]"
        style={{ inset: `${(0.5 - RADIUS) * 100}%` }}
      />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="flex aspect-square w-[34%] items-center justify-center rounded-full border-[3px] border-tinta bg-crema shadow-[4px_4px_0_#26261F]">
          <Image
            src="/brand/logo-pixel-oliva.png"
            alt="Alvelapp"
            width={159}
            height={50}
            priority
            className="pixelated h-auto w-[86%]"
          />
        </div>
      </div>
      <ul aria-label={t("navLabel")}>
        {SECTIONS.map((sec, i) => (
          <li
            key={sec.id}
            ref={(el) => {
              items.current[i] = el;
            }}
            className="absolute left-0 top-0 will-change-transform"
            style={{ width: 0, height: 0 }}
          >
            <Link
              href={sec.href}
              draggable={false}
              className="group relative block h-full w-full rounded-full"
              aria-label={t(`${sec.id}.long`)}
            >
              <SphereFill sec={sec} />
              <span className="absolute inset-0 flex items-center justify-center pb-[12%] transition-transform group-active:scale-95">
                <PixelIcon
                  name={sec.icon}
                  px={3}
                  color="#26261F"
                  highlight={sec.palette.light}
                  shade={sec.palette.shade}
                />
              </span>
              <span className="pixel-box-sm absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap bg-papel px-1.5 py-0.5 font-pixel text-[13px] leading-none text-tinta">
                {t(`${sec.id}.short`)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SphereFill({ sec }: { sec: (typeof SECTIONS)[number] }) {
  // La burbuja ocupa todo el <li>; el SVG escala solo (viewBox 16x16).
  return (
    <span aria-hidden className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full">
      <PixelSphere palette={sec.palette} size={16} />
    </span>
  );
}
