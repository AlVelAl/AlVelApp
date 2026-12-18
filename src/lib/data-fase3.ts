import "server-only";
import { createClient } from "./supabase/server";
import { demoCompanies, demoMachines, demoProjects } from "./demo/fase3";
import { buildDemoListings } from "./demo/listings";
import { getListingsByAuthor } from "./data";
import { EMPRESAS_MAPA } from "./mapa/datos";
import type { Company, Listing, ProductType, Machine, MachineBusy, Project, Retorno, ServiceRequest } from "./types";

/** Datos de la Fase 3: maquinaria, solicitudes, proyectos y empresas del Club AlVelAl. */

const DAY = 864e5;

function fotosBase() {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/alvelal-fotos`;
}
/** Las fotos se guardan como ruta dentro del almacén; aquí se convierten en enlace. */
export function photoUrl(p: string) {
  return p.startsWith("http") || p.startsWith("/") ? p : `${fotosBase()}/${p}`;
}

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// ---------- Maquinaria ----------

export async function getMachines(): Promise<Machine[]> {
  const sb = await createClient();
  if (!sb) return demoMachines.map((m, i) => ({ ...m, id: i + 1 }));
  const { data } = await sb.from("machines").select("*").order("position").order("id");
  return (data ?? []) as Machine[];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Días pedidos o reservados de cada máquina, desde hoy hasta dentro de `days` días. */
export async function getMachineBusy(days = 190): Promise<MachineBusy[]> {
  const from = new Date();
  const to = new Date(Date.now() + days * DAY);
  const sb = await createClient();
  if (!sb) {
    // Ejemplo para la versión sin base de datos.
    const at = (n: number) => iso(new Date(Date.now() + n * DAY));
    return [
      { machine_id: 1, start_date: at(3), end_date: at(6), status: "en_marcha" },
      { machine_id: 3, start_date: at(9), end_date: at(10), status: "nueva" },
      { machine_id: 4, start_date: at(1), end_date: at(2), status: "en_marcha" },
    ];
  }
  const { data, error } = await sb.rpc("machine_busy", { from_date: iso(from), to_date: iso(to) });
  if (error) return [];
  return (data ?? []) as MachineBusy[];
}

// ---------- Solicitudes ----------

export async function getMyRequests(uid: string): Promise<ServiceRequest[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb
    .from("service_requests")
    .select("*")
    .eq("profile_id", uid)
    .order("created_at", { ascending: false })
    .limit(30);
  return (data ?? []) as ServiceRequest[];
}

export async function countNewRequests(): Promise<number> {
  const sb = await createClient();
  if (!sb) return 0;
  const { count } = await sb.from("service_requests").select("id", { count: "exact", head: true }).eq("status", "nueva");
  return count ?? 0;
}

// ---------- Convocatorias: «Avísame» ----------

export async function getMyCallReminders(uid: string | null): Promise<number[]> {
  if (!uid) return [];
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb.from("call_reminders").select("announcement_id").eq("profile_id", uid);
  return (data ?? []).map((r) => Number(r.announcement_id));
}

// ---------- Proyectos ----------

function demoProjectList(): Project[] {
  const now = Date.now();
  return demoProjects.map(({ daysAgo, ...p }, i) => ({
    ...p,
    id: i + 1,
    photos: [],
    created_at: new Date(now - daysAgo * DAY).toISOString(),
  }));
}

export type ProjectFilters = { retorno?: string; muni?: string };

export async function getProjects(f: ProjectFilters = {}): Promise<Project[]> {
  const sb = await createClient();
  let list: Project[];
  if (!sb) {
    list = demoProjectList();
  } else {
    let q = sb.from("projects").select("*").eq("published", true).order("created_at", { ascending: false }).limit(200);
    if (f.retorno) q = q.contains("retornos", [f.retorno]);
    if (f.muni) q = q.eq("municipality_id", f.muni);
    const { data } = await q;
    list = (data ?? []) as Project[];
  }
  return list
    .filter((p) => !f.retorno || p.retornos.includes(f.retorno as Retorno))
    .filter((p) => !f.muni || p.municipality_id === f.muni)
    .map((p) => ({ ...p, photos: (p.photos ?? []).map(photoUrl) }));
}

export async function getProject(id: number): Promise<Project | null> {
  if (!Number.isFinite(id)) return null;
  const sb = await createClient();
  if (!sb) return demoProjectList().find((p) => p.id === id) ?? null;
  const { data } = await sb.from("projects").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const p = data as Project;
  return { ...p, photos: (p.photos ?? []).map(photoUrl) };
}

// ---------- Empresas del Club AlVelAl ----------

function demoCompanyList(): Company[] {
  return demoCompanies.map(({ demoAuthor, ...c }, i) => ({
    ...c,
    id: i + 1,
    photos: [],
    profile_id: demoAuthor,
    status: "publicada",
    review_note: null,
    club_since: "2026-12-01T00:00:00.000Z",
    created_at: new Date(Date.now() - (i + 1) * 10 * DAY).toISOString(),
  }));
}

const withPhotos = (c: Company): Company => ({ ...c, photos: (c.photos ?? []).map(photoUrl) });

/** Tipo de producto a partir de la descripción de las empresas del mapa. */
function guessTypes(text: string): ProductType[] {
  const t = normalize(text);
  const out: ProductType[] = [];
  if (/aceite|olivar|oliva/.test(t)) out.push("aceite");
  if (/almendr/.test(t)) out.push("almendra");
  if (/bodega|vino|viñ/.test(t)) out.push("vino");
  if (/aromatic|esencial|lavanda/.test(t)) out.push("aromaticas");
  if (/pate|crema|pistach/.test(t)) out.push("elaborados");
  if (/cortijo|casa rural|alojamiento/.test(t)) out.push("alojamiento");
  return out.length ? out : ["otros"];
}

/**
 * Las empresas asociadas que salen en el mapa (data/mapa/empresas.json) son también miembros del
 * Club AlVelAl: así el Club y el mapa enseñan las mismas (lo pidió Miguel el 15-12). Ids negativos
 * para no chocar con las de la base de datos; su ficha va por slug.
 */
export function mapCompanyList(): Company[] {
  return EMPRESAS_MAPA.map((e, i) => ({
    id: -(i + 1),
    slug: e.id,
    mapKey: e.lat != null && e.lon != null ? `d-${e.id}` : null,
    name: e.nombre,
    summary: e.descripcion || "Empresa asociada a AlVelAl.",
    description: null,
    products: null,
    product_types: guessTypes(`${e.nombre} ${e.descripcion}`),
    municipality_id: e.municipio,
    certifications: ["socio"],
    web_url: e.enlace && e.enlace.startsWith("http") ? e.enlace : null,
    shop_url: null,
    email: null,
    phone: null,
    photos: e.foto ? [e.foto] : [],
    profile_id: null,
    status: "publicada",
    review_note: null,
    club_since: "2026-12-01T00:00:00.000Z",
    created_at: "2026-12-01T00:00:00.000Z",
  }));
}

export type CompanyFilters = { tipo?: string; muni?: string; q?: string };

/** Empresas publicadas. Las que tienen el sello ecorregenerativo salen primero. */
export async function getCompanies(f: CompanyFilters = {}): Promise<Company[]> {
  const sb = await createClient();
  let list: Company[];
  if (!sb) {
    list = demoCompanyList();
  } else {
    const { data } = await sb.from("companies").select("*").eq("status", "publicada").order("name").limit(300);
    list = (data ?? []) as Company[];
  }
  // Más las del mapa (si una ya está en la base de datos con el mismo nombre, vale la de la base de datos)
  const names = new Set(list.map((c) => normalize(c.name)));
  list = [...list.map((c) => ({ ...c, mapKey: `c${c.id}` })), ...mapCompanyList().filter((c) => !names.has(normalize(c.name)))];
  const q = f.q ? normalize(f.q) : "";
  const out = list
    .filter((c) => !f.tipo || c.product_types.includes(f.tipo as Company["product_types"][number]))
    .filter((c) => !f.muni || c.municipality_id === f.muni)
    .filter((c) => !q || normalize(`${c.name} ${c.summary} ${c.products ?? ""}`).includes(q))
    .map(withPhotos);
  const sello = (c: Company) => (c.certifications.includes("eco_regenerativa") ? 0 : 1);
  return out.sort((a, b) => sello(a) - sello(b) || a.name.localeCompare(b.name, "es"));
}

export async function getCompany(idOrSlug: string): Promise<Company | null> {
  if (!/^\d+$/.test(idOrSlug)) return mapCompanyList().find((c) => c.slug === idOrSlug) ?? null;
  const id = Number(idOrSlug);
  const sb = await createClient();
  if (!sb) {
    const c = demoCompanyList().find((x) => x.id === id);
    return c ? { ...c, mapKey: c.municipality_id ? `c${c.id}` : null } : null;
  }
  const { data } = await sb.from("companies").select("*").eq("id", id).maybeSingle();
  return data ? { ...withPhotos(data as Company), mapKey: (data as Company).municipality_id ? `c${id}` : null } : null;
}

/** Ficha publicada de la empresa que tiene esta cuenta (para el puente con el tablón). */
export async function getCompanyByProfile(profileId: string): Promise<{ id: number; name: string } | null> {
  const sb = await createClient();
  if (!sb) {
    const c = demoCompanyList().find((x) => x.profile_id === profileId);
    return c ? { id: c.id, name: c.name } : null;
  }
  const { data } = await sb
    .from("companies")
    .select("id, name")
    .eq("profile_id", profileId)
    .eq("status", "publicada")
    .maybeSingle();
  return data ?? null;
}

/** Ficha del Club de esta cuenta (publicada o no), si la tiene. */
export async function getMyCompany(uid: string): Promise<Company | null> {
  const sb = await createClient();
  if (!sb) {
    // Versión sin base de datos: la cuenta de prueba «club» es la Finca El Chaparral.
    return uid === "demo-club" ? { ...demoCompanyList()[0], profile_id: uid } : null;
  }
  const { data } = await sb.from("companies").select("*").eq("profile_id", uid).maybeSingle();
  return data ? { ...withPhotos(data as Company), photo_paths: (data as Company).photos ?? [] } : null;
}

/** Anuncios activos de la empresa en el tablón. */
export async function getCompanyListings(c: Company): Promise<Listing[]> {
  if (!c.profile_id) return [];
  const sb = await createClient();
  const now = new Date();
  const list = sb
    ? await getListingsByAuthor(c.profile_id)
    : buildDemoListings().filter((l) => l.author_id === c.profile_id);
  return list.filter((l) => l.status === "activo" && new Date(l.expires_at) > now);
}
