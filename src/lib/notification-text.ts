import { formatDate } from "./format";
import type { AppNotification } from "./types";

type T = (key: string, values?: Record<string, string | number>) => string;

/**
 * Texto de los avisos de la Fase 3 (solicitudes, convocatorias y empresas),
 * igual en la campanita y en el correo. `t` es el traductor de «avisos.kinds».
 */
export function fase3NotificationText(
  n: Pick<AppNotification, "kind" | "data">,
  t: T,
  locale: string,
): { title: string; body: string | null } | null {
  const d = n.data ?? {};
  switch (n.kind) {
    case "solicitud": {
      const service = t(`solicitud.services.${d.service ?? "asesoramiento"}`);
      const status = t(`solicitud.status.${d.status ?? "en_marcha"}`);
      return { title: t("solicitud.title", { service, status }), body: d.reply || t("solicitud.body") };
    }
    case "convocatoria":
      return {
        title: t("convocatoria.title", { title: d.title ?? "" }),
        body: d.closes_at ? t("convocatoria.body", { date: formatDate(`${d.closes_at}T12:00:00`, locale) }) : null,
      };
    case "empresa":
      return d.status === "publicada"
        ? { title: t("empresa.published", { name: d.name ?? "" }), body: d.note || t("empresa.publishedBody") }
        : { title: t("empresa.rejected", { name: d.name ?? "" }), body: d.note || t("empresa.rejectedBody") };
    default:
      return null;
  }
}
