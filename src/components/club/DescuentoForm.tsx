"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveDiscount } from "@/lib/actions/club";
import { DISCOUNT_KINDS, type Discount } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";

/** Crear o editar un descuento del Club. Lo nuevo o cambiado lo revisa el equipo. */
export function DescuentoForm({ d, companyId }: { d?: Discount; companyId?: number }) {
  const t = useTranslations("club.form");
  const tk = useTranslations("club.kinds");
  const te = useTranslations("socios.errors");
  const [state, action, pending] = useActionState(saveDiscount, undefined);
  if (state?.ok && !d) {
    return <p role="status" className="rounded-xl bg-oliva-suave p-3 text-[15px]">{t(state.ok === "saved" ? "saved" : "sentReview")}</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      {d ? <input type="hidden" name="id" value={d.id} /> : null}
      {companyId ? <input type="hidden" name="company_id" value={companyId} /> : null}
      <label className={labelCls}>
        {t("title")}
        <input name="title" required minLength={3} maxLength={90} defaultValue={d?.title} placeholder={t("titlePlaceholder")} className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          {t("kind")}
          <select name="kind" required defaultValue={d?.kind ?? ""} className={inputCls}>
            <option value="" disabled>—</option>
            {DISCOUNT_KINDS.map((k) => (
              <option key={k} value={k}>{tk(k)}</option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          {t("value")}
          <input name="value" maxLength={30} defaultValue={d?.value ?? ""} placeholder={t("valuePlaceholder")} className={inputCls} />
        </label>
      </div>
      <label className={labelCls}>
        {t("conditions")}
        <textarea name="conditions" maxLength={600} rows={2} defaultValue={d?.conditions ?? ""} placeholder={t("conditionsPlaceholder")} className={area} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          {t("from")}
          <input type="date" name="valid_from" defaultValue={d?.valid_from ?? ""} className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("until")}
          <input type="date" name="valid_until" defaultValue={d?.valid_until ?? ""} className={inputCls} />
        </label>
      </div>
      <label className={labelCls}>
        {t("redeem")}
        <input name="redeem" maxLength={200} defaultValue={d?.redeem ?? t("redeemDefault")} className={inputCls} />
      </label>
      <p className="text-[14px] text-gris">{t("reviewNote")}</p>
      {state?.ok && d ? <p role="status" className="font-bold text-oliva">{t(state.ok === "saved" ? "saved" : "sentReview")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{te.has(state.error) ? te(state.error) : te("saveFailed")}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? "…" : t(d ? "saveChanges" : "create")}</button>
    </form>
  );
}
