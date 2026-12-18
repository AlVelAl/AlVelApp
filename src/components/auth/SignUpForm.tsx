"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { signUp } from "@/lib/actions/auth";
import { SOCIO_CUOTA, SOCIO_TIPOS, type Municipality, type SocioTipo } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

/**
 * Alta de socio: es la única forma de crear una cuenta. Se elige el tipo de socio, se
 * rellenan los datos y la cuenta queda «pendiente» hasta que el equipo confirma la cuota.
 */
export function SignUpForm({ municipalities, tipoInicial }: { municipalities: Municipality[]; tipoInicial?: SocioTipo }) {
  const t = useTranslations("auth");
  const ts = useTranslations("socios");
  const [tipo, setTipo] = useState<SocioTipo | null>(tipoInicial ?? null);
  const [state, action, pending] = useActionState(signUp, undefined);

  if (state?.ok) {
    return <p role="status" className="pixel-box bg-oliva-suave p-4 text-[16px]">{ts("checkEmail")}</p>;
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 text-[15px] font-bold">{ts("pickTipo")}</legend>
        <input type="hidden" name="socio_tipo" value={tipo ?? ""} />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {SOCIO_TIPOS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tipo === k}
              onClick={() => setTipo(k)}
              className={`pixel-box flex min-h-16 flex-col justify-center px-3 py-2 text-left ${tipo === k ? "bg-oliva text-crema" : "bg-papel"}`}
            >
              <span className="text-[15px] font-bold">{ts(`tipos.${k}`)} · {SOCIO_CUOTA[k]} €</span>
              <span className="text-[13px] opacity-90">{ts(`tiposHint.${k}`)}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className={labelCls}>
        {tipo === "empresa" ? t("entityName") : t("publicName")}
        <input className={inputCls} name="public_name" required minLength={2} maxLength={60} />
        <span className="text-[13px] font-normal text-gris">{t("publicNameHelp")}</span>
      </label>
      <label className={labelCls}>
        {t("municipality")}
        <select className={inputCls} name="municipality_id" required defaultValue="">
          <option value="" disabled>{t("pickMunicipality")}</option>
          {municipalities.map((m) => (
            <option key={m.id} value={m.id}>{m.name} ({m.comarca})</option>
          ))}
        </select>
        <span className="text-[13px] font-normal text-gris">{t("municipalityHelp")}</span>
      </label>
      <label className={labelCls}>
        {t("email")}
        <input className={inputCls} type="email" name="email" autoComplete="email" required />
      </label>
      <label className={labelCls}>
        {t("password")}
        <input className={inputCls} type="password" name="password" autoComplete="new-password" required minLength={8} />
        <span className="text-[13px] font-normal text-gris">{t("passwordHelp")}</span>
      </label>

      <label className="flex items-start gap-3 text-[15px]">
        <input type="checkbox" name="age" required className="mt-0.5 h-6 w-6 shrink-0 accent-oliva" />
        {t("ageCheck")}
      </label>
      <label className="flex items-start gap-3 text-[15px]">
        <input type="checkbox" name="privacy" required className="mt-0.5 h-6 w-6 shrink-0 accent-oliva" />
        <span>
          {t.rich("privacyCheck", {
            privacy: (c) => <Link href="/legal/privacidad" className="font-bold text-oliva underline">{c}</Link>,
            terms: (c) => <Link href="/legal/condiciones" className="font-bold text-oliva underline">{c}</Link>,
          })}
        </span>
      </label>

      <p className="rounded-xl bg-ocre-suave p-3 text-[15px]">{ts("payNote")}</p>

      {state?.error ? (
        <p role="alert" className="rounded-xl border-[1.5px] border-tierra bg-tierra-suave p-3 font-bold text-tierra">{t(`errors.${state.error}`)}</p>
      ) : null}

      <button className={primaryBtn} disabled={pending || !tipo}>
        {pending ? t("wait") : tipo ? ts("join", { cuota: SOCIO_CUOTA[tipo] }) : ts("pickTipoFirst")}
      </button>
      <p className="text-center text-[15px]">
        {t("haveAccount")}{" "}
        <Link href="/entrar" className="font-bold text-oliva underline">{t("signIn")}</Link>
      </p>
    </form>
  );
}
