"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updateProfile } from "@/lib/actions/profile";
import type { Municipality, Profile } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

export function ProfileForm({ profile, municipalities }: { profile: Profile; municipalities: Municipality[] }) {
  const t = useTranslations("miespacio.profile");
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={labelCls}>
        {t("publicName")}
        <input className={inputCls} name="public_name" defaultValue={profile.public_name} required minLength={2} maxLength={60} />
      </label>
      <label className={labelCls}>
        {t("municipality")}
        <select className={inputCls} name="municipality_id" defaultValue={profile.municipality_id ?? ""}>
          {municipalities.map((m) => (
            <option key={m.id} value={m.id}>{m.name} ({m.comarca})</option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        {t("description")}
        <textarea
          name="description"
          rows={3}
          maxLength={400}
          defaultValue={profile.description ?? ""}
          placeholder={t("descriptionPlaceholder")}
          className="w-full rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal"
        />
      </label>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t("error")}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("saving") : t("save")}</button>
    </form>
  );
}
