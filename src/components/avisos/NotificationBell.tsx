import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { countUnreadNotifications, getSessionUser } from "@/lib/data";
import { PixelIcon } from "../pixel/PixelIcon";

/** Campanita con el número de avisos sin leer. Solo aparece con la sesión iniciada. */
export async function NotificationBell({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const user = await getSessionUser();
  if (!user) return null;
  const [t, unread] = await Promise.all([getTranslations("avisos"), countUnreadNotifications()]);
  const color = tone === "dark" ? "#F7F2E8" : "#26261F";
  return (
    <Link
      href="/avisos"
      aria-label={unread ? t("bellUnread", { count: unread }) : t("bell")}
      className="relative flex h-11 w-11 items-center justify-center"
    >
      <PixelIcon name="bell" px={3} color={color} />
      {unread ? (
        <span className="absolute right-0.5 top-0.5 min-w-5 rounded-lg border-[1.5px] border-linea bg-ocre px-1 text-center font-pixel text-[11px] leading-4 text-tinta">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
