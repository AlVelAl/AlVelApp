import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { CertChips } from "@/components/fase3/CertChips";
import { getMunicipalities } from "@/lib/data";
import { getCompanies } from "@/lib/data-fase3";
import { municipalityName } from "@/lib/format";
import { PRODUCT_TYPES } from "@/lib/types";
import { inputCls } from "@/components/ui/fields";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "sections" });
  return { title: t("productos.long") };
}

type SP = { tipo?: string; muni?: string; q?: string };

/** Empresas 4R: el directorio de las empresas regenerativas del territorio. */
export default async function EmpresasPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SP>;
}) {
  setRequestLocale((await params).locale);
  const sp = await searchParams;
  const f = {
    tipo: (PRODUCT_TYPES as readonly string[]).includes(sp.tipo ?? "") ? sp.tipo : undefined,
    muni: sp.muni || undefined,
    q: sp.q?.slice(0, 60) || undefined,
  };
  const [t, ts, companies, municipalities] = await Promise.all([
    getTranslations("empresas"),
    getTranslations("sections"),
    getCompanies(f),
    getMunicipalities(),
  ]);
  const filtered = Boolean(f.tipo || f.muni || f.q);
  return (
    <>
      <SectionHeader bubble="productos" title={ts("productos.long")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <p className="text-[17px] leading-snug">{t("intro")}</p>

        <form className="pixel-box flex flex-col gap-3 bg-papel p-3" role="search">
          <label className="sr-only" htmlFor="q">{t("filters.search")}</label>
          <input id="q" name="q" defaultValue={f.q} placeholder={t("filters.search")} className={inputCls} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[14px] font-bold">
              {t("filters.type")}
              <select name="tipo" defaultValue={f.tipo ?? ""} className={inputCls}>
                <option value="">{t("filters.allTypes")}</option>
                {PRODUCT_TYPES.map((p) => (
                  <option key={p} value={p}>{t(`types.${p}`)}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[14px] font-bold">
              {t("filters.municipality")}
              <select name="muni" defaultValue={f.muni ?? ""} className={inputCls}>
                <option value="">{t("filters.allMunicipalities")}</option>
                {municipalities.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="h-11 rounded-xl bg-oliva px-5 font-bold text-crema">{t("filters.apply")}</button>
            {filtered ? <Link href="/productos" className="font-bold text-oliva underline underline-offset-4">{t("filters.clear")}</Link> : null}
          </div>
        </form>

        <p className="text-[14px] text-gris" aria-live="polite">{t("count", { count: companies.length })}</p>

        {companies.length ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {companies.map((c) => (
              <li key={c.id}>
                <Link href={`/productos/${c.slug ?? c.id}`} className="pixel-box flex h-full gap-3 bg-papel p-3 transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5">
                  {c.photos[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.photos[0]} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src="/art/icono-productos.png" alt="" width={64} height={64} className="pixelated h-16 w-16 shrink-0" />
                  )}
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="font-pixel text-[19px] leading-tight">{c.name}</span>
                    <span className="line-clamp-2 text-[15px] text-gris">{c.summary}</span>
                    {c.municipality_id ? (
                      <span className="flex items-center gap-1 text-[14px]">
                        <PixelIcon name="pin" px={1.5} color="#3E5C2F" />
                        {municipalityName(municipalities, c.municipality_id)}
                      </span>
                    ) : null}
                    <CertChips certs={c.certifications} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel p-4 text-center text-gris">
            {filtered ? t("noneFiltered") : t("none")}
          </p>
        )}

        <section className="flex flex-col gap-2 rounded-2xl bg-ocre-suave p-4">
          <h2 className="font-pixel text-[19px]">{t("joinTitle")}</h2>
          <p className="text-[16px]">{t("joinText")}</p>
          <Link href="/productos/solicitar" className="self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">{t("joinButton")}</Link>
          <Link href="/servicios/certificacion" className="self-start text-[15px] font-bold text-oliva underline underline-offset-4">{t("certLink")}</Link>
        </section>
      </main>
    </>
  );
}
