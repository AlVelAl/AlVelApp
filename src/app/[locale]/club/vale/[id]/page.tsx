import { notFound } from "next/navigation";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Vale } from "@/components/club/Vale";
import { Candado } from "@/components/Candado";
import { Carne } from "@/components/socios/Carne";
import { getMunicipalities } from "@/lib/data";
import { getVoucher, getViewer } from "@/lib/data-club";
import { municipalityName } from "@/lib/format";
import { permiso } from "@/lib/permisos";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const v = await getVoucher(Number((await params).id));
  return v ? { title: `${v.title} · ${v.company.name}` } : {};
}

/** Un vale del Club: el descuento entero, cómo se canjea y «Usar descuento» (enseña el carné con QR). */
export default async function ValePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const v = await getVoucher(Number(id));
  if (!v) notFound();
  const [t, lang, viewer, municipalities] = await Promise.all([getTranslations("club"), getLocale(), getViewer(), getMunicipalities()]);
  const muni = municipalityName(municipalities, v.company.municipality_id);
  const usar = permiso(viewer.perfil, "usar_descuento");
  const fecha = (d: string) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${d}T12:00:00`));
  const companyHref = `/club/${v.company.slug ?? v.company.id}`;
  return (
    <>
      <SectionHeader bubble="club" title={v.company.name} subtitle={muni || undefined} />
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-5">
        <Link href="/club" className="flex items-center gap-2 font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("back")}
        </Link>
        <Vale v={v} muni={muni} link={false} />
        <section className="pixel-box flex flex-col gap-2 bg-papel p-4 text-[16px]">
          <p><b>{t("vale.kind")}</b> {t(`kinds.${v.kind}`)}{v.value && v.value !== t(`kinds.${v.kind}`) ? ` · ${v.value}` : ""}</p>
          {v.conditions ? <p className="whitespace-pre-line"><b>{t("vale.conditions")}</b> {v.conditions}</p> : null}
          <p>
            <b>{t("vale.validity")}</b>{" "}
            {v.valid_from && v.valid_until
              ? t("vale.fromTo", { from: fecha(v.valid_from), to: fecha(v.valid_until) })
              : v.valid_until
                ? t("until", { date: fecha(v.valid_until) })
                : v.valid_from
                  ? t("vale.from", { date: fecha(v.valid_from) })
                  : t("noEnd")}
          </p>
          <p><b>{t("vale.redeem")}</b> {v.redeem || t("form.redeemDefault")}</p>
          <Link href={companyHref} className="pt-1 font-bold text-oliva underline underline-offset-4">{t("vale.seeCompany", { name: v.company.name })}</Link>
        </section>
        {usar.ok && viewer.user?.profile ? (
          <details className="group flex flex-col gap-3">
            <summary className="pixel-box cursor-pointer list-none border-transparent bg-oliva p-4 text-center font-pixel text-[18px] text-crema group-open:mb-3">{t("vale.use")}</summary>
            <div className="flex flex-col gap-3">
              <p className="text-center text-[15px]">{t("vale.useHelp")}</p>
              <Carne profile={viewer.user.profile} />
            </div>
          </details>
        ) : !usar.ok ? (
          <Candado motivo={usar.motivo} para={usar.para} accion={t("vale.use")} grande />
        ) : null}
        {v.example ? <p className="text-center text-[13px] text-gris">{t("exampleNote")}</p> : null}
      </main>
    </>
  );
}
