import "server-only";
import { createClient } from "./supabase/server";
import { demoCategories } from "./demo/categories";
import { demoMunicipalities } from "./demo/municipalities";
import { buildDemoListings } from "./demo/listings";
import { demoSettings } from "./data-defaults";
import type { AppSettings, Badge, Category, Listing, Municipality, Profile } from "./types";

/**
 * Punto único de acceso a los datos. Si Supabase está configurado lee de la
 * base de datos; si no, usa los datos de ejemplo de src/lib/demo.
 */


export async function getSettings(): Promise<AppSettings> {
  const sb = await createClient();
  if (!sb) return demoSettings;
  const { data } = await sb.from("app_settings").select("*").eq("id", 1).maybeSingle();
  if (!data) return demoSettings;
  return {
    join_url: data.join_url ?? "",
    donate_url: data.donate_url ?? "",
    member_portal_url: data.member_portal_url ?? "",
    home_text: { es: data.home_text_es ?? "", en: data.home_text_en ?? "" },
  };
}

export async function getMunicipalities(): Promise<Municipality[]> {
  const sb = await createClient();
  if (!sb) return demoMunicipalities;
  const { data } = await sb.from("municipalities").select("id,name,comarca,province").order("name");
  return data ?? [];
}

type CatRow = {
  id: string; slug: string; name_es: string; name_en: string; position: number;
  subcategories: { id: string; category_id: string; slug: string; name_es: string; name_en: string; position: number; active: boolean }[];
};

export async function getCategories(opts: { includeInactive?: boolean } = {}): Promise<Category[]> {
  const sb = await createClient();
  if (!sb) return demoCategories;
  const { data } = await sb
    .from("categories")
    .select("id,slug,name_es,name_en,position,subcategories(id,category_id,slug,name_es,name_en,position,active)")
    .order("position");
  return ((data ?? []) as CatRow[]).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: { es: c.name_es, en: c.name_en },
    position: c.position,
    subcategories: c.subcategories
      .filter((s) => opts.includeInactive || s.active)
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ ...s, name: { es: s.name_es, en: s.name_en } })),
  }));
}

export type ListingFilters = {
  tipo?: string;
  cat?: string;
  sub?: string;
  muni?: string;
  comarca?: string;
  q?: string;
};

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

const LISTING_SELECT =
  "*, author:profiles!listings_author_id_fkey(public_name,kind,member_status, profile_badges!profile_badges_profile_id_fkey(badge))";

type ListingRow = Omit<Listing, "author" | "badges"> & {
  author: (NonNullable<Listing["author"]> & { profile_badges: { badge: Badge }[] }) | null;
};

function fromRow(r: ListingRow, photoBase: string): Listing {
  const { author, ...rest } = r;
  return {
    ...rest,
    photos: (r.photos ?? []).map((p) => (p.startsWith("http") ? p : `${photoBase}/${p}`)),
    practices: r.practices ?? [],
    author: author
      ? { public_name: author.public_name, kind: author.kind, member_status: author.member_status }
      : null,
    badges: author?.profile_badges?.map((b) => b.badge) ?? [],
  };
}

function photoBase() {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-photos`;
}

export async function getListings(f: ListingFilters = {}): Promise<Listing[]> {
  const sb = await createClient();
  const municipalities = await getMunicipalities();
  const comarcaMunis = f.comarca
    ? municipalities.filter((m) => m.comarca === f.comarca).map((m) => m.id)
    : null;

  if (!sb) {
    const q = f.q ? normalize(f.q) : "";
    return buildDemoListings()
      .filter((l) => !f.tipo || l.type === f.tipo)
      .filter((l) => !f.cat || l.category_id === f.cat)
      .filter((l) => !f.sub || l.subcategory_id === f.sub)
      .filter((l) => !f.muni || l.municipality_id === f.muni)
      .filter((l) => !comarcaMunis || comarcaMunis.includes(l.municipality_id))
      .filter((l) => !q || normalize(`${l.title} ${l.description}`).includes(q))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  let query = sb
    .from("listings")
    .select(LISTING_SELECT)
    .eq("status", "activo")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(100);
  if (f.tipo) query = query.eq("type", f.tipo);
  if (f.cat) query = query.eq("category_id", f.cat);
  if (f.sub) query = query.eq("subcategory_id", f.sub);
  if (f.muni) query = query.eq("municipality_id", f.muni);
  if (comarcaMunis) query = query.in("municipality_id", comarcaMunis);
  if (f.q) {
    const safe = f.q.replace(/[%,()]/g, " ");
    query = query.or(`title.ilike.%${safe}%,description.ilike.%${safe}%`);
  }
  const { data } = await query;
  const base = photoBase();
  return ((data ?? []) as ListingRow[]).map((r) => fromRow(r, base));
}

export async function getListing(id: string): Promise<Listing | null> {
  const sb = await createClient();
  if (!sb) return buildDemoListings().find((l) => l.id === id) ?? null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await sb.from("listings").select(LISTING_SELECT).eq("id", id).maybeSingle();
  return data ? fromRow(data as ListingRow, photoBase()) : null;
}

export async function getListingsByAuthor(authorId: string): Promise<Listing[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb
    .from("listings")
    .select(LISTING_SELECT)
    .eq("author_id", authorId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as ListingRow[]).map((r) => fromRow(r, photoBase()));
}

export type SessionUser = { id: string; email: string | null; profile: Profile | null };

export async function getSessionUser(): Promise<SessionUser | null> {
  const sb = await createClient();
  if (!sb) return null;
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return { id: user.id, email: user.email ?? null, profile: (profile as Profile) ?? null };
}
