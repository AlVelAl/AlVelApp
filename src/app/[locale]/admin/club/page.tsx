import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMunicipalities } from "@/lib/data";
import { deleteCompany, reviewCompany } from "@/lib/actions/fase3";
import { CertChips } from "@/components/fase3/CertChips";
import { municipalityName } from "@/lib/format";
import type { Company } from "@/lib/types";
import { getClubApplications, getExclusions, getPendingDiscounts } from "@/lib/data-club";
import { deleteExclusion, reviewClubApplication, reviewDiscount, saveExclusion } from "@/lib/actions/club";

type Row = Company & { requester: { public_name: string; private: { email: string | null } | null } | null };

/** Club AlVelAl (panel): solicitudes para entrar, descuentos por revisar, empresas miembro y actividades excluidas. */
export default async function AdminCompanies({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, tt, tc, tk, sb, lang, municipalities, applications, discounts, exclusions] = await Promise.all([
    getTranslations("panel3.companies"),
    getTranslations("empresas"),
    getTranslations("club.admin"),
    getTranslations("club.kinds"),
    createClient(),
    getLocale(),
    getMunicipalities(),
    getClubApplications(),
    getPendingDiscounts(),
    getExclusions(),
  ]);
  const pendingApps = applications.filter((a) => a.status === "pendiente");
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
      <p className="text-[15px] text-gris">{tc("intro")}</p>

      <h2 className="font-pixel text-lg">{tc("appsTitle", { count: pendingApps.length })}</h2>
      {!pendingApps.length ? <p className="text-gris">{tc("noApps")}</p> : null}
      <ul className="flex flex-col gap-3">
        {pendingApps.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-ocre bg-ocre-suave p-3 text-[15px]">
            <p className="flex flex-wrap items-baseline gap-2">
              <b className="text-[17px]">{a.trade_name}</b>
              <span className="text-[13px] text-gris">{fmt.format(new Date(a.created_at))} · {a.profiles?.public_name}</span>
            </p>
            <p className="text-[14px]">
              {[a.legal_name, a.cif, tt(`types.${a.category}`), municipalityName(municipalities, a.municipality_id), a.address].filter(Boolean).join(" · ")}
            </p>
            <p className="text-[14px]">
              {[a.contact_name, a.phone, a.email, a.web_url, a.social].filter(Boolean).join(" · ")}
            </p>
            {a.benefit_kinds.length ? <p className="text-[14px]"><b>{tc("kinds")}</b> {a.benefit_kinds.map((k) => tk(k)).join(", ")}</p> : null}
            {a.first_benefit ? <p className="whitespace-pre-line"><b>{tc("firstBenefit")}</b> {a.first_benefit}</p> : null}
            <p className="text-[14px]"><b>{tc("eco")}</b> {tc(`ecoOpts.${a.eco}`)}</p>
            <form action={reviewClubApplication} className="flex flex-col gap-2">
              <input type="hidden" name="id" value={a.id} />
              <label className="flex flex-col gap-1 text-[14px] font-bold">
                {t("note")}
                <input name="review_note" maxLength={300} placeholder={t("notePlaceholder")} className="h-10 rounded-lg border-[1.5px] border-linea bg-papel px-2 font-normal" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button name="status" value="aprobada" className="h-10 rounded-lg bg-oliva px-4 text-[14px] font-bold text-crema">{tc("approve")}</button>
                <button name="status" value="rechazada" className="h-10 rounded-lg border-[1.5px] border-tierra bg-papel px-4 text-[14px] font-bold text-tierra">{t("reject")}</button>
              </div>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="font-pixel text-lg">{tc("discountsTitle", { count: discounts.length })}</h2>
      {!discounts.length ? <p className="text-gris">{tc("noDiscounts")}</p> : null}
      <ul className="flex flex-col gap-3">
        {discounts.map((d) => (
          <li key={d.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-ocre bg-ocre-suave p-3 text-[15px]">
            <p className="flex flex-wrap items-baseline gap-2">
              <b className="text-[17px]">{d.title}</b>
              <span className="text-[13px] text-gris">{d.companies?.name}</span>
            </p>
            <p className="text-[14px]">{[tk(d.kind), d.value, d.valid_from, d.valid_until].filter(Boolean).join(" · ")}</p>
            {d.conditions ? <p className="whitespace-pre-line text-[14px]">{d.conditions}</p> : null}
            {d.redeem ? <p className="text-[14px]"><b>{tc("redeem")}</b> {d.redeem}</p> : null}
            <form action={reviewDiscount} className="flex flex-col gap-2">
              <input type="hidden" name="id" value={d.id} />
              <label className="flex flex-col gap-1 text-[14px] font-bold">
                {t("note")}
                <input name="review_note" maxLength={300} placeholder={t("notePlaceholder")} className="h-10 rounded-lg border-[1.5px] border-linea bg-papel px-2 font-normal" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button name="status" value="publicado" className="h-10 rounded-lg bg-oliva px-4 text-[14px] font-bold text-crema">{tc("publish")}</button>
                <button name="status" value="rechazado" className="h-10 rounded-lg border-[1.5px] border-tierra bg-papel px-4 text-[14px] font-bold text-tierra">{t("reject")}</button>
              </div>
            </form>
          </li>
        ))}
      </ul>
      {error ? <p className="rounded-lg bg-tierra-suave p-3 text-[15px]">{t("notMigrated")}</p> : null}
      <Link href="/admin/club/nueva" className="pixel-box flex h-12 items-center justify-center bg-oliva font-pixel text-[16px] text-crema">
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
                <Link href={`/admin/club/${c.id}`} className="flex h-10 items-center rounded-lg border-[1.5px] border-linea bg-papel px-3 text-[14px] font-bold">{t("editFirst")}</Link>
              </div>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="font-pixel text-lg">{tc("membersTitle", { count: others.length })}</h2>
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
            <Link href={`/admin/club/${c.id}`} className="flex h-10 items-center rounded-lg border-[1.5px] border-linea bg-crema px-3 text-[14px] font-bold">{t("edit")}</Link>
            {c.status === "publicada" ? (
              <Link href={`/club/${c.id}`} className="text-[14px] font-bold text-oliva underline underline-offset-4">{t("view")}</Link>
            ) : null}
            <form action={deleteCompany}>
              <input type="hidden" name="id" value={c.id} />
              <button className="h-10 rounded-lg border-[1.5px] border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="font-pixel text-lg">{tc("exclusionsTitle")}</h2>
      <p className="text-[14px] text-gris">{tc("exclusionsHelp")}</p>
      <ul className="flex flex-col gap-2">
        {exclusions.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-2">
            <form action={saveExclusion} className="flex min-w-0 flex-1 gap-2">
              <input type="hidden" name="id" value={x.id} />
              <input name="label" defaultValue={x.label} maxLength={160} aria-label={tc("exclusion")} className="h-10 min-w-0 flex-1 rounded-lg border-[1.5px] border-linea bg-papel px-2 text-[14px]" />
              <button className="h-10 rounded-lg bg-tinta px-3 text-[14px] font-bold text-crema">{tc("save")}</button>
            </form>
            <form action={deleteExclusion}>
              <input type="hidden" name="id" value={x.id} />
              <button className="h-10 rounded-lg border-[1.5px] border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={saveExclusion} className="flex gap-2">
        <input name="label" required minLength={3} maxLength={160} placeholder={tc("newExclusion")} className="h-10 min-w-0 flex-1 rounded-lg border-[1.5px] border-linea bg-papel px-2 text-[14px]" />
        <button className="h-10 rounded-lg bg-oliva px-3 text-[14px] font-bold text-crema">{tc("add")}</button>
      </form>
    </section>
  );
}
