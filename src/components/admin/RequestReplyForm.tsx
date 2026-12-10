"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updateServiceRequest } from "@/lib/actions/fase3";
import { REQUEST_STATUSES, type RequestStatus } from "@/lib/types";

/** El equipo cambia el estado de una solicitud y escribe una respuesta corta. */
export function RequestReplyForm({ id, status, reply }: { id: number; status: RequestStatus; reply: string | null }) {
  const t = useTranslations("solicitudes");
  const [state, action, pending] = useActionState(updateServiceRequest, undefined);
  return (
    <form action={action} className="flex flex-col gap-2 border-t-[1.5px] border-linea pt-2">
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-1 text-[14px] font-bold">
        {t("admin.reply")}
        <textarea
          name="reply"
          rows={2}
          maxLength={600}
          defaultValue={reply ?? ""}
          placeholder={t("admin.replyPlaceholder")}
          className="rounded-lg border-[1.5px] border-linea bg-crema p-2 text-[15px] font-normal"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`st-${id}`}>{t("admin.status")}</label>
        <select id={`st-${id}`} name="status" defaultValue={status === "nueva" ? "en_marcha" : status} className="h-10 rounded-lg border-[1.5px] border-linea bg-papel px-2 text-[14px]">
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>
        <button className="h-10 rounded-lg bg-oliva px-4 text-[14px] font-bold text-crema" disabled={pending}>
          {pending ? t("admin.saving") : t("admin.save")}
        </button>
        {state?.ok ? <span role="status" className="text-[14px] font-bold text-oliva">{t("admin.saved")}</span> : null}
        {state?.error ? <span role="alert" className="text-[14px] font-bold text-tierra">{t("admin.error")}</span> : null}
      </div>
      <p className="text-[12px] text-gris">{t("admin.notifyHelp")}</p>
    </form>
  );
}
