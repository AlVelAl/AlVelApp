import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { Notice } from "@/components/ui/Notice";
import { MarkRead } from "@/components/avisos/MarkRead";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { getNotifications, getSessionUser } from "@/lib/data";
import { deleteNotification } from "@/lib/actions/settings";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatDate, timeAgo } from "@/lib/format";
import type { AppNotification } from "@/lib/types";
import { fase3NotificationText } from "@/lib/notification-text";

const ICON: Record<AppNotification["kind"], "star" | "heart" | "pin" | "phone" | "check" | "bell" | "mail"> = {
  solicitud: "mail",
  convocatoria: "bell",
  club: "star",
  empresa: "star",
  anuncio: "pin",
  alvelal: "heart",
  caducidad: "star",
  contacto: "phone",
  socio: "check",
};

export default async function AvisosPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("avisos");

  if (!isSupabaseConfigured) {
    return (
      <>
        <SectionHeader title={t("title")} />
        <main className="mx-auto max-w-3xl px-4 pt-6">
          <Notice title={t("demoTitle")}>{t("demoText")}</Notice>
        </main>
      </>
    );
  }
  const user = await getSessionUser();
  if (!user) redirect({ href: "/entrar?next=/avisos", locale });
  const [items, lang] = await Promise.all([getNotifications(), getLocale()]);
  const unread = items.filter((n) => !n.read_at).length;

  const text = (n: AppNotification) => {
    const d = n.data ?? {};
    switch (n.kind) {
      case "anuncio":
        return { title: t(`kinds.anuncio.${d.type === "busco" ? "busco" : "ofrezco"}`, { title: d.title ?? "" }), body: d.municipality ?? null };
      case "contacto":
        return { title: t("kinds.contacto.title", { title: d.title ?? "" }), body: t("kinds.contacto.body") };
      case "caducidad":
        return {
          title: t("kinds.caducidad.title", { title: d.title ?? "" }),
          body: d.expires_at ? t("kinds.caducidad.body", { date: formatDate(d.expires_at, lang) }) : null,
        };
      case "socio":
        return { title: t("kinds.socio.title"), body: t("kinds.socio.body") };
      case "solicitud":
      case "convocatoria":
      case "empresa":
        return fase3NotificationText(n, (k, v) => t(`kinds.${k}` as "kinds.socio.title", v as never), lang)!;
      default:
        return { title: n.title ?? "", body: n.body };
    }
  };

  return (
    <>
      <SectionHeader title={t("title")} subtitle={unread ? t("unread", { count: unread }) : t("allRead")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-6">
        <MarkRead unread={unread} />
        <Link href="/mi-espacio/ajustes" className="flex items-center gap-2 self-end text-[15px] font-bold text-oliva underline underline-offset-4">
          <PixelIcon name="gear" px={2} color="#3E5C2F" />
          {t("customize")}
        </Link>
        {!items.length ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border-[1.5px] border-dashed border-linea bg-papel px-5 py-8 text-center text-[16px] text-gris">
            <PixelIcon name="bell" px={4} color="#6B6654" />
            <p>{t("empty")}</p>
            <Link href="/mi-espacio/ajustes" className="font-bold text-oliva underline underline-offset-4">{t("emptyCta")}</Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {items.map((n) => {
              const { title, body } = text(n);
              const content = (
                <>
                  <span className="font-bold leading-snug">{title}</span>
                  {body ? <span className="text-[14px] text-gris">{body}</span> : null}
                  <span className="text-[13px] text-gris">
                    {t(`labels.${n.kind}`)} · {timeAgo(n.created_at, lang)}
                  </span>
                </>
              );
              return (
                <li
                  key={n.id}
                  className={`pixel-box flex items-start gap-3 p-3 ${n.read_at ? "bg-papel" : "bg-ocre-suave"}`}
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-linea bg-crema">
                    <PixelIcon name={ICON[n.kind]} px={2} color="#3E5C2F" />
                  </span>
                  {n.url?.startsWith("/") ? (
                    <Link href={n.url} className="flex min-w-0 flex-1 flex-col gap-0.5">{content}</Link>
                  ) : n.url ? (
                    <a href={n.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 flex-col gap-0.5">{content}</a>
                  ) : (
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">{content}</div>
                  )}
                  {!n.read_at ? <span className="sr-only">{t("new")}</span> : null}
                  <form action={deleteNotification}>
                    <input type="hidden" name="id" value={n.id} />
                    <button aria-label={t("delete")} className="flex h-9 w-9 items-center justify-center">
                      <PixelIcon name="close" px={2} color="#6B6654" />
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
