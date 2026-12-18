import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { Filters } from "@/components/tablon/Filters";
import { ListingCard } from "@/components/tablon/ListingCard";
import { FilterTransition, PendingResults } from "@/components/tablon/FilterTransition";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { getCategories, getListings, getMunicipalities, getSessionUser, isFeatured, type ListingFilters } from "@/lib/data";
import { Candado } from "@/components/Candado";
import { permiso } from "@/lib/permisos";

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
  const [t, ts, categories, municipalities, listings, user] = await Promise.all([
    getTranslations("tablon"),
    getTranslations("sections"),
    getCategories(),
    getMunicipalities(),
    getListings(filters),
    getSessionUser(),
  ]);
  const publicar = permiso(user?.profile ?? null, "publicar_anuncio");

  return (
    <>
      <SectionHeader bubble="tablon" title={ts("tablon.long")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        {/* Botón de publicar (solo socios): algo más llamativo y, al pasar el ratón, se ilumina el borde */}
        {publicar.ok ? (
          <Link
            href="/tablon/publicar"
            className="publicar-anuncio group pixel-box flex items-center gap-4 border-[#B8862C] bg-[linear-gradient(180deg,#E6B552_0%,#D9A441_100%)] px-4 py-3.5 text-tinta"
          >
            <span className="flex flex-1 flex-col gap-1">
              <span className="font-pixel text-[18px] leading-tight">{t("publishCta.title")}</span>
              <span className="text-[15px]">{t("publishCta.text")}</span>
            </span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] bg-tinta transition-transform duration-150 group-hover:scale-110">
              <PixelIcon name="plus" px={3} color="#F7F2E8" />
            </span>
          </Link>
        ) : (
          <Candado motivo={publicar.motivo} para={publicar.para} accion={t("publishCta.title")} grande />
        )}

        <FilterTransition>
        <Suspense>
          <Filters categories={categories} municipalities={municipalities} />
        </Suspense>

        <PendingResults>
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
        </PendingResults>
        </FilterTransition>
      </main>
    </>
  );
}
