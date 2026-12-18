import type { Destinatarios, MemberStatus, Requisito, Role, SocioTipo } from "./types";
import { REQUISITO_ECO } from "./types";

/**
 * Qué puede hacer cada tipo de usuario. Es el ÚNICO sitio donde se decide en la app:
 * lo usan la interfaz (botones con candado) y las acciones del servidor. La base de datos
 * repite las mismas reglas en sus políticas (función socio_puede, en
 * supabase/migrations/0012_socios_club.sql), para que no baste con ocultar un botón.
 *
 * Niveles: visitante (sin cuenta, o con la cuenta sin verificar) y los tres tipos de socio.
 * AlVelAdmin (rol admin) lo puede todo.
 */

export type Accion =
  | "contactar_anuncio"
  | "publicar_anuncio"
  | "denunciar_anuncio"
  | "maquinaria"
  | "asesoramiento"
  | "convocatoria"
  | "feria"
  | "certificacion"
  | "ciar"
  | "usar_descuento"
  | "solicitar_club"
  | "publicar_descuentos";

export type Nivel = "visitante" | SocioTipo;

/** Lo que hace falta del perfil para decidir (null = visitante sin cuenta). */
export type PerfilPermisos = {
  member_status: MemberStatus;
  socio_tipo: SocioTipo | null;
  role: Role;
  blocked_at?: string | null;
} | null;

/** Para convocatorias y ferias: a quién va dirigida y sus requisitos. Para descuentos: si es del Club. */
export type Contexto = {
  destinatarios?: Destinatarios | null;
  requisitos?: Requisito[] | null;
  /** El socio tiene la certificación ecorregenerativa. */
  eco?: boolean;
  /** El socio es empresa miembro del Club AlVelAl. */
  miembroClub?: boolean;
};

const TODOS_LOS_SOCIOS: SocioTipo[] = ["colaborador", "particular", "empresa"];

/** Qué tipos pueden hacer cada cosa. «null» = cualquiera, también sin cuenta. */
const TABLA: Record<Accion, SocioTipo[] | null> = {
  contactar_anuncio: null,
  certificacion: null,
  ciar: null,
  publicar_anuncio: TODOS_LOS_SOCIOS,
  denunciar_anuncio: TODOS_LOS_SOCIOS,
  asesoramiento: TODOS_LOS_SOCIOS,
  usar_descuento: TODOS_LOS_SOCIOS,
  maquinaria: ["particular", "empresa"],
  convocatoria: ["particular", "empresa"],
  feria: ["particular", "empresa"],
  solicitar_club: ["empresa"],
  publicar_descuentos: ["empresa"],
};

/** Tipos a los que va dirigida una convocatoria o una feria (nunca colaboradores). */
export function tiposDestinatarios(d: Destinatarios | null | undefined): SocioTipo[] {
  if (d === "particulares") return ["particular"];
  if (d === "empresas") return ["empresa"];
  return ["particular", "empresa"];
}

export function esAdmin(p: PerfilPermisos) {
  return p?.role === "admin";
}

/** Un socio pendiente (o una cuenta sin verificar) tiene los permisos de un visitante. */
export function nivel(p: PerfilPermisos): Nivel {
  if (!p || p.member_status !== "verificado" || !p.socio_tipo) return "visitante";
  return p.socio_tipo;
}

/** Tipos de socio que pueden hacer esta acción (con el contexto: a quién va dirigida). */
export function tiposPermitidos(accion: Accion, ctx: Contexto = {}): SocioTipo[] | null {
  if (accion === "convocatoria" || accion === "feria") return tiposDestinatarios(ctx.destinatarios);
  return TABLA[accion];
}

export type Motivo =
  /** Tiene que hacerse socio (o su cuenta aún no está verificada). */
  | "hazteSocio"
  | "pendiente"
  /** Es socio, pero no del tipo que hace falta. */
  | "tipo"
  /** Le falta la certificación ecorregenerativa. */
  | "eco"
  /** Es socio empresa, pero no es del Club (para publicar descuentos). */
  | "club"
  | "bloqueado";

export type Permiso = { ok: true } | { ok: false; motivo: Motivo; para: SocioTipo[] };

/** ¿Puede hacerlo? Y si no, por qué y para quién es. */
export function permiso(p: PerfilPermisos, accion: Accion, ctx: Contexto = {}): Permiso {
  if (esAdmin(p)) return { ok: true };
  const para = tiposPermitidos(accion, ctx);
  if (para === null) {
    // Abierto a todos (también sin cuenta); una cuenta bloqueada no puede.
    return p?.blocked_at ? { ok: false, motivo: "bloqueado", para: [] } : { ok: true };
  }
  if (p?.blocked_at) return { ok: false, motivo: "bloqueado", para };
  const n = nivel(p);
  if (n === "visitante") {
    return { ok: false, motivo: p && p.member_status === "pendiente" ? "pendiente" : "hazteSocio", para };
  }
  if (!para.includes(n)) return { ok: false, motivo: "tipo", para };
  if ((accion === "convocatoria" || accion === "feria") && ctx.requisitos?.includes(REQUISITO_ECO) && !ctx.eco) {
    return { ok: false, motivo: "eco", para };
  }
  if (accion === "publicar_descuentos" && !ctx.miembroClub) return { ok: false, motivo: "club", para };
  return { ok: true };
}

export function puede(p: PerfilPermisos, accion: Accion, ctx: Contexto = {}): boolean {
  return permiso(p, accion, ctx).ok;
}

/** Clave de texto para «Para socios particulares y empresa», «Para todos los socios»… */
export function paraClave(para: SocioTipo[]): string {
  if (para.length === 3) return "todos";
  return [...para].sort((a, b) => TODOS_LOS_SOCIOS.indexOf(a) - TODOS_LOS_SOCIOS.indexOf(b)).join("_");
}

/** «Pagas la diferencia»: lo que cuesta subir de un tipo de socio a otro. */
export function diferenciaCuota(de: SocioTipo, a: SocioTipo, cuota: Record<SocioTipo, number>) {
  return Math.max(0, cuota[a] - cuota[de]);
}
