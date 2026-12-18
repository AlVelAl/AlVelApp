import type { Fair, FairState } from "./types";

/**
 * Estado de una feria, igual que fair_state() en la base de datos: el puesto a mano por el
 * equipo o, si no, por sus fechas. Pasada cuando ya se ha celebrado; abierta mientras dura el
 * plazo de solicitud; si no, próximamente.
 */
export function fairState(f: Pick<Fair, "state_override" | "starts_on" | "ends_on" | "apply_from" | "apply_until">, now = new Date().toISOString().slice(0, 10)): FairState {
  if (f.state_override) return f.state_override;
  const end = f.ends_on ?? f.starts_on;
  if (end && end < now) return "pasada";
  if (f.apply_until && now <= f.apply_until && (!f.apply_from || now >= f.apply_from)) return "abierta";
  return "proximamente";
}
