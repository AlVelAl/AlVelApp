import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HubScene } from "@/components/hub/HubScene";
import { HubBoard } from "@/components/hub/HubBoard";
import { Paisaje } from "@/components/hub/Paisaje";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { NotificationBell } from "@/components/avisos/NotificationBell";

export default async function HubPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("hub");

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
        board={<HubBoard />}
      />
    </main>
  );
}
