import { getTranslations, setRequestLocale } from "next-intl/server";
import { SectionHeader } from "@/components/SectionHeader";
import { MapaVivo, type KindInfo, type MapPlace, type MapTown } from "@/components/mapa/MapaVivo";
import { MapGoals } from "@/components/mapa/MapGoals";
import { MapLegend } from "@/components/mapa/MapLegend";
import { getMapAvatars, getMapGoals, getMapItems } from "@/lib/data-mapa";
import { MAP_KINDS } from "@/lib/mapa/kinds";
import { photoFor } from "@/lib/mapa/photos";
import { MAP_H, MAP_W, project } from "@/lib/mapa/projection";
import { PLACES, ROADS } from "@/lib/mapa/geo";
import MUNIS from "@/lib/mapa/municipios.json";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "mapa" });
  return { title: t("title") };
}

/** El mapa vivo del territorio AlVelAl (Fase 4). */
export default async function MapaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const lang = locale === "en" ? "en" : "es";
  const [t, items, avatars, goals] = await Promise.all([getTranslations("mapa"), getMapItems(), getMapAvatars(), getMapGoals()]);
  const kinds: Record<string, KindInfo> = Object.fromEntries(
    MAP_KINDS.map((k) => [k.id, { name: k.name[lang], about: k.about[lang], retorno: k.retorno, photo: photoFor(k.photo) }]),
  );
  const towns: MapTown[] = MUNIS.map((m) => ({ name: m.name, size: m.size, ...project(m.lat, m.lng) }));
  const roads = ROADS.map((r) => {
    // puntos cada ~1 km para que los coches sigan el relieve
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < r.length - 1; i++) {
      const [la1, ln1] = r[i], [la2, ln2] = r[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(la2 - la1, (ln2 - ln1) * 0.8) / 0.01));
      for (let k = 0; k < n; k++) out.push(project(la1 + ((la2 - la1) * k) / n, ln1 + ((ln2 - ln1) * k) / n));
    }
    const [la, ln] = r[r.length - 1];
    out.push(project(la, ln));
    return out.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
  });
  const places: MapPlace[] = PLACES.map((p) => ({ key: p.key, name: p.name[lang], about: p.about[lang], big: p.big, photo: photoFor(p.photo), ...project(p.lat, p.lng) }));
  const round = <T extends { x: number; y: number }>(o: T) => ({ ...o, x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10 });

  return (
    <>
      <SectionHeader bubble="mapa" title={t("title")} subtitle={t("subtitle")} />
      <main className="mx-auto flex max-w-6xl flex-col gap-6 pt-4">
        <p className="mx-auto max-w-3xl px-4 text-[17px] leading-snug">{t("intro")}</p>
        <MapaVivo
          width={MAP_W}
          height={MAP_H}
          items={items.map(round)}
          kinds={kinds}
          avatars={avatars.map(round)}
          towns={towns.map(round)}
          roads={roads}
          places={places.map(round)}
        />
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4">
          <MapGoals goals={goals} />
          <MapLegend items={items} />
          <p className="text-[13px] text-gris">{t("credits")}</p>
        </div>
      </main>
    </>
  );
}
