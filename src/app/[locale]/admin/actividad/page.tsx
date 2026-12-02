import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";

export default async function AdminActivity({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, sb, lang] = await Promise.all([getTranslations("admin.activity"), createClient(), getLocale()]);
  if (!sb) return null;
  const { data } = await sb
    .from("activity_log")
    .select("id, action, table_name, row_id, details, created_at, actor:profiles(public_name)")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as unknown as {
    id: number; action: string; table_name: string; row_id: string | null; details: Record<string, unknown> | null; created_at: string; actor: { public_name: string } | null;
  }[];
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: "short", timeStyle: "short" });
  return (
    <section className="flex flex-col gap-3">
      <p className="text-[15px] text-gris">{t("help")}</p>
      {!rows.length ? <p className="text-gris">{t("empty")}</p> : null}
      <ol className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded-lg border-[1.5px] border-linea bg-papel p-2 text-[14px]">
            <p>
              <strong>{r.actor?.public_name ?? t("system")}</strong> · {t(`actions.${r.action}`)} · {t(`tables.${r.table_name}`)}
            </p>
            <p className="text-gris">{fmt.format(new Date(r.created_at))}</p>
            {r.details ? (
              <p className="mt-1 break-words font-mono text-[12px] text-gris">
                {Object.entries(r.details).slice(0, 4).map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`).join(" · ")}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
