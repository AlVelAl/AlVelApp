import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PixelIcon, type ArtIconName, type LineIconName } from "@/components/pixel/PixelIcon";
import { KIND_COLOR } from "@/components/avisos/AnnouncementCard";
import { getAnnouncements, getSettings } from "@/lib/data";
import type { Locale } from "@/i18n/routing";
import type { AnnouncementKind } from "@/lib/types";

const RETORNOS = ["natural", "economico", "social", "inspiracion"] as const;
const RETORNO_COLOR = { natural: "#4F833B", economico: "#B8681E", social: "#B24E2B", inspiracion: "#3D6E93" };
const KIND_ICON: Record<AnnouncementKind, ArtIconName> = { aviso: "alvelal", convocatoria: "convocatorias", jornada: "asesoramiento" };

/**
 * Apartado de la asociación en el inicio (al bajar o al pulsar la burbuja del centro):
 * quiénes somos, los 4 retornos, las últimas noticias, la web de AlVelAl y el contacto.
 * Los proyectos siguen en /alvelal/proyectos, pero no salen aquí.
 */
export async function AsociacionSection() {
  const [t, tn, th, settings, lang, news] = await Promise.all([
    getTranslations("asociacion"),
    getTranslations("alvelalNews"),
    getTranslations("hub"),
    getSettings(),
    getLocale() as Promise<Locale>,
    getAnnouncements({ limit: 4 }),
  ]);
  const fecha = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" });
  const contact: { href: string; icon: LineIconName; label: string }[] = [
    settings.contact_email && { href: `mailto:${settings.contact_email}`, icon: "mail" as const, label: settings.contact_email },
    settings.contact_phone && { href: `tel:${settings.contact_phone.replace(/\s/g, "")}`, icon: "phone" as const, label: settings.contact_phone },
    settings.instagram_url && { href: settings.instagram_url, icon: "camera" as const, label: "Instagram" },
    settings.facebook_url && { href: settings.facebook_url, icon: "facebook" as const, label: "Facebook" },
    settings.youtube_url && { href: settings.youtube_url, icon: "play" as const, label: "YouTube" },
  ].filter(Boolean) as { href: string; icon: LineIconName; label: string }[];

  return (
    <section id="asociacion" aria-labelledby="asociacion-titulo" className="scroll-mt-2 pt-10">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 rounded-t-3xl bg-papel px-4 pb-28 pt-6 shadow-[0_-6px_24px_rgb(25_55_100/0.25)]">
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-oliva px-5 py-6 text-center text-crema">
          <h2 id="asociacion-titulo" className="sr-only">AlVelAl</h2>
          <Image src="/brand/alvelal-blanco.webp" alt="AlVelAl" width={900} height={349} className="h-auto w-[min(70%,260px)]" />
          <p className="font-pixel text-[20px] leading-tight">{th("motto")}</p>
          {settings.home_text[lang] ? <p className="max-w-md text-[16px] opacity-90">{settings.home_text[lang]}</p> : null}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-pixel text-[22px]">{t("whoTitle")}</h3>
          <p className="text-[17px] leading-relaxed">{t("who")}</p>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="font-pixel text-[22px]">{t("returnsTitle")}</h3>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {RETORNOS.map((r) => (
              <li key={r} className="pixel-box flex h-full flex-col gap-1 bg-papel p-4">
                <span className="font-pixel text-[19px]" style={{ color: RETORNO_COLOR[r] }}>{t(`returns.${r}.title`)}</span>
                <span className="text-[15px] text-gris">{t(`returns.${r}.text`)}</span>
              </li>
            ))}
          </ul>
        </div>

        {news.length ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-pixel text-[22px]">{t("newsTitle")}</h3>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {news.map((a) => (
                <li key={a.id}>
                  <Link href={`/noticias/${a.id}`} className="pixel-box flex h-full flex-col overflow-hidden bg-papel text-tinta">
                    {a.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.image_url} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
                    ) : (
                      <span className="flex aspect-[3/1] w-full items-center justify-center" style={{ background: `${KIND_COLOR[a.kind]}22` }}>
                        <PixelIcon name={KIND_ICON[a.kind]} px={5} />
                      </span>
                    )}
                    <span className="flex flex-col gap-1 p-3">
                      <span className="flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="rounded-md px-1.5 py-0.5 font-bold text-crema" style={{ background: KIND_COLOR[a.kind] }}>
                          {tn(`kinds.${a.kind}`)}
                        </span>
                        <time dateTime={a.created_at} className="text-gris">{fecha.format(new Date(a.created_at))}</time>
                      </span>
                      <span className="text-[17px] font-bold leading-snug">{a.title}</span>
                      {a.body ? <span className="line-clamp-3 text-[15px] text-gris">{a.body}</span> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/noticias" className="pixel-box self-center border-transparent bg-oliva px-5 py-3 font-pixel text-[16px] text-crema transition hover:brightness-110">
              {t("allNews")}
            </Link>
          </div>
        ) : null}

        {settings.web_url ? (
          <a
            href={settings.web_url}
            target="_blank"
            rel="noopener noreferrer"
            className="pixel-box flex items-center gap-4 bg-[#3D6E93] p-5 text-crema transition hover:brightness-110"
          >
            <PixelIcon name="globe" px={4} color="#FBF5E8" />
            <span className="flex flex-col gap-1">
              <span className="font-pixel text-[24px] leading-tight">{t("discoverTitle")}</span>
              <span className="text-[15px] opacity-90">{t("discoverText")}</span>
            </span>
          </a>
        ) : null}

        {contact.length ? (
        <div className="flex flex-col gap-3">
          <h3 className="font-pixel text-[22px]">{t("contactTitle")}</h3>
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
        </div>
        ) : null}
      </div>
    </section>
  );
}
