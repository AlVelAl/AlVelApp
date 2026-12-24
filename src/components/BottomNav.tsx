"use client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { SectionId } from "@/lib/sections";
import { burbuja } from "@/lib/arte";

// Las mismas esferas que en el inicio, con su nombre debajo. En el centro, la bola grande con el
// logo de AlVelAl, que lleva al inicio; tres a cada lado.
const IZQUIERDA: { id: SectionId; href: string }[] = [
  { id: "tablon", href: "/tablon" },
  { id: "servicios", href: "/servicios" },
  { id: "mapa", href: "/mapa" },
];
const DERECHA: { id: SectionId; href: string }[] = [
  { id: "club", href: "/club" },
  { id: "miespacio", href: "/mi-espacio" },
  { id: "colabora", href: "/colabora" },
];

/**
 * Barra de abajo. No sale en el inicio (allí ya están las esferas); en el resto de
 * ventanas lleva a cada sección, y la bola grande del centro vuelve al inicio.
 * Fondo: crema con un tramado pixel art muy suave (textura-barra.png, scripts/art/textures.py).
 */
export function BottomNav() {
  const t = useTranslations("sections");
  const tc = useTranslations("common");
  const pathname = usePathname();
  if (pathname === "/") return null;
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const item = (s: { id: SectionId; href: string }) => {
    const active = isActive(s.href);
    return (
      <li key={s.id} className="min-w-0">
        <Link
          href={s.href}
          aria-current={active ? "page" : undefined}
          className="group flex h-[72px] flex-col items-center justify-center gap-0.5 px-0.5 pt-1"
        >
          <span className="relative block h-9 w-9 sm:h-10 sm:w-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={burbuja(s.id)}
              alt=""
              width={38}
              height={38}
              draggable={false}
              className={`pixelated h-full w-full drop-shadow-[0_3px_3px_rgb(20_50_90/0.3)] transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-90 ${active ? "-translate-y-0.5" : ""}`}
            />
          </span>
          <span
            className={`w-full text-center text-[10.5px] leading-[1.1] sm:text-[12px] ${active ? "font-bold text-oliva" : "text-gris group-hover:text-tinta"}`}
          >
            {t(`${s.id}.short`)}
          </span>
          <span aria-hidden className={`h-[3px] w-4 rounded-full ${active ? "bg-oliva" : "bg-transparent"}`} />
        </Link>
      </li>
    );
  };


  return (
    <>
      {/* Hueco al final de la página para que la barra no tape el contenido */}
      <div aria-hidden className="h-24" />
      <nav
        aria-label={t("navLabel")}
        className="barra-abajo fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-linea shadow-[0_-6px_20px_-12px_rgb(60_50_30/0.35)] pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-3xl grid-cols-[1fr_1fr_1fr_64px_1fr_1fr_1fr] sm:grid-cols-[1fr_1fr_1fr_88px_1fr_1fr_1fr]">
          {IZQUIERDA.map(item)}
          {/* En el centro, la esfera grande con el logo de AlVelAl: vuelve al inicio */}
          <li className="relative flex justify-center">
            <Link href="/" className="group absolute -top-4 flex flex-col items-center gap-0.5">
              <span className="relative flex h-[58px] w-[58px] items-center justify-center sm:h-[64px] sm:w-[64px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={burbuja("asociacion")}
                  alt=""
                  draggable={false}
                  className="pixelated absolute inset-0 h-full w-full drop-shadow-[0_3px_4px_rgb(40_30_10/0.35)] transition-transform duration-150 group-hover:-translate-y-0.5 group-active:scale-95"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/alvelal-blanco.webp" alt="" draggable={false} className="relative w-[78%] drop-shadow-[0_1px_2px_rgb(20_60_20/0.6)] transition-transform duration-150 group-hover:-translate-y-0.5" />
              </span>
              <span className="whitespace-nowrap text-center text-[10.5px] font-bold leading-[1.1] text-oliva group-hover:text-tinta sm:text-[12px]">
                {tc("home")}
              </span>
              <span aria-hidden className="h-[3px] w-4 rounded-full bg-transparent" />
            </Link>
          </li>
          {DERECHA.map(item)}
        </ul>
      </nav>
    </>
  );
}
