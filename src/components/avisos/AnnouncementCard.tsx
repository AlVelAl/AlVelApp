import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Announcement } from "@/lib/types";
import { timeAgo } from "@/lib/format";

export const KIND_COLOR: Record<Announcement["kind"], string> = {
  aviso: "#3E5C2F",
  convocatoria: "#9A6A12",
  jornada: "#2F6E8E",
};

/** Aviso de AlVelAl en el tablón: se distingue de los anuncios de la gente. */
export async function AnnouncementCard({ a }: { a: Announcement }) {
  const [t, locale] = await Promise.all([getTranslations("alvelalNews"), getLocale()]);
  return (
    <Link
      href={`/tablon/aviso/${a.id}`}
      className="pixel-box relative flex flex-col gap-1.5 overflow-hidden bg-papel py-3 pl-5 pr-3 text-tinta"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: KIND_COLOR[a.kind] }} />
      <span className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="rounded-md px-1.5 py-0.5 font-bold text-crema" style={{ background: KIND_COLOR[a.kind] }}>
          {t(`kinds.${a.kind}`)}
        </span>
        <span className="font-bold text-oliva">AlVelAl</span>
        <span className="text-gris">· {timeAgo(a.created_at, locale)}</span>
      </span>
      <span className="text-[17px] font-bold leading-snug">{a.title}</span>
      {a.body ? <span className="line-clamp-2 text-[15px] text-gris">{a.body}</span> : null}
    </Link>
  );
}
