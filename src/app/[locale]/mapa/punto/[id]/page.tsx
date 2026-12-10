import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { getMapPoint, muniCoords } from "@/lib/data-mapa";
import { KIND_BY_ID, isMapKind } from "@/lib/mapa/kinds";
import { KIND_LINK } from "@/lib/mapa/geo";
import { photoFor } from "@/lib/mapa/photos";
import { MAP_H, MAP_W, project } from "@/lib/mapa/projection";
import { RETORNO_COLOR } from "@/lib/types";
import { photoUrl } from "@/lib/data-fase3";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const p = await getMapPoint(Number((await params).id));
  return { title: p?.title ?? "Mapa" };
}

/** «Saber más» de un punto del mapa. */
export default async function MapPointPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const lang = locale === "en" ? "en" : "es";
  const [t, tr, p] = await Promise.all([getTranslations("mapa"), getTranslations("asociacion.returns"), getMapPoint(Number(id))]);
  if (!p || !isMapKind(p.kind)) notFound();
  const kind = KIND_BY_ID[p.kind];
  const color = kind.retorno ? RETORNO_COLOR[kind.retorno] : "#C9962A";
  const own = p.photo_url ? (p.photo_url.startsWith("http") || p.photo_url.startsWith("/") ? p.photo_url : photoUrl(p.photo_url)) : null;
  const ph = own ? null : photoFor(kind.photo);
  const place = muniCoords(p.municipality_id)?.name;
  const related = KIND_LINK[p.kind];
  // Recorte del mapa alrededor del punto (al doble de tamaño)
  const { x, y } = project(p.lat, p.lng);
  const Z = 2.5, BW = 320, BH = 180;
  return (
    <>
      <SectionHeader bubble="mapa" title={kind.name[lang]} subtitle={place ?? undefined} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <Link href="/mapa" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("back")}
        </Link>
        <article className="pixel-box flex flex-col overflow-hidden bg-papel">
          {own || ph ? (
            <figure className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={own ?? ph!.src} alt={p.title} className="max-h-[340px] w-full object-cover" />
              {ph ? (
                <figcaption className="absolute bottom-0 right-0 bg-[rgb(38_38_31/0.6)] px-2 text-[12px] text-crema">
                  <a href={ph.page} target="_blank" rel="noreferrer" className="underline">{t("photoCredit", { caption: ph.caption })}</a>
                </figcaption>
              ) : null}
            </figure>
          ) : null}
          <div className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/art/mapa/iconos/${p.kind}.png`} alt="" width={18} height={22} className="pixelated h-[33px] w-[27px]" />
              <span className="rounded-[3px] px-2 text-[13px] font-bold leading-6 text-crema" style={{ background: color }}>{kind.name[lang]}</span>
              {kind.retorno ? <span className="text-[13px] font-bold" style={{ color }}>{t("retorno", { r: tr(`${kind.retorno}.title`) })}</span> : null}
            </div>
            <h2 className="font-pixel text-[28px] leading-tight">{p.title}</h2>
            {p.summary ? <p className="text-[17px] leading-snug">{p.summary}</p> : null}
            {p.body ? p.body.split(/\n{2,}/).map((para) => <p key={para.slice(0, 30)} className="whitespace-pre-line text-[16px] leading-relaxed">{para}</p>) : null}
            <div className="rounded-[5px] border-2 border-dashed border-borde p-3">
              <p className="text-[14px] font-bold">{t("whatIs", { kind: kind.name[lang] })}</p>
              <p className="text-[15px] leading-snug">{kind.about[lang]}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {related ? (
                <Link href={related} className="flex h-11 items-center rounded-[5px] bg-oliva px-4 font-bold text-crema">{t("related")}</Link>
              ) : null}
              {p.url ? (
                <a href={p.url} target="_blank" rel="noreferrer" className="flex h-11 items-center rounded-[5px] border-2 border-linea bg-crema px-4 font-bold">{t("web")}</a>
              ) : null}
            </div>
          </div>
        </article>
        <section className="flex flex-col gap-2">
          <h3 className="font-bold">{t("whereOnMap")}</h3>
          <Link href="/mapa" className="pixel-box relative block overflow-hidden" style={{ height: BH, background: "#B5DBF6" }}>
            <span
              aria-hidden
              className="pixelated absolute left-1/2 top-1/2 block"
              style={{
                width: MAP_W * Z, height: MAP_H * Z,
                backgroundImage: "url(/art/mapa/mapa-base.webp)", backgroundSize: "100% 100%",
                transform: `translate(${-x * Z}px, ${-y * Z}px)`, imageRendering: "pixelated",
              }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/art/mapa/iconos/${p.kind}.png`} alt="" width={18} height={22} className="pixelated absolute left-1/2 top-1/2 h-[44px] w-[36px] -translate-x-1/2 -translate-y-full" />
            <span className="sr-only">{t("whereOnMap")}</span>
          </Link>
          <p className="text-[13px] text-gris" style={{ maxWidth: BW * 2 }}>{t("approx")}</p>
        </section>
      </main>
    </>
  );
}
