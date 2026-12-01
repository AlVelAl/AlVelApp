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
      className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-tinta bg-papel pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {SECTIONS.map((s) => {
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
                  className={`flex h-8 w-10 items-center justify-center ${active ? "bg-oliva-suave" : ""}`}
                >
                  <PixelIcon
                    name={s.icon}
                    px={2}
                    color={active ? "#2F4723" : "#6B6654"}
                    highlight={active ? s.palette.light : "#FFFFFF"}
                    shade={active ? s.palette.shade : "#6B6654"}
                  />
                </span>
                <span className="w-full truncate px-0.5 text-center">{t(`${s.id}.short`)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
