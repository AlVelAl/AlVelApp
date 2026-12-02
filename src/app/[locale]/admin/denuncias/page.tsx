import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { resolveReports } from "@/lib/actions/admin";
import type { ReportReason } from "@/lib/types";

type Row = {
  id: number;
  reason: ReportReason;
  comment: string | null;
  created_at: string;
  listing: {
    id: string; title: string; status: string; hidden_reason: string | null;
    author: { id: string; public_name: string; blocked_at: string | null } | null;
  } | null;
  reporter: { public_name: string } | null;
};

const btn = "h-10 rounded-lg border-[1.5px] border-linea px-3 text-[14px] font-bold";

export default async function AdminReports({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, tr, sb, lang] = await Promise.all([
    getTranslations("admin.reports"),
    getTranslations("tablon.report.reasons"),
    createClient(),
    getLocale(),
  ]);
  if (!sb) return null;
  const { data } = await sb
    .from("reports")
    .select(
      "id, reason, comment, created_at, listing:listings!reports_listing_id_fkey(id, title, status, hidden_reason, author:profiles!listings_author_id_fkey(id, public_name, blocked_at)), reporter:profiles!reports_reporter_id_fkey(public_name)",
    )
    .eq("status", "pendiente")
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as unknown as Row[];

  // Agrupadas por anuncio: se revisan todas las denuncias de un anuncio a la vez.
  const groups = new Map<string, { listing: NonNullable<Row["listing"]>; reports: Row[] }>();
  for (const r of rows) {
    if (!r.listing) continue;
    const g = groups.get(r.listing.id) ?? { listing: r.listing, reports: [] };
    g.reports.push(r);
    groups.set(r.listing.id, g);
  }
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: "short", timeStyle: "short" });

  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("help")}</p>
      {!groups.size ? <p className="pixel-box bg-papel p-4 text-gris">{t("empty")}</p> : null}
      {[...groups.values()].map(({ listing, reports }) => (
        <article key={listing.id} className="pixel-box flex flex-col gap-3 bg-papel p-3">
          <div>
            <Link href={`/tablon/${listing.id}`} className="font-bold underline">{listing.title}</Link>
            <p className="text-[14px] text-gris">
              {t("by", { name: listing.author?.public_name ?? "—" })}
              {listing.author?.blocked_at ? ` · ${t("authorBlocked")}` : ""}
            </p>
            <p className="text-[14px] font-bold">
              {listing.status === "oculto"
                ? t(listing.hidden_reason === "denuncias" ? "autoHidden" : "hiddenByTeam")
                : t("stillVisible")}
            </p>
          </div>
          <ul className="flex flex-col gap-2">
            {reports.map((r) => (
              <li key={r.id} className="border-2 border-borde p-2 text-[14px]">
                <p><strong>{tr(r.reason)}</strong> · {r.reporter?.public_name ?? "—"} · {fmt.format(new Date(r.created_at))}</p>
                {r.comment ? <p className="mt-1 whitespace-pre-line">{r.comment}</p> : null}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <form action={resolveReports}>
              <input type="hidden" name="listing_id" value={listing.id} />
              <input type="hidden" name="decision" value="dismiss" />
              <button className={`${btn} bg-papel`}>{t("dismiss")}</button>
            </form>
            <form action={resolveReports}>
              <input type="hidden" name="listing_id" value={listing.id} />
              <input type="hidden" name="decision" value="hide" />
              <button className={`${btn} bg-tinta text-crema`}>{t("hide")}</button>
            </form>
          </div>
          {!listing.author?.blocked_at ? (
            <form action={resolveReports} className="flex flex-wrap gap-2 border-t-2 border-dashed border-borde pt-3">
              <input type="hidden" name="listing_id" value={listing.id} />
              <input type="hidden" name="decision" value="block" />
              <input name="reason" maxLength={300} placeholder={t("blockReason")} aria-label={t("blockReason")} className="h-10 min-w-0 flex-1 rounded-lg border-[1.5px] border-linea bg-papel px-2 text-[14px]" />
              <button className={`${btn} border-tierra bg-tierra text-crema`}>{t("hideAndBlock")}</button>
            </form>
          ) : null}
        </article>
      ))}
    </section>
  );
}
