import Image from "next/image";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon, type LineIconName } from "@/components/pixel/PixelIcon";
import { getSettings } from "@/lib/data";
import { HubBoard } from "@/components/hub/HubBoard";
import type { Locale } from "@/i18n/routing";
import { getMunicipalities } from "@/lib/data";
import { getProjects } from "@/lib/data-fase3";
import { ProjectCard } from "@/components/fase3/ProjectCard";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "sections" });
  return { title: t("alvelal.long") };
}

const RETORNOS = ["natural", "economico", "social", "inspiracion"] as const;
const RETORNO_COLOR = { natural: "#4F833B", economico: "#B8681E", social: "#B24E2B", inspiracion: "#3D6E93" };

/** La asociación: qué es AlVelAl, los 4 Retornos, web, redes y contacto. */
export default async function AsociacionPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, ts, th, tp, settings, lang, projects, municipalities] = await Promise.all([
    getTranslations("asociacion"),
    getTranslations("sections"),
    getTranslations("hub"),
    getTranslations("proyectos"),
    getSettings(),
    getLocale() as Promise<Locale>,
    getProjects(),
    getMunicipalities(),
  ]);
  const contact: { href: string; icon: LineIconName; label: string }[] = [
    settings.web_url && { href: settings.web_url, icon: "globe" as const, label: t("links.web") },
    settings.contact_email && { href: `mailto:${settings.contact_email}`, icon: "mail" as const, label: settings.contact_email },
    settings.contact_phone && { href: `tel:${settings.contact_phone.replace(/\s/g, "")}`, icon: "phone" as const, label: settings.contact_phone },
    settings.instagram_url && { href: settings.instagram_url, icon: "camera" as const, label: "Instagram" },
    settings.facebook_url && { href: settings.facebook_url, icon: "facebook" as const, label: "Facebook" },
    settings.youtube_url && { href: settings.youtube_url, icon: "play" as const, label: "YouTube" },
  ].filter(Boolean) as { href: string; icon: LineIconName; label: string }[];

  return (
    <>
      <SectionHeader bubble="alvelal" title={ts("alvelal.long")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        <section className="flex flex-col items-center gap-2 rounded-2xl bg-oliva px-5 py-6 text-center text-crema">
          <Image src="/brand/alvelal-blanco.webp" alt="AlVelAl" width={900} height={349} className="h-auto w-[min(70%,260px)]" />
          <p className="font-pixel text-[20px] leading-tight">{th("motto")}</p>
          {settings.home_text[lang] ? <p className="max-w-md text-[16px] opacity-90">{settings.home_text[lang]}</p> : null}
        </section>

        {/* Últimas noticias, en el mismo marco que en el inicio */}
        <div className="pt-2">
          <HubBoard id="asociacion-noticias" />
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="font-pixel text-[22px]">{t("whoTitle")}</h2>
          <p className="text-[17px] leading-relaxed">{t("who")}</p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-pixel text-[22px]">{t("returnsTitle")}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {RETORNOS.map((r) => (
              <li key={r}>
                <Link href={`/alvelal/proyectos?retorno=${r}`} className="pixel-box flex h-full flex-col gap-1 bg-papel p-4">
                  <span className="font-pixel text-[19px]" style={{ color: RETORNO_COLOR[r] }}>{t(`returns.${r}.title`)}</span>
                  <span className="text-[15px] text-gris">{t(`returns.${r}.text`)}</span>
                  <span className="pt-1 text-[14px] font-bold text-oliva">{tp("byRetorno", { count: projects.filter((p) => p.retornos.includes(r)).length })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-pixel text-[22px]">{tp("title")}</h2>
            <Link href="/alvelal/proyectos" className="font-bold text-oliva underline underline-offset-4">{tp("seeAll", { count: projects.length })}</Link>
          </div>
          {projects.length ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {projects.slice(0, 4).map((p) => (
                <li key={p.id}>
                  <ProjectCard p={p} municipalities={municipalities} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gris">{tp("none")}</p>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-pixel text-[22px]">{t("contactTitle")}</h2>
          <ul className="flex flex-col gap-2">
            {contact.map((c) => (
              <li key={c.href}>
                <a
                  href={c.href}
                  target={c.href.startsWith("http") ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className="pixel-box-sm flex items-center gap-3 bg-papel px-4 py-3 font-bold"
                >
                  <PixelIcon name={c.icon} px={2.5} color="#3E5C2F" />
                  {c.label}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link href="/servicios" className="pixel-box flex items-center gap-3 bg-papel p-3 font-bold">
            <PixelIcon name="servicios" px={2} />
            {t("links.services")}
          </Link>
          <Link href="/colabora" className="pixel-box flex items-center gap-3 bg-papel p-3 font-bold">
            <PixelIcon name="colabora" px={2} />
            {t("links.colabora")}
          </Link>
          <a href={settings.member_portal_url} target="_blank" rel="noopener noreferrer" className="pixel-box flex items-center gap-3 bg-papel p-3 font-bold">
            <PixelIcon name="user" px={2.5} color="#3E5C2F" />
            {t("links.members")}
          </a>
        </section>
      </main>
    </>
  );
}
