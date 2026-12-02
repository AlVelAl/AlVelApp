import { getTranslations, setRequestLocale } from "next-intl/server";
import { SectionHeader } from "@/components/SectionHeader";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { Notice } from "@/components/ui/Notice";
import { getMunicipalities } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function SignUpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, municipalities] = await Promise.all([getTranslations("auth"), getMunicipalities()]);
  return (
    <>
      <SectionHeader bubble="miespacio" title={t("signUpTitle")} subtitle={t("signUpSubtitle")} />
      <main className="mx-auto max-w-md px-4 pt-6">
        {isSupabaseConfigured ? (
          <SignUpForm municipalities={municipalities} />
        ) : (
          <Notice title={t("demoTitle")}>{t("demoText")}</Notice>
        )}
      </main>
    </>
  );
}
