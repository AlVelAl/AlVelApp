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
  const d = (n.data ?? {}) as Record<string, string | boolean | undefined> & { staff?: boolean; guest?: boolean };
  const v = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
  switch (n.kind) {
    case "solicitud": {
      const service = t(`solicitud.services.${v("service") || "asesoramiento"}`);
      if (d.staff) {
        // Aviso para el equipo: ha llegado una solicitud nueva (con o sin cuenta).
        return { title: t("solicitud.staffTitle", { service, name: v("name") }), body: t(d.guest ? "solicitud.staffGuest" : "solicitud.staffBody") };
      }
      const status = t(`solicitud.status.${v("status") || "en_marcha"}`);
      return { title: t("solicitud.title", { service, status }), body: v("reply") || t("solicitud.body") };
    }
    case "convocatoria":
      return {
        title: t("convocatoria.title", { title: v("title") }),
        body: v("closes_at") ? t("convocatoria.body", { date: formatDate(`${v("closes_at")}T12:00:00`, locale) }) : null,
      };
    case "empresa":
      return v("status") === "publicada"
        ? { title: t("empresa.published", { name: v("name") }), body: v("note") || t("empresa.publishedBody") }
        : { title: t("empresa.rejected", { name: v("name") }), body: v("note") || t("empresa.rejectedBody") };
    case "club": {
      const what = v("what") || "solicitud";
      if (d.staff) return { title: t(`club.staff.${what}`, { name: v("name") }), body: t("club.staffBody") };
      const status = v("status");
      const ok = status === "aprobada" || status === "publicado";
      return {
        title: t(`club.${what}.${ok ? "ok" : "no"}`, { name: v("name") }),
        body: v("note") || t(`club.${what}.${ok ? "okBody" : "noBody"}`),
      };
    }
    case "socio":
      if (d.staff) return { title: t("socio.staffTitle", { name: v("name") }), body: t("socio.staffBody", { tipo: v("tipo") }) };
      return { title: t("socio.title"), body: t("socio.body") };
    default:
      return null;
  }
}
