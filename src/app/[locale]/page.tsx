import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { HubScene } from "@/components/hub/HubScene";
import { HubBoard } from "@/components/hub/HubBoard";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { NotificationBell } from "@/components/avisos/NotificationBell";
import { Viaje } from "@/components/hub/viaje-vivo/Viaje";

export default async function HubPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main>
      <h1 className="sr-only">Alvelapp</h1>
      {/* El menú y, al bajar, el viaje por la historia de AlVelAl, que vuelve al menú. El viaje dibuja también el fondo */}
      <Viaje>
        <HubScene
          top={
            <div className="flex items-center justify-end">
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
      </Viaje>
    </main>
  );
}
