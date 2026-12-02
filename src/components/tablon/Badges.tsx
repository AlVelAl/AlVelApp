import { getTranslations } from "next-intl/server";
import type { Badge } from "@/lib/types";

const COLORS: Record<Badge, string> = {
  socio: "bg-oliva text-crema",
  empresa_4r: "bg-ocre text-tinta",
  eco_regenerativa: "bg-cielo-suave text-tinta",
};

export async function Badges({ badges }: { badges: Badge[] }) {
  if (!badges.length) return null;
  const t = await getTranslations("badges");
  return (
    <span className="flex flex-wrap gap-1">
      {badges.map((b) => (
        <span key={b} className={`rounded-lg border-[1.5px] border-linea px-1.5 text-[12px] font-bold leading-5 ${COLORS[b]}`}>
          {t(b)}
        </span>
      ))}
    </span>
  );
}
