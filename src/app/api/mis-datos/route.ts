import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// RGPD: descarga de todos los datos de la persona en un archivo JSON.
export async function GET() {
  const sb = await createClient();
  if (!sb) return NextResponse.json({ error: "demo" }, { status: 400 });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [profile, privateData, listings, settings, notifications, reports] = await Promise.all([
    sb.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    sb.from("profiles_private").select("*").eq("id", user.id).maybeSingle(),
    sb.from("listings").select("*").eq("author_id", user.id),
    sb.from("user_settings").select("*").eq("profile_id", user.id).maybeSingle(),
    sb.from("notifications").select("*").eq("profile_id", user.id),
    sb.from("reports").select("*").eq("reporter_id", user.id),
  ]);
  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email, created_at: user.created_at },
    profile: profile.data,
    private: privateData.data,
    listings: listings.data ?? [],
    settings: settings.data,
    notifications: notifications.data ?? [],
    reports_made: reports.data ?? [],
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="alvelapp-mis-datos.json"`,
    },
  });
}
