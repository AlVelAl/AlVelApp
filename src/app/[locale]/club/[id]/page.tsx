import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon, type LineIconName } from "@/components/pixel/PixelIcon";
import { CertChips } from "@/components/fase3/CertChips";
import { ListingCard } from "@/components/tablon/ListingCard";
import { getCategories, getMunicipalities } from "@/lib/data";
import { getCompany, getCompanyListings } from "@/lib/data-fase3";
import { municipalityName } from "@/lib/format";
import { getCompanyVouchers } from "@/lib/data-club";
import { Vale } from "@/components/club/Vale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const c = await getCompany((await params).id);
  return c ? { title: c.name } : {};
}

/** Ficha de una empresa del Club AlVelAl: sus descuentos, contacto y anuncios activos del tablón. */
export default async function EmpresaPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const c = await getCompany(id);
  if (!c || c.status !== "publicada") notFound();
  const [t, tc, municipalities, categories, listings, vouchers] = await Promise.all([
    getTranslations("empresas"),
    getTranslations("club"),
    getMunicipalities(),
    getCategories(),
    getCompanyListings(c),
    getCompanyVouchers(c),
  ]);
  const contact: { href: string; icon: LineIconName; label: string }[] = [
    c.shop_url && { href: c.shop_url, icon: "star" as const, label: t("detail.shop") },
    c.web_url && { href: c.web_url, icon: "globe" as const, label: t("detail.web") },
    c.email && { href: `mailto:${c.email}`, icon: "mail" as const, label: c.email },
    c.phone && { href: `tel:${c.phone.replace(/\s/g, "")}`, icon: "phone" as const, label: c.phone },
  ].filter(Boolean) as { href: string; icon: LineIconName; label: string }[];
  const muni = municipalityName(municipalities, c.municipality_id);

  return (
    <>
      <SectionHeader bubble="club" title={c.name} subtitle={muni || undefined} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        <Link href="/club" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("detail.back")}
        </Link>

        {c.photos.length ? (
          <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4">
            {c.photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p} src={p} alt="" className="h-56 w-auto max-w-[85%] shrink-0 snap-start rounded-2xl object-cover" />
            ))}
          </div>
        ) : null}

        <section className="pixel-box flex flex-col gap-3 bg-papel p-4">
          <p className="text-[18px] font-bold leading-snug">{c.summary}</p>
          <CertChips certs={c.certifications} big />
          {c.certifications.includes("eco_regenerativa") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/brand/certificacion-ecorregenerativa.png" alt={t("detail.sealAlt")} width={346} height={113} className="h-auto w-[min(70%,200px)]" />
          ) : null}
          {c.description ? <p className="whitespace-pre-line text-[16px] leading-relaxed">{c.description}</p> : null}
          {c.products ? (
            <p className="text-[16px]"><b>{t("detail.products")}</b> {c.products}</p>
          ) : null}
          {c.product_types.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {c.product_types.map((p) => (
                <li key={p}>
                  <Link href={`/club?cat=${p}`} className="rounded-lg border-[1.5px] border-linea bg-crema px-2 py-0.5 text-[14px] font-bold">
                    {t(`types.${p}`)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {muni || c.mapKey ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[16px]">
              {muni ? (
                <span className="flex items-center gap-2">
                  <PixelIcon name="pin" px={2} color="#3E5C2F" />
                  {muni}
                </span>
              ) : null}
              {c.mapKey ? (
                <Link href={`/mapa?punto=${encodeURIComponent(c.mapKey)}`} className="pixel-box-sm bg-papel px-3 py-1 text-[15px] font-bold text-oliva transition-colors hover:bg-oliva-suave">
                  {t("detail.seeOnMap")}
                </Link>
              ) : null}
            </p>
          ) : null}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-pixel text-[20px]">{tc("ficha.discounts")}</h2>
          {vouchers.length ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {vouchers.map((v) => (
                <li key={v.id}>
                  <Vale v={v} muni={muni} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel p-4 text-center text-gris">{tc("ficha.noDiscounts")}</p>
          )}
        </section>

        {contact.length ? (
          <section className="flex flex-col gap-2">
            <h2 className="font-pixel text-[20px]">{t("detail.contact")}</h2>
            <ul className="flex flex-col gap-2">
              {contact.map((x) => (
                <li key={x.href}>
                  <a
                    href={x.href}
                    target={x.href.startsWith("http") ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    className="pixel-box-sm flex items-center gap-3 bg-papel px-4 py-3 font-bold"
                  >
                    <PixelIcon name={x.icon} px={2.5} color="#3E5C2F" />
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h2 className="font-pixel text-[20px]">{t("detail.listings")}</h2>
          {listings.length ? (
            <div className="flex flex-col gap-2.5">
              {listings.map((l) => (
                <ListingCard key={l.id} listing={l} categories={categories} municipalities={municipalities} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel p-4 text-center text-gris">{t("detail.noListings")}</p>
          )}
        </section>
      </main>
    </>
  );
}
