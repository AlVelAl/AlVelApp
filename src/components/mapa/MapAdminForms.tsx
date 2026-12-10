"use client";
import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { saveGoal, saveMapPoint, type MapSaveResult } from "@/lib/actions/mapa";
import { MAP_KINDS } from "@/lib/mapa/kinds";
import { RETORNO_COLOR, type MapGoal, type MapPoint } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";
import { MapPicker } from "./MapPicker";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";

export function GoalForm({ g, title }: { g: MapGoal; title: string }) {
  const t = useTranslations("panelMapa");
  const [state, action, pending] = useActionState(saveGoal, undefined);
  return (
    <form action={action} className="pixel-box flex flex-col gap-3 bg-papel p-4">
      <input type="hidden" name="retorno" value={g.retorno} />
      <h3 className="font-pixel text-[20px]" style={{ color: RETORNO_COLOR[g.retorno] }}>{title}</h3>
      <label className={labelCls}>
        {t("goal")}
        <input name="goal" defaultValue={g.goal} required minLength={3} maxLength={160} className={inputCls} />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <label className={labelCls}>
          {t("current")}
          <input name="current" defaultValue={g.current} inputMode="decimal" required className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("target")}
          <input name="target" defaultValue={g.target} inputMode="decimal" required className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("unit")}
          <input name="unit" defaultValue={g.unit ?? ""} maxLength={30} placeholder="ha" className={inputCls} />
        </label>
      </div>
      <label className={labelCls}>
        {t("achievementsLabel")}
        <textarea name="achievements" defaultValue={g.achievements ?? ""} rows={4} maxLength={2000} className={area} />
        <span className="text-[13px] font-normal text-gris">{t("achievementsHelp")}</span>
      </label>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className="h-12 rounded-xl bg-oliva font-bold text-crema disabled:opacity-60" disabled={pending}>{pending ? t("saving") : t("save")}</button>
    </form>
  );
}

export function PointForm({ p }: { p: MapPoint | null }) {
  const t = useTranslations("panelMapa");
  const locale = useLocale() === "en" ? "en" : "es";
  const router = useRouter();
  const [kind, setKind] = useState(p?.kind ?? "finca");
  const [state, action, pending] = useActionState(async (prev: MapSaveResult | undefined, fd: FormData) => {
    const r = await saveMapPoint(prev, fd);
    if (r?.ok) router.push("/admin/mapa");
    return r;
  }, undefined);
  const groups = [
    { key: "natural", kinds: MAP_KINDS.filter((k) => k.retorno === "natural") },
    { key: "economico", kinds: MAP_KINDS.filter((k) => k.retorno === "economico") },
    { key: "inspiracion", kinds: MAP_KINDS.filter((k) => k.retorno === "inspiracion") },
    { key: "social", kinds: MAP_KINDS.filter((k) => k.retorno === "social") },
    { key: "otros", kinds: MAP_KINDS.filter((k) => !k.retorno) },
  ];
  return (
    <form action={action} className="pixel-box flex flex-col gap-4 bg-papel p-4">
      {p ? <input type="hidden" name="id" value={p.id} /> : null}
      <label className={labelCls}>
        {t("kind")}
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/art/mapa/iconos/${kind}.png`} alt="" width={18} height={22} className="pixelated h-[44px] w-[36px]" />
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputCls}>
            {groups.map((g) => (
              <optgroup key={g.key} label={t(`groups.${g.key}`)}>
                {g.kinds.map((k) => <option key={k.id} value={k.id}>{k.name[locale]}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      </label>
      <label className={labelCls}>
        {t("titleLabel")}
        <input name="title" defaultValue={p?.title ?? ""} required minLength={2} maxLength={140} className={inputCls} />
      </label>
      <label className={labelCls}>
        {t("summary")}
        <textarea name="summary" defaultValue={p?.summary ?? ""} rows={2} maxLength={400} className={area} />
        <span className="text-[13px] font-normal text-gris">{t("summaryHelp")}</span>
      </label>
      <label className={labelCls}>
        {t("body")}
        <textarea name="body" defaultValue={p?.body ?? ""} rows={5} maxLength={4000} className={area} />
      </label>
      <MapPicker defaultLat={p?.lat} defaultLng={p?.lng} defaultMuni={p?.municipality_id} kind={kind} />
      <label className={labelCls}>
        {t("photo")}
        <input name="photo_url" defaultValue={p?.photo_url ?? ""} placeholder="https://…" className={inputCls} />
        <span className="text-[13px] font-normal text-gris">{t("photoHelp")}</span>
      </label>
      <label className={labelCls}>
        {t("url")}
        <input name="url" defaultValue={p?.url ?? ""} placeholder="https://…" className={inputCls} />
      </label>
      <label className="flex items-center gap-2 text-[15px] font-bold">
        <input type="checkbox" name="published" defaultChecked={p?.published ?? true} className="h-5 w-5" />
        {t("published")}
      </label>
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("saving") : t("save")}</button>
    </form>
  );
}
