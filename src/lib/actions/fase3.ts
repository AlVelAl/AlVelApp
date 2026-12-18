"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendEmail, emailConfigured, emailLayout, escapeHtml, siteUrl } from "@/lib/email";
import { sendPendingNotificationEmails } from "@/lib/notification-emails";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, humanCheck } from "@/lib/antiabuso";
import { permiso, puede, type Accion } from "@/lib/permisos";
import { fairState } from "@/lib/fair-state";
import {
  ADVICE_TOPICS, CERTIFICATIONS, FORM_SERVICES, GUEST_SERVICES, PRODUCT_TYPES, REQUEST_STATUSES, REQUISITO_ECO, RETORNOS,
  type Destinatarios, type RequestableService, type Requisito,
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

/** Perfil (para los permisos) de quien ha iniciado sesión. */
async function myPerfil(ctx: NonNullable<Awaited<ReturnType<typeof me>>>) {
  const { data } = await ctx.sb.from("profiles").select("public_name, member_status, socio_tipo, role, blocked_at").eq("id", ctx.user.id).maybeSingle();
  return data;
}

export async function createServiceRequest(_: FormState, fd: FormData): Promise<FormState> {
  const service = str(fd, "service") as RequestableService;
  if (!FORM_SERVICES.includes(service)) return { error: "saveFailed" };
  const ctx = await me();
  // Sin cuenta solo se pueden pedir la certificación y el CIAR.
  if (!ctx) return GUEST_SERVICES.includes(service) ? createGuestRequest(service, fd) : { error: "notLoggedIn" };
  const perfil = await myPerfil(ctx);
  if (!puede(perfil, service as Accion)) return { error: "membersOnly" };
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
  if (error) return { error: requestError(error.message) };
  await mailTeam(ctx.sb, service, perfil?.public_name ?? "", row.message, row.start_date ? ` (${row.start_date} a ${row.end_date})` : "");
  revalidatePath("/", "layout");
  return { ok: "sent" };
}

function requestError(m: string) {
  return /límite/i.test(m) ? "dailyLimit"
    : /ya están pedidas/i.test(m) ? "busyDates"
    : /días pasados/i.test(m) ? "pastDates"
    : /no está disponible/i.test(m) ? "machineUnavailable"
    : /bloquead/i.test(m) ? "blocked"
    : /row-level security|policy/i.test(m) ? "membersOnly"
    : /duplicate|unique/i.test(m) ? "alreadyApplied"
    : "saveFailed";
}

/** Aviso por correo al equipo (al correo de contacto de la asociación). Si falla, no pasa nada: la solicitud ya está en el panel. */
async function mailTeam(sb: { from: NonNullable<Awaited<ReturnType<typeof createClient>>>["from"] }, what: string, who: string, message: string, extra = "") {
  try {
    const { data: s } = await sb.from("app_settings").select("contact_email").eq("id", 1).maybeSingle();
    if (s?.contact_email && emailConfigured()) {
      const url = `${siteUrl()}/admin/solicitudes`;
      await sendEmail({
        to: s.contact_email,
        subject: `Nueva solicitud en Alvelapp: ${what}`,
        text: `${who} ha pedido ${what}${extra}:\n\n${message}\n\n${url}`,
        html: emailLayout(
          `Nueva solicitud: ${what}`,
          `<p><b>${escapeHtml(who)}</b></p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
          { label: "Abrir la bandeja de solicitudes", url },
        ),
      });
    }
  } catch {
    // sin correo
  }
}

/**
 * Solicitud de certificación o CIAR SIN cuenta: nombre, correo, teléfono y lo del formulario.
 * La guarda el servidor (con la clave de servicio) tras el antiabuso; la base de datos pone el
 * límite de envíos por correo y por IP. Quien la envía recibe una copia con una invitación a hacerse socio.
 */
async function createGuestRequest(service: RequestableService, fd: FormData): Promise<FormState> {
  const admin = createAdminClient();
  if (!admin) return { error: "notConfigured" };
  const name = str(fd, "name").slice(0, 80);
  const email = str(fd, "email").toLowerCase().slice(0, 120);
  const phone = str(fd, "phone");
  const message = str(fd, "message");
  if (name.length < 2) return { error: "nameRequired" };
  if (!EMAIL_RE.test(email)) return { error: "badEmail" };
  if (phone && !PHONE.test(phone)) return { error: "phoneFormat" };
  if (message.length < 10) return { error: "messageShort" };
  if (!(await humanCheck(fd))) return { error: "robot" };
  const row = {
    profile_id: null,
    service,
    guest_name: name,
    guest_email: email,
    guest_ip: await clientIp(),
    message: message.slice(0, 1000),
    dates_text: opt(fd, "dates_text", 80),
    place: opt(fd, "place", 80),
    municipality_id: str(fd, "municipality_id") || null,
    phone: phone || null,
  };
  const { error } = await admin.from("service_requests").insert(row);
  if (error) return { error: requestError(error.message) };
  await mailTeam(admin, `${service} (no socio)`, `${name} <${email}>`, row.message);
  // Copia para quien la envía, con una invitación a hacerse socio.
  try {
    if (emailConfigured()) {
      const t = await getTranslations({ locale: "es", namespace: "emails.guestRequest" });
      const ts = await getTranslations({ locale: "es", namespace: "servicios" });
      const svc = ts(`${service as "certificacion" | "ciar"}.title`);
      const join = `${siteUrl()}/hazte-socio`;
      await sendEmail({
        to: email,
        subject: t("subject", { service: svc }),
        text: [t("intro", { name, service: svc }), "", row.message, "", t("next"), "", t("join"), join].join("\n"),
        html: emailLayout(
          t("subject", { service: svc }),
          `<p>${escapeHtml(t("intro", { name, service: svc }))}</p>
<blockquote style="margin:12px 0;padding:12px;border-left:4px solid #3E5C2F;background:#FBF8F1;white-space:pre-line">${escapeHtml(row.message)}</blockquote>
<p>${escapeHtml(t("next"))}</p><p><b>${escapeHtml(t("join"))}</b></p>`,
          { label: t("joinButton"), url: join },
        ),
      });
    }
  } catch {
    // sin copia
  }
  return { ok: "sentGuest" };
}

/**
 * Solicitar plaza en una convocatoria o en una feria. Solo socios verificados del tipo al que va
 * dirigida; si pide «solo certificadas ecorregenerativas», hace falta tenerla. El resto de requisitos
 * se aceptan con una casilla de declaración.
 */
export async function applyToCall(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const target = str(fd, "target");
  const id = Number(fd.get("id"));
  if ((target !== "convocatoria" && target !== "feria") || !(id > 0)) return { error: "saveFailed" };
  const perfil = await myPerfil(ctx);
  let destinatarios: Destinatarios | null = null;
  let requisitos: Requisito[] = [];
  if (target === "convocatoria") {
    const { data } = await ctx.sb.from("announcements").select("destinatarios, requisitos, closes_at").eq("id", id).maybeSingle();
    if (!data) return { error: "saveFailed" };
    if (data.closes_at && data.closes_at < new Date().toISOString().slice(0, 10)) return { error: "closed" };
    // Sin destinatarios, la convocatoria es solo informativa: no se solicita desde la app.
    if (!data.destinatarios) return { error: "saveFailed" };
    destinatarios = data.destinatarios;
    requisitos = data.requisitos ?? [];
  } else {
    const { data } = await ctx.sb.from("fairs").select("*").eq("id", id).maybeSingle();
    if (!data) return { error: "saveFailed" };
    if (fairState(data) !== "abierta") return { error: "closed" };
    destinatarios = data.destinatarios;
    requisitos = data.requisitos ?? [];
  }
  const eco = await hasEco(ctx);
  const p = permiso(perfil, target, { destinatarios, requisitos, eco });
  if (!p.ok) return { error: p.motivo === "eco" ? "needsEco" : "membersOnly" };
  // Los requisitos que no comprueba la app se aceptan con su casilla.
  const declared = fd.getAll("declared").map(String);
  const toDeclare = requisitos.filter((r) => r !== REQUISITO_ECO);
  if (toDeclare.some((r) => !declared.includes(r))) return { error: "declareAll" };
  const { error } = await ctx.sb.from("service_requests").insert({
    profile_id: ctx.user.id,
    service: target,
    announcement_id: target === "convocatoria" ? id : null,
    fair_id: target === "feria" ? id : null,
    declared: requisitos.filter((r) => declared.includes(r) || r === REQUISITO_ECO),
    message: str(fd, "message").slice(0, 1000),
    phone: null,
  });
  if (error) return { error: requestError(error.message) };
  await mailTeam(ctx.sb, target === "feria" ? "plaza en una feria" : "una convocatoria", perfil?.public_name ?? "", str(fd, "message") || "—");
  revalidatePath("/", "layout");
  return { ok: "sent" };
}

async function hasEco(ctx: NonNullable<Awaited<ReturnType<typeof me>>>) {
  const [{ data: b }, { data: c }] = await Promise.all([
    ctx.sb.from("profile_badges").select("badge").eq("profile_id", ctx.user.id).eq("badge", "eco_regenerativa").maybeSingle(),
    ctx.sb.from("companies").select("certifications").eq("profile_id", ctx.user.id).eq("status", "publicada").maybeSingle(),
  ]);
  return Boolean(b) || Boolean((c?.certifications as string[] | undefined)?.includes("eco_regenerativa"));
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
// Empresas del Club AlVelAl (fichas que edita el equipo)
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
  const id0 = Number(fd.get("id"));
  const { data: prev } = id0 ? await ctx.sb.from("companies").select("club_since").eq("id", id0).maybeSingle() : { data: null };
  const social = fd.getAll("social_urls").map(String).map((u) => u.trim()).filter((u) => URL_RE.test(u)).slice(0, 4);
  const row = {
    ...f.row,
    social_urls: social,
    // Publicada = miembro del Club AlVelAl desde ese día.
    club_since: status === "rechazada" || status === "pendiente" ? null : (prev?.club_since ?? new Date().toISOString()),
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
    .update({ status, review_note: opt(fd, "review_note", 300), ...(status === "publicada" ? { club_since: new Date().toISOString() } : { club_since: null }) })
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
