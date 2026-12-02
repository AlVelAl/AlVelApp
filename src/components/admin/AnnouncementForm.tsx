"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createAnnouncement } from "@/lib/actions/settings";
import { ANNOUNCEMENT_KINDS } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

export function AnnouncementForm() {
  const t = useTranslations("admin.announcements");
  const [state, action, pending] = useActionState(createAnnouncement, undefined);
  return (
    <form action={action} className="pixel-box flex flex-col gap-4 bg-papel p-4" key={state?.ok ? Date.now() : "form"}>
      <label className={labelCls}>
        {t("kindLabel")}
        <select name="kind" className={inputCls} defaultValue="aviso">
          {ANNOUNCEMENT_KINDS.map((k) => (
            <option key={k} value={k}>{t(`kinds.${k}`)}</option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        {t("titleLabel")}
        <input className={inputCls} name="title" required minLength={3} maxLength={120} placeholder={t("titlePlaceholder")} />
      </label>
      <label className={labelCls}>
        {t("bodyLabel")}
        <textarea name="body" rows={3} maxLength={1000} className="rounded-xl border-[1.5px] border-linea bg-papel p-3 font-normal" />
      </label>
      <label className={labelCls}>
        {t("urlLabel")}
        <input className={inputCls} name="url" type="text" inputMode="url" placeholder="https://alvelal.es/…" />
      </label>
      <label className="flex items-center gap-3 text-[16px] font-bold">
        <input type="checkbox" name="featured" defaultChecked className="h-5 w-5 accent-oliva" />
        {t("featuredLabel")}
      </label>
      <p className="text-[14px] text-gris">{t("help")}</p>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("sent")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("sending") : t("send")}</button>
    </form>
  );
}
