import Image from "next/image";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "./LanguageSwitch";
import { NotificationBell } from "./avisos/NotificationBell";

/** Cabecera de las secciones: logo (vuelve al hub), título e idioma. */
export async function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = await getTranslations("common");
  return (
    <header className="bg-oliva text-crema">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pt-3">
        <Link href="/" aria-label={t("backToHub")} className="flex h-11 items-center">
          <Image
            src="/brand/logo-pixel-crema.png"
            alt="Alvelapp"
            width={159 * 0.75}
            height={50 * 0.75}
            className="pixelated"
            priority
          />
        </Link>
        <div className="flex items-center gap-1">
          <NotificationBell />
          <Suspense>
            <LanguageSwitch />
          </Suspense>
        </div>
      </div>
      <div className="mx-auto max-w-3xl px-4 pb-5 pt-2">
        <h1 className="font-pixel text-2xl leading-tight">{title}</h1>
        {subtitle ? <p className="mt-1 text-[15px] text-oliva-suave">{subtitle}</p> : null}
      </div>
      <svg
        viewBox="0 0 390 16"
        preserveAspectRatio="none"
        aria-hidden
        className="block h-3 w-full"
        shapeRendering="crispEdges"
      >
        <path d="M0 8H40V4H72V0H96V4H120V8H160V4H200V0H232V4H264V8H304V4H344V0H372V4H390V16H0Z" fill="#F7F2E8" />
      </svg>
    </header>
  );
}
