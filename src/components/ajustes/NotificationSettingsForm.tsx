"use client";
import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { saveNotificationSettings } from "@/lib/actions/settings";
import { loc } from "@/lib/format";
import type { Category, ListingsMode, UserSettings } from "@/lib/types";
import { primaryBtn } from "../ui/fields";

const box = "h-5 w-5 shrink-0 accent-oliva";
const row = "flex min-h-11 items-center gap-3 text-[15px]";

export function NotificationSettingsForm({ settings, categories }: { settings: UserSettings; categories: Category[] }) {
  const t = useTranslations("ajustes.notifications");
  const tt = useTranslations("tablon.type");
  const locale = useLocale();
  const [state, action, pending] = useActionState(saveNotificationSettings, undefined);
  const [mode, setMode] = useState<ListingsMode>(settings.listings_mode);
  const [cats, setCats] = useState<string[]>(settings.listing_categories);

  return (
    <form action={action} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 font-bold">{t("listingsTitle")}</legend>
        <p className="mb-1 text-[14px] text-gris">{t("listingsHelp")}</p>
        {(["ninguno", "elegidos", "todos"] as const).map((m) => (
          <label key={m} className={row}>
            <input type="radio" name="listings_mode" value={m} checked={mode === m} onChange={() => setMode(m)} className={box} />
            {t(`mode.${m}`)}
          </label>
        ))}
      </fieldset>

      {mode === "elegidos" ? (
        <fieldset className="flex flex-col gap-3 border-l-4 border-ocre pl-3">
          <legend className="sr-only">{t("pickTitle")}</legend>
          <p className="text-[14px] text-gris">{t("pickHelp")}</p>
          {categories.map((c) => {
            const whole = cats.includes(c.id);
            return (
              <div key={c.id} className="flex flex-col gap-1">
                <label className={`${row} font-bold`}>
                  <input
                    type="checkbox"
                    name="listing_categories"
                    value={c.id}
                    checked={whole}
                    onChange={(e) => setCats((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)))}
                    className={box}
                  />
                  {t("wholeCategory", { name: loc(c.name, locale) })}
                </label>
                {!whole && c.subcategories.length ? (
                  <div className="flex flex-wrap gap-x-4 gap-y-0 pl-8">
                    {c.subcategories.map((s) => (
                      <label key={s.id} className="flex min-h-10 items-center gap-2 text-[14px]">
                        <input
                          type="checkbox"
                          name="listing_subcategories"
                          value={s.id}
                          defaultChecked={settings.listing_subcategories.includes(s.id)}
                          className={box}
                        />
                        {loc(s.name, locale)}
                      </label>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </fieldset>
      ) : null}

      {mode !== "ninguno" ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 font-bold">{t("typesTitle")}</legend>
          {(["ofrezco", "busco"] as const).map((ty) => (
            <label key={ty} className={row}>
              <input type="checkbox" name="listing_types" value={ty} defaultChecked={settings.listing_types.includes(ty)} className={box} />
              {t(`types.${ty}`, { type: tt(ty) })}
            </label>
          ))}
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-1 border-t-2 border-dashed border-borde pt-4">
        <legend className="mb-1 font-bold">{t("otherTitle")}</legend>
        {(["notify_alvelal", "notify_calls", "notify_contact", "notify_expiry", "notify_member"] as const).map((k) => (
          <label key={k} className={row}>
            <input type="checkbox" name={k} defaultChecked={settings[k]} className={box} />
            {t(k)}
          </label>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-1 border-t-2 border-dashed border-borde pt-4">
        <legend className="mb-1 font-bold">{t("emailTitle")}</legend>
        <label className={row}>
          <input type="checkbox" name="email_avisos" defaultChecked={settings.email_avisos} className={box} />
          {t("email_avisos")}
        </label>
        <label className={row}>
          <input type="checkbox" name="email_expiry" defaultChecked={settings.email_expiry} className={box} />
          {t("email_expiry")}
        </label>
        <p className="text-[14px] text-gris">{t("emailContactNote")}</p>
      </fieldset>

      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t("error")}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("saving") : t("save")}</button>
    </form>
  );
}
