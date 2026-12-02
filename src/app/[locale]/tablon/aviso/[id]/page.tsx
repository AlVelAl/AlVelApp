import { notFound } from "next/navigation";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { KIND_COLOR } from "@/components/avisos/AnnouncementCard";
import { getAnnouncement } from "@/lib/data";

/** Un aviso de AlVelAl, completo. */
export default async function AvisoPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const a = await getAnnouncement(Number(id));
  if (!a) notFound();
  const [t, ts, lang] = await Promise.all([getTranslations("alvelalNews"), getTranslations("sections"), getLocale()]);
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "long" }).format(new Date(a.created_at));
  const external = a.url && /^https?:/.test(a.url);
  return (
    <>
      <SectionHeader bubble="tablon" title={ts("tablon.long")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <Link href="/tablon" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("back")}
        </Link>
        <article className="pixel-box flex flex-col gap-3 bg-papel p-5">
          <p className="flex flex-wrap items-center gap-2 text-[14px]">
            <span className="rounded-md px-2 py-0.5 font-bold text-crema" style={{ background: KIND_COLOR[a.kind] }}>
              {t(`kinds.${a.kind}`)}
            </span>
            <span className="font-bold text-oliva">AlVelAl</span>
            <span className="text-gris">· {date}</span>
          </p>
          <h1 className="font-pixel text-[28px] leading-tight">{a.title}</h1>
          {a.body ? <p className="whitespace-pre-line text-[17px] leading-relaxed">{a.body}</p> : null}
          {a.url ? (
            external ? (
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="mt-1 self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">
                {t("more")}
              </a>
            ) : (
              <Link href={a.url} className="mt-1 self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">
                {t("more")}
              </Link>
            )
          ) : null}
        </article>
      </main>
    </>
  );
}
