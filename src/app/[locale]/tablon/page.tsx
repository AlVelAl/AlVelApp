import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { Filters } from "@/components/tablon/Filters";
import { ListingCard } from "@/components/tablon/ListingCard";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { AnnouncementCard } from "@/components/avisos/AnnouncementCard";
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
  const filters: ListingFilters = {
    tipo: one("tipo"), cat: one("cat"), sub: one("sub"), muni: one("muni"), comarca: one("comarca"), q: one("q"), verif: one("verif"),
  };
  const filtered = Object.values(filters).some(Boolean);
  const [t, ts, tn, categories, municipalities, listings, news] = await Promise.all([
    getTranslations("tablon"),
    getTranslations("sections"),
    getTranslations("alvelalNews"),
    getCategories(),
    getMunicipalities(),
    getListings(filters),
    // Los avisos de AlVelAl salen arriba cuando no se está filtrando
    filtered ? Promise.resolve([]) : getAnnouncements({ limit: 3, sinceDays: 60 }),
  ]);

  return (
    <>
      <SectionHeader title={ts("tablon.long")} subtitle={t("subtitle")} />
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

        {news.length ? (
          <section aria-labelledby="alvelal-news" className="flex flex-col gap-3">
            <h2 id="alvelal-news" className="font-pixel text-[17px]">{tn("title")}</h2>
            {news.map((a) => (
              <AnnouncementCard key={a.id} a={a} />
            ))}
          </section>
        ) : null}

        <section aria-labelledby="results" className="flex flex-col gap-3.5">
          <h2 id="results" className="flex items-baseline justify-between">
            <span className="font-pixel text-[17px]">{t("latest")}</span>
            <span className="text-[14px] text-gris">{t("count", { count: listings.length })}</span>
          </h2>
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} categories={categories} municipalities={municipalities} featured={Boolean(filters.cat) && isFeatured(l)} />
          ))}
          {!listings.length ? (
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
