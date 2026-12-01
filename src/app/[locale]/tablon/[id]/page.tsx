import { notFound } from "next/navigation";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Badges } from "@/components/tablon/Badges";
import { CATEGORY_STYLE, DEFAULT_STYLE, TYPE_STYLE } from "@/components/tablon/style";
import { getCategories, getListing, getMunicipalities, getSessionUser } from "@/lib/data";
import { categoryName, formatDate, municipalityName, subcategoryName, timeAgo } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const l = await getListing((await params).id);
  return { title: l?.title };
}

export default async function ListingPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const [l, t, ts, categories, municipalities, user] = await Promise.all([
    getListing(id),
    getTranslations("tablon"),
    getTranslations("sections"),
    getCategories(),
    getMunicipalities(),
    getSessionUser(),
  ]);
  if (!l) notFound();
  const lang = await getLocale();
  const cs = CATEGORY_STYLE[l.category_id] ?? DEFAULT_STYLE;
  const ty = TYPE_STYLE[l.type];
  const sub = subcategoryName(categories, l.subcategory_id, lang);
  const muni = municipalityName(municipalities, l.municipality_id);
  const waText = encodeURIComponent(t("detail.whatsappText", { title: l.title }));

  return (
    <>
      <SectionHeader title={ts("tablon.long")} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-4">
        <Link href="/tablon" className="flex h-11 items-center gap-2 self-start text-[15px] font-bold text-oliva">
          <PixelIcon name="back" px={2} color="#3E5C2F" />
          {t("detail.back")}
        </Link>

        <article className="pixel-box flex flex-col bg-papel">
          {l.photos.length ? (
            <div className="flex snap-x snap-mandatory overflow-x-auto border-b-[3px] border-tinta">
              {l.photos.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p} src={p} alt={t("detail.photoAlt", { n: i + 1 })} className="aspect-[4/3] w-full shrink-0 snap-center object-cover" />
              ))}
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center border-b-[3px] border-tinta" style={{ background: cs.bg }}>
              <PixelIcon name={cs.icon} px={9} color={cs.ink} />
            </div>
          )}

          <div className="flex flex-col gap-4 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="border-2 px-2 text-[13px] font-bold uppercase leading-6" style={{ borderColor: ty.ink, background: ty.bg, color: ty.ink }}>
                {t(`type.${l.type}`)}
              </span>
              <span className="text-[14px] text-gris">
                {categoryName(categories, l.category_id, lang)}{sub ? ` › ${sub}` : ""}
              </span>
            </div>
            <h2 className="font-pixel text-2xl leading-tight">{l.title}</h2>
            <p className="flex items-center gap-2 text-[15px] text-gris">
              <PixelIcon name="pin" px={2} color="#6B6654" />
              {muni} · {timeAgo(l.created_at, lang)}
            </p>

            {l.price_text || l.quantity_text ? (
              <dl className="grid grid-cols-2 gap-3">
                {l.price_text ? (
                  <div className="border-2 border-borde p-3">
                    <dt className="text-[13px] text-gris">{t("detail.price")}</dt>
                    <dd className="text-[17px] font-bold text-oliva">{l.price_text}</dd>
                  </div>
                ) : null}
                {l.quantity_text ? (
                  <div className="border-2 border-borde p-3">
                    <dt className="text-[13px] text-gris">{t("detail.quantity")}</dt>
                    <dd className="text-[17px] font-bold">{l.quantity_text}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            <p className="whitespace-pre-line text-[16px] leading-relaxed">{l.description}</p>

            {l.practices.length ? (
              <ul className="flex flex-wrap gap-2" aria-label={t("detail.practices")}>
                {l.practices.map((p) => (
                  <li key={p} className="flex items-center gap-1.5 border-2 border-oliva bg-oliva-suave px-2 py-1 text-[14px] font-bold text-oliva">
                    <PixelIcon name="check" px={2} color="#3E5C2F" />
                    {t(`practices.${p}`)}
                  </li>
                ))}
              </ul>
            ) : null}

            <p className="text-[13px] text-gris">{t("detail.expires", { date: formatDate(l.expires_at, lang) })}</p>
          </div>
        </article>

        {l.author ? (
          <section className="pixel-box flex items-center gap-3 bg-papel p-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-oliva font-pixel text-lg text-crema">
              {l.author.public_name.slice(0, 1).toUpperCase()}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-bold">{l.author.public_name}</span>
              <span className="text-[13px] text-gris">{t(`detail.kind.${l.author.kind}`)}</span>
              <Badges badges={l.badges} />
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <button
            type="button"
            disabled
            className="pixel-box h-14 bg-borde font-pixel text-[15px] text-gris"
            aria-describedby="contact-note"
          >
            {t("detail.contactEmail")}
          </button>
          <p id="contact-note" className="text-center text-[13px] text-gris">{t("detail.contactSoon")}</p>
          {l.whatsapp ? (
            user ? (
              <a
                href={`https://wa.me/34${l.whatsapp.replace(/\D/g, "")}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="pixel-box flex h-14 items-center justify-center gap-2 bg-oliva font-pixel text-[15px] text-crema"
              >
                <PixelIcon name="phone" px={2} color="#F7F2E8" />
                {t("detail.whatsapp")}
              </a>
            ) : (
              <Link
                href={`/entrar?next=/tablon/${l.id}`}
                className="pixel-box flex h-14 items-center justify-center gap-2 bg-papel text-center font-pixel text-[14px] text-tinta"
              >
                {t("detail.loginToContact")}
              </Link>
            )
          ) : null}
        </section>
      </main>
    </>
  );
}
