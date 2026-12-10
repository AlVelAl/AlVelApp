"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CONTACT_FIELDS } from "@/lib/types";
import { sendEmail, emailConfigured, emailLayout } from "@/lib/email";
import { sendPendingNotificationEmails } from "@/lib/notification-emails";
import type { FormState } from "./auth";

// Todas estas acciones pasan por los permisos de la base de datos:
// si alguien sin rol las llamara, Supabase las rechazaría.

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function setMemberStatus(fd: FormData) {
  const sb = await createClient();
  await sb?.from("profiles").update({ member_status: str(fd, "member_status") }).eq("id", str(fd, "id"));
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
}

export async function setRole(fd: FormData) {
  const sb = await createClient();
  await sb?.from("profiles").update({ role: str(fd, "role") }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function toggleBadge(fd: FormData) {
  const sb = await createClient();
  if (!sb) return;
  const id = str(fd, "id");
  const badge = str(fd, "badge");
  if (fd.get("has") === "1") await sb.from("profile_badges").delete().eq("profile_id", id).eq("badge", badge);
  else await sb.from("profile_badges").insert({ profile_id: id, badge });
  revalidatePath("/", "layout");
}

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  const base = {
    join_url: str(fd, "join_url") || null,
    donate_url: str(fd, "donate_url") || null,
    member_portal_url: str(fd, "member_portal_url") || null,
    home_text_es: str(fd, "home_text_es") || null,
    home_text_en: str(fd, "home_text_en") || null,
    ...limits(fd),
    updated_at: new Date().toISOString(),
  };
  const contact = Object.fromEntries(CONTACT_FIELDS.map((k) => [k, str(fd, k) || null]));
  let { error } = await sb.from("app_settings").update({ ...base, ...contact }).eq("id", 1);
  // Antes de aplicar la migración 0004 no existen las columnas de contacto: se guarda el resto.
  if (error && /column/.test(error.message)) ({ error } = await sb.from("app_settings").update(base).eq("id", 1));
  if (error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export async function addSubcategory(fd: FormData) {
  const sb = await createClient();
  if (!sb) return;
  const category_id = str(fd, "category_id");
  const name_es = str(fd, "name_es");
  if (!name_es) return;
  const { count } = await sb.from("subcategories").select("id", { count: "exact", head: true }).eq("category_id", category_id);
  const slug = `${slugify(name_es)}-${Math.random().toString(36).slice(2, 6)}`;
  await sb.from("subcategories").insert({
    id: slug, slug, category_id, name_es, name_en: str(fd, "name_en") || name_es, position: count ?? 0,
  });
  revalidatePath("/", "layout");
}

export async function updateSubcategory(fd: FormData) {
  const sb = await createClient();
  await sb
    ?.from("subcategories")
    .update({ name_es: str(fd, "name_es"), name_en: str(fd, "name_en"), active: fd.get("active") === "on" })
    .eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function setListingStatus(fd: FormData) {
  const sb = await createClient();
  const status = str(fd, "status");
  await sb
    ?.from("listings")
    .update({ status, hidden_reason: status === "oculto" ? "equipo" : null })
    .eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function setListingHomeFeatured(fd: FormData) {
  const sb = await createClient();
  await sb
    ?.from("listings")
    .update({ home_featured: str(fd, "featured") === "1" })
    .eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

const LIMITS = {
  max_listings_per_day: [1, 100],
  max_messages_per_day: [1, 200],
  reports_to_hide: [1, 50],
  expiry_notice_days: [1, 30],
} as const;

function limits(fd: FormData) {
  const out: Record<string, number> = {};
  for (const [k, [min, max]] of Object.entries(LIMITS)) {
    const n = Math.round(Number(fd.get(k)));
    if (fd.has(k) && Number.isFinite(n)) out[k] = Math.min(max, Math.max(min, n));
  }
  return out;
}

/** Bloquear o desbloquear una cuenta (sus anuncios dejan de verse mientras dure). */
export async function setBlocked(fd: FormData) {
  const sb = await createClient();
  const block = fd.get("block") === "1";
  await sb
    ?.from("profiles")
    .update({
      blocked_at: block ? new Date().toISOString() : null,
      blocked_reason: block ? str(fd, "reason").slice(0, 300) || null : null,
    })
    .eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

/**
 * Revisar las denuncias de un anuncio:
 * - dismiss: no pasa nada; si se ocultó por denuncias, vuelve a verse.
 * - hide: se oculta el anuncio.
 * - block: se oculta el anuncio y se bloquea a quien lo publicó.
 */
export async function resolveReports(fd: FormData) {
  const sb = await createClient();
  if (!sb) return;
  const { data: { user } } = await sb.auth.getUser();
  const listingId = str(fd, "listing_id");
  const decision = str(fd, "decision");
  const { data: listing } = await sb.from("listings").select("id, author_id, status, hidden_reason").eq("id", listingId).maybeSingle();
  if (!listing) return;

  if (decision === "dismiss") {
    if (listing.status === "oculto" && listing.hidden_reason === "denuncias") {
      await sb.from("listings").update({ status: "activo", hidden_reason: null }).eq("id", listingId);
    }
  } else if (decision === "hide" || decision === "block") {
    await sb.from("listings").update({ status: "oculto", hidden_reason: "equipo" }).eq("id", listingId);
    if (decision === "block") {
      await sb
        .from("profiles")
        .update({ blocked_at: new Date().toISOString(), blocked_reason: str(fd, "reason").slice(0, 300) || null })
        .eq("id", listing.author_id);
    }
  } else return;

  await sb
    .from("reports")
    .update({
      status: decision === "dismiss" ? "descartada" : "resuelta",
      resolved_by: user?.id ?? null,
      resolved_at: new Date().toISOString(),
    })
    .eq("listing_id", listingId)
    .eq("status", "pendiente");
  revalidatePath("/", "layout");
}

/** Subir o bajar una subcategoría en la lista. */
export async function moveSubcategory(fd: FormData) {
  const sb = await createClient();
  if (!sb) return;
  const id = str(fd, "id");
  const dir = fd.get("dir") === "up" ? -1 : 1;
  const { data: me } = await sb.from("subcategories").select("category_id").eq("id", id).maybeSingle();
  if (!me) return;
  const { data: list } = await sb
    .from("subcategories")
    .select("id, position")
    .eq("category_id", me.category_id)
    .order("position")
    .order("id");
  if (!list) return;
  const ids = list.map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  // Se renumeran todas para que no haya posiciones repetidas.
  await Promise.all(
    ids.map((sid, pos) =>
      list.find((r) => r.id === sid)?.position === pos
        ? null
        : sb.from("subcategories").update({ position: pos }).eq("id", sid),
    ),
  );
  revalidatePath("/", "layout");
}

/**
 * Prueba de correo desde el panel: manda un correo a quien pulsa el botón y
 * devuelve tal cual lo que contesta Resend, para saber por qué no llega.
 */
export async function sendTestEmail(_: FormState, fd: FormData): Promise<FormState & { detail?: string }> {
  const sb = await createClient();
  if (!sb) return { error: "notConfigured" };
  const { data: { user } } = await sb.auth.getUser();
  if (!user?.email) return { error: "notLoggedIn" };
  const { data: profile } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "equipo" && profile?.role !== "admin") return { error: "forbidden" };
  if (!emailConfigured()) return { error: "noKey" };
  const to = str(fd, "to") || user.email;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return { error: "badEmail" };
  const res = await sendEmail({
    to,
    subject: "Prueba de correo de Alvelapp",
    text: "Si lees esto, los correos de Alvelapp funcionan.",
    html: emailLayout("Prueba de correo", "<p>Si lees esto, los correos de Alvelapp funcionan.</p>"),
  });
  return res.ok ? { ok: to } : { error: "sendFailed", detail: res.detail };
}
