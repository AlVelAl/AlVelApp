import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { AnnouncementCard } from "@/components/avisos/AnnouncementCard";
import { getAnnouncements } from "@/lib/data";
import { ANNOUNCEMENT_KINDS } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "alvelalNews" });
  return { title: t("allTitle") };
}

const ORDEN = ["aviso", "jornada", "convocatoria"] as const;

/** Histórico de noticias de AlVelAl, de la más nueva a la más vieja, con filtro por tipo. */
export default async function NoticiasPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  setRequestLocale((await params).locale);
  const sp = await searchParams;
  const clase = ANNOUNCEMENT_KINDS.find((k) => k === sp.clase);
  const [t, news] = await Promise.all([getTranslations("alvelalNews"), getAnnouncements({ limit: 100, kind: clase })]);
  return (
    <>
      <SectionHeader bubble="alvelal" title={t("allTitle")} subtitle={t("allSubtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <Link href="/alvelal" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("backAssoc")}
        </Link>
        <nav aria-label={t("filter")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {[undefined, ...ORDEN].map((k) => {
            const sel = clase === k;
            return (
              <Link
                key={k ?? "all"}
                href={k ? `/noticias?clase=${k}` : "/noticias"}
                aria-current={sel ? "page" : undefined}
                className={`pixel-box-sm flex h-10 shrink-0 items-center px-3 text-[14px] font-bold ${sel ? "bg-ocre" : "bg-papel"}`}
              >
                {k ? t(`kindsPlural.${k}`) : t("all")}
              </Link>
            );
          })}
        </nav>
        {news.map((a) => (
          <AnnouncementCard key={a.id} a={a} />
        ))}
        {!news.length ? (
          <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel px-5 py-8 text-center text-[16px] text-gris">
            {clase ? t("emptyKind") : t("empty")}
          </p>
        ) : null}
      </main>
    </>
  );
}
