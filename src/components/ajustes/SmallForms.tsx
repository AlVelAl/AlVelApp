"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { changePassword, savePhoneDefault } from "@/lib/actions/settings";
import { inputCls, labelCls, secondaryBtn } from "../ui/fields";

export function PhoneDefaultForm({ phone }: { phone: string | null }) {
  const t = useTranslations("ajustes.phone");
  const [state, action, pending] = useActionState(savePhoneDefault, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className={labelCls}>
        {t("label")}
        <input className={inputCls} name="phone_default" type="tel" inputMode="tel" defaultValue={phone ?? ""} placeholder="600 000 000" />
      </label>
      <p className="text-[14px] text-gris">{t("help")}</p>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className={secondaryBtn} disabled={pending}>{t("save")}</button>
    </form>
  );
}

export function PasswordForm() {
  const t = useTranslations("ajustes.password");
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className={labelCls}>
        {t("new")}
        <input className={inputCls} name="password" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label className={labelCls}>
        {t("repeat")}
        <input className={inputCls} name="password2" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("changed")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className={secondaryBtn} disabled={pending}>{t("save")}</button>
    </form>
  );
}
