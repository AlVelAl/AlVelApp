"use server";
import { NEWS_MAP_KINDS } from "@/lib/mapa/kinds";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DESTINATARIOS, REQUISITOS, ANNOUNCEMENT_KINDS, type ListingsMode } from "@/lib/types";
import { sendPendingNotificationEmails } from "@/lib/notification-emails";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const on = (fd: FormData, k: string) => fd.get(k) === "on";

async function me() {
  const sb = await createClient();
  if (!sb) return null;
  const { data: { user } } = await sb.auth.getUser();
  return user ? { sb, user } : null;
}

export async function saveNotificationSettings(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const mode = str(fd, "listings_mode") as ListingsMode;
  const types = fd.getAll("listing_types").map(String).filter((t) => t === "busco" || t === "ofrezco");
  const row = {
    profile_id: ctx.user.id,
    listings_mode: ["ninguno", "elegidos", "todos"].includes(mode) ? mode : "ninguno",
    listing_categories: fd.getAll("listing_categories").map(String).slice(0, 50),
    listing_subcategories: fd.getAll("listing_subcategories").map(String).slice(0, 200),
    listing_types: types.length ? types : ["busco", "ofrezco"],
    notify_alvelal: on(fd, "notify_alvelal"),
    notify_expiry: on(fd, "notify_expiry"),
    notify_contact: on(fd, "notify_contact"),
    notify_member: on(fd, "notify_member"),
    email_expiry: on(fd, "email_expiry"),
    email_avisos: on(fd, "email_avisos"),
    notify_calls: on(fd, "notify_calls"),
    updated_at: new Date().toISOString(),
  };
  let { error } = await ctx.sb.from("user_settings").upsert(row);
  // Si todavía no se han aplicado las migraciones 0006/0007, se guarda sin esas opciones.
  if (error && /notify_calls/.test(error.message)) {
    const { notify_calls: _skip, ...rest } = row;
    void _skip;
    ({ error } = await ctx.sb.from("user_settings").upsert(rest));
  }
  if (error && /email_avisos/.test(error.message)) {
    const { email_avisos: _a, notify_calls: _b, ...rest } = row;
    void _a; void _b;
    ({ error } = await ctx.sb.from("user_settings").upsert(rest));
  }
  if (error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

export async function savePhoneDefault(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const phone = str(fd, "phone_default");
  if (phone && !/^[0-9 +]{9,15}$/.test(phone)) return { error: "phoneFormat" };
  const { error } = await ctx.sb
    .from("user_settings")
    .upsert({ profile_id: ctx.user.id, phone_default: phone || null, updated_at: new Date().toISOString() });
  if (error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "passwordShort" };
  if (password !== String(fd.get("password2") ?? "")) return { error: "passwordMismatch" };
  const { error } = await ctx.sb.auth.updateUser({ password });
  if (error) return { error: /different|same/i.test(error.message) ? "passwordSame" : "saveFailed" };
  return { ok: "passwordChanged" };
}

export async function markAllNotificationsRead() {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/", "layout");
}

export async function deleteNotification(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("notifications").delete().eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

/** Aviso de AlVelAl para todo el mundo (solo equipo; la base de datos lo comprueba). */
export async function createAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const title = str(fd, "title");
  const url = str(fd, "url");
  if (title.length < 3) return { error: "titleShort" };
  if (url && !/^(https?:\/\/|\/)/.test(url)) return { error: "badUrl" };
  const image = str(fd, "image_url");
  if (image && !/^(https?:\/\/|\/)\S+$/.test(image)) return { error: "badUrl" };
  const kind = (ANNOUNCEMENT_KINDS as string[]).includes(str(fd, "kind")) ? str(fd, "kind") : "aviso";
  const row = {
    title: title.slice(0, 120),
    body: str(fd, "body").slice(0, 1000) || null,
    url: url || null,
    created_by: ctx.user.id,
    ...(image ? { image_url: image } : {}),
  };
  const featured = fd.get("featured") === "on";
  // Convocatorias: fecha de cierre y a quién va dirigida (migración 0007).
  const closes = str(fd, "closes_at");
  const call = kind === "convocatoria"
    ? {
        closes_at: /^\d{4}-\d{2}-\d{2}$/.test(closes) ? closes : null,
        audience: str(fd, "audience").slice(0, 160) || null,
        // A quién va dirigida y requisitos adicionales (migración 0012)
        destinatarios: (DESTINATARIOS as string[]).includes(str(fd, "destinatarios")) ? str(fd, "destinatarios") : "ambos",
        requisitos: fd.getAll("requisitos").map(String).filter((r) => (REQUISITOS as readonly string[]).includes(r)),
      }
    : {};
  // Mapa (migración 0009): tipo de punto y lugar
  const mapKind = str(fd, "map_kind");
  const lat = Number(str(fd, "lat")), lng = Number(str(fd, "lng"));
  const map = (NEWS_MAP_KINDS as string[]).includes(mapKind) && Number.isFinite(lat) && Number.isFinite(lng) && str(fd, "lat") && str(fd, "lng")
    ? { map_kind: mapKind, lat, lng }
    : {};
  let { error } = await ctx.sb.from("announcements").insert({ ...row, kind, featured, ...call, ...map });
  if (error && /map_kind|lat|lng/.test(error.message)) ({ error } = await ctx.sb.from("announcements").insert({ ...row, kind, featured, ...call }));
  if (error && /destinatarios|requisitos|image_url/.test(error.message)) return { error: "needsMigration" };
  if (error && /closes_at|audience/.test(error.message)) ({ error } = await ctx.sb.from("announcements").insert({ ...row, kind, featured }));
  // Si todavía no se han aplicado las migraciones 0004/0005, se envía sin esos datos.
  if (error && /featured/.test(error.message)) ({ error } = await ctx.sb.from("announcements").insert({ ...row, kind }));
  if (error && /kind/.test(error.message)) ({ error } = await ctx.sb.from("announcements").insert(row));
  if (error) return { error: "saveFailed" };
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
  return { ok: "sent" };
}

export async function setAnnouncementFeatured(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb
    .from("announcements")
    .update({ featured: fd.get("featured") === "1" })
    .eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

export async function deleteAnnouncement(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("announcements").delete().eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

/** Tras publicar un anuncio: manda por correo los avisos que haya generado (a quien lo pidió). */
export async function flushNotificationEmails() {
  const ctx = await me();
  if (!ctx) return;
  await sendPendingNotificationEmails();
}
