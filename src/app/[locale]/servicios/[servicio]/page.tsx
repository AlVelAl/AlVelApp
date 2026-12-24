import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { AnnouncementCard } from "@/components/avisos/AnnouncementCard";
import { getAnnouncements, getMunicipalities, getSessionUser, getSettings, getUserSettings } from "@/lib/data";
import { getMachineBusy, getMachines, getMyCallReminders } from "@/lib/data-fase3";
import { MachineBooking } from "@/components/fase3/MachineBooking";
import { SERVICES, type ServiceId } from "@/lib/services";
import { ADVICE_ART, ADVICE_TOPICS, REQUESTABLE_SERVICES, type AdviceTopic, type Announcement, type RequestableService } from "@/lib/types";
import { RequestForm } from "@/components/fase3/RequestForm";
import { CallCard, daysLeft } from "@/components/fase3/CallCard";
import { setNotifyCalls } from "@/lib/actions/fase3";
import { Candado } from "@/components/Candado";
import { FairCard } from "@/components/fase3/FairCard";
import { getFairs, getMyApplications, getViewer } from "@/lib/data-club";
import { fairState } from "@/lib/fair-state";
import { permiso } from "@/lib/permisos";
import { FAIR_STATES, type FairState } from "@/lib/types";
import { burbuja } from "@/lib/arte";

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
  searchParams,
}: {
  params: Promise<{ locale: string; servicio: string }>;
  searchParams: Promise<{ tema?: string; tab?: string }>;
}) {
  const { locale, servicio } = await params;
  const { tema, tab } = await searchParams;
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
  const [userSettings, following, busy] = await Promise.all([
    user ? getUserSettings(user.id) : Promise.resolve(null),
    s.id === "convocatorias" ? getMyCallReminders(user?.id ?? null) : Promise.resolve([]),
    s.id === "maquinaria" ? getMachineBusy() : Promise.resolve([]),
  ]);
  const tc = await getTranslations("convocatorias");
  const tfe = await getTranslations("ferias");
  const conLista = s.id === "convocatorias" || s.id === "ferias";
  const [viewer, myApps, fairs] = await Promise.all([
    getViewer(),
    conLista ? getMyApplications(user?.id) : Promise.resolve([]),
    s.id === "ferias" ? getFairs() : Promise.resolve([]),
  ]);
  const fairTab: FairState = (FAIR_STATES as readonly string[]).includes(tab ?? "") ? (tab as FairState) : "abierta";
  // Maquinaria y asesoramiento: solo para los socios que toca (candado para el resto).
  const perm = s.id === "maquinaria" || s.id === "asesoramiento" ? permiso(viewer.perfil, s.id) : ({ ok: true } as const);
  const lock = perm.ok ? null : <Candado motivo={perm.motivo} para={perm.para} accion={tr(`title.${s.id as RequestableService}`)} grande />;
  // Certificación y CIAR: también sin cuenta.
  const guestOk = s.id === "certificacion" || s.id === "ciar";
  const requestBlock = requestable ? (
    <section id="solicitar" className="flex scroll-mt-4 flex-col gap-3 border-t-[1.5px] border-linea pt-5">
      <h2 className="font-pixel text-[21px]">{tr(`title.${s.id as RequestableService}`)}</h2>
      <p className="text-[16px]">{tr(`intro.${s.id as RequestableService}`)}</p>
      {s.id === "maquinaria" ? (
        <>
          {user?.profile?.blocked_at ? <p className="rounded-xl bg-tierra-suave p-3 text-[15px]">{tr("blocked")}</p> : null}
          <MachineBooking
            machines={machines}
            busy={busy}
            loggedIn={Boolean(user?.profile)}
            blocked={Boolean(user?.profile?.blocked_at)}
            lock={lock}
            municipalities={municipalities}
            defaultMunicipality={user?.profile?.municipality_id ?? null}
            defaultPhone={userSettings?.phone_default ?? null}
          />
        </>
      ) : lock ? (
        lock
      ) : user?.profile ? (
        user.profile.blocked_at ? (
          <p className="rounded-xl bg-tierra-suave p-3 text-[15px]">{tr("blocked")}</p>
        ) : (
          <RequestForm
            service={s.id as RequestableService}
            machines={machines}
            municipalities={municipalities}
            defaultMunicipality={user.profile.municipality_id}
            defaultPhone={userSettings?.phone_default ?? null}
            defaultTopic={(ADVICE_TOPICS as readonly string[]).includes(tema ?? "") ? (tema as AdviceTopic) : undefined}
          />
        )
      ) : guestOk ? (
        <RequestForm service={s.id as RequestableService} municipalities={municipalities} defaultMunicipality={null} defaultPhone={null} guest />
      ) : null}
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
        {/* Presentación del servicio, integrada en la página (sin recuadro) */}
        <section className="flex flex-col gap-4">
          {s.id === "ciar" ? (
            <p className="font-pixel text-[20px] leading-snug text-oliva">{t("ciar.tagline")}</p>
          ) : null}
          {s.id === "certificacion" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/brand/certificacion-ecorregenerativa.png"
              alt={t("certificacion.logoAlt")}
              width={346}
              height={113}
              className="h-auto w-[min(70%,220px)]"
            />
          ) : null}
          <p className="text-[19px] leading-relaxed">{t(`${s.id}.text`)}</p>
          {s.id !== "asesoramiento" ? (
            <ul className="grid gap-x-6 gap-y-2.5 text-[16px] sm:grid-cols-2">
              {points.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <span className="mt-1 shrink-0">
                    <PixelIcon name="check" px={2} color="#3E5C2F" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {s.id === "asesoramiento" ? (
          <section className="flex flex-col gap-4">
            <h2 className="font-pixel text-[21px]">{t("asesoramiento.topicsTitle")}</h2>
            {/* Cada tipo de asesoramiento en su propio recuadro (lo pidió Miguel el 15-12) */}
            <div className="grid gap-4 sm:grid-cols-2">
              {ADVICE_TOPICS.map((k) => (
                <article key={k} className="pixel-box flex flex-col gap-2 bg-papel p-4">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={burbuja(ADVICE_ART[k])} alt="" width={76} height={76} className="pixelated shrink-0" />
                    <h3 className="font-pixel text-[20px] leading-tight text-oliva">{t(`asesoramiento.topics.${k}.title`)}</h3>
                  </div>
                  <p className="text-[16px] leading-relaxed">{t(`asesoramiento.topics.${k}.text`)}</p>
                  <ul className="flex flex-col gap-1.5 text-[15px]">
                    {(t.raw(`asesoramiento.topics.${k}.points`) as string[]).map((p) => (
                      <li key={p} className="flex gap-2">
                        <span className="mt-1 shrink-0"><PixelIcon name="check" px={1.5} color="#3E5C2F" /></span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/servicios/asesoramiento?tema=${k}#solicitar`}
                    className="pixel-box-sm mt-auto self-start border-oliva bg-[#E3EAD6] px-3.5 py-2 font-bold text-oliva transition-[background-color,color,box-shadow] duration-150 hover:bg-[#3E5C2F] hover:text-crema hover:shadow-[0_2px_0_0_rgb(122_86_52/0.28),0_0_0_3px_rgb(217_164_65/0.5)] focus-visible:bg-[#3E5C2F] focus-visible:text-crema"
                  >
                    {t("asesoramiento.askThis")}
                  </Link>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {s.id === "convocatorias" ? (
          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 border-l-[4px] border-[#9A6A12] pl-3">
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
                  <CallCard
                    key={a.id}
                    a={a}
                    following={following.includes(a.id)}
                    loggedIn={Boolean(user)}
                    viewer={viewer}
                    existing={myApps.find((r) => r.announcement_id === a.id)}
                  />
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

        {s.id === "ferias" ? (
          <section className="flex flex-col gap-3">
            <nav aria-label={tfe("tabsLabel")} className="grid grid-cols-3 gap-2">
              {FAIR_STATES.map((st) => (
                <Link
                  key={st}
                  href={`/servicios/ferias?tab=${st}`}
                  scroll={false}
                  aria-current={fairTab === st ? "page" : undefined}
                  className={`pixel-tab flex h-11 items-center justify-center px-2 text-center text-[15px] font-bold ${fairTab === st ? "pixel-tab-on" : ""}`}
                >
                  {tfe(`tabs.${st}`)} ({fairs.filter((f) => fairState(f) === st).length})
                </Link>
              ))}
            </nav>
            {fairs.filter((f) => fairState(f) === fairTab).length ? (
              fairs
                .filter((f) => fairState(f) === fairTab)
                .map((f) => <FairCard key={f.id} f={f} viewer={viewer} existing={myApps.find((r) => r.fair_id === f.id)} />)
            ) : (
              <p className="rounded-xl border-[1.5px] border-dashed border-linea bg-papel p-4 text-center text-gris">{tfe(`none.${fairTab}`)}</p>
            )}
          </section>
        ) : null}

        {s.id === "ciar" ? (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              {(t.raw("ciar.pillars") as { title: string; text: string }[]).map((p) => (
                <div key={p.title} className="flex flex-col gap-1 border-t-[3px] border-oliva pt-2">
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
            <section className="flex flex-col gap-2">
              <h2 className="font-pixel text-[20px]">{t("ciar.labTitle")}</h2>
              <p className="text-[16px]">{t("ciar.labText")}</p>
              <p className="text-[14px] text-gris">{t("ciar.labFunding")}</p>
            </section>
          </>
        ) : null}

        {requestBlock}

        {s.id === "ciar" ? (
          <section className="flex flex-col gap-2 border-t-[1.5px] border-linea pt-5">
            <h2 className="font-pixel text-[20px]">{t("ciar.visitTitle")}</h2>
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
        ) : s.id === "ferias" ? null : (
          <section className="flex flex-col gap-2 border-t-[1.5px] border-linea pt-5">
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
