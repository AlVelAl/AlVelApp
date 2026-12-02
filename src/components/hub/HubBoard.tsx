import { getLocale, getTranslations } from "next-intl/server";
import { getAnnouncements } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { KIND_COLOR } from "@/components/avisos/AnnouncementCard";
import { HubTicker, type TickerItem } from "./HubTicker";

/**
 * «Últimas noticias» de AlVelAl: las 5 más nuevas, en bucle. Se usa en el inicio y en
 * La asociación. Al pulsar una noticia se abre el histórico de noticias.
 */
export async function HubBoard({ id }: { id?: string }) {
  const [t, locale, news] = await Promise.all([getTranslations("alvelalNews"), getLocale(), getAnnouncements({ limit: 5 })]);
  const items: TickerItem[] = news.map((a) => ({
    key: `a${a.id}`,
    href: "/noticias",
    title: a.title,
    kindLabel: t(`kinds.${a.kind}`),
    color: KIND_COLOR[a.kind],
    when: `AlVelAl · ${timeAgo(a.created_at, locale)}`,
  }));
  if (!items.length) return null;
  return <HubTicker id={id} items={items} title={t("featuredTitle")} seeAll={t("seeBoard")} goTo={t("goTo")} prev={t("prev")} next={t("next")} />;
}
