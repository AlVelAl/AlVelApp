import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { RetornoChips } from "@/components/fase3/ProjectCard";
import { getMunicipalities } from "@/lib/data";
import { getProject } from "@/lib/data-fase3";
import { municipalityName } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const p = await getProject(Number((await params).id));
  return p ? { title: p.title } : {};
}

/** Ficha de un proyecto de AlVelAl. */
export default async function ProyectoPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const p = await getProject(Number(id));
  if (!p) notFound();
  const [t, municipalities] = await Promise.all([getTranslations("proyectos"), getMunicipalities()]);
  const muni = municipalityName(municipalities, p.municipality_id);
  return (
    <>
      <SectionHeader bubble="alvelal" title={p.title} subtitle={t("title")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        <Link href="/alvelal/proyectos" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("backList")}
        </Link>
        {!p.published ? <p className="rounded-xl bg-tierra-suave p-3 font-bold">{t("draft")}</p> : null}
        {p.photos.length ? (
          <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4">
            {p.photos.map((ph) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={ph} src={ph} alt="" className="h-60 w-auto max-w-[88%] shrink-0 snap-start rounded-2xl object-cover" />
            ))}
          </div>
        ) : null}
        <section className="pixel-box flex flex-col gap-3 bg-papel p-4">
          <RetornoChips retornos={p.retornos} />
          <p className="text-[18px] font-bold leading-snug">{p.summary}</p>
          {p.body ? <p className="whitespace-pre-line text-[16px] leading-relaxed">{p.body}</p> : null}
          {p.place || muni ? (
            <p className="flex items-center gap-2 text-[16px]">
              <PixelIcon name="pin" px={2} color="#3E5C2F" />
              {[p.place, muni && p.place?.includes(muni) ? null : muni].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          {p.url ? (
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">
              <PixelIcon name="globe" px={2} color="#F7F2E8" />
              {t("moreInfo")}
            </a>
          ) : null}
        </section>
      </main>
    </>
  );
}
