import "server-only";

/**
 * Envío de correos con Resend (resend.com). Variables en Vercel:
 *  - RESEND_API_KEY (secreta)
 *  - EMAIL_FROM, p. ej. "Alvelapp <avisos@app.alvelal.org>". Mientras no haya
 *    dominio propio se usa la dirección de pruebas de Resend, que solo puede
 *    enviar al correo con el que se creó la cuenta de Resend.
 */
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

export async function sendEmail(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "not_configured" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Alvelapp <onboarding@resend.dev>",
      to: [opts.to],
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
      reply_to: opts.replyTo,
    }),
  });
  if (!res.ok) {
    console.error("Resend", res.status, await res.text().catch(() => ""));
    return { ok: false, error: "send_failed" };
  }
  return { ok: true };
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Plantilla sencilla con los colores de Alvelapp. */
export function emailLayout(title: string, bodyHtml: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#F7F2E8;font-family:Arial,Helvetica,sans-serif;color:#26261F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#FFFFFF;border:3px solid #26261F" cellpadding="0" cellspacing="0">
<tr><td style="background:#3E5C2F;color:#F7F2E8;padding:16px 20px;font-size:20px;font-weight:bold">Alvelapp</td></tr>
<tr><td style="padding:20px"><h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(title)}</h1>${bodyHtml}
${cta ? `<p style="margin:24px 0 8px"><a href="${cta.url}" style="background:#3E5C2F;color:#F7F2E8;padding:12px 18px;text-decoration:none;font-weight:bold;display:inline-block">${escapeHtml(cta.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:12px 20px;font-size:12px;color:#6B6654;border-top:2px solid #E8E0CF">Alvelapp · Asociación AlVelAl</td></tr>
</table></td></tr></table></body></html>`;
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://alvelapp.vercel.app").replace(/\/$/, "");
}
