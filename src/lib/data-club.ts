import "server-only";
import { createClient } from "./supabase/server";
import { getSessionUser, type SessionUser } from "./data";
import { getCompanies, getCompany, getMyCompany, photoUrl } from "./data-fase3";
import { DEMO_EXCLUSIONS, exampleDiscountsFor, normName } from "./demo/club";
import { demoFairs } from "./demo/ferias";
import type { PerfilPermisos } from "./permisos";
import { fairState } from "./fair-state";
import type {
  ClubApplication, Company, Discount, DiscountKind, Exclusion, Fair, ServiceRequest, SocioTipo, Voucher,
} from "./types";

/** Datos del Club AlVelAl (talonario de descuentos), de las ferias y de quién está mirando. */

// =====================================================================
// Quién mira: perfil y lo que hace falta para decidir sus permisos
// =====================================================================

export type Viewer = {
  user: SessionUser | null;
  perfil: PerfilPermisos;
  /** Tiene la certificación ecorregenerativa (distintivo o su empresa). */
  eco: boolean;
  /** Su ficha del Club (si la tiene; publicada = miembro). */
  company: Company | null;
  miembroClub: boolean;
};

export async function getViewer(): Promise<Viewer> {
  const user = await getSessionUser();
  const p = user?.profile ?? null;
  if (!user || !p) return { user, perfil: null, eco: false, company: null, miembroClub: false };
  const sb = await createClient();
  const company = await getMyCompany(user.id);
  let eco = Boolean(company?.certifications.includes("eco_regenerativa") && company.status === "publicada");
  if (sb && !eco) {
    const { data } = await sb.from("profile_badges").select("badge").eq("profile_id", user.id).eq("badge", "eco_regenerativa").maybeSingle();
    eco = Boolean(data);
  }
  return {
    user,
    perfil: { member_status: p.member_status, socio_tipo: p.socio_tipo ?? null, role: p.role, blocked_at: p.blocked_at },
    eco,
    company,
    miembroClub: Boolean(company && company.status === "publicada" && company.club_since),
  };
}

// =====================================================================
// Talonario de descuentos
// =====================================================================

export type VoucherFilters = { cat?: string; comarca?: string; muni?: string; tipo?: string; eco?: string };

const today = () => new Date().toISOString().slice(0, 10);

/** Descuentos publicados (de la base de datos) más los de ejemplo de cada empresa. */
export async function getVouchers(f: VoucherFilters = {}, comarcaMunis: string[] | null = null): Promise<Voucher[]> {
  const companies = await getCompanies();
  const byId = new Map(companies.map((c) => [c.id, c]));
  const sb = await createClient();
  const out: Voucher[] = [];
  if (sb) {
    const { data } = await sb
      .from("club_discounts")
      .select("*")
      .eq("status", "publicado")
      .eq("paused", false)
      .order("created_at", { ascending: false })
      .limit(400);
    for (const d of (data ?? []) as Discount[]) {
      if (d.valid_until && d.valid_until < today()) continue;
      const c = byId.get(d.company_id);
      if (c) out.push({ ...d, company: c });
    }
  }
  // Descuentos de ejemplo: solo para las empresas que aún no tienen ninguno de verdad.
  const withReal = new Set(out.map((v) => v.company.id));
  companies.forEach((c, i) => {
    if (withReal.has(c.id)) return;
    for (const d of exampleDiscountsFor(c.id, c.name, i + 1)) out.push({ ...d, company: c });
  });
  return out
    .filter((v) => !f.cat || v.company.product_types.includes(f.cat as Company["product_types"][number]))
    .filter((v) => !f.muni || v.company.municipality_id === f.muni)
    .filter((v) => !comarcaMunis || (v.company.municipality_id && comarcaMunis.includes(v.company.municipality_id)))
    .filter((v) => !f.tipo || v.kind === (f.tipo as DiscountKind))
    .filter((v) => f.eco !== "1" || v.company.certifications.includes("eco_regenerativa"))
    .sort((a, b) => eco(b) - eco(a) || a.company.name.localeCompare(b.company.name, "es"));
}

const eco = (v: Voucher) => (v.company.certifications.includes("eco_regenerativa") ? 1 : 0);

export async function getVoucher(id: number): Promise<Voucher | null> {
  if (!Number.isFinite(id) || id === 0) return null;
  if (id < 0) return (await getVouchers()).find((v) => v.id === id) ?? null;
  const sb = await createClient();
  if (!sb) return null;
  const { data } = await sb.from("club_discounts").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const d = data as Discount;
  const c = await getCompany(String(d.company_id));
  return c ? { ...d, company: c } : null;
}

/** Vales de una empresa (para su ficha). */
export async function getCompanyVouchers(c: Company): Promise<Voucher[]> {
  return (await getVouchers()).filter((v) => v.company.id === c.id || (c.slug && v.company.slug === c.slug));
}

/** Todos los descuentos de su empresa (también los pendientes y pausados), para Mi espacio. */
export async function getMyDiscounts(companyId: number): Promise<Discount[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb.from("club_discounts").select("*").eq("company_id", companyId).order("created_at", { ascending: false });
  return (data ?? []) as Discount[];
}

// =====================================================================
// Entrar en el Club
// =====================================================================

export async function getExclusions(): Promise<Exclusion[]> {
  const sb = await createClient();
  if (!sb) return DEMO_EXCLUSIONS.map((label, i) => ({ id: i + 1, label, position: i }));
  const { data } = await sb.from("club_exclusions").select("id, label, position").order("position").order("id");
  return (data ?? []) as Exclusion[];
}

export async function getMyClubApplication(uid: string): Promise<ClubApplication | null> {
  const sb = await createClient();
  if (!sb) return null;
  const { data } = await sb
    .from("club_applications")
    .select("*")
    .eq("profile_id", uid)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as ClubApplication) ?? null;
}

// =====================================================================
// Panel del equipo
// =====================================================================

export async function getClubApplications(): Promise<(ClubApplication & { profiles: { public_name: string } | null })[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb
    .from("club_applications")
    .select("*, profiles(public_name)")
    .order("status", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []) as (ClubApplication & { profiles: { public_name: string } | null })[];
}

export async function getPendingDiscounts(): Promise<(Discount & { companies: { name: string } | null })[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb
    .from("club_discounts")
    .select("*, companies(name)")
    .eq("status", "pendiente")
    .order("updated_at", { ascending: true })
    .limit(100);
  return (data ?? []) as (Discount & { companies: { name: string } | null })[];
}

export async function countClubPending(): Promise<number> {
  const sb = await createClient();
  if (!sb) return 0;
  const [a, d] = await Promise.all([
    sb.from("club_applications").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
    sb.from("club_discounts").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
  ]);
  return (a.count ?? 0) + (d.count ?? 0);
}

export type Upgrade = { id: number; profile_id: string; from_tipo: SocioTipo; to_tipo: SocioTipo; diferencia: number; status: string; created_at: string };

export async function getMyUpgrade(uid: string): Promise<Upgrade | null> {
  const sb = await createClient();
  if (!sb) return null;
  const { data } = await sb.from("member_upgrades").select("*").eq("profile_id", uid).eq("status", "pendiente").maybeSingle();
  return (data as Upgrade) ?? null;
}

export async function getPendingUpgrades(): Promise<(Upgrade & { profiles: { public_name: string } | null })[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb.from("member_upgrades").select("*, profiles(public_name)").eq("status", "pendiente").order("created_at");
  return (data ?? []) as (Upgrade & { profiles: { public_name: string } | null })[];
}

// =====================================================================
// Asistencia a ferias
// =====================================================================

export { fairState };

export async function getFairs(opts: { all?: boolean } = {}): Promise<Fair[]> {
  const sb = await createClient();
  if (!sb) return demoFairs;
  let q = sb.from("fairs").select("*").order("starts_on", { ascending: true, nullsFirst: false }).limit(200);
  if (!opts.all) q = q.eq("published", true);
  const { data } = await q;
  return ((data ?? []) as (Fair & { es_ejemplo?: boolean })[]).map((f) => ({ ...f, example: f.es_ejemplo }));
}

export async function getFair(id: number): Promise<Fair | null> {
  if (!Number.isFinite(id)) return null;
  const sb = await createClient();
  if (!sb) return demoFairs.find((f) => f.id === id) ?? null;
  const { data } = await sb.from("fairs").select("*").eq("id", id).maybeSingle();
  return (data as Fair) ?? null;
}

/** Mis solicitudes de plaza (convocatorias y ferias), para saber si ya la he pedido. */
export async function getMyApplications(uid: string | undefined): Promise<ServiceRequest[]> {
  if (!uid) return [];
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb.from("service_requests").select("*").eq("profile_id", uid).in("service", ["convocatoria", "feria"]);
  return (data ?? []) as ServiceRequest[];
}

/** Solicitudes de una feria (panel). */
export async function getFairRequests(fairId: number): Promise<(ServiceRequest & { profiles: { public_name: string; socio_tipo: SocioTipo } | null })[]> {
  const sb = await createClient();
  if (!sb) return [];
  const { data } = await sb
    .from("service_requests")
    .select("*, profiles(public_name, socio_tipo)")
    .eq("fair_id", fairId)
    .order("created_at");
  return (data ?? []) as (ServiceRequest & { profiles: { public_name: string; socio_tipo: SocioTipo } | null })[];
}

export { photoUrl, normName };
