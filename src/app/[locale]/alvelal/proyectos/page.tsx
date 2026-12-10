import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { ProjectCard } from "@/components/fase3/ProjectCard";
import { getMunicipalities } from "@/lib/data";
import { getProjects } from "@/lib/data-fase3";
import { RETORNOS, RETORNO_COLOR } from "@/lib/types";
import { inputCls } from "@/components/ui/fields";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "proyectos" });
  return { title: t("title") };
}

/** Proyectos de AlVelAl, en lista, con filtro por retorno y municipio. */
export default async function ProyectosPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ retorno?: string; muni?: string }>;
}) {
  setRequestLocale((await params).locale);
  const sp = await searchParams;
  const retorno = (RETORNOS as string[]).includes(sp.retorno ?? "") ? sp.retorno : undefined;
  const muni = sp.muni || undefined;
  const [t, tr, projects, municipalities] = await Promise.all([
    getTranslations("proyectos"),
    getTranslations("asociacion.returns"),
    getProjects({ retorno, muni }),
    getMunicipalities(),
  ]);
  // Solo los municipios que tienen algún proyecto, para que el desplegable no sea eterno.
  const all = muni || retorno ? await getProjects() : projects;
  const used = municipalities.filter((m) => all.some((p) => p.municipality_id === m.id));
  const href = (r?: string) => {
    const q = new URLSearchParams();
    if (r) q.set("retorno", r);
    if (muni) q.set("muni", muni);
    const s = q.toString();
    return `/alvelal/proyectos${s ? `?${s}` : ""}`;
  };
  return (
    <>
      <SectionHeader bubble="alvelal" title={t("title")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <Link href="/alvelal" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("back")}
        </Link>
        <p className="text-[17px] leading-snug">{t("intro")}</p>

        <nav aria-label={t("filterRetorno")} className="flex flex-wrap gap-2">
          <Link
            href={href()}
            aria-current={!retorno ? "page" : undefined}
            className={`rounded-xl border-[1.5px] px-3 py-1.5 text-[15px] font-bold ${!retorno ? "border-tinta bg-tinta text-crema" : "border-linea bg-papel"}`}
          >
            {t("all")}
          </Link>
          {RETORNOS.map((r) => (
            <Link
              key={r}
              href={href(r)}
              aria-current={retorno === r ? "page" : undefined}
              className="rounded-xl border-[1.5px] px-3 py-1.5 text-[15px] font-bold"
              style={retorno === r ? { background: RETORNO_COLOR[r], borderColor: RETORNO_COLOR[r], color: "#F7F2E8" } : { borderColor: RETORNO_COLOR[r], color: RETORNO_COLOR[r], background: "#FFFDF7" }}
            >
              {tr(`${r}.title`)}
            </Link>
          ))}
        </nav>

        {used.length > 1 ? (
          <form className="flex flex-wrap items-end gap-2">
            {retorno ? <input type="hidden" name="retorno" value={retorno} /> : null}
            <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-[14px] font-bold">
              {t("filterMunicipality")}
              <select name="muni" defaultValue={muni ?? ""} className={inputCls}>
                <option value="">{t("allMunicipalities")}</option>
                {used.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
            <button className="h-12 rounded-xl bg-oliva px-5 font-bold text-crema">{t("apply")}</button>
          </form>
        ) : null}

        {projects.length ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {projects.map((p) => (
              <li key={p.id}>
                <ProjectCard p={p} municipalities={municipalities} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel p-4 text-center text-gris">{t("none")}</p>
        )}
        <p className="text-[14px] text-gris">{t("mapSoon")}</p>
      </main>
    </>
  );
}
