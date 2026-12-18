import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { Vale } from "@/components/club/Vale";
import { Candado } from "@/components/Candado";
import { getMunicipalities } from "@/lib/data";
import { getVouchers, getViewer } from "@/lib/data-club";
import { municipalityName } from "@/lib/format";
import { permiso } from "@/lib/permisos";
import { DISCOUNT_KINDS, PRODUCT_TYPES } from "@/lib/types";
import { inputCls } from "@/components/ui/fields";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "sections" });
  return { title: t("club.long") };
}

type SP = { cat?: string; comarca?: string; muni?: string; tipo?: string; eco?: string };

/** Club AlVelAl: el talonario de descuentos de los negocios del territorio para los socios. */
export default async function ClubPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SP> }) {
  setRequestLocale((await params).locale);
  const sp = await searchParams;
  const municipalities = await getMunicipalities();
  const comarcas = [...new Set(municipalities.map((m) => m.comarca))].sort((a, b) => a.localeCompare(b, "es"));
  const f = {
    cat: (PRODUCT_TYPES as readonly string[]).includes(sp.cat ?? "") ? sp.cat : undefined,
    comarca: comarcas.includes(sp.comarca ?? "") ? sp.comarca : undefined,
    muni: municipalities.some((m) => m.id === sp.muni) ? sp.muni : undefined,
    tipo: (DISCOUNT_KINDS as readonly string[]).includes(sp.tipo ?? "") ? sp.tipo : undefined,
    eco: sp.eco === "1" ? "1" : undefined,
  };
  const comarcaMunis = f.comarca ? municipalities.filter((m) => m.comarca === f.comarca).map((m) => m.id) : null;
  const [t, ts, te, vouchers, viewer] = await Promise.all([
    getTranslations("club"),
    getTranslations("sections"),
    getTranslations("empresas"),
    getVouchers(f, comarcaMunis),
    getViewer(),
  ]);
  const filtered = Boolean(f.cat || f.comarca || f.muni || f.tipo || f.eco);
  const usar = permiso(viewer.perfil, "usar_descuento");
  const munis = f.comarca ? municipalities.filter((m) => m.comarca === f.comarca) : municipalities;
  const label = "flex flex-col gap-1 text-[14px] font-bold";

  return (
    <>
      <SectionHeader bubble="club" title={ts("club.long")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-4xl flex-col gap-4 px-4 pt-5">
        <p className="max-w-2xl text-[17px] leading-snug">{t("intro")}</p>
        {usar.ok ? (
          <Link href="/mi-espacio" className="pixel-box-sm self-start bg-oliva-suave px-3 py-2 text-[15px] font-bold">{t("haveCard")}</Link>
        ) : (
          <Candado motivo={usar.motivo} para={usar.para} accion={t("lockAction")} className="self-start" />
        )}

        <details className="pixel-box bg-papel" open={filtered}>
        <summary className="cursor-pointer px-3 py-2.5 font-bold text-oliva">{t("filters.title")}{filtered ? ` · ${t("filters.active")}` : ""}</summary>
        <form className="flex flex-col gap-3 p-3 pt-0" role="search">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <label className={label}>
              {t("filters.cat")}
              <select name="cat" defaultValue={f.cat ?? ""} className={inputCls}>
                <option value="">{t("filters.all")}</option>
                {PRODUCT_TYPES.map((p) => (
                  <option key={p} value={p}>{te(`types.${p}`)}</option>
                ))}
              </select>
            </label>
            <label className={label}>
              {t("filters.comarca")}
              <select name="comarca" defaultValue={f.comarca ?? ""} className={inputCls}>
                <option value="">{t("filters.allF")}</option>
                {comarcas.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className={label}>
              {t("filters.muni")}
              <select name="muni" defaultValue={f.muni ?? ""} className={inputCls}>
                <option value="">{t("filters.all")}</option>
                {munis.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
            <label className={label}>
              {t("filters.tipo")}
              <select name="tipo" defaultValue={f.tipo ?? ""} className={inputCls}>
                <option value="">{t("filters.allF")}</option>
                {DISCOUNT_KINDS.map((k) => (
                  <option key={k} value={k}>{t(`kinds.${k}`)}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-[15px] font-bold">
            <input type="checkbox" name="eco" value="1" defaultChecked={f.eco === "1"} className="h-5 w-5 accent-[#4F833B]" />
            {t("filters.eco")}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="h-11 rounded-xl bg-oliva px-5 font-bold text-crema">{t("filters.apply")}</button>
            {filtered ? <Link href="/club" className="font-bold text-oliva underline underline-offset-4">{t("filters.clear")}</Link> : null}
          </div>
        </form>
        </details>

        <p className="text-[14px] text-gris" aria-live="polite">{t("count", { count: vouchers.length })}</p>

        {vouchers.length ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {vouchers.map((v) => (
              <li key={v.id}>
                <Vale v={v} muni={municipalityName(municipalities, v.company.municipality_id)} />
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
          <Link href="/club/solicitar" className="self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">{t("joinButton")}</Link>
          <Link href="/servicios/certificacion" className="self-start text-[15px] font-bold text-oliva underline underline-offset-4">{te("certLink")}</Link>
        </section>
      </main>
    </>
  );
}
