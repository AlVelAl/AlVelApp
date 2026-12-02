import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { Filters } from "@/components/tablon/Filters";
import { ListingCard } from "@/components/tablon/ListingCard";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { AnnouncementCard } from "@/components/avisos/AnnouncementCard";
import { ANNOUNCEMENT_KINDS } from "@/lib/types";
import { getAnnouncements, getCategories, getListings, getMunicipalities, isFeatured, type ListingFilters } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "sections" });
  return { title: t("tablon.long") };
}

export default async function TablonPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const de = one("de"); // "" = todo, "gente", "alvelal"
  const q = one("q");
  const clase = ANNOUNCEMENT_KINDS.find((k) => k === one("clase"));
  // En "todo" solo se busca por texto; los demás filtros son de los anuncios de la gente
  const filters: ListingFilters =
    de === "gente"
      ? { tipo: one("tipo"), cat: one("cat"), sub: one("sub"), muni: one("muni"), comarca: one("comarca"), q, verif: one("verif") }
      : { q };
  const [t, ts, categories, municipalities, listings, avisos] = await Promise.all([
    getTranslations("tablon"),
    getTranslations("sections"),
    getCategories(),
    getMunicipalities(),
    de === "alvelal" ? Promise.resolve([]) : getListings(filters),
    de === "gente" ? Promise.resolve([]) : getAnnouncements({ limit: 50, kind: de === "alvelal" ? clase : undefined }),
  ]);
  const needle = q?.toLowerCase();
  const news = needle ? avisos.filter((a) => `${a.title} ${a.body ?? ""}`.toLowerCase().includes(needle)) : avisos;
  // Todo junto, de lo más nuevo a lo más viejo
  const feed = [
    ...news.map((a) => ({ at: a.created_at, aviso: a, listing: null })),
    ...listings.map((l) => ({ at: l.created_at, aviso: null, listing: l })),
  ].sort((x, y) => (x.at < y.at ? 1 : -1));
  const heading = de === "alvelal" ? t("latestAlvelal") : de === "gente" ? t("latest") : t("latestAll");
  const count = de === "alvelal" ? t("countAlvelal", { count: feed.length }) : de === "gente" ? t("count", { count: feed.length }) : t("countAll", { count: feed.length });

  return (
    <>
      <SectionHeader bubble="tablon" title={ts("tablon.long")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        <Link
          href="/tablon/publicar"
          className="pixel-box flex items-center gap-4 bg-ocre px-4 py-3 text-tinta"
        >
          <span className="flex flex-1 flex-col gap-1">
            <span className="font-pixel text-[16px] leading-tight">{t("publishCta.title")}</span>
            <span className="text-[15px]">{t("publishCta.text")}</span>
          </span>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-tinta">
            <PixelIcon name="plus" px={3} color="#F7F2E8" />
          </span>
        </Link>

        <Suspense>
          <Filters categories={categories} municipalities={municipalities} />
        </Suspense>

        <section aria-labelledby="results" className="flex flex-col gap-3.5">
          <h2 id="results" className="flex items-baseline justify-between">
            <span className="font-pixel text-[17px]">{heading}</span>
            <span className="text-[14px] text-gris">{count}</span>
          </h2>
          {feed.map((f) =>
            f.aviso ? (
              <AnnouncementCard key={`a-${f.aviso.id}`} a={f.aviso} />
            ) : (
              <ListingCard key={f.listing.id} listing={f.listing} categories={categories} municipalities={municipalities} featured={Boolean(filters.cat) && isFeatured(f.listing)} />
            ),
          )}
          {!feed.length && de === "alvelal" ? (
            <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel px-5 py-8 text-center text-[16px] text-gris">{t("emptyAlvelal")}</p>
          ) : null}
          {!feed.length && de !== "alvelal" ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border-[1.5px] border-dashed border-linea bg-papel px-5 py-8 text-center text-[16px] text-gris">
              <span>{t("empty")}</span>
              <Link href="/tablon/publicar" className="font-bold text-oliva underline underline-offset-4">
                {t("beFirst")}
              </Link>
            </div>
          ) : null}
        </section>
      </main>
    </>
  );
}
