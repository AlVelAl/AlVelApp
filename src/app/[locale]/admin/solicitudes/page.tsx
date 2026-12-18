import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMunicipalities } from "@/lib/data";
import { getMachines } from "@/lib/data-fase3";
import { RequestReplyForm } from "@/components/admin/RequestReplyForm";
import { STATUS_STYLE, dateRange, isApplication } from "@/components/fase3/MyRequests";
import { getAnnouncements } from "@/lib/data";
import { getFairs } from "@/lib/data-club";
import { municipalityName } from "@/lib/format";
import { REQUEST_STATUSES, type RequestStatus, type ServiceRequest } from "@/lib/types";

/** Bandeja de solicitudes de servicios. */
export default async function AdminRequests({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ estado?: string }>;
}) {
  setRequestLocale((await params).locale);
  const estado = (await searchParams).estado;
  const filter: RequestStatus | "todas" = (REQUEST_STATUSES as string[]).includes(estado ?? "") ? (estado as RequestStatus) : estado === "todas" ? "todas" : "nueva";
  const [t, ts, tr, sb, lang, machines, municipalities, fairs, calls] = await Promise.all([
    getTranslations("solicitudes"),
    getTranslations("servicios"),
    getTranslations("requisitos.r"),
    createClient(),
    getLocale(),
    getMachines(),
    getMunicipalities(),
    getFairs({ all: true }),
    getAnnouncements({ kind: "convocatoria", limit: 100 }),
  ]);
  if (!sb) return null;
  let q = sb
    .from("service_requests")
    .select("*, person:profiles!service_requests_profile_id_fkey(public_name, member_status, private:profiles_private(email))")
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter !== "todas") q = q.eq("status", filter);
  const { data, error } = await q;
  const rows = (data ?? []) as unknown as (ServiceRequest & {
    person: { public_name: string; member_status: string; private: { email: string | null } | null } | null;
  })[];
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: "short", timeStyle: "short" });
  const tabs: (RequestStatus | "todas")[] = [...REQUEST_STATUSES, "todas"];
  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("admin.intro")}</p>
      {error ? <p className="rounded-lg bg-tierra-suave p-3 text-[15px]">{t("admin.notMigrated")}</p> : null}
      <nav className="flex flex-wrap gap-2" aria-label={t("admin.filter")}>
        {tabs.map((s) => (
          <Link
            key={s}
            href={`/admin/solicitudes?estado=${s}`}
            aria-current={filter === s ? "page" : undefined}
            className={`rounded-lg border-[1.5px] px-3 py-1.5 text-[14px] font-bold ${filter === s ? "border-tinta bg-tinta text-crema" : "border-linea bg-papel"}`}
          >
            {s === "todas" ? t("admin.all") : t(`status.${s}`)}
          </Link>
        ))}
      </nav>
      {!rows.length ? <p className="text-gris">{t("admin.none")}</p> : null}
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[15px]">
            <p className="flex flex-wrap items-center gap-2">
              <b>
                {isApplication(r) ? t(`app.${r.service}`) : ts(`${r.service}.title`)}
                {r.topic ? ` · ${t(`topicLabel.${r.topic}`)}` : ""}
                {r.fair_id ? ` · ${fairs.find((f) => f.id === r.fair_id)?.name ?? `#${r.fair_id}`}` : ""}
                {r.announcement_id ? ` · ${calls.find((a) => a.id === r.announcement_id)?.title ?? `#${r.announcement_id}`}` : ""}
              </b>
              <span className={`rounded-md border-[1.5px] px-1.5 text-[12px] font-bold ${STATUS_STYLE[r.status]}`}>
                {isApplication(r) ? t(`appStatus.${r.status === "nueva" || r.status === "en_marcha" ? "pendiente" : r.status}`) : t(`status.${r.status}`)}
              </span>
              <span className="text-[13px] text-gris">{fmt.format(new Date(r.created_at))}</span>
            </p>
            <p>
              {!r.profile_id ? (
                <>
                  <span className="mr-1 rounded-md bg-tierra px-1 text-[12px] font-bold text-crema">{t("admin.guest")}</span>
                  <b>{r.guest_name}</b> · <a className="underline" href={`mailto:${r.guest_email}`}>{r.guest_email}</a>
                </>
              ) : null}
              <b>{r.profile_id ? (r.person?.public_name ?? "—") : ""}</b>
              {r.person?.private?.email ? (
                <> · <a className="underline" href={`mailto:${r.person.private.email}`}>{r.person.private.email}</a></>
              ) : null}
              {r.phone ? (
                <> · <a className="underline" href={`tel:${r.phone.replace(/\s/g, "")}`}>{r.phone}</a></>
              ) : null}
              {r.person?.member_status === "verificado" ? <span className="ml-1 rounded-md bg-oliva px-1 text-[12px] font-bold text-crema">{t("admin.member")}</span> : null}
            </p>
            {r.machine_id ? <p><b>{t("form.machine")}:</b> {machines.find((m) => m.id === r.machine_id)?.name ?? `#${r.machine_id}`}{r.start_date ? <> · <b>{dateRange(r.start_date, r.end_date ?? r.start_date, lang)}</b></> : null}</p> : null}
            {r.declared?.length ? <p className="text-[14px]"><b>{t("admin.declared")}</b> {r.declared.map((d) => tr(d)).join(", ")}</p> : null}
            <p className="whitespace-pre-line">{r.message}</p>
            <p className="text-[14px] text-gris">
              {[
                r.dates_text && `${t("admin.when")}: ${r.dates_text}`,
                r.place && `${t("admin.where")}: ${r.place}`,
                r.municipality_id && municipalityName(municipalities, r.municipality_id),
              ].filter(Boolean).join(" · ")}
            </p>
            <RequestReplyForm id={r.id} status={r.status} reply={r.reply} application={isApplication(r)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
