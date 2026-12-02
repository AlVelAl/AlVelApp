"use client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { SECTIONS } from "@/lib/sections";
import { PixelIcon } from "./pixel/PixelIcon";

/** Barra inferior fija: las 5 secciones y, en el centro, el botón de inicio con el logo de AlVelAl. */
export function BottomNav() {
  const t = useTranslations("sections");
  const pathname = usePathname();
  const tc = useTranslations("common");
  const items = SECTIONS.filter((s) => s.nav);
  const item = (s: (typeof SECTIONS)[number]) => {
    const active = pathname === s.href || pathname.startsWith(`${s.href}/`);
    return (
      <li key={s.id}>
        <Link
          href={s.href}
          aria-current={active ? "page" : undefined}
          className={`flex h-16 flex-col items-center justify-center gap-1 text-[12px] leading-none ${
            active ? "font-bold text-oliva" : "text-gris"
          }`}
        >
          <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${active ? "bg-oliva-suave" : ""}`}>
            <PixelIcon name={s.icon} px={2} className={active ? "" : "opacity-80 saturate-[0.85]"} />
          </span>
          <span className="w-full truncate px-0.5 text-center">{t.has(`${s.id}.nav`) ? t(`${s.id}.nav` as "tablon.short") : t(`${s.id}.short`)}</span>
        </Link>
      </li>
    );
  };
  return (
    <nav
      aria-label={t("navLabel")}
      className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-linea bg-papel/95 shadow-[0_-6px_20px_-12px_rgb(60_50_30/0.35)] backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-[1.5fr_1.5fr_72px_1fr_1fr_1fr] sm:grid-cols-[1.5fr_1.5fr_96px_1fr_1fr_1fr]">
        {items.slice(0, 2).map(item)}
        {/* En el centro, el botón para volver al inicio: la burbuja con el logo de AlVelAl.
            A la izquierda 2 secciones y a la derecha 3: las de la izquierda son más anchas
            para que el botón quede justo en medio. */}
        <li className="relative flex justify-center">
          <Link
            href="/"
            aria-label={tc("home")}
            aria-current={pathname === "/" ? "page" : undefined}
            className="absolute -top-5 flex h-[66px] w-[66px] items-center justify-center rounded-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/burbuja-asociacion.png" alt="" className="pixelated absolute inset-0 h-full w-full drop-shadow-[0_3px_4px_rgb(40_30_10/0.35)]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/alvelal-blanco.webp" alt="" className="relative w-[78%] drop-shadow-[0_1px_2px_rgb(20_60_20/0.6)]" />
          </Link>
        </li>
        {items.slice(2).map(item)}
      </ul>
    </nav>
  );
}
