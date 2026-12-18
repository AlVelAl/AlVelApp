"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { sendContact } from "@/lib/actions/board";
import { GuestFields } from "../GuestFields";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

/**
 * Escribir al anunciante. Funciona con cuenta (socio: nombre y correo ya puestos) y sin ella
 * (nombre, correo, teléfono opcional y mensaje). El mensaje le llega por correo al anunciante
 * sin que se vea su dirección, y quien escribe recibe una copia.
 */
export function ContactForm({ listingId, myEmail }: { listingId: string; myEmail: string | null }) {
  const t = useTranslations("tablon.contact");
  const [state, action, pending] = useActionState(sendContact, undefined);
  if (state?.ok) {
    return (
      <div role="status" className="pixel-box flex flex-col gap-2 bg-oliva-suave p-4 text-[16px]">
        <p className="font-bold text-oliva">{t(state.ok === "sentGuest" ? "sentGuest" : "sent")}</p>
        {state.ok === "sentGuest" ? (
          <p>
            {t("joinInvite")}{" "}
            <Link href="/hazte-socio" className="font-bold text-oliva underline underline-offset-4">{t("joinLink")}</Link>
          </p>
        ) : null}
      </div>
    );
  }
  return (
    <details className="pixel-box bg-papel" open={Boolean(state?.error)}>
      <summary className="flex h-14 cursor-pointer items-center justify-center bg-oliva font-bold text-[15px] text-crema">
        {t("open")}
      </summary>
      <form action={action} className="relative flex flex-col gap-4 p-4">
        <input type="hidden" name="listing_id" value={listingId} />
        {myEmail ? null : <GuestFields />}
        <label className={labelCls}>
          {t("message")}
          <textarea
            name="message"
            required
            minLength={10}
            maxLength={2000}
            rows={5}
            placeholder={t("messagePlaceholder")}
            className="w-full rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal"
          />
        </label>
        <label className={labelCls}>
          {t("phone")}
          <input className={inputCls} name="phone" inputMode="tel" pattern="[0-9 +]{9,15}" placeholder="600 000 000" />
        </label>
        <p className="border-2 border-ocre bg-ocre-suave p-3 text-[14px]">
          {myEmail ? t("privacyNote", { email: myEmail }) : t("privacyNoteGuest")}
        </p>
        {state?.error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${state.error}`)}</p> : null}
        <button className={primaryBtn} disabled={pending}>{pending ? t("sending") : t("send")}</button>
      </form>
    </details>
  );
}
