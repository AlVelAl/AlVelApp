import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cancelServiceRequest } from "@/lib/actions/fase3";
import { formatDate } from "@/lib/format";
import type { Machine, ServiceRequest } from "@/lib/types";

export const STATUS_STYLE: Record<ServiceRequest["status"], string> = {
  nueva: "border-[#9A6A12] text-[#9A6A12]",
  en_marcha: "border-[#2F6E8E] text-[#2F6E8E]",
  resuelta: "border-oliva text-oliva",
  aceptada: "border-oliva text-oliva",
  rechazada: "border-tierra text-tierra",
};

/** Convocatorias y ferias: «Pendiente / Aceptada / Rechazada». El resto: «Nueva / En marcha / Resuelta». */
export const isApplication = (r: Pick<ServiceRequest, "service">) => r.service === "convocatoria" || r.service === "feria";

/** «3 mar – 6 mar 2027» a partir de dos fechas AAAA-MM-DD. */
export function dateRange(a: string, b: string, locale: string) {
  const f = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const d = (k: string) => new Date(`${k}T12:00:00`);
  return a === b ? f.format(d(a)) : `${f.format(d(a))} – ${f.format(d(b))}`;
}

/** Mis solicitudes de servicios, con su estado y la respuesta del equipo. */
export async function MyRequests({
  requests,
  machines,
  titles = {},
}: {
  requests: ServiceRequest[];
  machines: Machine[];
  /** Nombre de la convocatoria (a<id>) o de la feria (f<id>) a la que se refiere. */
  titles?: Record<string, string>;
}) {
  const [t, ts, locale] = await Promise.all([getTranslations("solicitudes"), getTranslations("servicios"), getLocale()]);
  if (!requests.length) {
    return (
      <>
        <p className="text-gris">{t("mine.none")}</p>
        <Link href="/servicios" className="text-[15px] font-bold text-oliva underline underline-offset-4">{t("mine.browse")}</Link>
      </>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {requests.map((r) => (
        <li key={r.id} className="flex flex-col gap-1.5 rounded-xl border-[1.5px] border-linea p-3">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-bold">
              {isApplication(r) ? t(`app.${r.service}`) : ts(`${r.service}.title`)}
              {r.topic ? ` · ${t(`topicLabel.${r.topic}`)}` : ""}
              {r.fair_id && titles[`f${r.fair_id}`] ? ` · ${titles[`f${r.fair_id}`]}` : ""}
              {r.announcement_id && titles[`a${r.announcement_id}`] ? ` · ${titles[`a${r.announcement_id}`]}` : ""}
            </span>
            <span className={`rounded-md border-[1.5px] px-1.5 text-[12px] font-bold ${STATUS_STYLE[r.status]}`}>
              {isApplication(r) ? t(`appStatus.${r.status === "nueva" || r.status === "en_marcha" ? "pendiente" : r.status}`) : t(`status.${r.status}`)}
            </span>
            <span className="text-[13px] text-gris">{formatDate(r.created_at, locale)}</span>
          </span>
          {r.machine_id ? (
            <span className="text-[14px]">
              <b>{machines.find((m) => m.id === r.machine_id)?.name}</b>
              {r.start_date ? ` · ${dateRange(r.start_date, r.end_date ?? r.start_date, locale)}` : null}
            </span>
          ) : null}
          <p className="line-clamp-3 whitespace-pre-line text-[15px] text-gris">{r.message}</p>
          {r.reply ? (
            <p className="whitespace-pre-line rounded-lg bg-ocre-suave p-2 text-[15px]">
              <b>{t("mine.reply")}</b> {r.reply}
            </p>
          ) : null}
          {r.status === "nueva" ? (
            <form action={cancelServiceRequest}>
              <input type="hidden" name="id" value={r.id} />
              <button className="text-[14px] font-bold text-tierra underline underline-offset-4">{t("mine.cancel")}</button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
