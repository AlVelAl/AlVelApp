import { getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getMunicipalities, getSessionUser } from "@/lib/data";
import { setBlocked, setMemberStatus, setRole, toggleBadge } from "@/lib/actions/admin";
import { municipalityName } from "@/lib/format";
import type { Badge, Profile } from "@/lib/types";

const BADGES: Badge[] = ["socio", "empresa_4r", "eco_regenerativa"];
const select = "h-10 rounded-lg border-[1.5px] border-linea bg-papel px-2 text-[14px]";
const saveBtn = "h-10 bg-tinta px-3 text-[14px] font-bold text-crema";

type Row = Profile & { profiles_private: { email: string | null } | null; profile_badges: { badge: Badge }[] };

export default async function AdminUsers({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; estado?: string }>;
}) {
  setRequestLocale((await params).locale);
  const sp = await searchParams;
  const [t, tb, me, municipalities, sb] = await Promise.all([
    getTranslations("admin.users"),
    getTranslations("badges"),
    getSessionUser(),
    getMunicipalities(),
    createClient(),
  ]);
  if (!sb || !me?.profile) return null;
  const isAdmin = me.profile.role === "admin";

  let query = sb
    .from("profiles")
    .select("*, profiles_private(email), profile_badges!profile_badges_profile_id_fkey(badge)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (sp.q) query = query.ilike("public_name", `%${sp.q.replace(/[%,()]/g, " ")}%`);
  if (sp.estado) query = query.eq("member_status", sp.estado);
  const { data } = await query;
  const rows = (data ?? []) as Row[];

  return (
    <section className="flex flex-col gap-4">
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder={t("search")} aria-label={t("search")} className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-linea bg-papel px-3" />
        <select name="estado" defaultValue={sp.estado ?? ""} aria-label={t("memberStatus")} className="h-11 rounded-xl border-[1.5px] border-linea bg-papel px-2">
          <option value="">{t("allStatuses")}</option>
          {(["no_socio", "pendiente", "verificado"] as const).map((s) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>
        <button className="h-11 bg-tinta px-4 font-bold text-crema">{t("filter")}</button>
      </form>
      <p className="text-[14px] text-gris">{t("count", { count: rows.length })}</p>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const badges = r.profile_badges.map((b) => b.badge);
          return (
            <li key={r.id} className="pixel-box flex flex-col gap-3 bg-papel p-3">
              <div>
                <p className="font-bold">
                  {r.public_name} <span className="font-normal text-gris">· {t(`kind.${r.kind}`)}</span>
                  {r.blocked_at ? <span className="ml-2 bg-tierra px-1.5 text-[12px] text-crema">{t("blocked")}</span> : null}
                </p>
                <p className="text-[14px] text-gris">
                  {r.profiles_private?.email ?? "—"} · {municipalityName(municipalities, r.municipality_id) || "—"}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <form action={setMemberStatus} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <label className="sr-only" htmlFor={`ms-${r.id}`}>{t("memberStatus")}</label>
                  <select id={`ms-${r.id}`} name="member_status" defaultValue={r.member_status} className={select}>
                    {(["no_socio", "pendiente", "verificado"] as const).map((s) => (
                      <option key={s} value={s}>{t(`status.${s}`)}</option>
                    ))}
                  </select>
                  <button className={saveBtn}>{t("save")}</button>
                </form>
                {isAdmin ? (
                  <form action={setRole} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <label className="sr-only" htmlFor={`role-${r.id}`}>{t("role")}</label>
                    <select id={`role-${r.id}`} name="role" defaultValue={r.role} className={select} disabled={r.id === me.id}>
                      {(["usuario", "equipo", "admin"] as const).map((s) => (
                        <option key={s} value={s}>{t(`roles.${s}`)}</option>
                      ))}
                    </select>
                    <button className={saveBtn} disabled={r.id === me.id}>{t("save")}</button>
                  </form>
                ) : (
                  <span className="self-center text-[14px] text-gris">{t(`roles.${r.role}`)}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] text-gris">{t("badges")}:</span>
                {BADGES.map((b) => {
                  const has = badges.includes(b);
                  return (
                    <form key={b} action={toggleBadge}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="badge" value={b} />
                      <input type="hidden" name="has" value={has ? "1" : "0"} />
                      <button aria-pressed={has} className={`h-9 rounded-lg border-[1.5px] border-linea px-2 text-[13px] font-bold ${has ? "bg-oliva text-crema" : "bg-papel"}`}>
                        {tb(b)}
                      </button>
                    </form>
                  );
                })}
              </div>
              {r.id !== me.id ? (
                r.blocked_at ? (
                  <form action={setBlocked} className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-borde pt-3">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="block" value="0" />
                    <span className="min-w-0 flex-1 text-[14px] text-tierra">
                      {t("blockedReason", { reason: r.blocked_reason || "—" })}
                    </span>
                    <button className="h-10 rounded-lg border-[1.5px] border-linea bg-papel px-3 text-[14px] font-bold">{t("unblock")}</button>
                  </form>
                ) : (
                  <form action={setBlocked} className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-borde pt-3">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="block" value="1" />
                    <input name="reason" maxLength={300} placeholder={t("blockReason")} aria-label={t("blockReason")} className="h-10 min-w-0 flex-1 rounded-lg border-[1.5px] border-linea bg-papel px-2 text-[14px]" />
                    <button className="h-10 border-2 border-tierra px-3 text-[14px] font-bold text-tierra">{t("block")}</button>
                  </form>
                )
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
