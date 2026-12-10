import { getTranslations } from "next-intl/server";
import type { Certification } from "@/lib/types";

const STYLE: Record<Certification, string> = {
  eco_regenerativa: "bg-cielo-suave text-tinta",
  empresa_4r: "bg-ocre text-tinta",
  ecologico: "bg-[#DCEBC9] text-tinta",
  socio: "bg-oliva text-crema",
};

/** Sellos y certificaciones de una empresa. */
export async function CertChips({ certs, big = false }: { certs: Certification[]; big?: boolean }) {
  if (!certs.length) return null;
  const t = await getTranslations("empresas.certs");
  return (
    <span className="flex flex-wrap gap-1">
      {certs.map((c) => (
        <span key={c} className={`rounded-lg border-[1.5px] border-linea px-1.5 font-bold ${big ? "text-[14px] leading-6" : "text-[12px] leading-5"} ${STYLE[c]}`}>
          {t(c)}
        </span>
      ))}
    </span>
  );
}
