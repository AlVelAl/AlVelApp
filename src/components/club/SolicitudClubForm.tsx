"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { requestClubMembership } from "@/lib/actions/club";
import { DISCOUNT_KINDS, PRODUCT_TYPES, type Exclusion, type Municipality } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";

/**
 * «Solicitar formar parte del Club AlVelAl» (maqueta: los campos son provisionales).
 * Si la actividad está en la lista de excluidas, sale un aviso y no se puede enviar.
 */
export function SolicitudClubForm({
  municipalities,
  exclusions,
  defaultName,
  defaultMunicipality,
  defaultEmail,
}: {
  municipalities: Municipality[];
  exclusions: Exclusion[];
  defaultName: string;
  defaultMunicipality: string | null;
  defaultEmail: string;
}) {
  const t = useTranslations("club.apply");
  const te = useTranslations("empresas.types");
  const tk = useTranslations("club.kinds");
  const terr = useTranslations("socios.errors");
  const [cat, setCat] = useState("");
  const [state, action, pending] = useActionState(requestClubMembership, undefined);
  const excluida = cat.startsWith("excl:");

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
      <h2 className="font-pixel text-[18px]">{t("company")}</h2>
      <label className={labelCls}>
        {t("tradeName")}
        <input name="trade_name" required minLength={2} maxLength={90} defaultValue={defaultName} className={inputCls} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          {t("legalName")}
          <input name="legal_name" maxLength={120} className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("cif")}
          <input name="cif" maxLength={20} className={inputCls} />
        </label>
      </div>
      <label className={labelCls}>
        {t("category")}
        <select name="category" required value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls}>
          <option value="" disabled>{t("pickCategory")}</option>
          <optgroup label={t("allowed")}>
            {PRODUCT_TYPES.map((p) => (
              <option key={p} value={p}>{te(p)}</option>
            ))}
          </optgroup>
          {exclusions.length ? (
            <optgroup label={t("excludedGroup")}>
              {exclusions.map((x) => (
                <option key={x.id} value={`excl:${x.id}`}>{x.label}</option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </label>
      {excluida ? (
        <p role="alert" className="rounded-xl border-[1.5px] border-tierra bg-tierra-suave p-3 font-bold text-tierra">{t("excludedWarning")}</p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          {t("municipality")}
          <select name="municipality_id" defaultValue={defaultMunicipality ?? ""} className={inputCls}>
            <option value="">—</option>
            {municipalities.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          {t("address")}
          <input name="address" maxLength={200} className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("web")}
          <input name="web_url" type="url" maxLength={200} placeholder="https://" className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("social")}
          <input name="social" maxLength={300} placeholder="Instagram, Facebook…" className={inputCls} />
        </label>
      </div>

      <h2 className="pt-2 font-pixel text-[18px]">{t("contact")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          {t("contactName")}
          <input name="contact_name" required minLength={2} maxLength={80} className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("phone")}
          <input name="phone" type="tel" inputMode="tel" maxLength={15} className={inputCls} />
        </label>
        <label className={`${labelCls} sm:col-span-2`}>
          {t("email")}
          <input name="email" type="email" required maxLength={120} defaultValue={defaultEmail} className={inputCls} />
        </label>
      </div>

      <h2 className="pt-2 font-pixel text-[18px]">{t("benefits")}</h2>
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[15px] font-bold">{t("benefitKinds")}</legend>
        <div className="flex flex-wrap gap-2">
          {DISCOUNT_KINDS.map((k) => (
            <label key={k} className="flex items-center gap-1.5 rounded-lg border-[1.5px] border-linea bg-crema px-2 py-1 text-[15px]">
              <input type="checkbox" name="benefit_kinds" value={k} className="h-4 w-4 accent-[#3E5C2F]" />
              {tk(k)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={labelCls}>
        {t("firstBenefit")}
        <textarea name="first_benefit" maxLength={600} rows={3} placeholder={t("firstBenefitPlaceholder")} className={area} />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[15px] font-bold">{t("eco")}</legend>
        <div className="flex flex-wrap gap-3">
          {(["si", "no", "en_proceso"] as const).map((e) => (
            <label key={e} className="flex items-center gap-1.5 text-[15px]">
              <input type="radio" name="eco" value={e} defaultChecked={e === "no"} className="h-4 w-4 accent-[#3E5C2F]" />
              {t(`ecoOpts.${e}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2 rounded-xl bg-ocre-suave p-3 text-[14px]">
        <p className="font-bold">{t("excludedTitle")}</p>
        <ul className="list-disc pl-5">
          {exclusions.map((x) => (
            <li key={x.id}>{x.label}</li>
          ))}
        </ul>
      </div>
      <label className="flex items-start gap-3 text-[15px]">
        <input type="checkbox" name="declares_no_excluded" required className="mt-0.5 h-6 w-6 shrink-0 accent-oliva" />
        {t("declare")}
      </label>
      <label className="flex items-start gap-3 text-[15px]">
        <input type="checkbox" name="accepts_rules" required className="mt-0.5 h-6 w-6 shrink-0 accent-oliva" />
        {t("rules")}
      </label>
      <p className="text-[14px] text-gris">{t("mockNote")}</p>
      {state?.error ? <p role="alert" className="font-bold text-tierra">{terr.has(state.error) ? terr(state.error) : terr("saveFailed")}</p> : null}
      <button className={primaryBtn} disabled={pending || excluida}>{pending ? "…" : t("send")}</button>
    </form>
  );
}
