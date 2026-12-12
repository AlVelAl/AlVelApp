import { getTranslations, setRequestLocale } from "next-intl/server";
import { MapaVivo, type KindInfo, type MapComarca, type MapLandmark, type MapPark, type MapRoute, type MapPlace, type MapRoad, type MapTown } from "@/components/mapa/MapaVivo";
import { getMapAvatars, getMapItems } from "@/lib/data-mapa";
import { mapaPixel, mapaTexto } from "@/lib/mapa/fonts";
import { MAP_KINDS } from "@/lib/mapa/kinds";
import { photoFor } from "@/lib/mapa/photos";
import { MAP_H, MAP_W, carcavaCells, hasTown, project, projectLine, townXY } from "@/lib/mapa/projection";
import { PLACES } from "@/lib/mapa/geo";
import MUNIS from "@/lib/mapa/municipios.json";
import COMARCAS from "@data/mapa/comarcas.json";
import CARRETERAS from "@data/mapa/carreteras.geojson.json";
import PARQUES from "@data/mapa/parques.geojson.json";
import { demoMunicipalities } from "@/lib/demo/municipalities";
import { CARCAVAS_ZONAS, HITOS_TERRITORIO, RUTAS_MAPA } from "@/lib/mapa/datos";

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
  // Carreteras de OpenStreetMap, ya en píxeles del mapa: «x,y x,y …» por tramo
  const pts = (l: number[][]) => l.map(([ln, la]) => { const q = projectLine(la, ln); return `${Math.round(q.x)},${Math.round(q.y)}`; }).join(" ");
  const roads: MapRoad[] = CARRETERAS.features.map((f) => ({ t: f.properties.tipo as MapRoad["t"], p: pts(f.geometry.coordinates) }));
  const parks: MapPark[] = PARQUES.features.map((f) => {
    const polys = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    const d = polys.map((poly) => poly.map((ring) => `M${pts(ring).replace(/ /g, "L")}Z`).join("")).join("");
    const e = project(f.properties.etiqueta[0], f.properties.etiqueta[1]);
    return { name: f.properties.corto, d, x: Math.round(e.x), y: Math.round(e.y) };
  });
  const places: MapPlace[] = PLACES.filter((p) => !["maria", "baza", "castril", "nevada"].includes(p.key)).map((p) => ({ key: p.key, name: p.name[lang], about: p.about[lang], big: p.big, photo: photoFor(p.photo), ...project(p.lat, p.lng) }));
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
      lines: c.lineas.map((l) => l.map(([la, ln]) => { const q = projectLine(la, ln); return [r1(q.x), r1(q.y)] as [number, number]; })),
    };
  });
  // Hitos del territorio, cárcavas del Geoparque y rutas animadas
  const muniName = (id: string | null) => MUNIS.find((m) => m.id === id)?.name ?? null;
  const landmarks: MapLandmark[] = HITOS_TERRITORIO.filter((h) => h.lat != null && h.lon != null).map((h) => ({
    key: h.id, name: h.nombre, about: h.descripcion, place: muniName(h.municipio), sprite: h.sprite!, ...project(h.lat!, h.lon!),
  }));
  const carcavas = carcavaCells(
    CARCAVAS_ZONAS.map((id) => MUNIS.find((m) => m.id === id)).filter(Boolean).map((m) => ({ lat: m!.lat, lng: m!.lng })), 6, 45,
  );
  const routes: MapRoute[] = RUTAS_MAPA.map((r) => ({
    id: r.id, kind: r.categoria, sprite: r.sprite, spriteLeft: r.sprite_izquierda, speed: r.velocidad_px_s,
    pts: r.puntos.map(([la, ln]) => { const q = projectLine(la, ln); return [Math.round(q.x), Math.round(q.y)] as [number, number]; }),
  }));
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
      parks={parks}
      landmarks={landmarks.map(round)}
      carcavas={carcavas}
      routes={routes}
      places={places.map(round)}
    />
  );
}
