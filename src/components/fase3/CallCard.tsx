import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { toggleCallReminder } from "@/lib/actions/fase3";
import { formatDate } from "@/lib/format";
import type { Announcement, ServiceRequest } from "@/lib/types";
import type { Viewer } from "@/lib/data-club";
import { Requisitos } from "./Requisitos";
import { ApplyBlock } from "./ApplyBlock";
import { PixelIcon } from "../pixel/PixelIcon";

/** Días que faltan para el cierre (0 = cierra hoy, negativo = cerrada). */
export function daysLeft(closes: string, now = new Date()) {
  const end = new Date(`${closes}T23:59:59`);
  const today = new Date(now.toISOString().slice(0, 10) + "T23:59:59");
  return Math.round((end.getTime() - today.getTime()) / 864e5);
}

/** Convocatoria con fecha de cierre, a quién va dirigida, requisitos, botón «Avísame» y para solicitarla. */
export async function CallCard({
  a,
  following,
  loggedIn,
  viewer,
  existing,
}: {
  a: Announcement;
  following: boolean;
  loggedIn: boolean;
  viewer?: Viewer;
  existing?: ServiceRequest;
}) {
  const [t, locale] = await Promise.all([getTranslations("convocatorias"), getLocale()]);
  const left = a.closes_at ? daysLeft(a.closes_at) : null;
  const closed = left !== null && left < 0;
  const soon = left !== null && left >= 0 && left <= 7;
  return (
    <article className={`pixel-box flex flex-col gap-2 p-4 ${closed ? "bg-crema opacity-75" : "bg-papel"}`}>
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="rounded-md bg-[#9A6A12] px-1.5 py-0.5 font-bold text-crema">{t("label")}</span>
        {left !== null ? (
          <span className={`rounded-md border-[1.5px] px-1.5 py-0.5 font-bold ${closed ? "border-gris text-gris" : soon ? "border-tierra text-tierra" : "border-oliva text-oliva"}`}>
            {closed ? t("closed") : left === 0 ? t("closesToday") : t("daysLeft", { count: left })}
          </span>
        ) : (
          <span className="text-gris">{t("noDeadline")}</span>
        )}
      </div>
      <Link href={`/noticias/${a.id}`} className="text-[18px] font-bold leading-snug underline-offset-4 hover:underline">
        {a.title}
      </Link>
      {a.destinatarios ? <Requisitos destinatarios={a.destinatarios} requisitos={a.requisitos} /> : null}
      {a.body ? <p className="line-clamp-3 text-[15px] text-gris">{a.body}</p> : null}
      <dl className="flex flex-col gap-1 text-[15px]">
        {a.audience ? (
          <div className="flex gap-1.5">
            <dt className="font-bold">{t("audience")}</dt>
            <dd>{a.audience}</dd>
          </div>
        ) : null}
        {a.closes_at ? (
          <div className="flex gap-1.5">
            <dt className="font-bold">{t("closes")}</dt>
            <dd>{formatDate(`${a.closes_at}T12:00:00`, locale)}</dd>
          </div>
        ) : null}
      </dl>
      {!closed && a.closes_at ? (
        loggedIn ? (
          <form action={toggleCallReminder} className="flex flex-col gap-1">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="on" value={following ? "0" : "1"} />
            <button
              className={`flex h-11 items-center justify-center gap-2 self-start rounded-xl border-[1.5px] px-4 font-bold ${following ? "border-oliva bg-oliva text-crema" : "border-linea bg-crema text-tinta"}`}
              aria-pressed={following}
            >
              <PixelIcon name="bell" px={2} color={following ? "#F7F2E8" : "#3E5C2F"} />
              {following ? t("following") : t("remind")}
            </button>
            <span className="text-[13px] text-gris">{t(following ? "followingHelp" : "remindHelp")}</span>
          </form>
        ) : (
          <Link href="/entrar?next=/servicios/convocatorias" className="flex items-center gap-2 self-start text-[15px] font-bold text-oliva underline underline-offset-4">
            <PixelIcon name="bell" px={2} color="#3E5C2F" />
            {t("remindGuest")}
          </Link>
        )
      ) : null}
      {!closed && a.destinatarios && viewer ? (
        <ApplyBlock target="convocatoria" id={a.id} destinatarios={a.destinatarios} requisitos={a.requisitos} viewer={viewer} existing={existing} />
      ) : null}
    </article>
  );
}
