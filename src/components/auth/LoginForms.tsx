"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { sendMagicLink, signIn } from "@/lib/actions/auth";
import { inputCls, labelCls, primaryBtn, secondaryBtn } from "../ui/fields";

export function LoginForms({ next, linkError }: { next: string; linkError: boolean }) {
  const t = useTranslations("auth");
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [pwState, pwAction, pwPending] = useActionState(signIn, undefined);
  const [mlState, mlAction, mlPending] = useActionState(sendMagicLink, undefined);
  const err = mode === "password" ? pwState?.error : mlState?.error;

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" className="pixel-box grid grid-cols-2 bg-papel">
        {(["password", "magic"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`h-11 text-[15px] font-bold ${mode === m ? "bg-tinta text-crema" : ""}`}
          >
            {t(`mode.${m}`)}
          </button>
        ))}
      </div>

      {linkError ? <p role="alert" className="font-bold text-tierra">{t("errors.link")}</p> : null}
      {err ? <p role="alert" className="rounded-xl border-[1.5px] border-tierra bg-tierra-suave p-3 font-bold text-tierra">{t(`errors.${err}`)}</p> : null}

      {mode === "password" ? (
        <form action={pwAction} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <label className={labelCls}>
            {t("email")}
            <input className={inputCls} type="email" name="email" autoComplete="email" required />
          </label>
          <label className={labelCls}>
            {t("password")}
            <input className={inputCls} type="password" name="password" autoComplete="current-password" required />
          </label>
          <button className={primaryBtn} disabled={pwPending}>{pwPending ? t("wait") : t("signIn")}</button>
        </form>
      ) : mlState?.ok ? (
        <p role="status" className="pixel-box bg-oliva-suave p-4 text-[16px]">{t("magicLinkSent")}</p>
      ) : (
        <form action={mlAction} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <label className={labelCls}>
            {t("email")}
            <input className={inputCls} type="email" name="email" autoComplete="email" required />
          </label>
          <p className="text-[14px] text-gris">{t("magicLinkHelp")}</p>
          <button className={primaryBtn} disabled={mlPending}>{mlPending ? t("wait") : t("sendMagicLink")}</button>
        </form>
      )}

      <div className="flex flex-col items-center gap-2 pt-2 text-[15px]">
        <span>{t("noAccount")}</span>
        <Link href="/hazte-socio" className={`${secondaryBtn} flex items-center justify-center`}>
          {t("createAccount")}
        </Link>
      </div>
    </div>
  );
}
