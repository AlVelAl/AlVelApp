import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { ProfileForm } from "@/components/miespacio/ProfileForm";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Notice } from "@/components/ui/Notice";
import { primaryBtn, secondaryBtn } from "@/components/ui/fields";
import { getListingsByAuthor, getMunicipalities, getSessionUser, getSettings } from "@/lib/data";
import { deleteMyListing } from "@/lib/actions/profile";
import { renewListing, setPaused } from "@/lib/actions/board";
import { signOut } from "@/lib/actions/auth";
import { formatDate } from "@/lib/format";
import { getMachines, getMyCompanyRequest, getMyRequests } from "@/lib/data-fase3";
import { MyRequests } from "@/components/fase3/MyRequests";
import { AvatarForm } from "@/components/mapa/AvatarForm";
import { withdrawCompanyRequest } from "@/lib/actions/fase3";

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
  const [t, ts, user, settings] = await Promise.all([
    getTranslations("miespacio"),
    getTranslations("sections"),
    getSessionUser(),
    getSettings(),
  ]);
  const lang = await getLocale();

  if (!user || !user.profile) {
    return (
      <>
        <SectionHeader bubble="miespacio" title={ts("miespacio.long")} subtitle={t("guestSubtitle")} />
        <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-6">
          <Notice title={t("guestTitle")}>{t("guestText")}</Notice>
          <Link href="/registro" className={`${primaryBtn} flex items-center justify-center`}>{t("createAccount")}</Link>
          <Link href="/entrar" className={`${secondaryBtn} flex items-center justify-center`}>{t("signIn")}</Link>
          <a href={settings.member_portal_url} target="_blank" rel="noopener noreferrer" className="pt-2 text-center text-[15px] font-bold text-oliva underline">
            {t("memberPortal")}
          </a>
        </main>
      </>
    );
  }

  const p = user.profile;
  const [municipalities, listings, requests, machines, company] = await Promise.all([
    getMunicipalities(),
    getListingsByAuthor(user.id),
    getMyRequests(user.id),
    getMachines(),
    getMyCompanyRequest(user.id),
  ]);
  const tf = await getTranslations("empresas");
  const isStaff = p.role === "equipo" || p.role === "admin";

  return (
    <>
      <SectionHeader bubble="miespacio" title={t("hello", { name: p.public_name })} subtitle={t(`kind.${p.kind}`)} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-6">
        <div className="flex flex-wrap gap-2 text-[14px]">
          <span className="rounded-lg border-[1.5px] border-linea bg-papel px-2 py-1 font-bold">{t(`member.${p.member_status}`)}</span>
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
          <Card title={t("memberArea.title")}>
            <p className="text-[16px] text-gris">{t("memberArea.text")}</p>
            <a href={settings.member_portal_url} target="_blank" rel="noopener noreferrer" className={`${secondaryBtn} flex items-center justify-center`}>
              {t("memberPortal")}
            </a>
          </Card>
        ) : (
          <Card title={t("join.title")}>
            <p className="text-[16px]">{t(p.member_status === "pendiente" ? "join.pending" : "join.text")}</p>
            {p.member_status !== "pendiente" ? (
              <a href={settings.join_url} target="_blank" rel="noopener noreferrer" className={`${primaryBtn} flex items-center justify-center`}>
                {t("join.button")}
              </a>
            ) : null}
            <a href={settings.member_portal_url} target="_blank" rel="noopener noreferrer" className="text-[15px] font-bold text-oliva underline">
              {t("memberPortal")}
            </a>
          </Card>
        )}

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
          <Link href="/tablon/publicar" className={`${secondaryBtn} flex items-center justify-center`}>{t("publish")}</Link>
        </Card>

        <div id="solicitudes" className="scroll-mt-4">
          <Card title={t("myRequests")}>
            <MyRequests requests={requests} machines={machines} />
          </Card>
        </div>

        {company || p.kind === "entidad" ? (
          <Card title={tf("mine.title")}>
            {company ? (
              <>
                <p className="text-[16px]">
                  <b>{company.name}</b> · {tf(`mine.status.${company.status}`)}
                </p>
                {company.status === "rechazada" && company.review_note ? (
                  <p className="rounded-lg bg-tierra-suave p-2 text-[15px]">{tf("mine.note", { note: company.review_note })}</p>
                ) : null}
                {company.status === "publicada" ? (
                  <Link href={`/productos/${company.id}`} className={`${secondaryBtn} flex items-center justify-center`}>{tf("mine.view")}</Link>
                ) : null}
                {company.status === "pendiente" ? (
                  <form action={withdrawCompanyRequest}>
                    <input type="hidden" name="id" value={company.id} />
                    <button className="text-[14px] font-bold text-tierra underline underline-offset-4">{tf("mine.withdraw")}</button>
                  </form>
                ) : null}
                {company.status === "rechazada" ? (
                  <Link href="/productos/solicitar" className={`${secondaryBtn} flex items-center justify-center`}>{tf("mine.requestAgain")}</Link>
                ) : null}
                {company.status === "publicada" ? <p className="text-[14px] text-gris">{tf("mine.editHelp")}</p> : null}
              </>
            ) : (
              <>
                <p className="text-[16px]">{tf("mine.invite")}</p>
                <Link href="/productos/solicitar" className={`${secondaryBtn} flex items-center justify-center`}>{tf("mine.request")}</Link>
              </>
            )}
          </Card>
        ) : null}

        <Card title={t("profile.title")}>
          <p className="text-[14px] text-gris">{t("profile.help")}</p>
          <ProfileForm profile={p} municipalities={municipalities} />
          <p className="text-[14px] text-gris">{t("profile.email", { email: user.email ?? "" })}</p>
        </Card>

        <Card title={t("avatarTitle")}>
          <AvatarForm
            avatar={(p as { avatar?: string | null }).avatar ?? null}
            showOnMap={Boolean((p as { show_on_map?: boolean }).show_on_map)}
            hasMunicipality={Boolean(p.municipality_id)}
          />
        </Card>

        <Link href="/mi-espacio/ajustes" className="pixel-box flex items-center justify-between bg-papel px-4 py-3">
          <span className="flex flex-col">
            <span className="font-pixel text-[16px]">{t("settings.title")}</span>
            <span className="text-[14px] text-gris">{t("settings.text")}</span>
          </span>
          <PixelIcon name="gear" px={3} color="#3E5C2F" />
        </Link>

        <form action={signOut}>
          <button className={secondaryBtn}>{t("signOut")}</button>
        </form>
      </main>
    </>
  );
}
