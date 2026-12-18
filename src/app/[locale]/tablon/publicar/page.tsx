import { getTranslations, setRequestLocale } from "next-intl/server";
import { puede } from "@/lib/permisos";
import { redirect } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PublishForm } from "@/components/tablon/PublishForm";
import { Notice } from "@/components/ui/Notice";
import { getCategories, getMunicipalities, getSessionUser, getUserSettings } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function PublishPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tablon.publish");

  if (!isSupabaseConfigured) {
    return (
      <>
        <SectionHeader bubble="tablon" title={t("heading")} />
        <main className="mx-auto max-w-3xl px-4 pt-6">
          <Notice title={t("demoTitle")}>{t("demoText")}</Notice>
        </main>
      </>
    );
  }

  const user = await getSessionUser();
  // Publicar es solo para socios verificados (la base de datos también lo comprueba).
  if (!user) redirect({ href: "/hazte-socio", locale });
  if (!puede(user!.profile ?? null, "publicar_anuncio")) redirect({ href: "/tablon", locale });
  const [categories, municipalities, settings] = await Promise.all([getCategories(), getMunicipalities(), getUserSettings(user!.id)]);

  return (
    <>
      <SectionHeader bubble="tablon" title={t("heading")} subtitle={t("subtitle")} />
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <PublishForm
          categories={categories}
          municipalities={municipalities}
          defaultMunicipality={user!.profile?.municipality_id ?? null}
          userId={user!.id}
          defaultPhone={settings.phone_default}
        />
      </main>
    </>
  );
}
