"use server";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/email";
import { ENLACES } from "@/lib/menu-inicio";

export type EstadoContacto =
  | { ok: true }
  | { ok: false; error: "campos" | "correo"; nombre?: string; email?: string; mensaje?: string }
  | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Formulario de contacto del menú (bola «Contacto»): manda el mensaje a info@alvelal.es con
 * Resend, con «responder a» la persona que escribe. Si el correo no sale (p. ej. Resend aún sin
 * dominio propio), devuelve error «correo» y la ficha ofrece abrir el programa de correo.
 */
export async function enviarContacto(_prev: EstadoContacto, fd: FormData): Promise<EstadoContacto> {
  // Campo trampa para robots: una persona no lo ve ni lo rellena
  if (String(fd.get("web") ?? "").trim()) return { ok: true };
  const nombre = String(fd.get("nombre") ?? "").trim().slice(0, 80);
  const email = String(fd.get("email") ?? "").trim().slice(0, 120);
  const mensaje = String(fd.get("mensaje") ?? "").trim().slice(0, 2000);
  if (nombre.length < 2 || !EMAIL.test(email) || mensaje.length < 10) {
    return { ok: false, error: "campos", nombre, email, mensaje };
  }
  const destino = ENLACES.contacto.email;
  if (!destino) return { ok: false, error: "correo", nombre, email, mensaje };
  const res = await sendEmail({
    to: destino,
    replyTo: email,
    subject: `Mensaje desde Alvelapp: ${nombre}`,
    text: `${nombre} <${email}> ha escrito desde el formulario de contacto de Alvelapp:\n\n${mensaje}`,
    html: emailLayout(
      `Mensaje de ${nombre}`,
      `<p style="margin:0 0 8px"><b>${escapeHtml(nombre)}</b> (&lt;${escapeHtml(email)}&gt;) ha escrito desde el formulario de contacto:</p>
<p style="white-space:pre-wrap;margin:0">${escapeHtml(mensaje)}</p>
<p style="margin:16px 0 0;color:#6B6B5E;font-size:13px">Para contestar, responde a este correo.</p>`,
    ),
  });
  if (!res.ok) return { ok: false, error: "correo", nombre, email, mensaje };
  return { ok: true };
}
