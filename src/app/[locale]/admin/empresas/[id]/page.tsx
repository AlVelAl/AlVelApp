import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMunicipalities } from "@/lib/data";
import { photoUrl } from "@/lib/data-fase3";
import { saveCompany } from "@/lib/actions/fase3";
import { StaffPhotoForm } from "@/components/admin/StaffPhotoForm";
import { inputCls, labelCls } from "@/components/ui/fields";
import { CERTIFICATIONS, PRODUCT_TYPES, type Company } from "@/lib/types";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";
const chip = "flex items-center gap-1.5 rounded-lg border-[1.5px] border-linea bg-crema px-2 py-1 text-[15px]";

/** Crear o editar la ficha de una empresa. */
export default async function AdminCompanyEdit({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const [t, tt, sb, municipalities] = await Promise.all([
    getTranslations("panel3.companies"),
    getTranslations("empresas"),
    createClient(),
    getMunicipalities(),
  ]);
  if (!sb) return null;
  let c: Company | null = null;
  let accountEmail = "";
  if (id !== "nueva") {
    const { data } = await sb.from("companies").select("*").eq("id", Number(id)).maybeSingle();
    if (!data) notFound();
    c = data as Company;
    if (c.profile_id) {
      const { data: priv } = await sb.from("profiles_private").select("email").eq("id", c.profile_id).maybeSingle();
      accountEmail = priv?.email ?? "";
    }
  }
  return (
    <section className="flex flex-col gap-4">
      <Link href="/admin/empresas" className="font-bold text-oliva">← {t("back")}</Link>
      <h2 className="font-pixel text-xl">{c ? t("editTitle") : t("new")}</h2>
      <StaffPhotoForm
        action={saveCompany}
        folder="empresas"
        maxPhotos={4}
        initialPhotos={(c?.photos ?? []).map((x) => ({ path: x, url: photoUrl(x) }))}
        backHref="/admin/empresas"
      >
        {c ? <input type="hidden" name="id" value={c.id} /> : null}
        <label className={labelCls}>
          {tt("form.name")}
          <input name="name" required minLength={2} maxLength={90} defaultValue={c?.name} className={inputCls} />
        </label>
        <label className={labelCls}>
          {tt("form.summary")}
          <textarea name="summary" required minLength={10} maxLength={300} rows={2} defaultValue={c?.summary} className={area} />
        </label>
        <label className={labelCls}>
          {tt("form.products")}
          <input name="products" maxLength={300} defaultValue={c?.products ?? ""} className={inputCls} />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1.5 text-[15px] font-bold">{tt("form.types")}</legend>
          <div className="flex flex-wrap gap-2">
            {PRODUCT_TYPES.map((p) => (
              <label key={p} className={chip}>
                <input type="checkbox" name="product_types" value={p} defaultChecked={c?.product_types.includes(p)} className="h-4 w-4 accent-[#3E5C2F]" />
                {tt(`types.${p}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1.5 text-[15px] font-bold">{t("certs")}</legend>
          <div className="flex flex-wrap gap-2">
            {CERTIFICATIONS.map((x) => (
              <label key={x} className={chip}>
                <input type="checkbox" name="certifications" value={x} defaultChecked={c?.certifications.includes(x)} className="h-4 w-4 accent-[#3E5C2F]" />
                {tt(`certs.${x}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={labelCls}>
          {tt("form.description")}
          <textarea name="description" maxLength={3000} rows={5} defaultValue={c?.description ?? ""} className={area} />
        </label>
        <label className={labelCls}>
          {tt("form.municipality")}
          <select name="municipality_id" defaultValue={c?.municipality_id ?? ""} className={inputCls}>
            <option value="">—</option>
            {municipalities.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            {tt("form.web")}
            <input name="web_url" type="url" maxLength={200} defaultValue={c?.web_url ?? ""} placeholder="https://" className={inputCls} />
          </label>
          <label className={labelCls}>
            {tt("form.shop")}
            <input name="shop_url" type="url" maxLength={200} defaultValue={c?.shop_url ?? ""} placeholder="https://" className={inputCls} />
          </label>
          <label className={labelCls}>
            {tt("form.email")}
            <input name="email" type="email" maxLength={120} defaultValue={c?.email ?? ""} className={inputCls} />
          </label>
          <label className={labelCls}>
            {tt("form.phone")}
            <input name="phone" type="tel" maxLength={15} defaultValue={c?.phone ?? ""} className={inputCls} />
          </label>
        </div>
        <label className={labelCls}>
          {t("account")}
          <input name="account_email" type="email" maxLength={120} defaultValue={accountEmail} placeholder={t("accountPlaceholder")} className={inputCls} />
          <span className="text-[13px] font-normal text-gris">{t("accountHelp")}</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>
            {t("statusLabel")}
            <select name="status" defaultValue={c?.status ?? "publicada"} className={inputCls}>
              {(["publicada", "pendiente", "rechazada"] as const).map((s) => (
                <option key={s} value={s}>{t(`status.${s}`)}</option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            {t("note")}
            <input name="review_note" maxLength={300} defaultValue={c?.review_note ?? ""} className={inputCls} />
          </label>
        </div>
      </StaffPhotoForm>
    </section>
  );
}
