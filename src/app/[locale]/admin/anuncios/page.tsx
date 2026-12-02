import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { setListingHomeFeatured, setListingStatus } from "@/lib/actions/admin";
import { timeAgo } from "@/lib/format";

export default async function AdminListings({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, sb, lang] = await Promise.all([getTranslations("admin.listings"), createClient(), getLocale()]);
  if (!sb) return null;
  const { data } = await sb
    .from("listings")
    .select("*, author:profiles!listings_author_id_fkey(public_name)")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as unknown as { id: string; title: string; status: string; home_featured?: boolean; created_at: string; expires_at: string; author: { public_name: string } | null }[];
  return (
    <section className="flex flex-col gap-3">
      <p className="text-[15px] text-gris">{t("help")}</p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border-[1.5px] border-linea bg-papel p-2">
            <Link href={`/tablon/${r.id}`} className="min-w-0 flex-1">
              <span className={`block truncate font-bold ${r.status === "oculto" ? "text-gris line-through" : ""}`}>{r.title}</span>
              <span className="text-[13px] text-gris">{r.author?.public_name} · {timeAgo(r.created_at, lang)}</span>
            </Link>
            {r.home_featured !== undefined ? (
              <form action={setListingHomeFeatured}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="featured" value={r.home_featured ? "0" : "1"} />
                <button
                  className={`h-10 rounded-lg border-[1.5px] px-3 text-[14px] font-bold ${r.home_featured ? "border-oliva bg-oliva text-crema" : "border-linea text-oliva"}`}
                  aria-pressed={r.home_featured}
                >
                  {r.home_featured ? t("featuredOn") : t("featuredOff")}
                </button>
              </form>
            ) : null}
            <form action={setListingStatus}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value={r.status === "oculto" ? "activo" : "oculto"} />
              <button className="h-10 rounded-lg border-[1.5px] border-linea px-3 text-[14px] font-bold">
                {r.status === "oculto" ? t("show") : t("hide")}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
