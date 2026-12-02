import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { Notice } from "@/components/ui/Notice";
import { DeleteAccount } from "@/components/miespacio/DeleteAccount";
import { NotificationSettingsForm } from "@/components/ajustes/NotificationSettingsForm";
import { PasswordForm, PhoneDefaultForm } from "@/components/ajustes/SmallForms";
import { secondaryBtn } from "@/components/ui/fields";
import { getCategories, getSessionUser, getUserSettings } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";

function Card({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="pixel-box flex scroll-mt-4 flex-col gap-4 bg-papel p-4">
      <h2 className="font-pixel text-lg">{title}</h2>
      {children}
    </section>
  );
}

export default async function AjustesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("ajustes");

  if (!isSupabaseConfigured) {
    return (
      <>
        <SectionHeader bubble="miespacio" title={t("title")} />
        <main className="mx-auto max-w-3xl px-4 pt-6">
          <Notice title={t("demoTitle")}>{t("demoText")}</Notice>
        </main>
      </>
    );
  }
  const user = await getSessionUser();
  if (!user) redirect({ href: "/entrar?next=/mi-espacio/ajustes", locale });
  const [settings, categories, lang] = await Promise.all([getUserSettings(user!.id), getCategories(), getLocale()]);

  return (
    <>
      <SectionHeader bubble="miespacio" title={t("title")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-6">
        <Link href="/mi-espacio" className="text-[15px] font-bold text-oliva underline underline-offset-4">{t("back")}</Link>

        <Card title={t("language.title")}>
          <div className="grid grid-cols-2 gap-3">
            {(["es", "en"] as const).map((l) => (
              <Link
                key={l}
                href="/mi-espacio/ajustes"
                locale={l}
                aria-current={lang === l ? "true" : undefined}
                className={`pixel-box-sm flex h-12 items-center justify-center font-bold ${lang === l ? "bg-oliva text-crema" : "bg-papel"}`}
              >
                {t(`language.${l}`)}
              </Link>
            ))}
          </div>
        </Card>

        <Card id="notificaciones" title={t("notifications.title")}>
          <NotificationSettingsForm settings={settings} categories={categories} />
        </Card>

        <Card title={t("phone.title")}>
          <PhoneDefaultForm phone={settings.phone_default} />
        </Card>

        <Card title={t("password.title")}>
          <p className="text-[14px] text-gris">{t("password.help", { email: user!.email ?? "" })}</p>
          <PasswordForm />
        </Card>

        <Card title={t("data.title")}>
          {/* Descarga de archivo, no navegación: por eso es un <a> normal. */}
          <a href="/api/mis-datos" download className={`${secondaryBtn} flex items-center justify-center`}>{t("data.export")}</a>
          <DeleteAccount />
        </Card>
      </main>
    </>
  );
}
