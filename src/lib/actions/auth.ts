"use server";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";

export type FormState = { error?: string; ok?: string } | undefined;

function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/mi-espacio";
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  const { error } = await sb.auth.signInWithPassword({
    email: String(fd.get("email") ?? "").trim(),
    password: String(fd.get("password") ?? ""),
  });
  if (error) return { error: "invalidCredentials" };
  redirect({ href: safeNext(fd.get("next")), locale: await getLocale() });
}

export async function sendMagicLink(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  const next = safeNext(fd.get("next"));
  const { error } = await sb.auth.signInWithOtp({
    email: String(fd.get("email") ?? "").trim(),
    options: { shouldCreateUser: false, emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: "magicLinkFailed" };
  return { ok: "magicLinkSent" };
}

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  if (fd.get("age") !== "on") return { error: "ageRequired" };
  if (fd.get("privacy") !== "on") return { error: "privacyRequired" };
  const publicName = String(fd.get("public_name") ?? "").trim();
  const municipality = String(fd.get("municipality_id") ?? "");
  // Crear una cuenta es hacerse socio: hay que elegir el tipo de socio.
  const socioTipo = String(fd.get("socio_tipo") ?? "");
  if (!["colaborador", "particular", "empresa"].includes(socioTipo)) return { error: "pickSocioTipo" };
  const kind = socioTipo === "empresa" ? "entidad" : "persona";
  if (publicName.length < 2) return { error: "nameRequired" };
  if (!municipality) return { error: "municipalityRequired" };

  const { data, error } = await sb.auth.signUp({
    email: String(fd.get("email") ?? "").trim(),
    password: String(fd.get("password") ?? ""),
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=/mi-espacio`,
      data: { public_name: publicName, kind, socio_tipo: socioTipo, municipality_id: municipality, age_confirmed: true, privacy_accepted: true },
    },
  });
  if (error) {
    if (/password/i.test(error.message)) return { error: "weakPassword" };
    if (/registered|exists/i.test(error.message)) return { error: "alreadyRegistered" };
    return { error: "signUpFailed" };
  }
  // La petición de alta le llega al equipo (además del aviso en su campanita).
  try {
    const { data: s } = await sb.from("app_settings").select("contact_email").eq("id", 1).maybeSingle();
    if (s?.contact_email && emailConfigured()) {
      const url = `${siteUrl()}/admin?estado=pendiente`;
      await sendEmail({
        to: s.contact_email,
        subject: `Nueva solicitud de socio (${socioTipo}): ${publicName}`,
        text: `${publicName} se ha dado de alta como socio ${socioTipo} y está pendiente de verificar.\n\n${url}`,
        html: emailLayout(`Nueva solicitud de socio: ${socioTipo}`, `<p><b>${escapeHtml(publicName)}</b> se ha dado de alta como socio <b>${socioTipo}</b> y está pendiente de verificar.</p>`, { label: "Abrir la lista de socios", url }),
      });
    }
  } catch {
    // sin correo: el equipo lo ve en el panel
  }
  if (!data.session) return { ok: "checkEmail" };
  redirect({ href: "/mi-espacio", locale: await getLocale() });
}

/** Solo en la versión sin base de datos: elegir con qué cuenta de prueba se ve la app. */
export async function setDemoAccount(fd: FormData) {
  if (await createClient()) return;
  const { cookies } = await import("next/headers");
  const v = String(fd.get("cuenta") ?? "");
  const jar = await cookies();
  if (v) jar.set("alvelapp-demo", v, { path: "/" });
  else jar.delete("alvelapp-demo");
  redirect({ href: String(fd.get("next") ?? "/") || "/", locale: await getLocale() });
}

export async function signOut() {
  const sb = await createClient();
  await sb?.auth.signOut();
  redirect({ href: "/", locale: await getLocale() });
}
