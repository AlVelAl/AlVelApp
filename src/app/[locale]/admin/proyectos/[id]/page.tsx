import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMunicipalities } from "@/lib/data";
import { photoUrl } from "@/lib/data-fase3";
import { saveProject } from "@/lib/actions/fase3";
import { StaffPhotoForm } from "@/components/admin/StaffPhotoForm";
import { inputCls, labelCls } from "@/components/ui/fields";
import { RETORNOS, RETORNO_COLOR, type Project } from "@/lib/types";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";

/** Crear o editar un proyecto. */
export default async function AdminProjectEdit({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const [t, tr, sb, municipalities] = await Promise.all([
    getTranslations("panel3.projects"),
    getTranslations("asociacion.returns"),
    createClient(),
    getMunicipalities(),
  ]);
  if (!sb) return null;
  let p: Project | null = null;
  if (id !== "nuevo") {
    const { data } = await sb.from("projects").select("*").eq("id", Number(id)).maybeSingle();
    if (!data) notFound();
    p = data as Project;
  }
  return (
    <section className="flex flex-col gap-4">
      <Link href="/admin/proyectos" className="font-bold text-oliva">← {t("back")}</Link>
      <h2 className="font-pixel text-xl">{p ? t("editTitle") : t("new")}</h2>
      <StaffPhotoForm
        action={saveProject}
        folder="proyectos"
        maxPhotos={6}
        initialPhotos={(p?.photos ?? []).map((x) => ({ path: x, url: photoUrl(x) }))}
        backHref="/admin/proyectos"
      >
        {p ? <input type="hidden" name="id" value={p.id} /> : null}
        <label className={labelCls}>
          {t("fields.title")}
          <input name="title" required minLength={3} maxLength={120} defaultValue={p?.title} className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("fields.summary")}
          <textarea name="summary" required minLength={10} maxLength={300} rows={2} defaultValue={p?.summary} className={area} />
        </label>
        <label className={labelCls}>
          {t("fields.body")}
          <textarea name="body" maxLength={4000} rows={6} defaultValue={p?.body ?? ""} className={area} />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1.5 text-[15px] font-bold">{t("fields.retornos")}</legend>
          <div className="flex flex-wrap gap-2">
            {RETORNOS.map((r) => (
              <label key={r} className="flex items-center gap-1.5 rounded-lg border-[1.5px] bg-crema px-2 py-1 text-[15px] font-bold" style={{ borderColor: RETORNO_COLOR[r], color: RETORNO_COLOR[r] }}>
                <input type="checkbox" name="retornos" value={r} defaultChecked={p?.retornos.includes(r)} className="h-4 w-4" />
                {tr(`${r}.title`)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            {t("fields.municipality")}
            <select name="municipality_id" defaultValue={p?.municipality_id ?? ""} className={inputCls}>
              <option value="">—</option>
              {municipalities.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            {t("fields.place")}
            <input name="place" maxLength={120} defaultValue={p?.place ?? ""} className={inputCls} />
          </label>
          <label className={labelCls}>
            {t("fields.lat")}
            <input name="lat" inputMode="decimal" defaultValue={p?.lat ?? ""} placeholder="37.69" className={inputCls} />
          </label>
          <label className={labelCls}>
            {t("fields.lng")}
            <input name="lng" inputMode="decimal" defaultValue={p?.lng ?? ""} placeholder="-2.09" className={inputCls} />
          </label>
        </div>
        <p className="-mt-2 text-[13px] text-gris">{t("fields.coordsHelp")}</p>
        <label className={labelCls}>
          {t("fields.url")}
          <input name="url" type="url" maxLength={300} defaultValue={p?.url ?? ""} placeholder="https://alvelal.es/…" className={inputCls} />
        </label>
        <label className="flex items-center gap-2 text-[15px] font-bold">
          <input type="checkbox" name="published" defaultChecked={p ? p.published : true} className="h-5 w-5 accent-[#3E5C2F]" />
          {t("fields.published")}
        </label>
      </StaffPhotoForm>
    </section>
  );
}
