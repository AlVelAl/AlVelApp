import { getTranslations, setRequestLocale } from "next-intl/server";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { getSettings } from "@/lib/data";

/** Colabora: las dos formas de apoyar a AlVelAl (hacerse socio y donar). */
export default async function ColaboraPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, ts, settings] = await Promise.all([getTranslations("colabora"), getTranslations("sections"), getSettings()]);
  const card = "pixel-box flex items-start gap-4 p-5 transition-transform hover:-translate-y-0.5";
  return (
    <>
      <SectionHeader bubble="colabora" title={ts("colabora.long")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-6">
        <p className="text-[17px] leading-snug">{t("intro")}</p>
        <a href={settings.join_url} target="_blank" rel="noopener noreferrer" className={`${card} bg-oliva text-crema`}>
          <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-crema/15">
            <PixelIcon name="star" px={3} color="#F7F2E8" />
          </span>
          <span className="flex flex-col gap-1">
            <span className="font-pixel text-[22px] leading-tight">{t("joinTitle")}</span>
            <span className="text-[16px] leading-snug opacity-90">{t("joinText")}</span>
            <span className="text-[13px] opacity-75">{t("opens")}</span>
          </span>
        </a>
        <a href={settings.donate_url} target="_blank" rel="noopener noreferrer" className={`${card} bg-ocre text-tinta`}>
          <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-papel/40">
            <PixelIcon name="heart" px={3} color="#9A4124" />
          </span>
          <span className="flex flex-col gap-1">
            <span className="font-pixel text-[22px] leading-tight">{t("donateTitle")}</span>
            <span className="text-[16px] leading-snug">{t("donateText")}</span>
            <span className="text-[13px] opacity-75">{t("opens")}</span>
          </span>
        </a>
      </main>
    </>
  );
}
