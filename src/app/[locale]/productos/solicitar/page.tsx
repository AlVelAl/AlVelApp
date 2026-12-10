import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Notice } from "@/components/ui/Notice";
import { CompanyRequestForm } from "@/components/fase3/CompanyRequestForm";
import { getMunicipalities, getSessionUser } from "@/lib/data";
import { getMyCompanyRequest } from "@/lib/data-fase3";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "empresas" });
  return { title: t("joinButton") };
}

/** Pedir aparecer en el directorio de Empresas 4R. */
export default async function SolicitarEmpresaPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, user, municipalities] = await Promise.all([getTranslations("empresas"), getSessionUser(), getMunicipalities()]);
  const existing = user ? await getMyCompanyRequest(user.id) : null;
  return (
    <>
      <SectionHeader bubble="productos" title={t("joinButton")} subtitle={t("form.subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <Link href="/productos" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("detail.back")}
        </Link>
        <p className="text-[16px]">{t("form.intro")}</p>
        {!isSupabaseConfigured ? (
          <Notice title={t("form.demoTitle")}>{t("form.demoText")}</Notice>
        ) : !user?.profile ? (
          <div className="pixel-box flex flex-col gap-2 bg-papel p-4">
            <p className="text-[16px]">{t("form.guest")}</p>
            <Link href="/entrar?next=/productos/solicitar" className="self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">{t("form.signIn")}</Link>
          </div>
        ) : existing && existing.status !== "rechazada" ? (
          <Notice title={existing.name}>
            {t(`mine.status.${existing.status}`)}.{" "}
            <Link href={existing.status === "publicada" ? `/productos/${existing.id}` : "/mi-espacio"} className="font-bold underline">
              {t(existing.status === "publicada" ? "mine.view" : "form.seeStatus")}
            </Link>
          </Notice>
        ) : (
          <CompanyRequestForm
            municipalities={municipalities}
            defaultName={user.profile.kind === "entidad" ? user.profile.public_name : ""}
            defaultMunicipality={user.profile.municipality_id}
          />
        )}
      </main>
    </>
  );
}
