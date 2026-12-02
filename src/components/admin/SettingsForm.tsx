"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveSettings } from "@/lib/actions/admin";
import { CONTACT_FIELDS, type AppSettings } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

export function SettingsForm({ settings }: { settings: AppSettings }) {
  const t = useTranslations("admin.settings");
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="pixel-box flex flex-col gap-4 bg-papel p-4">
      {(["join_url", "donate_url", "member_portal_url"] as const).map((k) => (
        <label key={k} className={labelCls}>
          {t(k)}
          <input className={inputCls} type="url" name={k} defaultValue={settings[k]} />
        </label>
      ))}
      <label className={labelCls}>
        {t("home_text_es")}
        <textarea name="home_text_es" rows={2} defaultValue={settings.home_text.es} className="rounded-xl border-[1.5px] border-linea p-3 font-normal" />
      </label>
      <label className={labelCls}>
        {t("home_text_en")}
        <textarea name="home_text_en" rows={2} defaultValue={settings.home_text.en} className="rounded-xl border-[1.5px] border-linea p-3 font-normal" />
      </label>
      <fieldset className="flex flex-col gap-3 border-t-2 border-dashed border-borde pt-4">
        <legend className="font-pixel text-lg">{t("contactTitle")}</legend>
        <p className="text-[14px] text-gris">{t("contactHelp")}</p>
        {CONTACT_FIELDS.map((k) => (
          <label key={k} className={labelCls}>
            {t(k)}
            <input
              className={inputCls}
              type={k === "contact_email" ? "email" : k === "contact_phone" ? "tel" : "url"}
              name={k}
              defaultValue={settings[k]}
            />
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-3 border-t-2 border-dashed border-borde pt-4">
        <legend className="font-pixel text-lg">{t("limitsTitle")}</legend>
        <p className="text-[14px] text-gris">{t("limitsHelp")}</p>
        {(
          [
            ["max_listings_per_day", 1, 100],
            ["max_messages_per_day", 1, 200],
            ["reports_to_hide", 1, 50],
            ["expiry_notice_days", 1, 30],
          ] as const
        ).map(([k, min, max]) => (
          <label key={k} className="flex items-center justify-between gap-3 text-[15px] font-bold">
            {t(k)}
            <input className="h-11 w-24 rounded-xl border-[1.5px] border-linea bg-papel px-2 text-right" type="number" name={k} min={min} max={max} required defaultValue={settings[k]} />
          </label>
        ))}
      </fieldset>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t("error")}</p> : null}
      <button className={primaryBtn} disabled={pending}>{t("save")}</button>
    </form>
  );
}
