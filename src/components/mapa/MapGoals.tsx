import { getLocale, getTranslations } from "next-intl/server";
import { RETORNO_COLOR, type MapGoal } from "@/lib/types";

/** Las cuatro barras de objetivos del territorio, una por retorno, con sus logros. */
export async function MapGoals({ goals }: { goals: MapGoal[] }) {
  const [t, tr, locale] = await Promise.all([getTranslations("mapa"), getTranslations("asociacion.returns"), getLocale()]);
  const fmt = new Intl.NumberFormat(locale === "en" ? "en-GB" : "es-ES");
  return (
    <section className="flex flex-col gap-3" aria-labelledby="objetivos">
      <h2 id="objetivos" className="font-pixel text-[26px] leading-tight">{t("goalsTitle")}</h2>
      <p className="text-[15px] text-gris">{t("goalsIntro")}</p>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {goals.map((g) => {
          const pct = Math.max(0, Math.min(100, Math.round((g.current / g.target) * 100)));
          const color = RETORNO_COLOR[g.retorno];
          const logros = (g.achievements ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
          return (
            <li key={g.retorno} className="pixel-box flex flex-col gap-2 bg-papel p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-[3px] px-2 font-pixel text-[18px] text-crema" style={{ background: color }}>
                  {tr(`${g.retorno}.title`)}
                </span>
                <span className="font-pixel text-[22px]" style={{ color }}>{pct}%</span>
              </div>
              <p className="font-bold leading-snug">{g.goal}</p>
              {/* Barra en pixel art: 20 bloques */}
              <div className="flex h-6 gap-[2px] border-2 p-[2px]" style={{ borderColor: color, background: "#F3EAD6" }}
                role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={g.goal}>
                {Array.from({ length: 20 }, (_, i) => (
                  <span key={i} className="flex-1" style={{ background: i < Math.round(pct / 5) ? color : "transparent", boxShadow: i < Math.round(pct / 5) ? "inset 0 2px 0 rgb(255 255 255 / 0.25), inset 0 -2px 0 rgb(0 0 0 / 0.2)" : undefined }} />
                ))}
              </div>
              <p className="text-[14px] text-gris">
                {t("goalNumbers", { current: fmt.format(g.current), target: fmt.format(g.target), unit: g.unit ?? "" })}
              </p>
              {logros.length ? (
                <div>
                  <p className="text-[14px] font-bold">{t("achievements")}</p>
                  <ul className="mt-1 flex flex-col gap-1 text-[15px]">
                    {logros.map((l) => (
                      <li key={l} className="flex gap-2">
                        <span aria-hidden className="mt-2 inline-block h-2 w-2 shrink-0" style={{ background: color }} />
                        {l}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
