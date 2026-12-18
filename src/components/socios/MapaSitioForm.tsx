"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { saveMapaSitio } from "@/lib/actions/club";
import { CASILLA_TIPOS, FINCA_TIPOS } from "@/lib/types";
import { primaryBtn } from "../ui/fields";

/** «Tu sitio en el mapa»: tipo de finca (particular) o de casilla (empresa). Se guarda; aún no se dibuja. */
export function MapaSitioForm({ tipo, actual }: { tipo: "particular" | "empresa"; actual: string | null }) {
  const t = useTranslations("mapaSitio");
  const opciones: readonly string[] = tipo === "empresa" ? CASILLA_TIPOS : FINCA_TIPOS;
  const [sel, setSel] = useState(actual ?? "");
  const [state, action, pending] = useActionState(saveMapaSitio, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-[15px]">{t(tipo === "empresa" ? "helpEmpresa" : "helpParticular")}</p>
      <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <legend className="sr-only">{t("choose")}</legend>
        {opciones.map((o) => (
          <label
            key={o}
            className={`flex cursor-pointer items-center justify-center rounded-[5px] border-2 px-2 py-3 text-center text-[15px] font-bold ${sel === o ? "border-oliva bg-oliva-suave" : "border-borde bg-papel"}`}
          >
            <input type="radio" name="mapa_sitio" value={o} checked={sel === o} onChange={() => setSel(o)} className="sr-only" />
            {t(`opciones.${o}`)}
          </label>
        ))}
      </fieldset>
      <p className="rounded-lg bg-cielo-suave px-3 py-2 text-[14px] font-bold">{t("soon")}</p>
      {state?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t("error")}</p> : null}
      <button className={primaryBtn} disabled={pending || !sel}>{pending ? "…" : t("save")}</button>
    </form>
  );
}
