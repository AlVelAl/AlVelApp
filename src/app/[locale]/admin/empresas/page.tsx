import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMunicipalities } from "@/lib/data";
import { deleteCompany, reviewCompany } from "@/lib/actions/fase3";
import { CertChips } from "@/components/fase3/CertChips";
import { municipalityName } from "@/lib/format";
import type { Company } from "@/lib/types";

type Row = Company & { requester: { public_name: string; private: { email: string | null } | null } | null };

/** Empresas 4R: peticiones pendientes y fichas publicadas. */
export default async function AdminCompanies({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, tt, sb, lang, municipalities] = await Promise.all([
    getTranslations("panel3.companies"),
    getTranslations("empresas"),
    createClient(),
    getLocale(),
    getMunicipalities(),
  ]);
  if (!sb) return null;
  const { data, error } = await sb
    .from("companies")
    .select("*, requester:profiles!companies_requested_by_fkey(public_name, private:profiles_private(email))")
    .order("created_at", { ascending: false })
    .limit(300);
  const rows = (data ?? []) as unknown as Row[];
  const pending = rows.filter((r) => r.status === "pendiente");
  const others = rows.filter((r) => r.status !== "pendiente").sort((a, b) => a.name.localeCompare(b.name, "es"));
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: "short" });
  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("intro")}</p>
      {error ? <p className="rounded-lg bg-tierra-suave p-3 text-[15px]">{t("notMigrated")}</p> : null}
      <Link href="/admin/empresas/nueva" className="pixel-box flex h-12 items-center justify-center bg-oliva font-pixel text-[16px] text-crema">
        {t("new")}
      </Link>

      <h2 className="font-pixel text-lg">{t("pendingTitle", { count: pending.length })}</h2>
      {!pending.length ? <p className="text-gris">{t("noPending")}</p> : null}
      <ul className="flex flex-col gap-3">
        {pending.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-ocre bg-ocre-suave p-3 text-[15px]">
            <p className="flex flex-wrap items-baseline gap-2">
              <b className="text-[17px]">{c.name}</b>
              <span className="text-[13px] text-gris">{fmt.format(new Date(c.created_at))}</span>
            </p>
            <p>{c.summary}</p>
            {c.products ? <p><b>{tt("detail.products")}</b> {c.products}</p> : null}
            <p className="text-[14px] text-gris">
              {[
                municipalityName(municipalities, c.municipality_id),
                c.product_types.map((p) => tt(`types.${p}`)).join(", "),
                c.web_url, c.shop_url, c.email, c.phone,
              ].filter(Boolean).join(" · ")}
            </p>
            {c.requester ? (
              <p className="text-[14px]">
                {t("requestedBy")} <b>{c.requester.public_name}</b>
                {c.requester.private?.email ? <> · <a className="underline" href={`mailto:${c.requester.private.email}`}>{c.requester.private.email}</a></> : null}
              </p>
            ) : null}
            <form action={reviewCompany} className="flex flex-col gap-2">
              <input type="hidden" name="id" value={c.id} />
              <label className="flex flex-col gap-1 text-[14px] font-bold">
                {t("note")}
                <input name="review_note" maxLength={300} placeholder={t("notePlaceholder")} className="h-10 rounded-lg border-[1.5px] border-linea bg-papel px-2 font-normal" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button name="status" value="publicada" className="h-10 rounded-lg bg-oliva px-4 text-[14px] font-bold text-crema">{t("approve")}</button>
                <button name="status" value="rechazada" className="h-10 rounded-lg border-[1.5px] border-tierra bg-papel px-4 text-[14px] font-bold text-tierra">{t("reject")}</button>
                <Link href={`/admin/empresas/${c.id}`} className="flex h-10 items-center rounded-lg border-[1.5px] border-linea bg-papel px-3 text-[14px] font-bold">{t("editFirst")}</Link>
              </div>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="font-pixel text-lg">{t("allTitle", { count: others.length })}</h2>
      <ul className="flex flex-col gap-2">
        {others.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-linea bg-papel p-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-bold">{c.name}</span>
              <CertChips certs={c.certifications} />
              <span className={`text-[13px] font-bold ${c.status === "publicada" ? "text-oliva" : "text-tierra"}`}>
                {t(`status.${c.status}`)}{c.profile_id ? ` · ${t("linked")}` : ""}
              </span>
            </div>
            <Link href={`/admin/empresas/${c.id}`} className="flex h-10 items-center rounded-lg border-[1.5px] border-linea bg-crema px-3 text-[14px] font-bold">{t("edit")}</Link>
            {c.status === "publicada" ? (
              <Link href={`/productos/${c.id}`} className="text-[14px] font-bold text-oliva underline underline-offset-4">{t("view")}</Link>
            ) : null}
            <form action={deleteCompany}>
              <input type="hidden" name="id" value={c.id} />
              <button className="h-10 rounded-lg border-[1.5px] border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
