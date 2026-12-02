import { Suspense } from "react";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { HubOrbit } from "@/components/HubOrbit";
import { CallsToAction } from "@/components/CallsToAction";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { NotificationBell } from "@/components/avisos/NotificationBell";
import { getSettings } from "@/lib/data";
import type { Locale } from "@/i18n/routing";

export default async function HubPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations("hub"), getSettings()]);
  const lang = (await getLocale()) as Locale;

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-3">
      <div className="flex items-center justify-between">
        <h1 className="sr-only">Alvelapp</h1>
        <p className="font-pixel text-[15px] text-oliva">{t("greeting")}</p>
        <div className="flex items-center gap-1">
          <NotificationBell tone="light" />
          <Suspense>
            <LanguageSwitch tone="light" />
          </Suspense>
        </div>
      </div>
      <HubOrbit />
      <p className="text-center text-[17px] leading-snug text-tinta">{settings.home_text[lang]}</p>
      <p className="text-center text-[13px] text-gris">{t("dragHint")}</p>
      <CallsToAction />
    </main>
  );
}
