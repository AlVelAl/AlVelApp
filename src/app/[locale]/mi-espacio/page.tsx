import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { ProfileForm } from "@/components/miespacio/ProfileForm";
import { DeleteAccount } from "@/components/miespacio/DeleteAccount";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Notice } from "@/components/ui/Notice";
import { primaryBtn, secondaryBtn } from "@/components/ui/fields";
import { getListingsByAuthor, getMunicipalities, getSessionUser, getSettings } from "@/lib/data";
import { deleteMyListing } from "@/lib/actions/profile";
import { signOut } from "@/lib/actions/auth";
import { formatDate } from "@/lib/format";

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
        <SectionHeader title={ts("miespacio.long")} subtitle={t("guestSubtitle")} />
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
  const [municipalities, listings] = await Promise.all([getMunicipalities(), getListingsByAuthor(user.id)]);
  const isStaff = p.role === "equipo" || p.role === "admin";

  return (
    <>
      <SectionHeader title={t("hello", { name: p.public_name })} subtitle={t(`kind.${p.kind}`)} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-6">
        <div className="flex flex-wrap gap-2 text-[14px]">
          <span className="border-2 border-tinta bg-papel px-2 py-1 font-bold">{t(`member.${p.member_status}`)}</span>
          {p.role !== "usuario" ? <span className="border-2 border-tinta bg-ocre px-2 py-1 font-bold">{t(`role.${p.role}`)}</span> : null}
        </div>

        {isStaff ? (
          <Link href="/admin" className="pixel-box flex items-center justify-between bg-tinta px-4 py-3 font-pixel text-[16px] text-crema">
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
              {listings.map((l) => (
                <li key={l.id} className="flex items-center gap-3 border-2 border-borde p-2">
                  <Link href={`/tablon/${l.id}`} className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{l.title}</span>
                    <span className="text-[13px] text-gris">{t("expires", { date: formatDate(l.expires_at, lang) })}</span>
                  </Link>
                  <form action={deleteMyListing}>
                    <input type="hidden" name="id" value={l.id} />
                    <button className="h-10 border-2 border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gris">{t("noListings")}</p>
          )}
          <Link href="/tablon/publicar" className={`${secondaryBtn} flex items-center justify-center`}>{t("publish")}</Link>
        </Card>

        <Card title={t("profile.title")}>
          <p className="text-[14px] text-gris">{t("profile.help")}</p>
          <ProfileForm profile={p} municipalities={municipalities} />
          <p className="text-[14px] text-gris">{t("profile.email", { email: user.email ?? "" })}</p>
        </Card>

        <Card title={t("privacy.title")}>
          {/* Descarga de archivo, no navegación: por eso es un <a> normal. */}
          <a href="/api/mis-datos" download className={`${secondaryBtn} flex items-center justify-center`}>{t("privacy.export")}</a>
          <DeleteAccount />
        </Card>

        <form action={signOut}>
          <button className={secondaryBtn}>{t("signOut")}</button>
        </form>
      </main>
    </>
  );
}
