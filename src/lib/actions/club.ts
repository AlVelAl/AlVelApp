"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendPendingNotificationEmails } from "@/lib/notification-emails";
import { emailConfigured, emailLayout, escapeHtml, sendEmail, siteUrl } from "@/lib/email";
import { diferenciaCuota, puede } from "@/lib/permisos";
import {
  CASILLA_TIPOS, DESTINATARIOS, DISCOUNT_KINDS, FAIR_STATES, FINCA_TIPOS, PRODUCT_TYPES, REQUISITOS, SOCIO_CUOTA, SOCIO_TIPOS,
  type SocioTipo,
} from "@/lib/types";
import type { FormState } from "./auth";

// Acciones de socios, Club AlVelAl y ferias. Todas comprueban los permisos aquí (src/lib/permisos.ts)
// y además pasan por las políticas de la base de datos (migración 0012): si alguien se saltara la app,
// Supabase las rechazaría igual.

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string, max: number) => str(fd, k).slice(0, max) || null;
const PHONE = /^[0-9 +]{9,15}$/;
const URL_RE = /^https?:\/\/\S+$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (fd: FormData, k: string) => (DATE.test(str(fd, k)) ? str(fd, k) : null);

async function me() {
  const sb = await createClient();
  if (!sb) return null;
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: perfil } = await sb.from("profiles").select("public_name, member_status, socio_tipo, role, blocked_at").eq("id", user.id).maybeSingle();
  return { sb, user, perfil };
}

async function staff() {
  const ctx = await me();
  return ctx && (ctx.perfil?.role === "equipo" || ctx.perfil?.role === "admin") ? ctx : null;
}

async function mailTeam(sb: NonNullable<Awaited<ReturnType<typeof createClient>>>, subject: string, body: string, path: string) {
  try {
    const { data: s } = await sb.from("app_settings").select("contact_email").eq("id", 1).maybeSingle();
    if (!s?.contact_email || !emailConfigured()) return;
    const url = `${siteUrl()}${path}`;
    await sendEmail({
      to: s.contact_email,
      subject: `Alvelapp: ${subject}`,
      text: `${body}\n\n${url}`,
      html: emailLayout(subject, `<p>${escapeHtml(body).replace(/\n/g, "<br>")}</p>`, { label: "Abrir el panel", url }),
    });
  } catch {
    // sin correo: ya está en el panel y en la campanita del equipo
  }
}

// =====================================================================
// Socios
// =====================================================================

/** Un socio verificado pide subir de tipo: «pagas la diferencia». El cobro sigue fuera de la app. */
export async function requestUpgrade(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx?.perfil) return { error: "notLoggedIn" };
  const to = str(fd, "to") as SocioTipo;
  const from = ctx.perfil.socio_tipo as SocioTipo;
  if (ctx.perfil.member_status !== "verificado") return { error: "notVerified" };
  if (!SOCIO_TIPOS.includes(to) || SOCIO_CUOTA[to] <= SOCIO_CUOTA[from]) return { error: "saveFailed" };
  const { error } = await ctx.sb.from("member_upgrades").insert({
    profile_id: ctx.user.id, from_tipo: from, to_tipo: to, diferencia: diferenciaCuota(from, to, SOCIO_CUOTA),
  });
  if (error) return { error: /duplicate|unique/i.test(error.message) ? "alreadyRequested" : "saveFailed" };
  await mailTeam(ctx.sb, "cambio de tipo de socio", `${ctx.perfil.public_name} pide pasar de socio ${from} a ${to} (diferencia: ${diferenciaCuota(from, to, SOCIO_CUOTA)} €).`, "/admin?estado=cambios");
  revalidatePath("/", "layout");
  return { ok: "sent" };
}

export async function withdrawUpgrade(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("member_upgrades").delete().eq("id", Number(fd.get("id"))).eq("profile_id", ctx.user.id).eq("status", "pendiente");
  revalidatePath("/", "layout");
}

/** El equipo aprueba (cambia el tipo de socio) o rechaza un cambio de tipo. */
export async function reviewUpgrade(fd: FormData) {
  const ctx = await staff();
  if (!ctx) return;
  const id = Number(fd.get("id"));
  const ok = str(fd, "status") === "aprobada";
  const { data: u } = await ctx.sb.from("member_upgrades").select("profile_id, to_tipo").eq("id", id).maybeSingle();
  if (!u) return;
  if (ok) await ctx.sb.from("profiles").update({ socio_tipo: u.to_tipo }).eq("id", u.profile_id);
  await ctx.sb.from("member_upgrades").update({ status: ok ? "aprobada" : "rechazada", updated_at: new Date().toISOString() }).eq("id", id);
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
}

/** El equipo cambia el tipo de socio y el «válido hasta» de una cuenta. */
export async function setSocioTipo(fd: FormData) {
  const ctx = await staff();
  if (!ctx) return;
  const tipo = str(fd, "socio_tipo") as SocioTipo;
  if (!SOCIO_TIPOS.includes(tipo)) return;
  await ctx.sb.from("profiles").update({ socio_tipo: tipo, socio_hasta: date(fd, "socio_hasta") }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

/** «Tu sitio en el mapa»: tipo de finca (particulares) o de casilla (empresas). Aún no se pinta en el mapa. */
export async function saveMapaSitio(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx?.perfil) return { error: "notLoggedIn" };
  const v = str(fd, "mapa_sitio");
  const allowed: readonly string[] = ctx.perfil.socio_tipo === "empresa" ? CASILLA_TIPOS : FINCA_TIPOS;
  if (!allowed.includes(v)) return { error: "saveFailed" };
  const { error } = await ctx.sb.from("profiles").update({ mapa_sitio: v }).eq("id", ctx.user.id);
  if (error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

// =====================================================================
// Club AlVelAl: entrar como empresa
// =====================================================================

export async function requestClubMembership(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  if (!puede(ctx.perfil, "solicitar_club")) return { error: "membersOnly" };
  const category = str(fd, "category");
  if (category.startsWith("excl:")) return { error: "excluded" };
  if (!(PRODUCT_TYPES as readonly string[]).includes(category)) return { error: "pickCategory" };
  const trade = str(fd, "trade_name");
  const contact = str(fd, "contact_name");
  const email = str(fd, "email");
  const phone = str(fd, "phone");
  const web = str(fd, "web_url");
  if (trade.length < 2) return { error: "nameShort" };
  if (contact.length < 2) return { error: "contactShort" };
  if (!EMAIL_RE.test(email)) return { error: "badEmail" };
  if (phone && !PHONE.test(phone)) return { error: "phoneFormat" };
  if (web && !URL_RE.test(web)) return { error: "badUrl" };
  if (fd.get("declares_no_excluded") !== "on") return { error: "declareExcluded" };
  if (fd.get("accepts_rules") !== "on") return { error: "acceptRules" };
  const eco = str(fd, "eco");
  const { error } = await ctx.sb.from("club_applications").insert({
    profile_id: ctx.user.id,
    trade_name: trade.slice(0, 90),
    legal_name: opt(fd, "legal_name", 120),
    cif: opt(fd, "cif", 20),
    category,
    municipality_id: str(fd, "municipality_id") || null,
    address: opt(fd, "address", 200),
    web_url: web || null,
    social: opt(fd, "social", 300),
    contact_name: contact.slice(0, 80),
    phone: phone || null,
    email,
    benefit_kinds: fd.getAll("benefit_kinds").map(String).filter((k) => (DISCOUNT_KINDS as readonly string[]).includes(k)),
    first_benefit: opt(fd, "first_benefit", 600),
    eco: ["si", "no", "en_proceso"].includes(eco) ? eco : "no",
    declares_no_excluded: true,
    accepts_rules: true,
  });
  if (error) return { error: /duplicate|unique/i.test(error.message) ? "alreadyRequested" : /security|policy/i.test(error.message) ? "membersOnly" : "saveFailed" };
  await mailTeam(ctx.sb, "solicitud para entrar en el Club AlVelAl", `${trade} (${ctx.perfil?.public_name}) pide entrar en el Club AlVelAl.`, "/admin/club");
  revalidatePath("/", "layout");
  return { ok: "sent" };
}

export async function withdrawClubApplication(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("club_applications").delete().eq("id", Number(fd.get("id"))).eq("profile_id", ctx.user.id).in("status", ["pendiente", "rechazada"]);
  revalidatePath("/", "layout");
}

/** El equipo aprueba (la empresa pasa a ser miembro del Club, con su ficha) o rechaza la solicitud. */
export async function reviewClubApplication(fd: FormData) {
  const ctx = await staff();
  if (!ctx) return;
  const id = Number(fd.get("id"));
  const status = str(fd, "status");
  if (status !== "aprobada" && status !== "rechazada") return;
  const { data: a } = await ctx.sb.from("club_applications").select("*").eq("id", id).maybeSingle();
  if (!a) return;
  let companyId: number | null = a.company_id;
  if (status === "aprobada") {
    const row = {
      name: a.trade_name,
      summary: (a.first_benefit && a.first_benefit.length >= 10 ? a.first_benefit : `${a.trade_name}, miembro del Club AlVelAl.`).slice(0, 300),
      product_types: [a.category],
      municipality_id: a.municipality_id,
      web_url: a.web_url,
      email: a.email,
      phone: a.phone,
      profile_id: a.profile_id,
      requested_by: a.profile_id,
      status: "publicada",
      club_since: new Date().toISOString(),
      certifications: ["socio"],
    };
    const { data: existing } = await ctx.sb.from("companies").select("id").eq("profile_id", a.profile_id).maybeSingle();
    const res = existing
      ? await ctx.sb.from("companies").update({ status: "publicada", club_since: row.club_since }).eq("id", existing.id).select("id").single()
      : await ctx.sb.from("companies").insert(row).select("id").single();
    if (res.error) return;
    companyId = res.data.id;
  }
  await ctx.sb.from("club_applications")
    .update({ status, review_note: opt(fd, "review_note", 300), company_id: companyId, updated_at: new Date().toISOString() })
    .eq("id", id);
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
}

// =====================================================================
// Club AlVelAl: la empresa miembro (su ficha y sus descuentos)
// =====================================================================

async function myClubCompany(ctx: NonNullable<Awaited<ReturnType<typeof me>>>) {
  const { data } = await ctx.sb.from("companies").select("id, club_since, status").eq("profile_id", ctx.user.id).maybeSingle();
  return data && data.status === "publicada" && data.club_since ? data : null;
}

export async function saveMyClubProfile(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const c = await myClubCompany(ctx);
  if (!c || !puede(ctx.perfil, "publicar_descuentos", { miembroClub: true })) return { error: "membersOnly" };
  const web = str(fd, "web_url");
  const email = str(fd, "email");
  const phone = str(fd, "phone");
  const summary = str(fd, "summary");
  if (summary.length < 10) return { error: "summaryShort" };
  if (web && !URL_RE.test(web)) return { error: "badUrl" };
  if (email && !EMAIL_RE.test(email)) return { error: "badEmail" };
  if (phone && !PHONE.test(phone)) return { error: "phoneFormat" };
  const cat = str(fd, "category");
  const { error } = await ctx.sb.from("companies").update({
    summary: summary.slice(0, 300),
    description: opt(fd, "description", 3000),
    product_types: (PRODUCT_TYPES as readonly string[]).includes(cat) ? [cat] : undefined,
    municipality_id: str(fd, "municipality_id") || null,
    web_url: web || null,
    email: email || null,
    phone: phone || null,
    social_urls: fd.getAll("social_urls").map(String).map((u) => u.trim()).filter((u) => URL_RE.test(u)).slice(0, 4),
    photos: fd.getAll("photos").map(String).filter(Boolean).slice(0, 4),
  }).eq("id", c.id);
  if (error) return { error: "saveFailed" };
  const removed = fd.getAll("removed_photos").map(String).filter((p) => p.startsWith(`club/${ctx.user.id}/`));
  if (removed.length) await ctx.sb.storage.from("alvelal-fotos").remove(removed);
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

/** Crear o editar un descuento. Lo nuevo o cambiado lo revisa el equipo antes de publicarse. */
export async function saveDiscount(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const isStaff = ctx.perfil?.role === "equipo" || ctx.perfil?.role === "admin";
  const c = await myClubCompany(ctx);
  if (!isStaff && (!c || !puede(ctx.perfil, "publicar_descuentos", { miembroClub: true }))) return { error: "membersOnly" };
  const title = str(fd, "title");
  const kind = str(fd, "kind");
  if (title.length < 3) return { error: "titleShort" };
  if (!(DISCOUNT_KINDS as readonly string[]).includes(kind)) return { error: "pickKind" };
  const from = date(fd, "valid_from");
  const until = date(fd, "valid_until");
  if (from && until && until < from) return { error: "badDates" };
  const row = {
    title: title.slice(0, 90),
    kind,
    value: opt(fd, "value", 30),
    conditions: opt(fd, "conditions", 600),
    valid_from: from,
    valid_until: until,
    redeem: opt(fd, "redeem", 200),
  };
  const id = Number(fd.get("id"));
  const { error } = id
    ? await ctx.sb.from("club_discounts").update(row).eq("id", id)
    : await ctx.sb.from("club_discounts").insert({ ...row, company_id: c?.id ?? Number(fd.get("company_id")) });
  if (error) return { error: /security|policy/i.test(error.message) ? "membersOnly" : "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: isStaff ? "saved" : "sentReview" };
}

export async function setDiscountPaused(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("club_discounts").update({ paused: fd.get("paused") === "1" }).eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

export async function deleteDiscount(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("club_discounts").delete().eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

/** El equipo publica o rechaza un descuento. */
export async function reviewDiscount(fd: FormData) {
  const ctx = await staff();
  if (!ctx) return;
  const status = str(fd, "status");
  if (status !== "publicado" && status !== "rechazado") return;
  await ctx.sb.from("club_discounts").update({ status, review_note: opt(fd, "review_note", 300) }).eq("id", Number(fd.get("id")));
  await sendPendingNotificationEmails();
  revalidatePath("/", "layout");
}

// ---------- Exclusiones (equipo) ----------
export async function saveExclusion(fd: FormData) {
  const ctx = await staff();
  if (!ctx) return;
  const label = str(fd, "label").slice(0, 160);
  if (label.length < 3) return;
  const id = Number(fd.get("id"));
  if (id) await ctx.sb.from("club_exclusions").update({ label }).eq("id", id);
  else {
    const { count } = await ctx.sb.from("club_exclusions").select("id", { count: "exact", head: true });
    await ctx.sb.from("club_exclusions").insert({ label, position: count ?? 0 });
  }
  revalidatePath("/", "layout");
}

export async function deleteExclusion(fd: FormData) {
  const ctx = await staff();
  if (!ctx) return;
  await ctx.sb.from("club_exclusions").delete().eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

// =====================================================================
// Asistencia a ferias (equipo)
// =====================================================================

export async function saveFair(_: FormState, fd: FormData): Promise<FormState & { id?: number }> {
  const ctx = await staff();
  if (!ctx) return { error: "notLoggedIn" };
  const name = str(fd, "name");
  const url = str(fd, "url");
  const dest = str(fd, "destinatarios");
  const state = str(fd, "state_override");
  const seats = Number(str(fd, "seats"));
  if (name.length < 3) return { error: "titleShort" };
  if (url && !URL_RE.test(url)) return { error: "badUrl" };
  const row = {
    name: name.slice(0, 120),
    place: opt(fd, "place", 160),
    starts_on: date(fd, "starts_on"),
    ends_on: date(fd, "ends_on"),
    apply_from: date(fd, "apply_from"),
    apply_until: date(fd, "apply_until"),
    description: opt(fd, "description", 3000),
    offer: opt(fd, "offer", 1000),
    seats: seats > 0 ? Math.min(10000, Math.round(seats)) : null,
    url: url || null,
    destinatarios: (DESTINATARIOS as string[]).includes(dest) ? dest : "ambos",
    requisitos: fd.getAll("requisitos").map(String).filter((r) => (REQUISITOS as readonly string[]).includes(r)),
    state_override: (FAIR_STATES as string[]).includes(state) ? state : null,
    published: fd.get("published") === "on",
    updated_at: new Date().toISOString(),
  };
  if (row.starts_on && row.ends_on && row.ends_on < row.starts_on) return { error: "badDates" };
  if (row.apply_from && row.apply_until && row.apply_until < row.apply_from) return { error: "badDates" };
  const id = Number(fd.get("id"));
  const res = id
    ? await ctx.sb.from("fairs").update(row).eq("id", id).select("id").single()
    : await ctx.sb.from("fairs").insert({ ...row, created_by: ctx.user.id }).select("id").single();
  if (res.error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved", id: res.data.id };
}

export async function deleteFair(fd: FormData) {
  const ctx = await staff();
  if (!ctx) return;
  await ctx.sb.from("fairs").delete().eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}
