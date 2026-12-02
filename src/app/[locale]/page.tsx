import { Suspense } from "react";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { HubScene } from "@/components/hub/HubScene";
import { Paisaje } from "@/components/hub/Paisaje";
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
    <main>
      <h1 className="sr-only">Alvelapp</h1>
      <Paisaje />
      <HubScene
        top={
          <div className="flex items-center justify-between">
            <p className="font-pixel text-[19px] text-white drop-shadow-[0_1px_4px_rgb(25_55_100/0.6)]">{t("greeting")}</p>
            <div className="flex items-center gap-1">
              <NotificationBell />
              <Suspense>
                <LanguageSwitch />
              </Suspense>
            </div>
          </div>
        }
        panel={
          <section className="flex flex-col gap-3 rounded-2xl border border-white/60 bg-crema/90 p-4 shadow-[0_10px_30px_-12px_rgb(40_40_20/0.45)] backdrop-blur-md">
            <p className="text-center text-[17px] leading-snug text-tinta">{settings.home_text[lang]}</p>
            <p className="text-center text-[13px] text-gris">{t("dragHint")}</p>
            <CallsToAction />
          </section>
        }
      />
    </main>
  );
}
