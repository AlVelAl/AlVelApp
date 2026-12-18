"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveFair } from "@/lib/actions/club";
import { DESTINATARIOS, FAIR_STATES, REQUISITOS, type Fair } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";

/** El equipo crea o edita una feria. El estado sale de las fechas, salvo que se elija a mano. */
export function FairForm({ f }: { f?: Fair }) {
  const t = useTranslations("ferias.admin");
  const tr = useTranslations("requisitos");
  const ts = useTranslations("ferias.states");
  const te = useTranslations("socios.errors");
  const [state, action, pending] = useActionState(saveFair, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      {f ? <input type="hidden" name="id" value={f.id} /> : null}
      <label className={labelCls}>
        {t("name")}
        <input name="name" required minLength={3} maxLength={120} defaultValue={f?.name} className={inputCls} />
      </label>
      <label className={labelCls}>
        {t("place")}
        <input name="place" maxLength={160} defaultValue={f?.place ?? ""} placeholder={t("tbc")} className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>{t("startsOn")}<input type="date" name="starts_on" defaultValue={f?.starts_on ?? ""} className={inputCls} /></label>
        <label className={labelCls}>{t("endsOn")}<input type="date" name="ends_on" defaultValue={f?.ends_on ?? ""} className={inputCls} /></label>
        <label className={labelCls}>{t("applyFrom")}<input type="date" name="apply_from" defaultValue={f?.apply_from ?? ""} className={inputCls} /></label>
        <label className={labelCls}>{t("applyUntil")}<input type="date" name="apply_until" defaultValue={f?.apply_until ?? ""} className={inputCls} /></label>
        <label className={labelCls}>{t("seats")}<input type="number" min={0} name="seats" defaultValue={f?.seats ?? ""} className={inputCls} /></label>
        <label className={labelCls}>{t("url")}<input type="url" name="url" maxLength={300} defaultValue={f?.url ?? ""} placeholder="https://" className={inputCls} /></label>
      </div>
      <label className={labelCls}>{t("description")}<textarea name="description" rows={3} maxLength={3000} defaultValue={f?.description ?? ""} className={area} /></label>
      <label className={labelCls}>{t("offer")}<textarea name="offer" rows={2} maxLength={1000} defaultValue={f?.offer ?? ""} className={area} /></label>
      <label className={labelCls}>
        {t("destinatarios")}
        <select name="destinatarios" defaultValue={f?.destinatarios ?? "ambos"} className={inputCls}>
          {DESTINATARIOS.map((d) => <option key={d} value={d}>{tr(`destinatarios.${d}`)}</option>)}
        </select>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[15px] font-bold">{t("requisitos")}</legend>
        <div className="flex flex-wrap gap-2">
          {REQUISITOS.map((r) => (
            <label key={r} className="flex items-center gap-1.5 rounded-lg border-[1.5px] border-linea bg-crema px-2 py-1 text-[14px]">
              <input type="checkbox" name="requisitos" value={r} defaultChecked={f?.requisitos.includes(r)} className="h-4 w-4 accent-[#3E5C2F]" />
              {tr(`r.${r}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={labelCls}>
        {t("state")}
        <select name="state_override" defaultValue={f?.state_override ?? ""} className={inputCls}>
          <option value="">{t("stateAuto")}</option>
          {FAIR_STATES.map((s) => <option key={s} value={s}>{ts(s)}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-[15px] font-bold">
        <input type="checkbox" name="published" defaultChecked={f ? f.published : true} className="h-5 w-5 accent-[#3E5C2F]" />
        {t("published")}
      </label>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{te.has(state.error) ? te(state.error) : te("saveFailed")}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? "…" : t(f ? "save" : "create")}</button>
    </form>
  );
}
