"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { sendTestEmail } from "@/lib/actions/admin";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

/** Botón para probar los correos: dice si Resend los acepta y, si no, por qué. */
export function TestEmailForm() {
  const t = useTranslations("admin.testEmail");
  const [state, action, pending] = useActionState(sendTestEmail, undefined);
  return (
    <form action={action} className="pixel-box flex flex-col gap-3 bg-papel p-4">
      <h2 className="font-pixel text-lg">{t("title")}</h2>
      <p className="text-[14px] text-gris">{t("help")}</p>
      <label className={labelCls}>
        {t("to")}
        <input className={inputCls} type="email" name="to" placeholder={t("toPlaceholder")} />
      </label>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("ok", { to: state.ok })}</p> : null}
      {state?.error ? (
        <div role="alert" className="flex flex-col gap-1 text-tierra">
          <p className="font-bold">{t(`errors.${state.error}`)}</p>
          {state.detail ? <p className="break-words text-[14px]">{t("resendSays", { detail: state.detail })}</p> : null}
          {state.detail && /own email|testing emails|verify a domain/i.test(state.detail) ? (
            <p className="text-[14px]">{t("domainHint")}</p>
          ) : null}
        </div>
      ) : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("sending") : t("send")}</button>
    </form>
  );
}
