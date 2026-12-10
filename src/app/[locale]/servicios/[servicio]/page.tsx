import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { AnnouncementCard } from "@/components/avisos/AnnouncementCard";
import { getAnnouncements, getMunicipalities, getSessionUser, getSettings, getUserSettings } from "@/lib/data";
import { getMachines, getMyCallReminders } from "@/lib/data-fase3";
import { SERVICES, type ServiceId } from "@/lib/services";
import { REQUESTABLE_SERVICES, type Announcement, type RequestableService } from "@/lib/types";
import { RequestForm } from "@/components/fase3/RequestForm";
import { CallCard, daysLeft } from "@/components/fase3/CallCard";
import { setNotifyCalls } from "@/lib/actions/fase3";
import { municipalityName } from "@/lib/format";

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

/** Las abiertas primero (las que cierran antes, arriba); las cerradas al final. */
function sortCalls(list: Announcement[]) {
  const key = (a: Announcement) => {
    if (!a.closes_at) return [1, 0];
    const left = daysLeft(a.closes_at);
    return left < 0 ? [2, -left] : [0, left];
  };
  return [...list].sort((a, b) => {
    const [ga, va] = key(a);
    const [gb, vb] = key(b);
    return ga - gb || va - vb;
  });
}

/** Ficha de un servicio de AlVelAl: qué es y cómo pedirlo desde la app. */
export default async function ServicioPage({
  params,
}: {
  params: Promise<{ locale: string; servicio: string }>;
}) {
  const { locale, servicio } = await params;
  setRequestLocale(locale);
  const s = SERVICES.find((x) => x.id === servicio);
  if (!s) notFound();
  const [t, ts, tr, settings, calls, user, machines, municipalities] = await Promise.all([
    getTranslations("servicios"),
    getTranslations("sections"),
    getTranslations("solicitudes"),
    getSettings(),
    s.id === "convocatorias"
      ? getAnnouncements({ kind: "convocatoria", limit: 30 })
      : Promise.resolve([]),
    getSessionUser(),
    s.id === "maquinaria" ? getMachines() : Promise.resolve([]),
    getMunicipalities(),
  ]);
  const requestable = (REQUESTABLE_SERVICES as string[]).includes(s.id);
  const [userSettings, following] = await Promise.all([
    user ? getUserSettings(user.id) : Promise.resolve(null),
    s.id === "convocatorias" ? getMyCallReminders(user?.id ?? null) : Promise.resolve([]),
  ]);
  const tc = await getTranslations("convocatorias");
  const requestBlock = requestable ? (
    <section id="solicitar" className="flex scroll-mt-4 flex-col gap-3">
      <h2 className="font-pixel text-[20px]">{tr(`title.${s.id as RequestableService}`)}</h2>
      <p className="text-[16px]">{tr(`intro.${s.id as RequestableService}`)}</p>
      {user?.profile ? (
        user.profile.blocked_at ? (
          <p className="rounded-xl bg-tierra-suave p-3 text-[15px]">{tr("blocked")}</p>
        ) : (
          <RequestForm
            service={s.id as RequestableService}
            machines={machines}
            municipalities={municipalities}
            defaultMunicipality={user.profile.municipality_id}
            defaultPhone={userSettings?.phone_default ?? null}
          />
        )
      ) : (
        <div className="pixel-box flex flex-col gap-2 bg-papel p-4">
          <p className="text-[16px]">{tr("guest")}</p>
          <Link href={`/entrar?next=/servicios/${s.id}`} className="self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">
            {tr("signIn")}
          </Link>
        </div>
      )}
    </section>
  ) : null;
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
            <div className="flex flex-col gap-2 rounded-2xl bg-ocre-suave p-4">
              <p className="font-bold">{tc("newTitle")}</p>
              <p className="text-[15px]">{tc("newText")}</p>
              {user ? (
                <form action={setNotifyCalls}>
                  <input type="hidden" name="on" value={userSettings?.notify_calls ? "0" : "1"} />
                  <button
                    aria-pressed={Boolean(userSettings?.notify_calls)}
                    className={`flex h-11 items-center gap-2 rounded-xl border-[1.5px] px-4 font-bold ${userSettings?.notify_calls ? "border-oliva bg-oliva text-crema" : "border-linea bg-papel"}`}
                  >
                    <PixelIcon name="bell" px={2} color={userSettings?.notify_calls ? "#F7F2E8" : "#3E5C2F"} />
                    {userSettings?.notify_calls ? tc("newOn") : tc("newOff")}
                  </button>
                </form>
              ) : (
                <Link href="/entrar?next=/servicios/convocatorias" className="self-start font-bold text-oliva underline underline-offset-4">
                  {tc("remindGuest")}
                </Link>
              )}
            </div>
            <h2 className="font-pixel text-[20px]">
              {t("convocatorias.openTitle")}
            </h2>
            {calls.length ? (
              sortCalls(calls).map((a) =>
                a.closes_at || a.audience ? (
                  <CallCard key={a.id} a={a} following={following.includes(a.id)} loggedIn={Boolean(user)} />
                ) : (
                  <AnnouncementCard key={a.id} a={a} />
                ),
              )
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

        {s.id === "maquinaria" ? (
          <section className="flex flex-col gap-3">
            <h2 className="font-pixel text-[20px]">{tr("machines.title")}</h2>
            {machines.length ? (
              <ul className="grid gap-2 sm:grid-cols-2">
                {machines.map((m) => (
                  <li key={m.id} className="flex flex-col gap-1 rounded-2xl border-[1.5px] border-linea bg-papel p-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{m.name}</span>
                      <span className={`rounded-md border-[1.5px] px-1.5 text-[12px] font-bold ${m.available ? "border-oliva text-oliva" : "border-tierra text-tierra"}`}>
                        {m.available ? tr("machines.available") : tr("machines.busy")}
                      </span>
                    </span>
                    {m.description ? <span className="text-[15px] text-gris">{m.description}</span> : null}
                    {m.municipality_id ? (
                      <span className="flex items-center gap-1 text-[14px]">
                        <PixelIcon name="pin" px={1.5} color="#3E5C2F" />
                        {municipalityName(municipalities, m.municipality_id)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel p-4 text-center text-gris">{tr("machines.none")}</p>
            )}
            <p className="text-[14px] text-gris">{tr("machines.calendarSoon")}</p>
          </section>
        ) : null}

        {requestBlock}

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
            <h2 className="font-pixel text-[19px]">{t(requestable ? "otherWayTitle" : "howTitle")}</h2>
            <p className="text-[16px]">{t(requestable ? "otherWayText" : s.id === "convocatorias" ? "callsHowText" : "howText")}</p>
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
