import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getAnnouncements } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { KIND_COLOR } from "@/components/avisos/AnnouncementCard";

/**
 * Tablón de avisos de AlVelAl en el inicio: un corcho con marco de madera en
 * pixel art y las notas clavadas en orden, las más nuevas arriba. Se desplaza hacia abajo.
 */
export async function HubBoard() {
  const [t, locale, news] = await Promise.all([getTranslations("alvelalNews"), getLocale(), getAnnouncements({ limit: 12 })]);
  return (
    <section aria-labelledby="hub-board" className="mx-auto flex w-full max-w-[440px] flex-col items-center sm:max-w-[560px]">
      <h2
        id="hub-board"
        className="relative z-10 -mb-2 rounded-md bg-[#74502F] px-4 py-1 font-pixel text-[19px] leading-tight text-crema shadow-[0_3px_0_#5E3F25,0_6px_12px_-4px_rgb(40_30_10/0.5)]"
      >
        {t("title")}
      </h2>
      <div className="tablon-marco w-full">
        <ol className="flex max-h-[340px] flex-col gap-3 overflow-y-auto px-1 py-2 lg:max-h-[380px]">
          {news.map((a, i) => (
            <li key={a.id} className="relative" style={{ transform: `rotate(${i % 2 ? 0.7 : -0.6}deg)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/chincheta.png" alt="" aria-hidden className="pixelated absolute -top-1.5 left-1/2 z-10 h-[10px] w-[10px] -translate-x-1/2" />
              <Link
                href={`/tablon/aviso/${a.id}`}
                className="block rounded-[3px] bg-[#FBF6E6] px-3 pb-2.5 pt-3 text-tinta shadow-[0_2px_0_rgb(90_60_20/0.25),0_4px_8px_-3px_rgb(60_40_10/0.4)]"
              >
                <span className="flex items-center gap-2 text-[12px]">
                  <span className="rounded px-1.5 font-bold text-crema" style={{ background: KIND_COLOR[a.kind] }}>
                    {t(`kinds.${a.kind}`)}
                  </span>
                  <span className="text-gris">{timeAgo(a.created_at, locale)}</span>
                </span>
                <span className="mt-1 block text-[15px] font-bold leading-snug">{a.title}</span>
              </Link>
            </li>
          ))}
          {!news.length ? <li className="rounded-[3px] bg-[#FBF6E6] p-3 text-center text-[14px] text-gris">{t("empty")}</li> : null}
        </ol>
      </div>
      <Link href="/tablon" className="mt-2 rounded-full bg-papel/90 px-3 py-1 text-[13px] font-bold text-oliva backdrop-blur-sm">
        {t("seeBoard")}
      </Link>
    </section>
  );
}
