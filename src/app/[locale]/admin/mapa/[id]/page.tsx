import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { PointForm } from "@/components/mapa/MapAdminForms";
import type { MapPoint } from "@/lib/types";

/** Crear o editar un punto del mapa. */
export default async function AdminMapPoint({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const [t, sb] = await Promise.all([getTranslations("panelMapa"), createClient()]);
  if (!sb) return null;
  let p: MapPoint | null = null;
  if (id !== "nuevo") {
    const { data } = await sb.from("map_points").select("*").eq("id", Number(id)).maybeSingle();
    if (!data) notFound();
    p = data as MapPoint;
  }
  return (
    <section className="flex flex-col gap-4">
      <Link href="/admin/mapa" className="font-bold text-oliva">← {t("back")}</Link>
      <h2 className="font-pixel text-xl">{p ? t("editTitle") : t("new")}</h2>
      <PointForm p={p} />
    </section>
  );
}
