import { getTranslations } from "next-intl/server";
import { RETORNO_COLOR, type MapGoal } from "@/lib/types";

/** Las cuatro barras de los retornos en pequeño, como las barras de vida de un videojuego. */
export async function GoalsHud({ goals }: { goals: MapGoal[] }) {
  const [t, tr] = await Promise.all([getTranslations("mapa"), getTranslations("asociacion.returns")]);
  return (
    <span className="flex flex-col gap-1.5">
      <span className="font-pixel text-[16px] leading-none text-[#26261F]">{t("hudGoals")}</span>
      {goals.map((g) => {
        const pct = Math.max(0, Math.min(100, Math.round((g.current / g.target) * 100)));
        const color = RETORNO_COLOR[g.retorno];
        return (
          <span key={g.retorno} className="flex flex-col gap-0.5">
            <span className="flex items-center justify-between font-pixel text-[14px] leading-none" style={{ color }}>
              <span>{tr(`${g.retorno}.title`)}</span>
              <span>{pct}%</span>
            </span>
            <span className="flex h-3.5 gap-[1px] border-2 border-[#26261F] bg-[#3A3A30] p-[1px]">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} className="flex-1"
                  style={{ background: i < Math.round(pct / (100 / 12)) ? color : "transparent", boxShadow: i < Math.round(pct / (100 / 12)) ? "inset 0 1px 0 rgb(255 255 255 / 0.35)" : undefined }} />
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
