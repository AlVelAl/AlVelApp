import "server-only";
import type { AppNotification } from "@/lib/types";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fase3NotificationText } from "@/lib/notification-text";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, sendEmailBatch, siteUrl } from "@/lib/email";

type Pending = {
  id: number;
  kind: "anuncio" | "alvelal" | "socio" | "solicitud" | "convocatoria" | "empresa";
  title: string | null;
  body: string | null;
  data: AppNotification["data"] | null;
  url: string | null;
  email: string;
};

/**
 * Envía por correo los avisos de la campanita a quien lo haya pedido en Ajustes
 * («Recibir también por correo»). La base de datos entrega cada aviso una sola vez.
 * Se llama justo después de publicar un anuncio, un aviso de AlVelAl o confirmar
 * un alta de socio, y una vez al día desde la tarea diaria por si quedó alguno.
 */
export async function sendPendingNotificationEmails(): Promise<{ sent: number; error?: string }> {
  const admin = createAdminClient();
  if (!admin || !emailConfigured()) return { sent: 0, error: "not_configured" };
  const { data, error } = await admin.rpc("claim_email_notifications", { max_rows: 90 });
  if (error) {
    // Si aún no se ha pegado la migración 0006 en Supabase, no hay nada que enviar.
    console.error("claim_email_notifications", error.message);
    return { sent: 0, error: "not_migrated" };
  }
  const rows = (data ?? []) as Pending[];
  if (!rows.length) return { sent: 0 };

  const t = await getTranslations({ locale: "es", namespace: "avisos.kinds" });
  const te = await getTranslations({ locale: "es", namespace: "emails.avisos" });
  const base = siteUrl();
  const mails = rows.map((n) => {
    let title: string;
    let body = "";
    if (n.kind === "anuncio") {
      title = t(`anuncio.${n.data?.type === "busco" ? "busco" : "ofrezco"}`, { title: n.data?.title ?? "" });
      body = n.data?.municipality ? te("where", { municipality: n.data.municipality }) : "";
    } else if (n.kind === "solicitud" || n.kind === "convocatoria" || n.kind === "empresa") {
      const x = fase3NotificationText({ kind: n.kind, data: n.data ?? {} }, (k, v) => t(k as "socio.title", v as never), "es")!;
      title = x.title;
      body = x.body ?? "";
    } else if (n.kind === "socio") {
      title = t("socio.title");
      body = t("socio.body");
    } else {
      title = n.title ?? "AlVelAl";
      body = n.body ?? "";
    }
    const url = n.url ? (n.url.startsWith("/") ? base + n.url : n.url) : base;
    const settingsUrl = `${base}/mi-espacio/ajustes`;
    return {
      to: n.email,
      subject: title,
      text: [title, body, "", url, "", te("footer"), settingsUrl].filter((x) => x !== undefined).join("\n"),
      html: emailLayout(
        title,
        `${body ? `<p>${escapeHtml(body).replace(/\n/g, "<br>")}</p>` : ""}
<p style="color:#6B6654;font-size:13px">${escapeHtml(te("footer"))} <a href="${settingsUrl}">${escapeHtml(te("settings"))}</a></p>`,
        { label: te("open"), url },
      ),
    };
  });
  const res = await sendEmailBatch(mails);
  if (res.ok) return { sent: res.sent };
  // Si Resend rechaza el lote (p. ej. sin dominio propio solo acepta un destinatario),
  // se prueba uno a uno para que al menos lleguen los que sí puede entregar.
  let sent = 0;
  const until = Date.now() + 20_000;
  for (const m of mails) {
    if (Date.now() > until) break;
    if ((await sendEmail(m)).ok) sent++;
    await new Promise((r) => setTimeout(r, 550));
  }
  return { sent, error: res.detail };
}
