import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Notice } from "@/components/ui/Notice";
import { Candado } from "@/components/Candado";
import { SolicitudClubForm } from "@/components/club/SolicitudClubForm";
import { getMunicipalities } from "@/lib/data";
import { getExclusions, getMyClubApplication, getViewer } from "@/lib/data-club";
import { permiso } from "@/lib/permisos";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "club" });
  return { title: t("joinButton") };
}

/** Un socio empresa verificado pide que su negocio entre en el Club AlVelAl. */
export default async function SolicitarClubPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, viewer, municipalities, exclusions] = await Promise.all([
    getTranslations("club"),
    getViewer(),
    getMunicipalities(),
    getExclusions(),
  ]);
  const p = viewer.user?.profile ?? null;
  const ok = permiso(viewer.perfil, "solicitar_club");
  const existing = p && ok.ok ? await getMyClubApplication(viewer.user!.id) : null;
  return (
    <>
      <SectionHeader bubble="club" title={t("joinButton")} subtitle={t("apply.subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-5">
        <Link href="/club" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("back")}
        </Link>
        <p className="text-[16px]">{t("apply.intro")}</p>
        {viewer.miembroClub && viewer.company ? (
          <Notice title={viewer.company.name}>
            {t("apply.already")}{" "}
            <Link href="/mi-espacio#club" className="font-bold underline">{t("apply.manage")}</Link>
          </Notice>
        ) : !ok.ok ? (
          <Candado motivo={ok.motivo} para={ok.para} accion={t("joinButton")} grande />
        ) : existing && existing.status === "pendiente" ? (
          <Notice title={existing.trade_name}>
            {t("mine.appPending", { name: existing.trade_name })}{" "}
            <Link href="/mi-espacio#club" className="font-bold underline">{t("apply.manage")}</Link>
          </Notice>
        ) : (
          <SolicitudClubForm
            municipalities={municipalities}
            exclusions={exclusions}
            defaultName={p?.public_name ?? ""}
            defaultMunicipality={p?.municipality_id ?? null}
            defaultEmail={viewer.user?.email ?? ""}
          />
        )}
      </main>
    </>
  );
}
