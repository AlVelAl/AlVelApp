import { getLocale, getTranslations } from "next-intl/server";
import { PixelIcon } from "../pixel/PixelIcon";
import { Requisitos } from "./Requisitos";
import { ApplyBlock } from "./ApplyBlock";
import { fairState } from "@/lib/fair-state";
import type { Viewer } from "@/lib/data-club";
import type { Fair, ServiceRequest } from "@/lib/types";

const STATE_STYLE = { abierta: "border-oliva text-oliva", proximamente: "border-[#3D6E93] text-[#3D6E93]", pasada: "border-gris text-gris" } as const;

/** Una feria: nombre, lugar, fechas, plazo, qué ofrece AlVelAl, plazas, enlace, requisitos y solicitar plaza. */
export async function FairCard({ f, viewer, existing }: { f: Fair; viewer: Viewer; existing?: ServiceRequest }) {
  const [t, locale] = await Promise.all([getTranslations("ferias"), getLocale()]);
  const state = fairState(f);
  const fmt = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${d}T12:00:00`));
  const range = (a: string | null, b: string | null) => (a && b ? (a === b ? fmt(a) : `${fmt(a)} – ${fmt(b)}`) : a ? fmt(a) : b ? fmt(b) : null);
  const dates = range(f.starts_on, f.ends_on);
  const plazo = range(f.apply_from, f.apply_until);
  return (
    <article className={`pixel-box flex flex-col gap-2 p-4 ${state === "pasada" ? "bg-crema opacity-80" : "bg-papel"}`}>
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className={`rounded-md border-[1.5px] px-1.5 py-0.5 font-bold ${STATE_STYLE[state]}`}>{t(`states.${state}`)}</span>
        {f.example ? <span className="rounded border border-linea px-1 text-[11px] text-gris">{t("example")}</span> : null}
      </div>
      <h3 className="font-pixel text-[20px] leading-tight">{f.name}</h3>
      <Requisitos destinatarios={f.destinatarios} requisitos={f.requisitos} />
      <dl className="flex flex-col gap-1 text-[15px]">
        <div className="flex gap-1.5">
          <dt className="font-bold">{t("place")}</dt>
          <dd>{f.place || t("tbc")}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="font-bold">{t("dates")}</dt>
          <dd>{dates ?? t("tbc")}</dd>
        </div>
        {plazo ? (
          <div className="flex gap-1.5">
            <dt className="font-bold">{t("deadline")}</dt>
            <dd>{plazo}</dd>
          </div>
        ) : null}
        {f.seats ? (
          <div className="flex gap-1.5">
            <dt className="font-bold">{t("seats")}</dt>
            <dd>{f.seats}</dd>
          </div>
        ) : null}
      </dl>
      {f.description ? <p className="whitespace-pre-line text-[15px]">{f.description}</p> : null}
      {f.offer ? (
        <p className="whitespace-pre-line rounded-lg bg-ocre-suave p-2 text-[15px]">
          <b>{t("offer")}</b> {f.offer}
        </p>
      ) : null}
      {f.url ? (
        <a href={f.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 self-start text-[15px] font-bold text-oliva underline underline-offset-4">
          <PixelIcon name="globe" px={2} color="#3E5C2F" />
          {t("official")}
        </a>
      ) : null}
      {state === "abierta" ? (
        <ApplyBlock target="feria" id={f.id} destinatarios={f.destinatarios} requisitos={f.requisitos} viewer={viewer} existing={existing} />
      ) : null}
    </article>
  );
}
