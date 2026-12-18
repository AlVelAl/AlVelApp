import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { ProfileForm } from "@/components/miespacio/ProfileForm";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Notice } from "@/components/ui/Notice";
import { primaryBtn, secondaryBtn } from "@/components/ui/fields";
import { getListingsByAuthor, getMunicipalities, getSessionUser } from "@/lib/data";
import { deleteMyListing } from "@/lib/actions/profile";
import { renewListing, setPaused } from "@/lib/actions/board";
import { signOut } from "@/lib/actions/auth";
import { formatDate } from "@/lib/format";
import { getMachines, getMyRequests, photoUrl } from "@/lib/data-fase3";
import { MyRequests } from "@/components/fase3/MyRequests";
import { AvatarForm } from "@/components/mapa/AvatarForm";
import { redirect } from "@/i18n/navigation";
import { getAnnouncements } from "@/lib/data";
import { getCompanyVouchers, getFairs, getMyClubApplication, getMyDiscounts, getMyUpgrade, getViewer } from "@/lib/data-club";
import { Carne } from "@/components/socios/Carne";
import { MapaSitioForm } from "@/components/socios/MapaSitioForm";
import { DemoCuentas } from "@/components/socios/DemoCuentas";
import { ClubPerfilForm } from "@/components/club/ClubPerfilForm";
import { MisDescuentos } from "@/components/club/MisDescuentos";
import { withdrawClubApplication } from "@/lib/actions/club";
import { puede } from "@/lib/permisos";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SOCIO_CUOTA } from "@/lib/types";

const smallBtn = "flex h-10 items-center rounded-lg border-[1.5px] border-linea bg-papel px-3 text-[14px] font-bold";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pixel-box flex flex-col gap-4 bg-papel p-4">
      <h2 className="font-pixel text-lg">{title}</h2>
      {children}
    </section>
  );
}

export default async function MiEspacioPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, user] = await Promise.all([getTranslations("miespacio"), getSessionUser()]);
  const lang = await getLocale();

  // Mi espacio es solo para socios: quien no tiene cuenta va a Hazte socio.
  if (!user || !user.profile) redirect({ href: "/hazte-socio", locale });
  const demo = !isSupabaseConfigured;
  const p = user!.profile!;
  const uid = user!.id;
  const isStaff = p.role === "equipo" || p.role === "admin";
  const tsoc = await getTranslations("socios");

  // Pendiente de verificar: solo sus datos básicos y el aviso.
  if (p.member_status !== "verificado" && !isStaff) {
    return (
      <>
        <SectionHeader bubble="miespacio" title={t("hello", { name: p.public_name })} subtitle={tsoc(`tipos.${p.socio_tipo}`)} />
        <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 pt-6">
          <Notice title={tsoc("pendingTitle")} tone="warn">
            {t("pendingText", { tipo: tsoc(`tipos.${p.socio_tipo}`), cuota: SOCIO_CUOTA[p.socio_tipo] })}
          </Notice>
          <Card title={t("basics")}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[16px]">
              <dt className="text-gris">{t("basicsName")}</dt>
              <dd className="font-bold">{p.public_name}</dd>
              <dt className="text-gris">{t("basicsType")}</dt>
              <dd className="font-bold">{tsoc(`tipos.${p.socio_tipo}`)} · {SOCIO_CUOTA[p.socio_tipo]} €</dd>
              <dt className="text-gris">{t("basicsEmail")}</dt>
              <dd className="font-bold break-all">{user!.email}</dd>
            </dl>
          </Card>
          {demo ? <DemoCuentas next="/mi-espacio" /> : null}
          <form action={signOut}>
            <button className={secondaryBtn}>{t("signOut")}</button>
          </form>
        </main>
      </>
    );
  }

  const [municipalities, listings, requests, machines, viewer, upgrade, fairs, calls] = await Promise.all([
    getMunicipalities(),
    getListingsByAuthor(uid),
    getMyRequests(uid),
    getMachines(),
    getViewer(),
    getMyUpgrade(uid),
    getFairs({ all: true }),
    getAnnouncements({ kind: "convocatoria", limit: 100 }),
  ]);
  const company = viewer.company;
  const titles: Record<string, string> = Object.fromEntries([
    ...fairs.map((f) => [`f${f.id}`, f.name]),
    ...calls.map((a) => [`a${a.id}`, a.title]),
  ]);
  const tc = await getTranslations("club.mine");
  const esEmpresa = p.socio_tipo === "empresa";
  const application = esEmpresa && !viewer.miembroClub ? await getMyClubApplication(uid) : null;
  let discounts = company && viewer.miembroClub ? await getMyDiscounts(company.id) : [];
  if (demo && company && viewer.miembroClub && !discounts.length) discounts = await getCompanyVouchers(company);
  const canPublish = puede(viewer.perfil, "publicar_anuncio");

  return (
    <>
      <SectionHeader bubble="miespacio" title={t("hello", { name: p.public_name })} subtitle={tsoc(`tipos.${p.socio_tipo}`)} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-6">
        <div className="flex flex-wrap gap-2 text-[14px]">
          <span className="rounded-lg border-[1.5px] border-linea bg-papel px-2 py-1 font-bold">{t(`member.${p.member_status}`)}</span>
          {viewer.miembroClub ? <span className="rounded-lg border-[1.5px] border-linea bg-oliva-suave px-2 py-1 font-bold">{tc("badge")}</span> : null}
          {p.role !== "usuario" ? <span className="rounded-lg border-[1.5px] border-linea bg-ocre px-2 py-1 font-bold">{t(`role.${p.role}`)}</span> : null}
        </div>

        {p.blocked_at ? (
          <Notice title={t("blocked.title")} tone="warn">
            {t("blocked.text")}
            {p.blocked_reason ? <span className="mt-1 block">{t("blocked.reason", { reason: p.blocked_reason })}</span> : null}
          </Notice>
        ) : null}

        {isStaff ? (
          <Link href="/admin" className="pixel-box flex items-center justify-between bg-tinta px-4 py-3 font-bold text-[16px] text-crema">
            {t("adminPanel")}
            <PixelIcon name="door" px={3} color="#F7F2E8" highlight="#D9A441" />
          </Link>
        ) : null}

        {p.member_status === "verificado" ? (
          <Card title={t("carneTitle")}>
            <Carne profile={p} />
            <Link href="/club" className="text-center text-[15px] font-bold text-oliva underline underline-offset-4">{t("carneClub")}</Link>
          </Card>
        ) : null}

        <Card title={t("mapaTitle")}>
          {p.socio_tipo === "colaborador" ? (
            <AvatarForm
              avatar={p.avatar ?? null}
              showOnMap={Boolean(p.show_on_map)}
              hasMunicipality={Boolean(p.municipality_id)}
            />
          ) : (
            <MapaSitioForm tipo={p.socio_tipo} actual={p.mapa_sitio ?? null} />
          )}
        </Card>

        {p.member_status === "verificado" && p.socio_tipo !== "empresa" ? (
          <Link href="/hazte-socio#cambiar" className="pixel-box flex items-center justify-between gap-3 bg-papel px-4 py-3">
            <span className="flex flex-col">
              <span className="font-pixel text-[16px]">{upgrade ? t("upgradePending") : t("upgradeTitle")}</span>
              <span className="text-[14px] text-gris">{t("upgradeText")}</span>
            </span>
            <PixelIcon name="star" px={3} color="#B8681E" />
          </Link>
        ) : null}

        {esEmpresa ? (
          <div id="club" className="scroll-mt-4">
            <Card title={tc("title")}>
              {viewer.miembroClub && company ? (
                <>
                  <p className="text-[15px]">{tc("memberText")}</p>
                  <Link href={`/club/${company.id}`} className="text-[15px] font-bold text-oliva underline underline-offset-4">{tc("viewFicha")}</Link>
                  <details className="rounded-xl border-[1.5px] border-linea p-3">
                    <summary className="cursor-pointer font-bold">{tc("editProfile")}</summary>
                    <div className="pt-3">
                      <ClubPerfilForm
                        company={company}
                        photos={(company.photo_paths ?? []).map((path) => ({ path, url: photoUrl(path) }))}
                        municipalities={municipalities}
                        uid={uid}
                      />
                    </div>
                  </details>
                  <MisDescuentos discounts={discounts} />
                </>
              ) : application && application.status === "pendiente" ? (
                <>
                  <p className="text-[15px]">{tc("appPending", { name: application.trade_name })}</p>
                  <form action={withdrawClubApplication}>
                    <input type="hidden" name="id" value={application.id} />
                    <button className="text-[14px] font-bold text-tierra underline underline-offset-4">{tc("withdraw")}</button>
                  </form>
                </>
              ) : (
                <>
                  {application?.status === "rechazada" ? (
                    <p className="rounded-lg bg-tierra-suave p-2 text-[15px]">
                      {tc("appRejected")}
                      {application.review_note ? ` ${tc("note", { note: application.review_note })}` : ""}
                    </p>
                  ) : null}
                  <p className="text-[15px]">{tc("invite")}</p>
                  <Link href="/club/solicitar" className={`${primaryBtn} flex items-center justify-center`}>{tc("request")}</Link>
                </>
              )}
            </Card>
          </div>
        ) : null}

        <Card title={t("myListings")}>
          {listings.length ? (
            <ul className="flex flex-col gap-2">
              {listings.map((l) => {
                const expired = new Date(l.expires_at) <= new Date();
                const state = l.status === "oculto" ? "oculto" : l.status === "pausado" ? "pausado" : expired ? "caducado" : "activo";
                return (
                  <li key={l.id} className="flex flex-col gap-2 border-2 border-borde p-2">
                    <Link href={`/tablon/${l.id}`} className="min-w-0">
                      <span className="block truncate font-bold">{l.title}</span>
                      <span className="text-[13px] text-gris">
                        <span className={`mr-2 inline-block border-2 px-1 font-bold ${state === "activo" ? "border-oliva text-oliva" : "border-tierra text-tierra"}`}>
                          {t(`state.${state}`)}
                        </span>
                        {t(expired ? "expired" : "expires", { date: formatDate(l.expires_at, lang) })}
                      </span>
                    </Link>
                    {state === "oculto" ? <p className="text-[13px] text-tierra">{t("hiddenHelp")}</p> : null}
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/tablon/${l.id}/editar`} className={smallBtn}>{t("edit")}</Link>
                      <form action={renewListing} className="flex gap-1">
                        <input type="hidden" name="id" value={l.id} />
                        <label className="sr-only" htmlFor={`renew-${l.id}`}>{t("renewFor")}</label>
                        <select id={`renew-${l.id}`} name="days" defaultValue="60" className="h-10 rounded-lg border-[1.5px] border-linea bg-papel px-1 text-[14px]">
                          {[30, 60, 90].map((d) => <option key={d} value={d}>{t("days", { days: d })}</option>)}
                        </select>
                        <button className={smallBtn}>{t("renew")}</button>
                      </form>
                      {state === "activo" || state === "pausado" ? (
                        <form action={setPaused}>
                          <input type="hidden" name="id" value={l.id} />
                          <input type="hidden" name="paused" value={state === "pausado" ? "0" : "1"} />
                          <button className={smallBtn}>{t(state === "pausado" ? "resume" : "pause")}</button>
                        </form>
                      ) : null}
                      <form action={deleteMyListing}>
                        <input type="hidden" name="id" value={l.id} />
                        <button className="h-10 border-2 border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-gris">{t("noListings")}</p>
          )}
          {canPublish ? <Link href="/tablon/publicar" className={`${secondaryBtn} flex items-center justify-center`}>{t("publish")}</Link> : null}
        </Card>

        <div id="solicitudes" className="scroll-mt-4">
          <Card title={t("myRequests")}>
            <MyRequests requests={requests} machines={machines} titles={titles} />
          </Card>
        </div>

        <Card title={t("profile.title")}>
          <p className="text-[14px] text-gris">{t("profile.help")}</p>
          <ProfileForm profile={p} municipalities={municipalities} />
          <p className="text-[14px] text-gris">{t("profile.email", { email: user!.email ?? "" })}</p>
        </Card>

        <Link href="/mi-espacio/ajustes" className="pixel-box flex items-center justify-between bg-papel px-4 py-3">
          <span className="flex flex-col">
            <span className="font-pixel text-[16px]">{t("settings.title")}</span>
            <span className="text-[14px] text-gris">{t("settings.text")}</span>
          </span>
          <PixelIcon name="gear" px={3} color="#3E5C2F" />
        </Link>

        {demo ? <DemoCuentas next="/mi-espacio" /> : null}

        <form action={signOut}>
          <button className={secondaryBtn}>{t("signOut")}</button>
        </form>
      </main>
    </>
  );
}
