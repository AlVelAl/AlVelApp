"use client";
import Script from "next/script";
import { useTranslations } from "next-intl";
import { inputCls, labelCls } from "./ui/fields";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Datos de quien escribe sin cuenta (nombre y correo), una «trampa» oculta para robots y,
 * si están las claves, la verificación invisible de Cloudflare Turnstile.
 */
export function GuestFields({ withPhone = false }: { withPhone?: boolean }) {
  const t = useTranslations("guest");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          {t("name")}
          <input className={inputCls} name="name" required minLength={2} maxLength={80} autoComplete="name" />
        </label>
        <label className={labelCls}>
          {t("email")}
          <input className={inputCls} type="email" name="email" required maxLength={120} autoComplete="email" />
        </label>
        {withPhone ? (
          <label className={labelCls}>
            {t("phone")}
            <input className={inputCls} name="guest_phone" inputMode="tel" pattern="[0-9 +]{9,15}" maxLength={15} placeholder="600 000 000" autoComplete="tel" />
          </label>
        ) : null}
      </div>
      {/* Trampa para robots: una persona no la ve ni la rellena */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Web
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {SITE_KEY ? (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
          <div className="cf-turnstile" data-sitekey={SITE_KEY} data-appearance="interaction-only" data-language="auto" />
        </>
      ) : null}
    </>
  );
}
