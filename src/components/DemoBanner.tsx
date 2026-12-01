import { getTranslations } from "next-intl/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** Aviso visible mientras la app funciona sin base de datos (solo datos de ejemplo). */
export async function DemoBanner() {
  if (isSupabaseConfigured) return null;
  const t = await getTranslations("common");
  return (
    <p className="bg-ocre px-4 py-1.5 text-center text-[13px] font-bold text-tinta">{t("demoMode")}</p>
  );
}
