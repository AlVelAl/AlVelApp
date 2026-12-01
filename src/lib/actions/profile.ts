"use server";
import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./auth";

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: "notLoggedIn" };
  const public_name = String(fd.get("public_name") ?? "").trim();
  if (public_name.length < 2) return { error: "nameRequired" };
  const { error } = await sb
    .from("profiles")
    .update({
      public_name,
      description: String(fd.get("description") ?? "").trim() || null,
      municipality_id: String(fd.get("municipality_id") ?? "") || null,
    })
    .eq("id", user.id);
  if (error) return { error: "saveFailed" };
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

export async function deleteMyListing(fd: FormData) {
  const sb = await createClient();
  if (!sb) return;
  await sb.from("listings").delete().eq("id", String(fd.get("id")));
  revalidatePath("/", "layout");
}

export async function deleteMyAccount(_: FormState, fd: FormData): Promise<FormState> {
  const sb = await createClient();
  if (!sb) return { error: "demo" };
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "BORRAR") return { error: "confirmWord" };
  const { error } = await sb.rpc("delete_my_account");
  if (error) return { error: "deleteFailed" };
  await sb.auth.signOut();
  redirect({ href: "/?cuenta=borrada", locale: await getLocale() });
}
