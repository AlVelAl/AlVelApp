"use server";
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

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
  const kind = fd.get("kind") === "entidad" ? "entidad" : "persona";
  if (publicName.length < 2) return { error: "nameRequired" };
  if (!municipality) return { error: "municipalityRequired" };

  const { data, error } = await sb.auth.signUp({
    email: String(fd.get("email") ?? "").trim(),
    password: String(fd.get("password") ?? ""),
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=/mi-espacio`,
      data: { public_name: publicName, kind, municipality_id: municipality, age_confirmed: true, privacy_accepted: true },
    },
  });
  if (error) {
    if (/password/i.test(error.message)) return { error: "weakPassword" };
    if (/registered|exists/i.test(error.message)) return { error: "alreadyRegistered" };
    return { error: "signUpFailed" };
  }
  if (!data.session) return { ok: "checkEmail" };
  redirect({ href: "/mi-espacio", locale: await getLocale() });
}

export async function signOut() {
  const sb = await createClient();
  await sb?.auth.signOut();
  redirect({ href: "/", locale: await getLocale() });
}
