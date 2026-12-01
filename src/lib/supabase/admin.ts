import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

/**
 * Cliente con la clave SECRETA de servicio. Solo se usa en el servidor y para
 * dos cosas: buscar el correo del anunciante al enviar un contacto (sin que
 * nadie lo vea) y los avisos automáticos de caducidad.
 * La clave va en Vercel como SUPABASE_SERVICE_ROLE_KEY, nunca en el código.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
