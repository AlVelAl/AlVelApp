import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Aquí aterrizan los enlaces de los correos (enlace mágico, confirmar cuenta).
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/mi-espacio";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/mi-espacio";
  const sb = await createClient();
  if (code && sb) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/entrar?error=link", url.origin));
}
