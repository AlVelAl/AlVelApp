import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { Notice } from "@/components/ui/Notice";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { countPendingReports, getSessionUser } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { countNewRequests } from "@/lib/data-fase3";

async function countPendingCompanies() {
  const sb = await createClient();
  if (!sb) return 0;
  const { count } = await sb.from("companies").select("id", { count: "exact", head: true }).eq("status", "pendiente");
  return count ?? 0;
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("admin");
  const user = await getSessionUser();
  const role = user?.profile?.role;
  const allowed = role === "equipo" || role === "admin";
  const [pending, newRequests, pendingCompanies] = allowed
    ? await Promise.all([countPendingReports(), countNewRequests(), countPendingCompanies()])
    : [0, 0, 0];
  return (
    <>
      <SectionHeader title={t("title")} subtitle={allowed ? t(`roleNote.${role}`) : undefined} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        {!isSupabaseConfigured ? (
          <Notice title={t("demoTitle")}>{t("demoText")}</Notice>
        ) : !allowed ? (
          <Notice title={t("forbiddenTitle")} tone="warn">
            {t("forbiddenText")}{" "}
            <Link href="/mi-espacio" className="font-bold underline">{t("backToMySpace")}</Link>
          </Notice>
        ) : (
          <>
            <AdminTabs isAdmin={role === "admin"} pendingReports={pending} newRequests={newRequests} pendingCompanies={pendingCompanies} />
            {children}
          </>
        )}
      </main>
    </>
  );
}
