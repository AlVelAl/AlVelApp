import { getTranslations, setRequestLocale } from "next-intl/server";
import { MapaVivo, type KindInfo, type MapComarca, type MapPlace, type MapTown } from "@/components/mapa/MapaVivo";
import { getMapAvatars, getMapItems } from "@/lib/data-mapa";
import { mapaPixel, mapaTexto } from "@/lib/mapa/fonts";
import { MAP_KINDS } from "@/lib/mapa/kinds";
import { photoFor } from "@/lib/mapa/photos";
import { MAP_H, MAP_W, hasTown, project, townXY } from "@/lib/mapa/projection";
import { PLACES, ROADS } from "@/lib/mapa/geo";
import MUNIS from "@/lib/mapa/municipios.json";
import COMARCAS from "@data/mapa/comarcas.json";
import { demoMunicipalities } from "@/lib/demo/municipalities";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "mapa" });
  return { title: t("title") };
}

/** El mapa del territorio AlVelAl. */
export default async function MapaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const lang = locale === "en" ? "en" : "es";
  const [t, items, avatars] = await Promise.all([getTranslations("mapa"), getMapItems(), getMapAvatars()]);
  const kinds: Record<string, KindInfo> = Object.fromEntries(
    MAP_KINDS.map((k) => [k.id, { name: k.name[lang], about: k.about[lang], retorno: k.retorno, photo: photoFor(k.photo) }]),
  );
  const towns: MapTown[] = MUNIS.filter((m) => hasTown(m.name)).map((m) => ({ name: m.name, size: m.size, ...townXY(m.name, m.lat, m.lng) }));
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
  // Comarcas: límites (IGN) y a qué comarca va cada punto (la del municipio más cercano)
  const slugC = (n: string) => COMARCAS.comarcas.find((c) => c.nombre === n)?.id ?? "";
  const comOfMuni = Object.fromEntries(demoMunicipalities.map((m) => [m.id, slugC(m.comarca)]));
  const muniXY = MUNIS.map((m) => ({ com: comOfMuni[m.id] ?? "", ...project(m.lat, m.lng) })).filter((m) => m.com);
  const comOf = (x: number, y: number) => {
    let best = "", d = Infinity;
    for (const m of muniXY) { const e = (m.x - x) ** 2 + (m.y - y) ** 2; if (e < d) { d = e; best = m.com; } }
    return best;
  };
  const r1 = (v: number) => Math.round(v);
  const comarcas: MapComarca[] = COMARCAS.comarcas.map((c) => {
    const ctr = project(c.centro[0], c.centro[1]);
    return {
      id: c.id, name: c.nombre, x: r1(ctr.x), y: r1(ctr.y),
      lines: c.lineas.map((l) => l.map(([la, ln]) => { const q = project(la, ln); return [r1(q.x), r1(q.y)] as [number, number]; })),
    };
  });
  const round = <T extends { x: number; y: number }>(o: T) => ({ ...o, x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10 });

  return (
    <MapaVivo
      title={t("title")}
      credits={t("credits")}
      fontClass={`${mapaPixel.variable} ${mapaTexto.variable}`}
      width={MAP_W}
      height={MAP_H}
      items={items.map((i) => ({ ...round(i), com: comOf(i.x, i.y) }))}
      comarcas={comarcas}
      kinds={kinds}
      avatars={avatars.map(round)}
      towns={towns.map(round)}
      roads={roads}
      places={places.map(round)}
    />
  );
}
