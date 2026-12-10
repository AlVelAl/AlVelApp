"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createServiceRequest } from "@/lib/actions/fase3";
import type { Machine, Municipality, RequestableService } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

/** Formulario corto para pedir un servicio de AlVelAl. Llega a la bandeja «Solicitudes» del panel. */
export function RequestForm({
  service,
  machines = [],
  municipalities,
  defaultMunicipality,
  defaultPhone,
  defaultMachine,
}: {
  service: RequestableService;
  machines?: Machine[];
  municipalities: Municipality[];
  defaultMunicipality: string | null;
  defaultPhone: string | null;
  defaultMachine?: number;
}) {
  const t = useTranslations("solicitudes.form");
  const [state, action, pending] = useActionState(createServiceRequest, undefined);
  if (state?.ok) {
    return (
      <div role="status" className="pixel-box flex flex-col gap-2 bg-papel p-4">
        <p className="font-pixel text-[19px] text-oliva">{t("sentTitle")}</p>
        <p className="text-[16px]">{t("sentText")}</p>
      </div>
    );
  }
  const free = machines.filter((m) => m.available);
  return (
    <form action={action} className="pixel-box flex flex-col gap-4 bg-papel p-4">
      <input type="hidden" name="service" value={service} />
      {service === "maquinaria" ? (
        <label className={labelCls}>
          {t("machine")}
          <select name="machine_id" className={inputCls} defaultValue={defaultMachine ?? free[0]?.id ?? ""}>
            {free.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
            <option value="">{t("machineOther")}</option>
          </select>
        </label>
      ) : null}
      <label className={labelCls}>
        {t(`message.${service}`)}
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={1000}
          rows={4}
          placeholder={t(`placeholder.${service}`)}
          className="rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal"
        />
      </label>
      {service !== "certificacion" ? (
        <label className={labelCls}>
          {t(service === "ciar" ? "datesVisit" : "dates")}
          <input name="dates_text" maxLength={80} className={inputCls} placeholder={t("datesPlaceholder")} />
        </label>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          {t("municipality")}
          <select name="municipality_id" className={inputCls} defaultValue={defaultMunicipality ?? ""}>
            <option value="">—</option>
            {municipalities.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          {t(service === "ciar" ? "group" : "place")}
          <input name="place" maxLength={80} className={inputCls} placeholder={t(service === "ciar" ? "groupPlaceholder" : "placePlaceholder")} />
        </label>
      </div>
      <label className={labelCls}>
        {t("phone")}
        <input name="phone" type="tel" inputMode="tel" maxLength={15} defaultValue={defaultPhone ?? ""} className={inputCls} placeholder="600 000 000" />
        <span className="text-[13px] font-normal text-gris">{t("phoneHelp")}</span>
      </label>
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
      <button className={primaryBtn} disabled={pending}>{pending ? t("sending") : t(`send.${service}`)}</button>
    </form>
  );
}
