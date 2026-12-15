import { Suspense } from "react";
import { LanguageSwitch } from "./LanguageSwitch";
import { NotificationBell } from "./avisos/NotificationBell";
import { HomeButton } from "./HomeButton";

/**
 * Cabecera de las secciones: el verde de AlVelAl en degradado por escalones (pixel art),
 * burbuja de la sección, título, avisos, idioma y, arriba a la derecha, el botón de volver
 * al inicio (a las esferas).
 */
export function SectionHeader({ title, subtitle, bubble }: { title: string; subtitle?: string; bubble?: string }) {
  return (
    <header className="cabecera-verde text-crema">
      <div className="relative mx-auto flex max-w-3xl items-center justify-end px-4 pt-3">
        <div className="flex items-center gap-1">
          <NotificationBell />
          <Suspense>
            <LanguageSwitch />
          </Suspense>
          <HomeButton />
        </div>
      </div>
      <div className="relative mx-auto flex max-w-3xl items-center gap-3 px-4 pb-6 pt-1">
        {bubble ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/art/burbuja-${bubble}.png`} alt="" width={60} height={60} className="pixelated h-[60px] w-[60px] shrink-0" />
        ) : null}
        <div className="min-w-0">
          <h1 className="font-pixel text-[28px] leading-tight">{title}</h1>
          {subtitle ? <p className="mt-0.5 text-[15px] text-[#D9E6C6]">{subtitle}</p> : null}
        </div>
      </div>
      <svg
        viewBox="0 0 390 16"
        preserveAspectRatio="none"
        aria-hidden
        className="relative block h-3 w-full"
        shapeRendering="crispEdges"
      >
        <path d="M0 8H40V4H72V0H96V4H120V8H160V4H200V0H232V4H264V8H304V4H344V0H372V4H390V16H0Z" fill="var(--color-crema)" />
      </svg>
    </header>
  );
}
