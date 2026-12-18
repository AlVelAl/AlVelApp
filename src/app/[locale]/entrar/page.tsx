import { getTranslations, setRequestLocale } from "next-intl/server";
import { SectionHeader } from "@/components/SectionHeader";
import { LoginForms } from "@/components/auth/LoginForms";
import { DemoCuentas } from "@/components/socios/DemoCuentas";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("auth");
  return (
    <>
      <SectionHeader bubble="miespacio" title={t("signInTitle")} subtitle={t("signInSubtitle")} />
      <main className="mx-auto max-w-md px-4 pt-6">
        {isSupabaseConfigured ? (
          <LoginForms next={sp.next ?? "/mi-espacio"} linkError={sp.error === "link"} />
        ) : (
          <DemoCuentas next={sp.next ?? "/mi-espacio"} />
        )}
      </main>
    </>
  );
}
