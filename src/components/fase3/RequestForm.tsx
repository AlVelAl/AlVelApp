"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createServiceRequest } from "@/lib/actions/fase3";
import { ADVICE_ART, ADVICE_TOPICS, type AdviceTopic, type Machine, type Municipality, type RequestableService } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";
import { GuestFields } from "../GuestFields";
import { Link } from "@/i18n/navigation";
import { burbuja } from "@/lib/arte";

/** Formulario corto para pedir un servicio de AlVelAl. Llega a la bandeja «Solicitudes» del panel. */
export function RequestForm({
  service,
  machines = [],
  municipalities,
  defaultMunicipality,
  defaultPhone,
  defaultMachine,
  defaultTopic,
  guest = false,
}: {
  service: RequestableService;
  machines?: Machine[];
  municipalities: Municipality[];
  defaultMunicipality: string | null;
  defaultPhone: string | null;
  defaultMachine?: number;
  defaultTopic?: AdviceTopic;
  /** Sin cuenta (certificación y CIAR): nombre y correo, y antiabuso. */
  guest?: boolean;
}) {
  const t = useTranslations("solicitudes.form");
  const ta = useTranslations("servicios.asesoramiento.topics");
  const [state, action, pending] = useActionState(createServiceRequest, undefined);
  if (state?.ok) {
    return (
      <div role="status" className="pixel-box flex flex-col gap-2 bg-papel p-4">
        <p className="font-pixel text-[19px] text-oliva">{t("sentTitle")}</p>
        <p className="text-[16px]">{t(guest ? "sentGuest" : "sentText")}</p>
        {guest ? (
          <p className="text-[15px]">
            {t("joinInvite")} <Link href="/hazte-socio" className="font-bold text-oliva underline underline-offset-4">{t("joinLink")}</Link>
          </p>
        ) : null}
      </div>
    );
  }
  const free = machines.filter((m) => m.available);
  return (
    <form action={action} className="pixel-box relative flex flex-col gap-4 bg-papel p-4">
      <input type="hidden" name="service" value={service} />
      {guest ? <GuestFields /> : null}
      {service === "asesoramiento" ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-1.5 text-[15px] font-bold">{t("topic")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ADVICE_TOPICS.map((k) => (
              <label key={k} className="flex cursor-pointer items-center gap-3 rounded-xl border-[2px] border-linea bg-crema p-2 has-[:checked]:border-oliva has-[:checked]:bg-[#E4EED8] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tinta">
                <input type="radio" name="topic" value={k} required defaultChecked={defaultTopic === k} className="sr-only" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={burbuja(ADVICE_ART[k])} alt="" width={48} height={48} className="pixelated shrink-0" />
                <span className="font-bold leading-tight">{ta(`${k}.title`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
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
