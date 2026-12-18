import { useTranslations } from "next-intl";
import { REQUISITO_ECO, type Destinatarios, type Requisito } from "@/lib/types";

/** A quién va dirigida (solo particulares / solo empresas / particulares y empresas) y sus requisitos. */
export function Requisitos({ destinatarios, requisitos }: { destinatarios: Destinatarios | null | undefined; requisitos: Requisito[] | null | undefined }) {
  const t = useTranslations("requisitos");
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
      <span className="rounded-md border-[1.5px] border-[#3D6E93] bg-cielo-suave px-1.5 py-0.5 font-bold text-[#2B4F6B]">
        {t(`destinatarios.${destinatarios ?? "ambos"}`)}
      </span>
      {(requisitos ?? []).map((r) => (
        <span
          key={r}
          className={`rounded-md border-[1.5px] px-1.5 py-0.5 font-bold ${r === REQUISITO_ECO ? "border-[#4F833B] bg-[#4F833B] text-crema" : "border-linea bg-crema text-tinta"}`}
        >
          {t(`r.${r}`)}
        </span>
      ))}
    </div>
  );
}
