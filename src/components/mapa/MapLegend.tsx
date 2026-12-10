import { getLocale, getTranslations } from "next-intl/server";
import { MAP_KINDS } from "@/lib/mapa/kinds";
import { RETORNO_COLOR, RETORNOS } from "@/lib/types";
import type { MapItem } from "@/lib/data-mapa";

/** Leyenda del mapa, como la del mapa «AlVelAl 2026»: qué es cada icono y cuántos hay. */
export async function MapLegend({ items }: { items: MapItem[] }) {
  const [t, tr, locale] = await Promise.all([getTranslations("mapa"), getTranslations("asociacion.returns"), getLocale()]);
  const lang = locale === "en" ? "en" : "es";
  const count: Record<string, number> = {};
  for (const i of items) count[i.kind] = (count[i.kind] ?? 0) + 1;
  const groups = [
    ...["natural", "economico", "inspiracion", "social"].map((r) => ({ key: r, title: t("legendReturn", { r: tr(`${r}.title`) }), color: RETORNO_COLOR[r as (typeof RETORNOS)[number]], kinds: MAP_KINDS.filter((k) => k.retorno === r) })),
    { key: "app", title: t("legendApp"), color: "#C9962A", kinds: MAP_KINDS.filter((k) => !k.retorno) },
  ];
  return (
    <section className="flex flex-col gap-3" aria-labelledby="leyenda">
      <h2 id="leyenda" className="font-pixel text-[26px] leading-tight">{t("legendTitle")}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.key} className="pixel-box bg-papel p-3">
            <h3 className="mb-2 font-bold" style={{ color: g.color }}>{g.title}</h3>
            <ul className="flex flex-col gap-1.5">
              {g.kinds.map((k) => (
                <li key={k.id} className="flex items-center gap-2 text-[15px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/art/mapa/iconos/${k.id}.png`} alt="" width={18} height={22} className="pixelated h-[22px] w-[18px] shrink-0" />
                  <span className="flex-1">{k.name[lang]}</span>
                  <span className="text-[13px] text-gris">{count[k.id] ?? 0}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="pixel-box bg-papel p-3">
        <h3 className="mb-2 font-bold">{t("zones")}</h3>
        <ul className="flex flex-col gap-2 text-[15px]">
          {(["natural", "mixta", "economica"] as const).map((z) => (
            <li key={z} className="flex gap-2">
              <span aria-hidden className="mt-1 inline-block h-3 w-3 shrink-0" style={{ background: { natural: "#2E7D32", mixta: "#D9A441", economica: "#9A4124" }[z] }} />
              <span><b>{t(`zone.${z}.name`)}.</b> {t(`zone.${z}.about`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
