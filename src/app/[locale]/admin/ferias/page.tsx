import { getTranslations, setRequestLocale } from "next-intl/server";
import { FairForm } from "@/components/admin/FairForm";
import { RequestReplyForm } from "@/components/admin/RequestReplyForm";
import { STATUS_STYLE } from "@/components/fase3/MyRequests";
import { Requisitos } from "@/components/fase3/Requisitos";
import { deleteFair } from "@/lib/actions/club";
import { fairState, getFairRequests, getFairs } from "@/lib/data-club";

/** Asistencia a ferias (panel): crear y editar ferias, y aceptar o rechazar las solicitudes de plaza. */
export default async function AdminFerias({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, ts, tsoc, tsol, tr, fairs] = await Promise.all([
    getTranslations("ferias.admin"),
    getTranslations("ferias.states"),
    getTranslations("socios.tiposCorto"),
    getTranslations("solicitudes"),
    getTranslations("requisitos.r"),
    getFairs({ all: true }),
  ]);
  const requests = await Promise.all(fairs.map((f) => getFairRequests(f.id)));
  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("intro")}</p>
      <details className="pixel-box bg-papel p-3">
        <summary className="cursor-pointer font-pixel text-[17px] text-oliva">{t("new")}</summary>
        <div className="pt-3">
          <FairForm />
        </div>
      </details>
      <ul className="flex flex-col gap-3">
        {fairs.map((f, i) => {
          const reqs = requests[i];
          const st = fairState(f);
          return (
            <li key={f.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[15px]">
              <p className="flex flex-wrap items-center gap-2">
                <b className="text-[17px]">{f.name}</b>
                <span className="rounded-md border-[1.5px] border-linea px-1.5 text-[12px] font-bold">{ts(st)}{f.state_override ? ` · ${t("manual")}` : ""}</span>
                {!f.published ? <span className="text-[12px] font-bold text-tierra">{t("hidden")}</span> : null}
              </p>
              <Requisitos destinatarios={f.destinatarios} requisitos={f.requisitos} />
              <details>
                <summary className="cursor-pointer text-[14px] font-bold text-oliva">{t("edit")}</summary>
                <div className="pt-2">
                  <FairForm f={f} />
                  <form action={deleteFair} className="pt-2">
                    <input type="hidden" name="id" value={f.id} />
                    <button className="h-10 rounded-lg border-[1.5px] border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
                  </form>
                </div>
              </details>
              <h3 className="pt-1 font-bold">{t("requests", { count: reqs.length })}</h3>
              {reqs.length ? (
                <ul className="flex flex-col gap-2">
                  {reqs.map((r) => (
                    <li key={r.id} className="flex flex-col gap-1 rounded-lg border-[1.5px] border-linea bg-crema p-2">
                      <p className="flex flex-wrap items-center gap-2">
                        <b>{r.profiles?.public_name ?? "—"}</b>
                        {r.profiles?.socio_tipo ? <span className="text-[13px] text-gris">{tsoc(r.profiles.socio_tipo)}</span> : null}
                        <span className={`rounded-md border-[1.5px] px-1.5 text-[12px] font-bold ${STATUS_STYLE[r.status]}`}>
                          {tsol(`appStatus.${r.status === "nueva" || r.status === "en_marcha" ? "pendiente" : r.status}`)}
                        </span>
                      </p>
                      {r.declared?.length ? <p className="text-[13px]"><b>{tsol("admin.declared")}</b> {r.declared.map((d) => tr(d)).join(", ")}</p> : null}
                      {r.message ? <p className="whitespace-pre-line text-[14px]">{r.message}</p> : null}
                      <RequestReplyForm id={r.id} status={r.status} reply={r.reply} application />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[14px] text-gris">{t("noRequests")}</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
