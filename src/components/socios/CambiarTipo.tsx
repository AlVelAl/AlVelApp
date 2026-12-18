"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { requestUpgrade, withdrawUpgrade } from "@/lib/actions/club";
import { diferenciaCuota } from "@/lib/permisos";
import { SOCIO_CUOTA, SOCIO_TIPOS, type SocioTipo } from "@/lib/types";
import { primaryBtn, secondaryBtn } from "../ui/fields";

/** Un socio verificado pide pasar a un tipo más alto: paga la diferencia (fuera de la app). */
export function CambiarTipo({ actual, pendiente }: { actual: SocioTipo; pendiente: { id: number; to_tipo: SocioTipo; diferencia: number } | null }) {
  const t = useTranslations("socios");
  const opciones = SOCIO_TIPOS.filter((x) => SOCIO_CUOTA[x] > SOCIO_CUOTA[actual]);
  const [to, setTo] = useState<SocioTipo | null>(opciones[0] ?? null);
  const [state, action, busy] = useActionState(requestUpgrade, undefined);

  if (pendiente) {
    return (
      <form action={withdrawUpgrade} className="flex flex-col gap-3">
        <p className="rounded-xl bg-ocre-suave p-3 text-[15px]">
          {t("upgrade.pending", { tipo: t(`tipos.${pendiente.to_tipo}`), euros: pendiente.diferencia })}
        </p>
        <input type="hidden" name="id" value={pendiente.id} />
        <button className={secondaryBtn}>{t("upgrade.withdraw")}</button>
      </form>
    );
  }
  if (!opciones.length) return <p className="text-[15px] text-gris">{t("upgrade.top")}</p>;
  if (state?.ok) return <p role="status" className="rounded-xl bg-oliva-suave p-3 text-[15px]">{t("upgrade.sent")}</p>;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="to" value={to ?? ""} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {opciones.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={to === o}
            onClick={() => setTo(o)}
            className={`pixel-box px-3 py-2 text-left ${to === o ? "bg-oliva text-crema" : "bg-papel"}`}
          >
            <span className="block font-bold">{t(`tipos.${o}`)} · {SOCIO_CUOTA[o]} €</span>
            <span className="text-[14px] opacity-90">{t("upgrade.diff", { euros: diferenciaCuota(actual, o, SOCIO_CUOTA) })}</span>
          </button>
        ))}
      </div>
      <p className="text-[14px] text-gris">{t("upgrade.howPay")}</p>
      {state?.error ? <p role="alert" className="font-bold text-tierra">{t.has(`errors.${state.error}`) ? t(`errors.${state.error}`) : t("upgrade.error")}</p> : null}
      <button className={primaryBtn} disabled={busy || !to}>{busy ? "…" : t("upgrade.send")}</button>
    </form>
  );
}
