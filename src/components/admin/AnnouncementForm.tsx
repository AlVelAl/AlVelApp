"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { createAnnouncement } from "@/lib/actions/settings";
import { ANNOUNCEMENT_KINDS } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";
import { MapPicker } from "../mapa/MapPicker";
import { NEWS_MAP_KINDS } from "@/lib/mapa/kinds";

export function AnnouncementForm() {
  const t = useTranslations("admin.announcements");
  const tc = useTranslations("convocatorias.admin");
  const [state, action, pending] = useActionState(createAnnouncement, undefined);
  const [kind, setKind] = useState("aviso");
  const [mapKind, setMapKind] = useState("");
  const tm = useTranslations("panelMapa");
  return (
    <form action={action} className="pixel-box flex flex-col gap-4 bg-papel p-4" key={state?.ok ? Date.now() : "form"}>
      <label className={labelCls}>
        {t("kindLabel")}
        <select name="kind" className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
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
      {kind === "convocatoria" ? (
        <div className="grid gap-4 rounded-xl bg-ocre-suave p-3 sm:grid-cols-2">
          <label className={labelCls}>
            {tc("closes")}
            <input type="date" name="closes_at" className={inputCls} />
          </label>
          <label className={labelCls}>
            {tc("audience")}
            <input name="audience" maxLength={160} placeholder={tc("audiencePlaceholder")} className={inputCls} />
          </label>
          <p className="text-[13px] text-gris sm:col-span-2">{tc("help")}</p>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 rounded-xl bg-oliva-suave p-3">
        <label className={labelCls}>
          {tm("newsOnMap")}
          <select name="map_kind" className={inputCls} value={mapKind} onChange={(e) => setMapKind(e.target.value)}>
            <option value="">{tm("notOnMap")}</option>
            {NEWS_MAP_KINDS.map((k) => (
              <option key={k} value={k}>{tm(`newsKinds.${k}`)}</option>
            ))}
          </select>
        </label>
        {mapKind ? <MapPicker kind={mapKind} required /> : <p className="text-[13px] text-gris">{tm("newsOnMapHelp")}</p>}
      </div>
      <label className={labelCls}>
        {t("urlLabel")}
        <input className={inputCls} name="url" type="text" inputMode="url" placeholder="https://alvelal.es/…" />
      </label>
      <p className="text-[14px] text-gris">{t("help")}</p>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("sent")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("sending") : t("send")}</button>
    </form>
  );
}
