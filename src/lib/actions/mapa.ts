"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isMapKind } from "@/lib/mapa/kinds";
import { AVATARS, RETORNOS } from "@/lib/types";
import type { FormState } from "./auth";

// Como el resto del panel, los permisos los pone la base de datos (RLS):
// solo el equipo puede tocar el mapa y cada persona solo su avatar.

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const URL_RE = /^(https?:\/\/\S+|\/\S*)$/;

async function me() {
  const sb = await createClient();
  if (!sb) return null;
  const { data: { user } } = await sb.auth.getUser();
  return user ? { sb, user } : null;
}

export type MapSaveResult = FormState & { id?: number };

export async function saveMapPoint(_: MapSaveResult | undefined, fd: FormData): Promise<MapSaveResult> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const kind = str(fd, "kind");
  const title = str(fd, "title");
  const url = str(fd, "url");
  const photo = str(fd, "photo_url");
  const lat = Number(str(fd, "lat")), lng = Number(str(fd, "lng"));
  if (!isMapKind(kind)) return { error: "badKind" };
  if (title.length < 2) return { error: "titleShort" };
  if (!str(fd, "lat") || !Number.isFinite(lat) || !Number.isFinite(lng)) return { error: "noPlace" };
  if ((url && !URL_RE.test(url)) || (photo && !URL_RE.test(photo))) return { error: "badUrl" };
  const row = {
    kind,
    title: title.slice(0, 140),
    summary: str(fd, "summary").slice(0, 400) || null,
    body: str(fd, "body").slice(0, 4000) || null,
    lat, lng,
    municipality_id: str(fd, "municipality_id") || null,
    photo_url: photo || null,
    url: url || null,
    published: fd.get("published") === "on",
    updated_at: new Date().toISOString(),
  };
  const id = Number(fd.get("id"));
  const res = id
    ? await ctx.sb.from("map_points").update(row).eq("id", id).select("id").single()
    : await ctx.sb.from("map_points").insert({ ...row, created_by: ctx.user.id }).select("id").single();
  if (res.error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved", id: res.data.id };
}

export async function deleteMapPoint(fd: FormData) {
  const ctx = await me();
  if (!ctx) return;
  await ctx.sb.from("map_points").delete().eq("id", Number(fd.get("id")));
  revalidatePath("/", "layout");
}

export async function saveGoal(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const retorno = str(fd, "retorno");
  if (!(RETORNOS as string[]).includes(retorno)) return { error: "saveFailed" };
  const goal = str(fd, "goal");
  const current = Number(str(fd, "current").replace(",", "."));
  const target = Number(str(fd, "target").replace(",", "."));
  if (goal.length < 3) return { error: "titleShort" };
  if (!Number.isFinite(current) || current < 0 || !Number.isFinite(target) || target <= 0) return { error: "badNumber" };
  const { error } = await ctx.sb.from("map_goals").upsert({
    retorno, goal: goal.slice(0, 160), current, target,
    unit: str(fd, "unit").slice(0, 30) || null,
    achievements: str(fd, "achievements").slice(0, 2000) || null,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

/** Cada persona elige su avatar y si quiere salir paseando en el mapa. */
export async function saveMyAvatar(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await me();
  if (!ctx) return { error: "notLoggedIn" };
  const avatar = str(fd, "avatar");
  const row = {
    avatar: (AVATARS as readonly string[]).includes(avatar) ? avatar : null,
    show_on_map: fd.get("show_on_map") === "on",
  };
  const { error } = await ctx.sb.from("profiles").update(row).eq("id", ctx.user.id);
  if (error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved" };
}
