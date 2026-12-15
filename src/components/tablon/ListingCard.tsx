import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Category, Listing, Municipality } from "@/lib/types";
import { municipalityName, subcategoryName, categoryName, timeAgo } from "@/lib/format";
import { PixelIcon } from "../pixel/PixelIcon";
import { CATEGORY_STYLE, DEFAULT_STYLE, TYPE_STYLE } from "./style";
import { Badges } from "./Badges";

export async function ListingCard({
  listing: l,
  categories,
  municipalities,
  featured = false,
}: {
  listing: Listing;
  categories: Category[];
  municipalities: Municipality[];
  /** Empresa homologada o certificada, dentro de su categoría. */
  featured?: boolean;
}) {
  const locale = await getLocale();
  const t = await getTranslations("tablon");
  const cs = CATEGORY_STYLE[l.category_id] ?? DEFAULT_STYLE;
  const ts = TYPE_STYLE[l.type];
  const sub = subcategoryName(categories, l.subcategory_id, locale) || categoryName(categories, l.category_id, locale);
  return (
    <Link
      href={`/tablon/${l.id}`}
      className={`pixel-box relative flex gap-3 p-2.5 ${featured ? "bg-ocre-suave outline outline-[3px] outline-offset-[-7px] outline-ocre" : "bg-papel"} text-tinta transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[0_5px_0_0_rgb(122_86_52/0.28)] active:translate-x-[2px] active:translate-y-[2px]`}
    >
      <div
        className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border-[1.5px] border-linea"
        style={{ background: cs.bg }}
      >
        {l.photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.photos[0]} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <PixelIcon name={cs.icon} px={4} color={cs.ink} />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className="border-2 px-1.5 text-[12px] font-bold uppercase leading-5 tracking-wide"
            style={{ borderColor: ts.ink, background: ts.bg, color: ts.ink }}
          >
            {t(`type.${l.type}`)}
          </span>
          {featured ? (
            <span className="rounded-lg border-[1.5px] border-linea bg-ocre px-1.5 text-[12px] font-bold uppercase leading-5 tracking-wide">
              {t("featured")}
            </span>
          ) : null}
          <span className="truncate text-[13px] text-gris">
            {sub} · {municipalityName(municipalities, l.municipality_id)}
          </span>
        </div>
        <h3 className="text-[16px] font-bold leading-snug">{l.title}</h3>
        <p className="line-clamp-1 text-[14px] text-gris">{l.description}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
          <Badges badges={l.badges} />
          <span className="ml-auto text-[13px] text-gris">
            {l.price_text ? <strong className="mr-2 text-[15px] text-oliva">{l.price_text}</strong> : null}
            {timeAgo(l.created_at, locale)}
          </span>
        </div>
      </div>
    </Link>
  );
}
