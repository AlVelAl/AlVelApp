"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

// Todas estas acciones pasan por los permisos de la base de datos:
// si alguien sin rol las llamara, Supabase las rechazaría.

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function setMemberStatus(fd: FormData) {
  const sb = await createClient();
  await sb?.from("profiles").update({ member_status: str(fd, "member_status") }).eq("id", str(fd, "id"));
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
  const { error } = await sb
    .from("app_settings")
    .update({
      join_url: str(fd, "join_url") || null,
      donate_url: str(fd, "donate_url") || null,
      member_portal_url: str(fd, "member_portal_url") || null,
      home_text_es: str(fd, "home_text_es") || null,
      home_text_en: str(fd, "home_text_en") || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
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
  await sb?.from("listings").update({ status: str(fd, "status") }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}
