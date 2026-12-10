import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { deleteMapPoint } from "@/lib/actions/mapa";
import { getMapGoals, muniCoords } from "@/lib/data-mapa";
import { GoalForm } from "@/components/mapa/MapAdminForms";
import { KIND_BY_ID, MAP_KINDS, isMapKind } from "@/lib/mapa/kinds";
import type { MapPoint } from "@/lib/types";

/** Panel > Mapa: objetivos por retorno y puntos del mapa. */
export default async function AdminMapa({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ tipo?: string; q?: string }> }) {
  setRequestLocale((await params).locale);
  const sp = await searchParams;
  const [t, tr, sb, goals, locale] = await Promise.all([getTranslations("panelMapa"), getTranslations("asociacion.returns"), createClient(), getMapGoals(), getLocale()]);
  if (!sb) return null;
  const lang = locale === "en" ? "en" : "es";
  let q = sb.from("map_points").select("*").order("created_at", { ascending: false }).limit(500);
  if (sp.tipo && isMapKind(sp.tipo)) q = q.eq("kind", sp.tipo);
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data, error } = await q;
  const rows = (data ?? []) as MapPoint[];
  return (
    <section className="flex flex-col gap-6">
      <p className="text-[15px] text-gris">{t("intro")}</p>
      {error ? <p className="rounded-lg bg-tierra-suave p-3 text-[15px]">{t("notMigrated")}</p> : null}

      <div className="flex flex-col gap-3">
        <h2 className="font-pixel text-[22px]">{t("goalsTitle")}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {goals.map((g) => <GoalForm key={g.retorno} g={g} title={tr(`${g.retorno}.title`)} />)}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-pixel text-[22px]">{t("pointsTitle")}</h2>
        <p className="text-[15px] text-gris">{t("pointsHelp")}</p>
        <Link href="/admin/mapa/nuevo" className="pixel-box flex h-12 items-center justify-center bg-oliva font-pixel text-[16px] text-crema">{t("new")}</Link>
        <form className="flex flex-wrap gap-2">
          <select name="tipo" defaultValue={sp.tipo ?? ""} className="h-11 rounded-xl border-[1.5px] border-linea bg-papel px-3">
            <option value="">{t("allKinds")}</option>
            {MAP_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name[lang]}</option>)}
          </select>
          <input name="q" defaultValue={sp.q ?? ""} placeholder={t("search")} className="h-11 min-w-[160px] flex-1 rounded-xl border-[1.5px] border-linea bg-papel px-3" />
          <button className="h-11 rounded-xl bg-tinta px-4 font-bold text-crema">{t("filter")}</button>
        </form>
        <p className="text-[14px] text-gris">{t("count", { n: rows.length })}</p>
        <ul className="flex flex-col gap-2">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-linea bg-papel p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/art/mapa/iconos/${p.kind}.png`} alt="" width={18} height={22} className="pixelated h-[33px] w-[27px]" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-bold">{p.title}</span>
                <span className="text-[13px] text-gris">{isMapKind(p.kind) ? KIND_BY_ID[p.kind].name[lang] : p.kind}{muniCoords(p.municipality_id) ? ` · ${muniCoords(p.municipality_id)!.name}` : ""}</span>
                {!p.published ? <span className="text-[13px] font-bold text-tierra">{t("hidden")}</span> : null}
              </div>
              <Link href={`/admin/mapa/${p.id}`} className="flex h-10 items-center rounded-lg border-[1.5px] border-linea bg-crema px-3 text-[14px] font-bold">{t("edit")}</Link>
              <form action={deleteMapPoint}>
                <input type="hidden" name="id" value={p.id} />
                <button className="h-10 rounded-lg border-[1.5px] border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
              </form>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
