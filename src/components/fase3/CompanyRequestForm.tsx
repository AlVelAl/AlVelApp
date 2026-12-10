"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { requestCompany } from "@/lib/actions/fase3";
import { PRODUCT_TYPES, type Municipality } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";

/** Una empresa pide aparecer en Empresas 4R. La revisa el equipo antes de publicarla. */
export function CompanyRequestForm({
  municipalities,
  defaultName,
  defaultMunicipality,
}: {
  municipalities: Municipality[];
  defaultName: string;
  defaultMunicipality: string | null;
}) {
  const t = useTranslations("empresas.form");
  const tt = useTranslations("empresas.types");
  const [state, action, pending] = useActionState(requestCompany, undefined);
  if (state?.ok) {
    return (
      <div role="status" className="pixel-box flex flex-col gap-2 bg-papel p-4">
        <p className="font-pixel text-[19px] text-oliva">{t("sentTitle")}</p>
        <p className="text-[16px]">{t("sentText")}</p>
      </div>
    );
  }
  return (
    <form action={action} className="pixel-box flex flex-col gap-4 bg-papel p-4">
      <label className={labelCls}>
        {t("name")}
        <input name="name" required minLength={2} maxLength={90} defaultValue={defaultName} className={inputCls} />
      </label>
      <label className={labelCls}>
        {t("summary")}
        <textarea name="summary" required minLength={10} maxLength={300} rows={2} placeholder={t("summaryPlaceholder")} className={area} />
      </label>
      <label className={labelCls}>
        {t("products")}
        <input name="products" maxLength={300} placeholder={t("productsPlaceholder")} className={inputCls} />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[15px] font-bold">{t("types")}</legend>
        <div className="flex flex-wrap gap-2">
          {PRODUCT_TYPES.map((p) => (
            <label key={p} className="flex items-center gap-1.5 rounded-lg border-[1.5px] border-linea bg-crema px-2 py-1 text-[15px]">
              <input type="checkbox" name="product_types" value={p} className="h-4 w-4 accent-[#3E5C2F]" />
              {tt(p)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={labelCls}>
        {t("description")}
        <textarea name="description" maxLength={3000} rows={4} placeholder={t("descriptionPlaceholder")} className={area} />
      </label>
      <label className={labelCls}>
        {t("municipality")}
        <select name="municipality_id" className={inputCls} defaultValue={defaultMunicipality ?? ""}>
          <option value="">—</option>
          {municipalities.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          {t("web")}
          <input name="web_url" type="url" maxLength={200} placeholder="https://" className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("shop")}
          <input name="shop_url" type="url" maxLength={200} placeholder="https://" className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("email")}
          <input name="email" type="email" maxLength={120} className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("phone")}
          <input name="phone" type="tel" inputMode="tel" maxLength={15} className={inputCls} />
        </label>
      </div>
      <p className="text-[14px] text-gris">{t("help")}</p>
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("sending") : t("send")}</button>
    </form>
  );
}
