"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendEmail, emailConfigured, emailLayout, escapeHtml, siteUrl } from "@/lib/email";
import { sendPendingNotificationEmails } from "@/lib/notification-emails";
import {
  ADVICE_TOPICS, CERTIFICATIONS, PRODUCT_TYPES, REQUESTABLE_SERVICES, REQUEST_STATUSES, RETORNOS,
  type RequestableService,
} from "@/lib/types";
import type { FormState } from "./auth";

// Todas estas acciones pasan por los permisos de la base de datos (RLS):
// si alguien sin permiso las llamara, Supabase las rechazaría.

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string, max: number) => str(fd, k).slice(0, max) || null;
const PHONE = /^[0-9 +]{9,15}$/;
const URL_RE = /^https?:\/\/\S+$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function me() {
  const sb = await createClient();
  if (!sb) return null;
  const { data: { user } } = await sb.auth.getUser();
  return user ? { sb, user } : null;
}

// =====================================================================
// Solicitudes de servicios
// =====================================================================

export async function createServiceRequest(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const service = str(fd, "service") as RequestableService;
  if (!REQUESTABLE_SERVICES.includes(service)) return { error: "saveFailed" };
  const message = str(fd, "message");
  if (message.length < 10) return { error: "messageShort" };
  const phone = str(fd, "phone");
  if (phone && !PHONE.test(phone)) return { error: "phoneFormat" };
  const machine = Number(fd.get("machine_id"));
  // Reserva de máquina: primer y último día, elegidos en el calendario.
  const start = str(fd, "start_date");
  const end = str(fd, "end_date") || start;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  if (service === "maquinaria") {
    if (!(machine > 0)) return { error: "pickMachine" };
    if (!DATE.test(start) || !DATE.test(end) || end < start) return { error: "pickDates" };
    if ((Date.parse(end) - Date.parse(start)) / 864e5 > 60) return { error: "tooLong" };
  }
  const topic = str(fd, "topic");
  if (service === "asesoramiento" && !(ADVICE_TOPICS as readonly string[]).includes(topic)) return { error: "pickTopic" };
  const row = {
    profile_id: ctx.user.id,
    service,
    ...(service === "asesoramiento" ? { topic } : {}),
    machine_id: service === "maquinaria" && machine > 0 ? machine : null,
    message: message.slice(0, 1000),
    dates_text: opt(fd, "dates_text", 80),
    place: opt(fd, "place", 80),
    municipality_id: str(fd, "municipality_id") || null,
    phone: phone || null,
    ...(service === "maquinaria" ? { start_date: start, end_date: end } : {}),
  };
  const { error } = await ctx.sb.from("service_requests").insert(row);
  if (error) {
    const m = error.message;
    return {
      error: /límite/i.test(m) ? "dailyLimit"
        : /ya están pedidas/i.test(m) ? "busyDates"
        : /días pasados/i.test(m) ? "pastDates"
        : /no está disponible/i.test(m) ? "machineUnavailable"
        : "saveFailed",
    };
  }

  // Aviso por correo al equipo (al correo de contacto de la asociación). Si falla, no pasa nada:
  // la solicitud ya está en la bandeja del panel.
  try {
    const { data: s } = await ctx.sb.from("app_settings").select("contact_email").eq("id", 1).maybeSingle();
    const { data: p } = await ctx.sb.from("profiles").select("public_name").eq("id", ctx.user.id).maybeSingle();
    if (s?.contact_email && emailConfigured()) {
      const url = `${siteUrl()}/admin/solicitudes`;
      const who = p?.public_name ?? "";
      await sendEmail({
        to: s.contact_email,
        subject: `Nueva solicitud en Alvelapp: ${service}`,
        text: `${who} ha pedido ${service}${row.start_date ? ` (${row.start_date} a ${row.end_date})` : ""}:\n\n${row.message}\n\n${url}`,
        html: emailLayout(
          `Nueva solicitud: ${service}`,
          `<p><b>${escapeHtml(who)}</b></p><p>${escapeHtml(row.message).replace(/\n/g, "<br>")}</p>`,
          { label: "Abrir la bandeja de solicitudes", url },
        ),
      });
    }
  } catch {
    // sin correo
  }
  revalidatePath("/", "layout");
  return { ok: "sent" };
}

export async function cancelServiceRequest(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("service_requests").delete().eq("id", Number(fd.get("id"))).eq("profile_id", ctx.user.id);
  revalidatePath("/", "layout");
}

/** El equipo cambia el estado y responde (la respuesta le llega a la persona en la campanita). */
export async function updateServiceRequest(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const status = str(fd, "status");
  if (!(REQUEST_STATUSES as string[]).includes(status)) return { error: "saveFailed" };
  const { error } = await ctx.sb
    .from("service_requests")
    .update({ status, reply: opt(fd, "reply", 600) })
    .eq("id", Number(fd.get("id")));
  if (error) return { error: "saveFailed" };
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

// =====================================================================
// Convocatorias: «Avísame»
// =====================================================================

/** Avísame unos días antes de que cierre esta convocatoria (o dejar de seguirla). */
export async function toggleCallReminder(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  const id = Number(fd.get("id"));
  if (fd.get("on") === "1") {
    await ctx.sb.from("call_reminders").upsert({ profile_id: ctx.user.id, announcement_id: id }, { ignoreDuplicates: true });
  } else {
    await ctx.sb.from("call_reminders").delete().eq("profile_id", ctx.user.id).eq("announcement_id", id);
  }
  revalidatePath("/", "layout");
}

/** Avísame cuando se abra una convocatoria nueva. */
export async function setNotifyCalls(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb
    .from("user_settings")
    .upsert({ profile_id: ctx.user.id, notify_calls: fd.get("on") === "1", updated_at: new Date().toISOString() });
  revalidatePath("/", "layout");
}

// =====================================================================
// Maquinaria (equipo)
// =====================================================================

export async function saveMachine(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  const name = str(fd, "name").slice(0, 80);
  if (name.length < 2) return;
  const row = {
    name,
    description: opt(fd, "description", 500),
    municipality_id: str(fd, "municipality_id") || null,
    available: fd.get("available") === "on",
  };
  const id = Number(fd.get("id"));
  if (id) await ctx.sb.from("machines").update(row).eq("id", id);
  else {
    const { count } = await ctx.sb.from("machines").select("id", { count: "exact", head: true });
    await ctx.sb.from("machines").insert({ ...row, position: count ?? 0 });
  }
  revalidatePath("/", "layout");
}

export async function deleteMachine(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("machines").delete().eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

// =====================================================================
// Proyectos (equipo)
// =====================================================================

export type SaveResult = FormState & { id?: number };

function photosFrom(fd: FormData, max: number) {
  return fd.getAll("photos").map(String).filter(Boolean).slice(0, max);
}

function coord(fd: FormData, k: string, lim: number) {
  const v = str(fd, k).replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= lim ? n : null;
}

export async function saveProject(fd: FormData): Promise<SaveResult> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const title = str(fd, "title");
  const summary = str(fd, "summary");
  const url = str(fd, "url");
  if (title.length < 3) return { error: "titleShort" };
  if (summary.length < 10) return { error: "summaryShort" };
  if (url && !URL_RE.test(url)) return { error: "badUrl" };
  const row = {
    title: title.slice(0, 120),
    summary: summary.slice(0, 300),
    body: opt(fd, "body", 4000),
    retornos: fd.getAll("retornos").map(String).filter((r) => (RETORNOS as string[]).includes(r)),
    municipality_id: str(fd, "municipality_id") || null,
    place: opt(fd, "place", 120),
    lat: coord(fd, "lat", 90),
    lng: coord(fd, "lng", 180),
    photos: photosFrom(fd, 6),
    url: url || null,
    published: fd.get("published") === "on",
    updated_at: new Date().toISOString(),
  };
  const id = Number(fd.get("id"));
  const res = id
    ? await ctx.sb.from("projects").update(row).eq("id", id).select("id").single()
    : await ctx.sb.from("projects").insert({ ...row, created_by: ctx.user.id }).select("id").single();
  if (res.error) return { error: "saveFailed" };
  await removePhotos(ctx.sb, fd);
  revalidatePath("/", "layout");
  return { ok: "saved", id: res.data.id };
}

export async function deleteProject(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  const id = Number(fd.get("id"));
  const { data } = await ctx.sb.from("projects").select("photos").eq("id", id).maybeSingle();
  await ctx.sb.from("projects").delete().eq("id", id);
  const own = ((data?.photos ?? []) as string[]).filter((p) => !p.startsWith("http") && !p.startsWith("/"));
  if (own.length) await ctx.sb.storage.from("alvelal-fotos").remove(own);
  revalidatePath("/", "layout");
}

async function removePhotos(sb: NonNullable<Awaited<ReturnType<typeof createClient>>>, fd: FormData) {
  const removed = fd.getAll("removed_photos").map(String).filter((p) => p && !p.startsWith("http") && !p.startsWith("/"));
  if (removed.length) await sb.storage.from("alvelal-fotos").remove(removed);
}

// =====================================================================
// Empresas 4R
// =====================================================================

function companyFields(fd: FormData) {
  const web = str(fd, "web_url");
  const shop = str(fd, "shop_url");
  const email = str(fd, "email");
  const phone = str(fd, "phone");
  if (str(fd, "name").length < 2) return { error: "nameShort" } as const;
  if (str(fd, "summary").length < 10) return { error: "summaryShort" } as const;
  if ((web && !URL_RE.test(web)) || (shop && !URL_RE.test(shop))) return { error: "badUrl" } as const;
  if (email && !EMAIL_RE.test(email)) return { error: "badEmail" } as const;
  if (phone && !PHONE.test(phone)) return { error: "phoneFormat" } as const;
  return {
    row: {
      name: str(fd, "name").slice(0, 90),
      summary: str(fd, "summary").slice(0, 300),
      description: opt(fd, "description", 3000),
      products: opt(fd, "products", 300),
      product_types: fd.getAll("product_types").map(String).filter((p) => (PRODUCT_TYPES as readonly string[]).includes(p)),
      municipality_id: str(fd, "municipality_id") || null,
      web_url: web || null,
      shop_url: shop || null,
      email: email || null,
      phone: phone || null,
    },
  } as const;
}

/** Una empresa pide aparecer en el directorio: queda pendiente hasta que el equipo la revise. */
export async function requestCompany(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const f = companyFields(fd);
  if ("error" in f) return { error: f.error };
  const { data: existing } = await ctx.sb
    .from("companies")
    .select("id, status")
    .or(`requested_by.eq.${ctx.user.id},profile_id.eq.${ctx.user.id}`)
    .neq("status", "rechazada")
    .limit(1)
    .maybeSingle();
  if (existing) return { error: "alreadyRequested" };
  // Si una petición anterior fue rechazada, se sustituye por la nueva.
  await ctx.sb.from("companies").delete().eq("requested_by", ctx.user.id).eq("status", "rechazada");
  const { error } = await ctx.sb
    .from("companies")
    .insert({ ...f.row, status: "pendiente", requested_by: ctx.user.id, profile_id: ctx.user.id });
  if (error) return { error: /duplicate|unique/i.test(error.message) ? "alreadyRequested" : "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "sent" };
}

/** Quien pidió la ficha puede retirar la petición mientras está pendiente o si fue rechazada. */
export async function withdrawCompanyRequest(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("companies").delete().eq("id", Number(fd.get("id"))).eq("requested_by", ctx.user.id).in("status", ["pendiente", "rechazada"]);
  revalidatePath("/", "layout");
}

/** El equipo crea o edita una ficha completa. */
export async function saveCompany(fd: FormData): Promise<SaveResult> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const f = companyFields(fd);
  if ("error" in f) return { error: f.error };
  // Cuenta de la empresa en la app (por su correo), para enlazar sus anuncios del tablón.
  const account = str(fd, "account_email").toLowerCase();
  let profile_id: string | null = null;
  if (account) {
    const { data } = await ctx.sb.from("profiles_private").select("id").ilike("email", account.replace(/[%_\\]/g, "\\$&")).maybeSingle();
    if (!data) return { error: "accountNotFound" };
    profile_id = data.id;
  }
  const status = str(fd, "status");
  const row = {
    ...f.row,
    certifications: fd.getAll("certifications").map(String).filter((c) => (CERTIFICATIONS as readonly string[]).includes(c)),
    photos: photosFrom(fd, 4),
    profile_id,
    status: ["pendiente", "publicada", "rechazada"].includes(status) ? status : "publicada",
    review_note: opt(fd, "review_note", 300),
  };
  const id = Number(fd.get("id"));
  const res = id
    ? await ctx.sb.from("companies").update(row).eq("id", id).select("id").single()
    : await ctx.sb.from("companies").insert(row).select("id").single();
  if (res.error) return { error: /duplicate|unique/i.test(res.error.message) ? "accountTaken" : "saveFailed" };
  await removePhotos(ctx.sb, fd);
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
  return { ok: "saved", id: res.data.id };
}

/** Publicar o rechazar una petición desde la lista del panel. */
export async function reviewCompany(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  const status = str(fd, "status");
  if (status !== "publicada" && status !== "rechazada") return;
  await ctx.sb
    .from("companies")
    .update({ status, review_note: opt(fd, "review_note", 300) })
    .eq("id", Number(fd.get("id")));
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
}

export async function deleteCompany(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  const id = Number(fd.get("id"));
  const { data } = await ctx.sb.from("companies").select("photos").eq("id", id).maybeSingle();
  await ctx.sb.from("companies").delete().eq("id", id);
  const own = ((data?.photos ?? []) as string[]).filter((p) => !p.startsWith("http") && !p.startsWith("/"));
  if (own.length) await ctx.sb.storage.from("alvelal-fotos").remove(own);
  revalidatePath("/", "layout");
}
