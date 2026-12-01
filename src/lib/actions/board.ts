"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";
import { REPORT_REASONS, type ReportReason } from "@/lib/types";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Contacto por correo: el anunciante recibe el mensaje; quien escribe no ve su correo. */
export async function sendContact(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  const admin = createAdminClient();
  if (!sb) return { error: "demo" };
  if (!admin || !emailConfigured()) return { error: "notConfigured" };
  const { data: { user } } = await sb.auth.getUser();
  if (!user?.email) return { error: "notLoggedIn" };

  const listingId = str(fd, "listing_id");
  const message = str(fd, "message");
  const phone = str(fd, "phone");
  if (message.length < 10 || message.length > 2000) return { error: "messageLength" };
  if (phone && !/^[0-9 +]{9,15}$/.test(phone)) return { error: "phoneFormat" };

  // 1. Registro (la base de datos comprueba límite diario, bloqueo y que no sea tu anuncio).
  const { error: logErr } = await sb.from("contact_log").insert({ listing_id: listingId, sender_id: user.id });
  if (logErr) {
    if (/límite/i.test(logErr.message)) return { error: "dailyLimit" };
    if (/propio/i.test(logErr.message)) return { error: "ownListing" };
    if (/disponible/i.test(logErr.message)) return { error: "unavailable" };
    return { error: "sendFailed" };
  }

  // 2. Datos del anuncio y del anunciante (con la clave de servicio, en el servidor).
  const { data: listing } = await admin
    .from("listings")
    .select("id, title, author_id, author:profiles!listings_author_id_fkey(public_name)")
    .eq("id", listingId)
    .maybeSingle();
  const { data: priv } = listing
    ? await admin.from("profiles_private").select("email").eq("id", listing.author_id).maybeSingle()
    : { data: null };
  const { data: sender } = await sb.from("profiles").select("public_name").eq("id", user.id).maybeSingle();
  if (!listing || !priv?.email) return { error: "sendFailed" };

  const t = await getTranslations({ locale: "es", namespace: "emails.contact" });
  const senderName = sender?.public_name ?? user.email;
  const url = `${siteUrl()}/tablon/${listing.id}`;
  const text = [
    t("intro", { name: senderName, title: listing.title }),
    "",
    message,
    "",
    ...(phone ? [t("phone", { phone })] : []),
    t("replyHint", { email: user.email }),
    "",
    url,
  ].join("\n");
  const html = emailLayout(
    t("subject", { title: listing.title }),
    `<p>${escapeHtml(t("intro", { name: senderName, title: listing.title }))}</p>
<blockquote style="margin:12px 0;padding:12px;border-left:4px solid #D9A441;background:#FBF8F1;white-space:pre-line">${escapeHtml(message)}</blockquote>
${phone ? `<p>${escapeHtml(t("phone", { phone }))}</p>` : ""}
<p style="color:#6B6654">${escapeHtml(t("replyHint", { email: user.email }))}</p>`,
    { label: t("viewListing"), url },
  );
  const sent = await sendEmail({
    to: priv.email,
    subject: t("subject", { title: listing.title }),
    text,
    html,
    replyTo: user.email,
  });
  if (!sent.ok) return { error: "sendFailed" };
  return { ok: "sent" };
}

export async function reportListing(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: "notLoggedIn" };
  const reason = str(fd, "reason") as ReportReason;
  if (!REPORT_REASONS.includes(reason)) return { error: "reasonRequired" };
  const { error } = await sb.from("reports").insert({
    listing_id: str(fd, "listing_id"),
    reporter_id: user.id,
    reason,
    comment: str(fd, "comment").slice(0, 500) || null,
  });
  if (error) {
    if (error.code === "23505") return { ok: "alreadyReported" };
    return { error: "reportFailed" };
  }
  revalidatePath("/", "layout");
  return { ok: "reported" };
}

export async function renewListing(fd: FormData) {
  const sb = await createClient();
  const days = [30, 60, 90].includes(Number(fd.get("days"))) ? Number(fd.get("days")) : 60;
  await sb
    ?.from("listings")
    .update({ expires_at: new Date(Date.now() + days * 86_400_000).toISOString() })
    .eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function setPaused(fd: FormData) {
  const sb = await createClient();
  await sb?.from("listings").update({ status: fd.get("paused") === "1" ? "pausado" : "activo" }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

