import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";
import { sendPendingNotificationEmails } from "@/lib/notification-emails";

/**
 * Tarea diaria (Vercel Cron, ver vercel.json): avisa por correo a quien tenga
 * un anuncio a punto de caducar. Solo Vercel la puede lanzar (CRON_SECRET).
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ skipped: "not_configured" });
  const canEmail = emailConfigured();

  const { data: settings } = await admin.from("app_settings").select("expiry_notice_days").eq("id", 1).maybeSingle();
  const days = settings?.expiry_notice_days ?? 5;
  const now = new Date();
  const limit = new Date(now.getTime() + days * 86_400_000);

  const { data: listings, error } = await admin
    .from("listings")
    .select("id, title, expires_at, author_id")
    .eq("status", "activo")
    .is("expiry_notified_at", null)
    .gt("expires_at", now.toISOString())
    .lte("expires_at", limit.toISOString())
    .limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const t = await getTranslations({ locale: "es", namespace: "emails.expiry" });
  const fmt = new Intl.DateTimeFormat("es", { dateStyle: "long", timeZone: "Europe/Madrid" });
  let sent = 0;
  for (const l of listings ?? []) {
    // Aviso en la campanita (la base de datos respeta los ajustes de la persona).
    await admin.rpc("notify_expiry", { lid: l.id });
    const { data: prefs } = await admin.from("user_settings").select("email_expiry").eq("profile_id", l.author_id).maybeSingle();
    const { data: priv } = await admin.from("profiles_private").select("email").eq("id", l.author_id).maybeSingle();
    if (!canEmail || prefs?.email_expiry === false || !priv?.email) {
      await admin.from("listings").update({ expiry_notified_at: new Date().toISOString() }).eq("id", l.id);
      continue;
    }
    const date = fmt.format(new Date(l.expires_at));
    const url = `${siteUrl()}/mi-espacio`;
    const res = await sendEmail({
      to: priv.email,
      subject: t("subject", { title: l.title }),
      text: [t("intro", { title: l.title, date }), "", t("howTo"), "", url].join("\n"),
      html: emailLayout(
        t("subject", { title: l.title }),
        `<p>${escapeHtml(t("intro", { title: l.title, date }))}</p><p>${escapeHtml(t("howTo"))}</p>`,
        { label: t("renew"), url },
      ),
    });
    // Se marca como avisado aunque el correo falle, para no repetir el aviso de la campanita.
    await admin.from("listings").update({ expiry_notified_at: new Date().toISOString() }).eq("id", l.id);
    if (res.ok) sent++;
  }
  // Convocatorias que alguien sigue («Avísame») y cierran en 5 días o menos.
  const { data: reminders } = await admin.rpc("notify_call_reminders", { days: 5 });
  // Por si algún aviso de la campanita se quedó sin enviar por correo.
  const avisos = await sendPendingNotificationEmails();
  return NextResponse.json({ checked: listings?.length ?? 0, sent, convocatorias: reminders ?? 0, avisos: avisos.sent });
}
