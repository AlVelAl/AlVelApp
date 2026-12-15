"use client";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PixelIcon } from "./pixel/PixelIcon";

/**
 * Botón de «Inicio», arriba a la derecha de cada ventana: vuelve a las esferas del inicio.
 * - "cabecera": sobre el verde de las cabeceras de sección.
 * - "mapa": con el estilo de botones pixel del mapa.
 */
export function HomeButton({ variant = "cabecera" }: { variant?: "cabecera" | "mapa" }) {
  const t = useTranslations("common");
  if (variant === "mapa") {
    return (
      <Link href="/" aria-label={t("home")} title={t("home")} className="px-btn flex h-10 shrink-0 items-center gap-1.5 px-2">
        <PixelIcon name="home" px={2.5} color="#26261F" />
        <span className="px-font hidden text-[16px] leading-none sm:inline">{t("home")}</span>
      </Link>
    );
  }
  return (
    <Link
      href="/"
      aria-label={t("home")}
      title={t("home")}
      className="ml-1 flex h-10 items-center gap-1.5 rounded-[5px] border-2 border-[#D9E6C6]/60 bg-white/10 px-2.5 text-[14px] font-bold text-crema transition-[background-color,border-color] duration-150 hover:border-[#F4E6C4] hover:bg-white/20"
    >
      <PixelIcon name="home" px={2.5} color="#F7F2E8" />
      <span className="hidden sm:inline">{t("home")}</span>
    </Link>
  );
}
