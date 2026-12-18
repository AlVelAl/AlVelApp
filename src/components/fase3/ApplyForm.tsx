"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { applyToCall } from "@/lib/actions/fase3";
import type { Requisito } from "@/lib/types";
import { primaryBtn } from "../ui/fields";

/** Solicitar una convocatoria o una plaza en una feria: casillas «Cumplo: …» y un mensaje opcional. */
export function ApplyForm({ target, id, declarar }: { target: "convocatoria" | "feria"; id: number; declarar: Requisito[] }) {
  const t = useTranslations("apply");
  const tr = useTranslations("requisitos.r");
  const [state, action, pending] = useActionState(applyToCall, undefined);
  if (state?.ok) return <p role="status" className="rounded-xl bg-oliva-suave p-3 font-bold text-oliva">{t("sent")}</p>;
  return (
    <details className="rounded-xl border-[1.5px] border-oliva bg-crema" open={Boolean(state?.error)}>
      <summary className="flex h-11 cursor-pointer items-center justify-center rounded-[10px] bg-oliva px-4 font-bold text-crema">{t(target === "feria" ? "openFeria" : "openCall")}</summary>
      <form action={action} className="flex flex-col gap-3 p-3">
        <input type="hidden" name="target" value={target} />
        <input type="hidden" name="id" value={id} />
        {declarar.map((r) => (
          <label key={r} className="flex items-start gap-3 text-[15px]">
            <input type="checkbox" name="declared" value={r} required className="mt-0.5 h-6 w-6 shrink-0 accent-oliva" />
            <span>{t("declare", { req: tr(r) })}</span>
          </label>
        ))}
        <label className="flex flex-col gap-1.5 text-[15px] font-bold">
          {t("message")}
          <textarea name="message" maxLength={1000} rows={3} placeholder={t("messagePlaceholder")} className="rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal" />
        </label>
        {state?.error ? <p role="alert" className="font-bold text-tierra">{t.has(`errors.${state.error}`) ? t(`errors.${state.error}`) : t("errors.saveFailed")}</p> : null}
        <button className={primaryBtn} disabled={pending}>{pending ? "…" : t("send")}</button>
      </form>
    </details>
  );
}
