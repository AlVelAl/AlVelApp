import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm } from "@/components/admin/AnnouncementForm";
import { deleteAnnouncement, setAnnouncementFeatured } from "@/lib/actions/settings";

export default async function AdminAnnouncements({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, sb, lang] = await Promise.all([getTranslations("admin.announcements"), createClient(), getLocale()]);
  if (!sb) return null;
  const { data } = await sb
    .from("announcements")
    .select("*, author:profiles(public_name)")
    .order("created_at", { ascending: false })
    .limit(30);
  const rows = (data ?? []) as unknown as {
    id: number; title: string; body: string | null; url: string | null; kind?: string; featured?: boolean; created_at: string; author: { public_name: string } | null;
  }[];
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: "short", timeStyle: "short" });
  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("intro")}</p>
      <p className="text-[15px] text-gris">{t("featuredHelp")}</p>
      <AnnouncementForm />
      <h2 className="font-pixel text-lg">{t("sentTitle")}</h2>
      {!rows.length ? <p className="text-gris">{t("none")}</p> : null}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-start gap-3 rounded-lg border-[1.5px] border-linea bg-papel p-2 text-[14px]">
            <div className="min-w-0 flex-1">
              <p className="font-bold">{t(`kinds.${(r.kind ?? "aviso") as "aviso"}`)} · {r.title}</p>
              {r.body ? <p className="whitespace-pre-line">{r.body}</p> : null}
              <p className="text-gris">{r.author?.public_name ?? "—"} · {fmt.format(new Date(r.created_at))}</p>
            </div>
            <form action={setAnnouncementFeatured}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="featured" value={r.featured ? "0" : "1"} />
              <button
                className={`h-10 rounded-lg border-[1.5px] px-3 font-bold ${r.featured ? "border-oliva bg-oliva text-crema" : "border-linea text-oliva"}`}
                aria-pressed={Boolean(r.featured)}
              >
                {r.featured ? t("featuredOn") : t("featuredOff")}
              </button>
            </form>
            <form action={deleteAnnouncement}>
              <input type="hidden" name="id" value={r.id} />
              <button className="h-10 rounded-lg border-[1.5px] border-tierra px-3 font-bold text-tierra">{t("delete")}</button>
            </form>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-gris">{t("deleteNote")}</p>
    </section>
  );
}
