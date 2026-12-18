"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";
import { REPORT_REASONS, type ReportReason } from "@/lib/types";
import { clientIp, humanCheck } from "@/lib/antiabuso";
import { puede } from "@/lib/permisos";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Contacto por correo con un anuncio. Lo puede usar cualquiera, también sin cuenta.
 * El anunciante recibe el mensaje (y responde directamente al correo de quien escribe);
 * quien escribe no ve el correo del anunciante y recibe una copia de su mensaje.
 * Sin cuenta: verificación anti-robots y límite al día por correo y por IP (en la base de datos).
 */
export async function sendContact(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  const admin = createAdminClient();
  if (!sb) return { error: "demo" };
  if (!admin || !emailConfigured()) return { error: "notConfigured" };
  const { data: { user } } = await sb.auth.getUser();

  const listingId = str(fd, "listing_id");
  const message = str(fd, "message");
  const phone = str(fd, "phone");
  if (message.length < 10 || message.length > 2000) return { error: "messageLength" };
  if (phone && !/^[0-9 +]{9,15}$/.test(phone)) return { error: "phoneFormat" };

  let senderName: string;
  let senderEmail: string;
  let isMember = false;
  if (user?.email) {
    // Socio con la sesión iniciada: su nombre y su correo.
    const { data: me } = await sb.from("profiles").select("public_name, member_status").eq("id", user.id).maybeSingle();
    senderName = me?.public_name ?? user.email;
    senderEmail = user.email;
    isMember = me?.member_status === "verificado";
    const { error: logErr } = await sb.from("contact_log").insert({ listing_id: listingId, sender_id: user.id });
    if (logErr) return { error: contactError(logErr.message) };
  } else {
    // Sin cuenta: nombre y correo del formulario, y antiabuso.
    senderName = str(fd, "name").slice(0, 80);
    senderEmail = str(fd, "email").toLowerCase().slice(0, 120);
    if (senderName.length < 2) return { error: "nameRequired" };
    if (!EMAIL_RE.test(senderEmail)) return { error: "badEmail" };
    if (!(await humanCheck(fd))) return { error: "robot" };
    const { error: logErr } = await admin
      .from("contact_log")
      .insert({ listing_id: listingId, sender_email: senderEmail, sender_ip: await clientIp() });
    if (logErr) return { error: contactError(logErr.message) };
  }

  // Datos del anuncio y del anunciante (con la clave de servicio, en el servidor).
  const { data: listing } = await admin
    .from("listings")
    .select("id, title, author_id")
    .eq("id", listingId)
    .maybeSingle();
  const { data: priv } = listing
    ? await admin.from("profiles_private").select("email").eq("id", listing.author_id).maybeSingle()
    : { data: null };
  if (!listing || !priv?.email) return { error: "sendFailed" };

  const t = await getTranslations({ locale: "es", namespace: "emails.contact" });
  const url = `${siteUrl()}/tablon/${listing.id}`;
  const joinUrl = `${siteUrl()}/hazte-socio`;
  const text = [
    t("intro", { name: senderName, title: listing.title }),
    "",
    message,
    "",
    ...(phone ? [t("phone", { phone })] : []),
    t("replyHint", { email: senderEmail }),
    ...(user ? [] : ["", t("guestNote")]),
    "",
    url,
  ].join("\n");
  const html = emailLayout(
    t("subject", { title: listing.title }),
    `<p>${escapeHtml(t("intro", { name: senderName, title: listing.title }))}</p>
<blockquote style="margin:12px 0;padding:12px;border-left:4px solid #D9A441;background:#FBF8F1;white-space:pre-line">${escapeHtml(message)}</blockquote>
${phone ? `<p>${escapeHtml(t("phone", { phone }))}</p>` : ""}
<p style="color:#6B6654">${escapeHtml(t("replyHint", { email: senderEmail }))}</p>
${user ? "" : `<p style="color:#6B6654">${escapeHtml(t("guestNote"))}</p>`}`,
    { label: t("viewListing"), url },
  );
  const sent = await sendEmail({
    to: priv.email,
    subject: t("subject", { title: listing.title }),
    text,
    html,
    replyTo: senderEmail,
  });
  if (!sent.ok) return { error: "sendFailed" };

  // Copia para quien escribe: le confirma que se ha enviado (y, si no es socio, le invita).
  try {
    await sendEmail({
      to: senderEmail,
      subject: t("copySubject", { title: listing.title }),
      text: [t("copyIntro", { title: listing.title }), "", message, "", ...(isMember ? [] : [t("joinInvite"), joinUrl, ""]), url].join("\n"),
      html: emailLayout(
        t("copySubject", { title: listing.title }),
        `<p>${escapeHtml(t("copyIntro", { title: listing.title }))}</p>
<blockquote style="margin:12px 0;padding:12px;border-left:4px solid #D9A441;background:#FBF8F1;white-space:pre-line">${escapeHtml(message)}</blockquote>
${isMember ? "" : `<p><b>${escapeHtml(t("joinInvite"))}</b> <a href="${joinUrl}">${escapeHtml(t("joinLink"))}</a></p>`}`,
        { label: t("viewListing"), url },
      ),
    });
  } catch {
    // La copia es un extra: si falla, el mensaje ya ha llegado.
  }
  return { ok: isMember ? "sent" : "sentGuest" };
}

function contactError(m: string) {
  if (/límite/i.test(m)) return "dailyLimit";
  if (/propio/i.test(m)) return "ownListing";
  if (/disponible/i.test(m)) return "unavailable";
  if (/bloquead/i.test(m)) return "blocked";
  return "sendFailed";
}

export async function reportListing(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: "notLoggedIn" };
  // Denunciar es solo para socios (la base de datos también lo comprueba).
  const { data: p } = await sb.from("profiles").select("member_status, socio_tipo, role, blocked_at").eq("id", user.id).maybeSingle();
  if (!puede(p, "denunciar_anuncio")) return { error: "membersOnly" };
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

