"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { deleteMyAccount } from "@/lib/actions/profile";
import { inputCls } from "../ui/fields";

export function DeleteAccount() {
  const t = useTranslations("miespacio.privacy");
  const [state, action, pending] = useActionState(deleteMyAccount, undefined);
  return (
    <details className="rounded-xl border-[1.5px] border-tierra bg-tierra-suave p-4">
      <summary className="cursor-pointer font-bold text-tierra">{t("deleteTitle")}</summary>
      <form action={action} className="mt-3 flex flex-col gap-3">
        <p className="text-[15px]">{t("deleteText")}</p>
        <label className="flex flex-col gap-1.5 text-[15px] font-bold">
          {t("deleteConfirmLabel")}
          <input className={inputCls} name="confirm" autoComplete="off" required />
        </label>
        {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
        <button disabled={pending} className="pixel-box h-12 bg-tierra font-pixel text-[15px] text-crema disabled:opacity-60">
          {t("deleteButton")}
        </button>
      </form>
    </details>
  );
}
