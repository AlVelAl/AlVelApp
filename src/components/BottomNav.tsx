"use client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { SECTIONS } from "@/lib/sections";
import { PixelIcon } from "./pixel/PixelIcon";

/** Barra inferior fija con las 5 secciones. Siempre visible. */
export function BottomNav() {
  const t = useTranslations("sections");
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("navLabel")}
      className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-linea bg-papel/95 shadow-[0_-6px_20px_-12px_rgb(60_50_30/0.35)] backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {SECTIONS.filter((s) => s.nav).map((s) => {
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
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${active ? "bg-oliva-suave" : ""}`}
                >
                  <PixelIcon name={s.icon} px={2} className={active ? "" : "opacity-80 saturate-[0.85]"} />
                </span>
                <span className="w-full truncate px-0.5 text-center">{t.has(`${s.id}.nav`) ? t(`${s.id}.nav` as "tablon.short") : t(`${s.id}.short`)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
