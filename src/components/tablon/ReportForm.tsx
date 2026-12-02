"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { reportListing } from "@/lib/actions/board";
import { REPORT_REASONS } from "@/lib/types";

export function ReportForm({ listingId }: { listingId: string }) {
  const t = useTranslations("tablon.report");
  const [state, action, pending] = useActionState(reportListing, undefined);
  if (state?.ok) {
    return <p role="status" className="text-center text-[14px] font-bold text-oliva">{t(state.ok)}</p>;
  }
  return (
    <details className="text-[15px]">
      <summary className="mx-auto flex h-11 w-fit cursor-pointer items-center text-gris underline underline-offset-4">
        {t("open")}
      </summary>
      <form action={action} className="mt-2 flex flex-col gap-3 rounded-xl border-[1.5px] border-tierra bg-tierra-suave p-4">
        <input type="hidden" name="listing_id" value={listingId} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-bold">{t("why")}</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r} className="flex min-h-9 items-center gap-2">
              <input type="radio" name="reason" value={r} required className="h-5 w-5 accent-tierra" />
              {t(`reasons.${r}`)}
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-1 font-bold">
          {t("comment")}
          <textarea name="comment" rows={2} maxLength={500} className="rounded-lg border-[1.5px] border-linea bg-papel p-2 font-normal" />
        </label>
        {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
        <button disabled={pending} className="h-12 bg-tierra font-pixel text-[15px] text-crema disabled:opacity-60">
          {t("send")}
        </button>
      </form>
    </details>
  );
}
