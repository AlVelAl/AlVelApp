"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { saveMyAvatar } from "@/lib/actions/mapa";
import { AVATARS } from "@/lib/types";

/** Mi espacio: elegir avatar y si quiero salir paseando en el mapa (cerca de mi municipio). */
export function AvatarForm({ avatar, showOnMap, hasMunicipality }: { avatar: string | null; showOnMap: boolean; hasMunicipality: boolean }) {
  const t = useTranslations("panelMapa.avatar");
  const [sel, setSel] = useState(avatar ?? "");
  const [state, action, pending] = useActionState(saveMyAvatar, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-[14px] text-gris">{t("help")}</p>
      <fieldset className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        <legend className="sr-only">{t("choose")}</legend>
        {AVATARS.map((a) => (
          <label key={a} className={`flex cursor-pointer flex-col items-center gap-1 rounded-[5px] border-2 p-2 ${sel === a ? "border-oliva bg-oliva-suave" : "border-borde bg-papel"}`}>
            <input type="radio" name="avatar" value={a} checked={sel === a} onChange={() => setSel(a)} className="sr-only" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/art/mapa/avatares/${a}.png`} alt="" width={7} height={11} className="pixelated h-[44px] w-[28px]" />
            <span className="text-center text-[12px] font-bold leading-tight">{t(`names.${a}`)}</span>
          </label>
        ))}
      </fieldset>
      <label className="flex items-start gap-2 text-[15px]">
        <input type="checkbox" name="show_on_map" defaultChecked={showOnMap} className="mt-1 h-5 w-5" />
        <span>{t("show")}</span>
      </label>
      {!hasMunicipality ? <p className="text-[14px] font-bold text-tierra">{t("needMuni")}</p> : null}
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t("error")}</p> : null}
      <button className="h-12 rounded-xl bg-oliva font-bold text-crema disabled:opacity-60" disabled={pending}>{t("save")}</button>
    </form>
  );
}
