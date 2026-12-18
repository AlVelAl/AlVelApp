import "server-only";
import { createClient } from "./supabase/server";
import { demoCategories } from "./demo/categories";
import { demoMunicipalities } from "./demo/municipalities";
import { buildDemoListings } from "./demo/listings";
import { demoSettings } from "./data-defaults";
import { DEFAULT_USER_SETTINGS, type Announcement, type AnnouncementKind, type AppNotification, type AppSettings, type Badge, type Category, type Listing, type Municipality, type Profile, type UserSettings } from "./types";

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
    web_url: data.web_url ?? demoSettings.web_url,
    contact_email: data.contact_email ?? "",
    contact_phone: data.contact_phone ?? "",
    instagram_url: data.instagram_url ?? "",
    facebook_url: data.facebook_url ?? "",
    youtube_url: data.youtube_url ?? "",
    home_text: { es: data.home_text_es ?? "", en: data.home_text_en ?? "" },
    max_listings_per_day: data.max_listings_per_day ?? demoSettings.max_listings_per_day,
    max_messages_per_day: data.max_messages_per_day ?? demoSettings.max_messages_per_day,
    reports_to_hide: data.reports_to_hide ?? demoSettings.reports_to_hide,
    expiry_notice_days: data.expiry_notice_days ?? demoSettings.expiry_notice_days,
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
  /** "1" = solo socios y empresas verificadas */
  verif?: string;
};

/** Empresas con la certificación ecorregenerativa: salen primero dentro de su categoría. */
export function isFeatured(l: Listing) {
  return l.badges.includes("eco_regenerativa");
}

function finish(list: Listing[], f: ListingFilters) {
  let out = list;
  if (f.verif === "1") out = out.filter((l) => l.badges.length > 0 || l.author?.member_status === "verificado");
  if (f.cat) {
    // Orden estable: destacadas primero, el resto por fecha.
    out = [...out.filter(isFeatured), ...out.filter((l) => !isFeatured(l))];
  }
  return out;
}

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
    phone: null,
    phone_whatsapp: false,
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
    return finish(buildDemoListings()
      .filter((l) => !f.tipo || l.type === f.tipo)
      .filter((l) => !f.cat || l.category_id === f.cat)
      .filter((l) => !f.sub || l.subcategory_id === f.sub)
      .filter((l) => !f.muni || l.municipality_id === f.muni)
      .filter((l) => !comarcaMunis || comarcaMunis.includes(l.municipality_id))
      .filter((l) => !q || normalize(`${l.title} ${l.description}`).includes(q))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)), f);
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
  return finish(((data ?? []) as ListingRow[]).map((r) => fromRow(r, base)), f);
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

/** Teléfono que el anunciante ha decidido enseñar en el anuncio (lo ve cualquiera). */
export async function getListingPhone(id: string): Promise<{ phone: string; whatsapp: boolean } | null> {
  const sb = await createClient();
  if (!sb) {
    const l = buildDemoListings().find((x) => x.id === id);
    return l?.phone ? { phone: l.phone, whatsapp: l.phone_whatsapp } : null;
  }
  const { data } = await sb.from("listing_contacts").select("phone, whatsapp").eq("listing_id", id).maybeSingle();
  return data ?? null;
}

export async function countPendingReports(): Promise<number> {
  const sb = await createClient();
  if (!sb) return 0;
  const { count } = await sb.from("reports").select("id", { count: "exact", head: true }).eq("status", "pendiente");
  return count ?? 0;
}

export type SessionUser = { id: string; email: string | null; profile: Profile | null };

/**
 * Cuentas de prueba para la versión SIN base de datos (solo en el ordenador, para revisar
 * pantallas): la cookie «alvelapp-demo» elige con qué tipo de cuenta se ve la app.
 * En la app publicada (con Supabase) esto no hace nada.
 */
export const DEMO_ACCOUNTS = ["colaborador", "particular", "empresa", "club", "pendiente", "admin"] as const;
function demoSessionUser(kind: string | undefined): SessionUser | null {
  if (!kind || !(DEMO_ACCOUNTS as readonly string[]).includes(kind)) return null;
  const tipo = kind === "club" ? "empresa" : kind === "pendiente" ? "particular" : kind === "admin" ? "colaborador" : kind;
  const id = `demo-${kind}`;
  return {
    id,
    email: `${kind}@ejemplo.invalid`,
    profile: {
      id,
      public_name: `Cuenta de prueba (${kind})`,
      kind: tipo === "empresa" ? "entidad" : "persona",
      municipality_id: "velez-blanco",
      description: null,
      member_status: kind === "pendiente" ? "pendiente" : "verificado",
      socio_tipo: tipo as Profile["socio_tipo"],
      socio_hasta: kind === "pendiente" ? null : "2027-12-31",
      socio_numero: kind === "pendiente" ? null : 1000 + DEMO_ACCOUNTS.indexOf(kind as (typeof DEMO_ACCOUNTS)[number]),
      mapa_sitio: null,
      role: kind === "admin" ? "admin" : "usuario",
      blocked_at: null,
      blocked_reason: null,
      created_at: "2026-12-01T00:00:00.000Z",
    },
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const sb = await createClient();
  if (!sb) {
    const { cookies } = await import("next/headers");
    return demoSessionUser((await cookies()).get("alvelapp-demo")?.value);
  }
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return { id: user.id, email: user.email ?? null, profile: (profile as Profile) ?? null };
}

/** Ajustes de la persona (con valores por defecto si aún no ha guardado nada). */
export async function getUserSettings(uid: string): Promise<UserSettings> {
  const sb = await createClient();
  if (!sb) return DEFAULT_USER_SETTINGS;
  const { data } = await sb.from("user_settings").select("*").eq("profile_id", uid).maybeSingle();
  return data ? { ...DEFAULT_USER_SETTINGS, ...data } : DEFAULT_USER_SETTINGS;
}

// Avisos de ejemplo (para la versión sin base de datos). Las tres convocatorias son las
// mismas de ejemplo que mete la migración 0012 (es_ejemplo).
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const DEMO_ANNOUNCEMENTS: Announcement[] = [
  { id: 11, kind: "convocatoria", title: "Fondo Semilla", body: "Convocatoria de ejemplo. Una ayuda pequeña para poner en marcha una práctica regenerativa en tu finca: setos, cubiertas vegetales, charcas o compost.", url: "/servicios/convocatorias", featured: true, closes_at: inDays(45), destinatarios: "particulares", requisitos: [], created_at: new Date(Date.now() - 864e5).toISOString() },
  { id: 12, kind: "convocatoria", title: "Programa de comercialización conjunta", body: "Convocatoria de ejemplo. Apoyo para lanzar productos con la marca del territorio y llegar a nuevos canales de venta.", url: "/servicios/convocatorias", featured: false, closes_at: inDays(60), destinatarios: "empresas", requisitos: [], created_at: new Date(Date.now() - 2 * 864e5).toISOString() },
  { id: 13, kind: "convocatoria", title: "Formación en manejo regenerativo", body: "Convocatoria de ejemplo. Plazas en un curso práctico de suelo vivo, pastoreo y agua, con visitas a fincas.", url: "/servicios/convocatorias", featured: false, closes_at: inDays(30), destinatarios: "ambos", requisitos: [], created_at: new Date(Date.now() - 4 * 864e5).toISOString() },
  { id: 2, kind: "jornada", title: "Ejemplo: jornada de poda de almendros en Vélez-Blanco", body: "Aviso de prueba. Sábado por la mañana, en una finca de un socio. Trae guantes y tijeras si tienes.", url: null, featured: true, map_kind: "evento", lat: 37.70, lng: -2.115, created_at: new Date(Date.now() - 3 * 864e5).toISOString() },
  { id: 4, kind: "aviso", title: "Ejemplo: plantamos 2.000 encinas y coscojas en la Sierra de Baza", body: "Aviso de prueba. Voluntariado, colegios y fincas socias plantaron especies autóctonas en una ladera quemada. Gracias a todas las personas que vinieron.", url: null, featured: false, map_kind: "plantacion", lat: 37.40, lng: -2.83, created_at: new Date(Date.now() - 9 * 864e5).toISOString() },
  { id: 5, kind: "aviso", title: "Ejemplo: nuevos setos vivos en fincas de Huéscar", body: "Aviso de prueba. Cuatro fincas socias han plantado 3 km de setos con romero, lavanda, retama y almendro.", url: null, featured: false, map_kind: "plantacion", lat: 37.84, lng: -2.50, created_at: new Date(Date.now() - 14 * 864e5).toISOString() },
  { id: 3, kind: "aviso", title: "Ejemplo: el banco de maquinaria tiene una trituradora libre", body: "Aviso de prueba. Disponible las dos próximas semanas para socios particulares y empresa.", url: "/servicios/maquinaria", featured: true, created_at: new Date(Date.now() - 6 * 864e5).toISOString() },
];

/** Avisos de AlVelAl (los publica el equipo desde el panel). Públicos. */
export async function getAnnouncements(opts: { limit?: number; kind?: AnnouncementKind; sinceDays?: number } = {}): Promise<Announcement[]> {
  const sb = await createClient();
  if (!sb) {
    const l = DEMO_ANNOUNCEMENTS.filter((a) => !opts.kind || a.kind === opts.kind).sort((a, b) => b.created_at.localeCompare(a.created_at));
    return l.slice(0, opts.limit ?? 20);
  }
  // "*" para que funcione también antes de añadir la columna kind (migración 0004)
  let q = sb.from("announcements").select("*").order("created_at", { ascending: false }).limit(opts.limit ?? 20);
  if (opts.kind) q = q.eq("kind", opts.kind);
  if (opts.sinceDays) q = q.gte("created_at", new Date(Date.now() - opts.sinceDays * 864e5).toISOString());
  const { data } = await q;
  return ((data ?? []) as Partial<Announcement>[]).map((a) => ({
    id: a.id!,
    title: a.title!,
    body: a.body ?? null,
    url: a.url ?? null,
    kind: (a.kind as AnnouncementKind) ?? "aviso",
    featured: Boolean(a.featured),
    closes_at: a.closes_at ?? null,
    audience: a.audience ?? null,
    destinatarios: a.destinatarios ?? null,
    requisitos: a.requisitos ?? [],
    image_url: a.image_url ?? null,
    map_kind: a.map_kind ?? null,
    lat: a.lat ?? null,
    lng: a.lng ?? null,
    created_at: a.created_at!,
  }));
}

export type HomeFeatured =
  | { kind: "aviso"; created_at: string; aviso: Announcement }
  | { kind: "anuncio"; created_at: string; anuncio: { id: string; title: string; type: Listing["type"]; author: string } };

/**
 * Destacados del inicio: los avisos de AlVelAl y los anuncios del tablón que el equipo
 * ha destacado, del más nuevo al más viejo. Si no hay ninguno, los 3 últimos avisos.
 */
export async function getHomeFeatured(): Promise<HomeFeatured[]> {
  const avisos = await getAnnouncements({ limit: 40 });
  const out: HomeFeatured[] = avisos.filter((a) => a.featured).map((a) => ({ kind: "aviso", created_at: a.created_at, aviso: a }));
  const sb = await createClient();
  if (sb) {
    const { data } = await sb
      .from("listings")
      .select("id,title,type,created_at, author:profiles!listings_author_id_fkey(public_name)")
      .eq("home_featured", true)
      .eq("status", "activo")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(10);
    for (const r of (data ?? []) as unknown as { id: string; title: string; type: Listing["type"]; created_at: string; author: { public_name: string } | null }[]) {
      out.push({ kind: "anuncio", created_at: r.created_at, anuncio: { id: r.id, title: r.title, type: r.type, author: r.author?.public_name ?? "" } });
    }
  }
  if (!out.length) return avisos.slice(0, 3).map((a) => ({ kind: "aviso", created_at: a.created_at, aviso: a }));
  return out.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 12);
}

export async function getAnnouncement(id: number): Promise<Announcement | null> {
  const sb = await createClient();
  if (!Number.isFinite(id)) return null;
  if (!sb) return DEMO_ANNOUNCEMENTS.find((a) => a.id === id) ?? null;
  const { data } = await sb.from("announcements").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const a = data as Partial<Announcement>;
  return { id: a.id!, title: a.title!, body: a.body ?? null, url: a.url ?? null, kind: (a.kind as AnnouncementKind) ?? "aviso", featured: Boolean(a.featured), closes_at: a.closes_at ?? null, audience: a.audience ?? null, destinatarios: a.destinatarios ?? null, requisitos: a.requisitos ?? [], image_url: a.image_url ?? null, map_kind: a.map_kind ?? null, lat: a.lat ?? null, lng: a.lng ?? null, created_at: a.created_at! };
}

export async function getNotifications(limit = 60): Promise<AppNotification[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb
    .from("notifications")
    .select("id, kind, title, body, data, url, created_at, read_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as AppNotification[];
}

export async function countUnreadNotifications(): Promise<number> {
  const sb = await createClient();
  if (!sb) return 0;
  const { count } = await sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}
