import { getTranslations } from "next-intl/server";
import { Candado } from "../Candado";
import { ApplyForm } from "./ApplyForm";
import { STATUS_STYLE } from "./MyRequests";
import { permiso } from "@/lib/permisos";
import type { Viewer } from "@/lib/data-club";
import { REQUISITO_ECO, type Destinatarios, type Requisito, type ServiceRequest } from "@/lib/types";

/**
 * Lo que sale al pie de una convocatoria o feria abierta: el botón para solicitarla, un candado
 * si no es para tu tipo de socio (o te falta la certificación), o el estado si ya la pediste.
 */
export async function ApplyBlock({
  target,
  id,
  destinatarios,
  requisitos,
  viewer,
  existing,
}: {
  target: "convocatoria" | "feria";
  id: number;
  destinatarios: Destinatarios | null | undefined;
  requisitos: Requisito[] | null | undefined;
  viewer: Viewer;
  existing?: ServiceRequest;
}) {
  const t = await getTranslations("apply");
  if (existing) {
    const s = existing.status === "nueva" || existing.status === "en_marcha" ? "pendiente" : existing.status;
    return (
      <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
        {t("already")}
        <span className={`rounded-md border-[1.5px] px-1.5 text-[13px] ${STATUS_STYLE[existing.status]}`}>{t(`status.${s}`)}</span>
      </p>
    );
  }
  const p = permiso(viewer.perfil, target, { destinatarios, requisitos, eco: viewer.eco });
  if (!p.ok) return <Candado motivo={p.motivo} para={p.para} accion={t(target === "feria" ? "openFeria" : "openCall")} />;
  return <ApplyForm target={target} id={id} declarar={(requisitos ?? []).filter((r) => r !== REQUISITO_ECO)} />;
}
