"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveSettings } from "@/lib/actions/admin";
import type { AppSettings } from "@/lib/types";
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
        <textarea name="home_text_es" rows={2} defaultValue={settings.home_text.es} className="border-[3px] border-tinta p-3 font-normal" />
      </label>
      <label className={labelCls}>
        {t("home_text_en")}
        <textarea name="home_text_en" rows={2} defaultValue={settings.home_text.en} className="border-[3px] border-tinta p-3 font-normal" />
      </label>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t("error")}</p> : null}
      <button className={primaryBtn} disabled={pending}>{t("save")}</button>
    </form>
  );
}
