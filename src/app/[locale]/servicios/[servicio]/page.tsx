import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { AnnouncementCard } from "@/components/avisos/AnnouncementCard";
import { getAnnouncements, getSettings } from "@/lib/data";
import { SERVICES, type ServiceId } from "@/lib/services";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; servicio: string }>;
}) {
  const { locale, servicio } = await params;
  if (!SERVICES.some((s) => s.id === servicio)) return {};
  const t = await getTranslations({ locale, namespace: "servicios" });
  return { title: t(`${servicio as ServiceId}.title`) };
}

/** Ficha de un servicio de AlVelAl. Más adelante se podrá solicitar desde aquí. */
export default async function ServicioPage({
  params,
}: {
  params: Promise<{ locale: string; servicio: string }>;
}) {
  const { locale, servicio } = await params;
  setRequestLocale(locale);
  const s = SERVICES.find((x) => x.id === servicio);
  if (!s) notFound();
  const [t, ts, settings, calls] = await Promise.all([
    getTranslations("servicios"),
    getTranslations("sections"),
    getSettings(),
    s.id === "convocatorias"
      ? getAnnouncements({ kind: "convocatoria", limit: 20 })
      : Promise.resolve([]),
  ]);
  const points = t.raw(`${s.id}.points`) as string[];
  const contactHref = settings.contact_email
    ? `mailto:${settings.contact_email}`
    : settings.web_url;
  return (
    <>
      <SectionHeader
        bubble={s.id}
        title={t(`${s.id}.title`)}
        subtitle={ts("servicios.long")}
      />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        <Link
          href="/servicios"
          className="flex items-center gap-2 font-bold text-oliva"
        >
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("back")}
        </Link>
        <section className="pixel-box flex flex-col items-center gap-3 bg-papel px-5 py-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/art/burbuja-${s.id}.png`}
            alt=""
            width={114}
            height={114}
            className="pixelated"
          />
          {s.id === "certificacion" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/brand/certificacion-ecorregenerativa.png"
              alt={t("certificacion.logoAlt")}
              width={346}
              height={113}
              className="h-auto w-[min(80%,240px)]"
            />
          ) : null}
          {s.id === "ciar" ? (
            <p className="max-w-md font-bold italic text-oliva">{t("ciar.tagline")}</p>
          ) : null}
          <p className="max-w-md text-[17px] leading-relaxed">
            {t(`${s.id}.text`)}
          </p>
          <ul className="flex w-full max-w-md flex-col gap-2 text-left text-[16px]">
            {points.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="mt-1 shrink-0">
                  <PixelIcon name="check" px={2} color="#3E5C2F" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </section>

        {s.id === "convocatorias" ? (
          <section className="flex flex-col gap-3">
            <h2 className="font-pixel text-[20px]">
              {t("convocatorias.openTitle")}
            </h2>
            {calls.length ? (
              calls.map((a) => <AnnouncementCard key={a.id} a={a} />)
            ) : (
              <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel p-4 text-center text-gris">
                {t("convocatorias.none")}
              </p>
            )}
          </section>
        ) : null}

        {s.id === "ciar" ? (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              {(t.raw("ciar.pillars") as { title: string; text: string }[]).map((p) => (
                <div key={p.title} className="rounded-2xl border-[1.5px] border-linea bg-papel p-4 text-center">
                  <h2 className="font-pixel text-[19px] text-oliva">{p.title}</h2>
                  <p className="text-[15px]">{p.text}</p>
                </div>
              ))}
            </section>
            <section className="flex flex-col gap-2">
              <h2 className="font-pixel text-[20px]">{t("ciar.whatTitle")}</h2>
              <p className="text-[16px]">{t("ciar.whatText")}</p>
              <ul className="flex flex-col gap-2 text-[16px]">
                {(t.raw("ciar.what") as { title: string; text: string }[]).map((w) => (
                  <li key={w.title} className="flex gap-2">
                    <span className="mt-1 shrink-0">
                      <PixelIcon name="check" px={2} color="#3E5C2F" />
                    </span>
                    <span>
                      <b>{w.title}.</b> {w.text}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-linea bg-papel p-4">
              <h2 className="font-pixel text-[20px]">{t("ciar.labTitle")}</h2>
              <p className="text-[16px]">{t("ciar.labText")}</p>
              <p className="text-[14px] text-gris">{t("ciar.labFunding")}</p>
            </section>
          </>
        ) : null}

        {s.id === "ciar" ? (
          <section className="flex flex-col gap-2 rounded-2xl bg-ocre-suave p-4">
            <h2 className="font-pixel text-[19px]">{t("ciar.visitTitle")}</h2>
            <p className="text-[16px]">{t("ciar.visitText")}</p>
            <p className="flex items-center gap-2 text-[16px] font-bold">
              <PixelIcon name="pin" px={2} color="#3E5C2F" />
              {t("ciar.address")}
            </p>
            <a
              href={`mailto:${t("ciar.email")}`}
              className="self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema"
            >
              {t("ciar.write")} · {t("ciar.email")}
            </a>
          </section>
        ) : (
          <section className="flex flex-col gap-2 rounded-2xl bg-ocre-suave p-4">
            <h2 className="font-pixel text-[19px]">{t("howTitle")}</h2>
            <p className="text-[16px]">{t("howText")}</p>
            {contactHref ? (
              <a
                href={contactHref}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema"
              >
                {t("contact")}
              </a>
            ) : null}
          </section>
        )}
      </main>
    </>
  );
}
