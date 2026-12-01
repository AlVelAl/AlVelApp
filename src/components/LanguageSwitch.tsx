"use client";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { PixelIcon } from "./pixel/PixelIcon";

export function LanguageSwitch({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const next = locale === "es" ? "en" : "es";
  return (
    <button
      type="button"
      onClick={() => {
        const qs = params.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { locale: next });
      }}
      aria-label={t("switchLanguage")}
      className={`flex h-11 min-w-11 items-center justify-center gap-1.5 px-2 font-pixel text-sm ${
        tone === "dark" ? "text-crema" : "text-tinta"
      }`}
    >
      <PixelIcon name="globe" px={2} />
      {next.toUpperCase()}
    </button>
  );
}
