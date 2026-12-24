import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { SERVICES } from "@/lib/services";
import { burbuja } from "@/lib/arte";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "sections" });
  return { title: t("servicios.long") };
}

/** Los servicios de AlVelAl, en burbujas. */
export default async function ServiciosPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, ts] = await Promise.all([getTranslations("servicios"), getTranslations("sections")]);
  return (
    <>
      <SectionHeader bubble="servicios" title={ts("servicios.long")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <p className="text-[17px] leading-snug">{t("intro")}</p>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SERVICES.map((s) => (
            <li key={s.id}>
              <Link href={s.href} className="pixel-box flex h-full items-center gap-4 bg-papel p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={burbuja(s.id)} alt="" width={76} height={76} className="pixelated shrink-0" />
                <span className="flex flex-col gap-1">
                  <span className="font-pixel text-[21px] leading-tight">{t(`${s.id}.title`)}</span>
                  <span className="text-[15px] text-gris">{t(`${s.id}.short`)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
