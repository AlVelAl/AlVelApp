import "server-only";
import { headers } from "next/headers";

/**
 * Antiabuso para lo que se puede hacer sin cuenta (contactar con un anuncio y pedir la
 * certificación o el CIAR):
 *  - verificación anti-robots invisible de Cloudflare Turnstile (si están sus claves en Vercel:
 *    NEXT_PUBLIC_TURNSTILE_SITE_KEY y TURNSTILE_SECRET_KEY);
 *  - una «trampa» oculta en el formulario (campo «website») que solo rellenan los robots;
 *  - el límite de envíos al día por correo y por IP lo pone la base de datos (migración 0012).
 */

export const turnstileConfigured = () => Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

/** IP de quien envía (en Vercel llega en x-forwarded-for). */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (fwd || h.get("x-real-ip") || "").slice(0, 64) || null;
}

/** true si parece una persona. */
export async function humanCheck(fd: FormData): Promise<boolean> {
  if (String(fd.get("website") ?? "").trim()) return false; // la trampa
  if (!turnstileConfigured()) return true;
  const token = String(fd.get("cf-turnstile-response") ?? "");
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token });
    const ip = await clientIp();
    if (ip) body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    // Si Cloudflare no responde, no se bloquea a nadie: queda el límite diario.
    return true;
  }
}
