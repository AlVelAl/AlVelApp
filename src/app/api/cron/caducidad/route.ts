import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";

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
  if (!admin || !emailConfigured()) return NextResponse.json({ skipped: "not_configured" });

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
    const { data: priv } = await admin.from("profiles_private").select("email").eq("id", l.author_id).maybeSingle();
    if (!priv?.email) continue;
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
    if (!res.ok) continue;
    await admin.from("listings").update({ expiry_notified_at: new Date().toISOString() }).eq("id", l.id);
    sent++;
  }
  return NextResponse.json({ checked: listings?.length ?? 0, sent });
}
