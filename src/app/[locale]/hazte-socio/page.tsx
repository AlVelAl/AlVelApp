import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { Cuotas } from "@/components/socios/Cuotas";
import { CambiarTipo } from "@/components/socios/CambiarTipo";
import { DemoCuentas } from "@/components/socios/DemoCuentas";
import { getMunicipalities, getSessionUser } from "@/lib/data";
import { getMyUpgrade } from "@/lib/data-club";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SOCIO_TIPOS, type SocioTipo } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "socios" });
  return { title: t("title") };
}

/**
 * Hazte socio: las tres cuotas comparadas y el alta de socio (la única forma de tener
 * cuenta). Si ya eres socio, aquí pides pasar a un tipo más alto.
 */
export default async function HazteSocioPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tipo?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const [t, user, municipalities] = await Promise.all([getTranslations("socios"), getSessionUser(), getMunicipalities()]);
  const p = user?.profile ?? null;
  const tipoPedido = (SOCIO_TIPOS as readonly string[]).includes(sp.tipo ?? "") ? (sp.tipo as SocioTipo) : undefined;
  const upgrade = p && p.member_status === "verificado" ? await getMyUpgrade(user!.id) : null;

  return (
    <>
      <SectionHeader bubble="miespacio" title={t("title")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 pt-6">
        <p className="max-w-2xl text-[17px] leading-snug">{t("intro")}</p>
        <Cuotas elegido={p?.socio_tipo ?? tipoPedido} enlace={!p} />
        <p className="text-[15px] text-gris">{t("visitorNote")}</p>

        {!p ? (
          <section id="alta" className="mx-auto flex w-full max-w-md scroll-mt-4 flex-col gap-4">
            <h2 className="font-pixel text-[22px]">{t("signUpTitle")}</h2>
            {isSupabaseConfigured ? (
              <SignUpForm municipalities={municipalities} tipoInicial={tipoPedido} />
            ) : (
              <DemoCuentas next="/mi-espacio" />
            )}
          </section>
        ) : p.member_status !== "verificado" ? (
          <section className="pixel-box mx-auto flex w-full max-w-md flex-col gap-2 bg-ocre-suave p-4">
            <h2 className="font-pixel text-[20px]">{t("pendingTitle")}</h2>
            <p className="text-[15px]">{t("pendingText", { tipo: t(`tipos.${p.socio_tipo}`) })}</p>
            <Link href="/mi-espacio" className="font-bold text-oliva underline underline-offset-4">{t("goMiEspacio")}</Link>
          </section>
        ) : (
          <section id="cambiar" className="pixel-box mx-auto flex w-full max-w-xl scroll-mt-4 flex-col gap-3 bg-papel p-4">
            <h2 className="font-pixel text-[20px]">{t("upgrade.title")}</h2>
            <p className="text-[15px]">{t("upgrade.current", { tipo: t(`tipos.${p.socio_tipo}`) })}</p>
            <CambiarTipo actual={p.socio_tipo} pendiente={upgrade} />
          </section>
        )}
        {!isSupabaseConfigured && p ? (
          <div className="mx-auto w-full max-w-md">
            <DemoCuentas next="/hazte-socio" />
          </div>
        ) : null}
      </main>
    </>
  );
}
