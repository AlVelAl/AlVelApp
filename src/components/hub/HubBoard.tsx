import { getLocale, getTranslations } from "next-intl/server";
import { getHomeFeatured } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { KIND_COLOR } from "@/components/avisos/AnnouncementCard";
import { TYPE_STYLE } from "@/components/tablon/style";
import { HubTicker, type TickerItem } from "./HubTicker";

/** Destacados del inicio: avisos de AlVelAl y anuncios que elige el equipo en el panel. */
export async function HubBoard() {
  const [t, tt, locale, list] = await Promise.all([
    getTranslations("alvelalNews"),
    getTranslations("tablon"),
    getLocale(),
    getHomeFeatured(),
  ]);
  const items: TickerItem[] = list.map((f) =>
    f.kind === "aviso"
      ? {
          key: `a${f.aviso.id}`,
          href: `/tablon/aviso/${f.aviso.id}`,
          title: f.aviso.title,
          kindLabel: t(`kinds.${f.aviso.kind}`),
          color: KIND_COLOR[f.aviso.kind],
          when: `AlVelAl · ${timeAgo(f.created_at, locale)}`,
        }
      : {
          key: `l${f.anuncio.id}`,
          href: `/tablon/${f.anuncio.id}`,
          title: f.anuncio.title,
          kindLabel: tt(`type.${f.anuncio.type}`),
          color: TYPE_STYLE[f.anuncio.type].solid,
          when: `${f.anuncio.author} · ${timeAgo(f.created_at, locale)}`,
        },
  );
  if (!items.length) return null;
  return <HubTicker items={items} title={t("featuredTitle")} seeAll={t("seeBoard")} goTo={t("goTo")} prev={t("prev")} next={t("next")} />;
}
