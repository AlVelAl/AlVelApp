import "server-only";
import { createClient } from "./supabase/server";
import { getAnnouncements } from "./data";
import { getCompanies, getProjects } from "./data-fase3";
import { KIND_BY_ID, isMapKind, type MapKindId } from "./mapa/kinds";
import { photoFor } from "./mapa/photos";
import { insideTerritory, project } from "./mapa/projection";
import MUNIS from "./mapa/municipios.json";
import DEMO_POINTS from "./mapa/demo-puntos.json";
import CATS from "@data/mapa/categorias.json";
import { DESTACADOS_FIJOS, EMPRESAS_MAPA, SPRITES_POR_CATEGORIA } from "./mapa/datos";
import type { MapGoal, MapPoint, Retorno } from "./types";

/**
 * Todo lo que sale en el mapa del territorio, ya colocado en píxeles de la ilustración.
 * Junta: puntos de la leyenda (map_points), proyectos, noticias con lugar
 * y el Club AlVelAl. Si no hay base de datos, usa los datos de ejemplo.
 */

export type MapItem = {
  key: string;
  kind: MapKindId;
  retorno: Retorno | null;
  title: string;
  summary: string | null;
  x: number;
  y: number;
  /** Clave con la que el mapa horneado reconoce el punto (tipo@lat,lng): ver scripts/art/mapa_puntos.mts. */
  clave: string;
  /** Página de «Saber más». */
  href: string;
  photo: string | null;
  photoPage: string | null;
  photoCaption: string | null;
  place: string | null;
  date: string | null;
  /** Viene de las noticias (sale con un brillo para que se note). */
  fresh: boolean;
  /** Noticias: hasta cuándo sale en el mapa (AAAA-MM-DD). Pasada la fecha, desaparece. */
  until: string | null;
  /** Dibujo especial de AlVelAl (ruta dentro de public/art/mapa/sprites), si lo tiene. */
  sprite: string | null;
  /** Cartel distinto al de su categoría. */
  cartel: string | null;
  /** La ubicación está por confirmar. */
  verify: boolean;
};

export type MapAvatar = { id: string; name: string; avatar: string; x: number; y: number; place: string };

const MUNI = Object.fromEntries(MUNIS.map((m) => [m.id, m])) as Record<string, (typeof MUNIS)[number]>;
const DAY = 864e5;

export function muniCoords(id: string | null | undefined) {
  const m = id ? MUNI[id] : undefined;
  return m ? { lat: m.lat, lng: m.lng, name: m.name } : null;
}

/** Desplaza un poco un punto (siempre igual para la misma clave) para que no se monten. */
function jitter(lat: number, lng: number, key: string, km = 0.9) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const a = ((h >>> 0) % 360) * (Math.PI / 180);
  const d = (((h >>> 9) % 100) / 100) * km;
  return { lat: lat + (d * Math.sin(a)) / 111, lng: lng + (d * Math.cos(a)) / 88 };
}

function demoPoints(): MapPoint[] {
  return (DEMO_POINTS as { kind: string; title: string; summary: string | null; lat: number; lng: number; municipality_id: string }[]).map((p, i) => ({
    id: i + 1, kind: p.kind, title: p.title, summary: p.summary, body: null, lat: p.lat, lng: p.lng,
    municipality_id: p.municipality_id, photo_url: null, url: null, published: true,
    created_at: new Date(Date.now() - (i % 60) * DAY).toISOString(),
  }));
}

export async function getMapPoints(opts: { all?: boolean } = {}): Promise<MapPoint[]> {
  const sb = await createClient();
  if (!sb) return demoPoints();
  let q = sb.from("map_points").select("*").order("id").limit(2000);
  if (!opts.all) q = q.eq("published", true);
  const { data, error } = await q;
  if (error) return demoPoints(); // aún sin la migración 0009
  return (data ?? []) as MapPoint[];
}

export async function getMapPoint(id: number): Promise<MapPoint | null> {
  if (!Number.isFinite(id)) return null;
  const sb = await createClient();
  if (!sb) return demoPoints().find((p) => p.id === id) ?? null;
  const { data, error } = await sb.from("map_points").select("*").eq("id", id).maybeSingle();
  if (error) return demoPoints().find((p) => p.id === id) ?? null;
  return (data as MapPoint) ?? null;
}

export const DEMO_GOALS: MapGoal[] = [
  { retorno: "natural", goal: "Ejemplo: hectáreas de suelo en regeneración", current: 6200, target: 10000, unit: "ha",
    achievements: "Ejemplo: 42 km de setos plantados\nEjemplo: 18 charcas y aljibes recuperados\nEjemplo: 3 laderas reforestadas en zonas naturales" },
  { retorno: "economico", goal: "Ejemplo: fincas y empresas con venta conjunta", current: 58, target: 100, unit: "socios",
    achievements: "Ejemplo: marca de almendra regenerativa en marcha\nEjemplo: 2 centros de procesamiento\nEjemplo: 19 empresas asociadas" },
  { retorno: "social", goal: "Ejemplo: personas formadas en el territorio", current: 740, target: 1000, unit: "personas",
    achievements: "Ejemplo: banco de maquinaria con 5 máquinas\nEjemplo: 12 municipios en el manifiesto\nEjemplo: alianza con 20 colegios" },
  { retorno: "inspiracion", goal: "Ejemplo: personas en festivales y rutas", current: 3100, target: 5000, unit: "personas",
    achievements: "Ejemplo: 4 festivales al año\nEjemplo: 2 rutas del Estraperlo señalizadas\nEjemplo: paisajes sonoros grabados en 8 pueblos" },
];

export async function getMapGoals(): Promise<MapGoal[]> {
  const sb = await createClient();
  if (!sb) return DEMO_GOALS;
  const { data, error } = await sb.from("map_goals").select("*");
  if (error || !data?.length) return DEMO_GOALS;
  const order = ["natural", "economico", "social", "inspiracion"];
  return (data as MapGoal[])
    .map((g) => ({ ...g, current: Number(g.current), target: Number(g.target) }))
    .sort((a, b) => order.indexOf(a.retorno) - order.indexOf(b.retorno));
}

export async function getMapAvatars(): Promise<MapAvatar[]> {
  const sb = await createClient();
  if (!sb) return DEMO_AVATARS.map((a) => place(a.id, a.name, a.avatar, a.muni)).filter(Boolean) as MapAvatar[];
  const { data, error } = await sb
    .from("profiles")
    .select("id, public_name, avatar, municipality_id")
    .eq("show_on_map", true)
    .not("avatar", "is", null)
    .not("municipality_id", "is", null)
    .is("blocked_at", null)
    .limit(300);
  if (error) return [];
  return (data ?? []).map((p) => place(p.id, p.public_name, p.avatar, p.municipality_id)).filter(Boolean) as MapAvatar[];
}

const DEMO_AVATARS = [
  { id: "d1", name: "Lucía (ejemplo)", avatar: "agricultora", muni: "velez-blanco" },
  { id: "d2", name: "Paco (ejemplo)", avatar: "agricultor", muni: "huescar" },
  { id: "d3", name: "Carmen (ejemplo)", avatar: "pastora", muni: "orce" },
  { id: "d4", name: "Antonio (ejemplo)", avatar: "apicultor", muni: "maria" },
  { id: "d5", name: "Marta (ejemplo)", avatar: "tecnica", muni: "baza" },
  { id: "d6", name: "José (ejemplo)", avatar: "abuelo", muni: "caravaca-de-la-cruz" },
  { id: "d7", name: "Inés (ejemplo)", avatar: "ciclista", muni: "guadix" },
  { id: "d8", name: "Hugo (ejemplo)", avatar: "nino", muni: "cullar" },
];

/** El avatar pasea cerca del centro de su municipio, nunca en su ubicación real. */
function place(id: string, name: string, avatar: string | null, muni: string | null): MapAvatar | null {
  const m = muniCoords(muni);
  if (!m || !avatar) return null;
  const j = jitter(m.lat, m.lng, id, 1.2);
  const { x, y } = project(j.lat, j.lng);
  return { id, name, avatar, x, y, place: m.name };
}

const TREN_HITOS = [
  {
    key: "tren-ferrocarril", cartel: "tren", lat: 37.3, lng: -3.13,
    title: "Línea de tren Linares-Baeza – Almería",
    subtitulo: "La única línea de tren en servicio en el territorio",
    texto: "La línea de tren que une Linares-Baeza con Almería cruza el territorio por la comarca de Guadix. En Guadix enlaza, a pocos kilómetros, con la línea de Granada, y desde allí sigue por el llano del Marquesado, pasando por La Calahorra y Huéneja, camino de Almería. La gestiona Adif y por ella circulan trenes de Renfe. Es la única línea de tren que sigue funcionando en estas comarcas.",
  },
  {
    key: "tren-via_verde_almanzora", cartel: "via_verde", lat: 37.49, lng: -2.77,
    title: "Vía Verde Baza – Valle del Almanzora",
    subtitulo: "Una antigua vía de tren que hoy es vía verde, y que muchos quieren que vuelva a ser tren",
    texto: "Por aquí pasaba el ferrocarril que unía Guadix y Baza con el valle del Almanzora y Lorca: el enlace directo entre Andalucía oriental y el Levante. Lo cerraron a finales de 1984, tras casi noventa años de servicio, y desmantelaron las vías. Hoy parte de su trazado es la Vía Verde del Ferrocarril Guadix-Almendricos, un camino para andar y pedalear entre Baza y el Almanzora.\n\nLa reivindicación: los pueblos y colectivos de la comarca (Amigos del Ferrocarril Comarca de Baza, Comarca de Guadix por el Tren y otros) piden que vuelva el tren. Cada 31 de diciembre se concentran en la antigua estación de Baza para recordarlo. En 2021 el Gobierno encargó el estudio informativo de la línea Guadix-Baza-Almanzora-Lorca, y en 2024 alcaldes de las comarcas de Guadix, Baza y Huéscar se reunieron en Baza para seguir reclamándola.",
  },
  {
    key: "tren-via_verde_noroeste", cartel: "via_verde", lat: 38.106, lng: -1.86,
    title: "Vía Verde del Noroeste",
    subtitulo: "El antiguo tren de Murcia a Caravaca, hoy camino de peregrinos",
    texto: "La Vía Verde del Noroeste recorre el trazado del antiguo ferrocarril Murcia–Caravaca de la Cruz. Se construyó entre 1925 y 1931, empezó a funcionar en 1933 y cerró en 1971, cuando la carretera le ganó la partida. Hoy es un camino natural de unos 78 km, que en el territorio pasa por Bullas, Cehegín y Caravaca, y que también sirve de camino de peregrinación a Caravaca. Termina en la antigua estación de Caravaca, convertida en albergue.",
  },
];

function item(
  key: string, kind: MapKindId, title: string, summary: string | null, lat: number, lng: number,
  href: string, opts: { photo?: string | null; place?: string | null; date?: string | null; fresh?: boolean; until?: string | null; retorno?: Retorno | null; sprite?: string | null; cartel?: string | null; verify?: boolean } = {},
): MapItem {
  const k = KIND_BY_ID[kind];
  const ph = photoFor(k.photo);
  const own = opts.photo ?? null;
  const { x, y } = project(lat, lng);
  return {
    key, kind, retorno: opts.retorno !== undefined ? opts.retorno : k.retorno, title, summary, x, y, href,
    clave: `${kind}@${lat.toFixed(5)},${lng.toFixed(5)}`,
    photo: own ?? ph?.src ?? null,
    photoPage: own ? null : ph?.page ?? null,
    photoCaption: own ? null : ph?.caption ?? null,
    place: opts.place ?? null, date: opts.date ?? null, fresh: Boolean(opts.fresh), until: opts.until ?? null,
    sprite: opts.sprite ?? null, cartel: opts.cartel ?? null, verify: Boolean(opts.verify),
  };
}

/** Los antiguos «Proyectos» del mapa pasan a la categoría que les toca (data/mapa/categorias.json). */
function projectCategory(title: string, retornos: Retorno[]): MapKindId {
  const t = title.toLowerCase();
  for (const [word, cat] of Object.entries(CATS.proyectos_a_categoria)) {
    if (word !== "_nota" && t.includes(word) && isMapKind(cat)) return cat;
  }
  const r = retornos[0] ?? "natural";
  const cat = (CATS.por_retorno as Record<string, string>)[r];
  return cat && isMapKind(cat) ? cat : "restauracion";
}

export async function getMapItems(): Promise<MapItem[]> {
  const [points, projects, news, companies] = await Promise.all([
    getMapPoints(),
    getProjects(),
    getAnnouncements({ limit: 60 }),
    getCompanies(),
  ]);
  const out: MapItem[] = [];
  for (const p of points) {
    // Las empresas del mapa son las mismas que las del Club AlVelAl (antes Empresas 4R): salen de allí, no de los puntos sueltos.
    if (!isMapKind(p.kind) || p.kind === "empresa") continue;
    out.push(item(`p${p.id}`, p.kind, p.title, p.summary, p.lat, p.lng, `/mapa/punto/${p.id}`, {
      photo: p.photo_url, place: muniCoords(p.municipality_id)?.name ?? null,
    }));
  }
  for (const pr of projects) {
    const m = muniCoords(pr.municipality_id);
    const ll = pr.lat != null && pr.lng != null ? { lat: pr.lat, lng: pr.lng } : m ? jitter(m.lat, m.lng, `pr${pr.id}`) : null;
    if (!ll) continue;
    out.push(item(`pr${pr.id}`, projectCategory(pr.title, pr.retornos), pr.title, pr.summary, ll.lat, ll.lng, `/alvelal/proyectos/${pr.id}`, {
      photo: pr.photos[0] ?? null, place: pr.place ?? m?.name ?? null, date: pr.created_at,
    }));
  }
  for (const a of news) {
    if (a.lat == null || a.lng == null) continue;
    const kind: MapKindId = a.map_kind && isMapKind(a.map_kind) ? a.map_kind : "noticia";
    // Sale hasta su fecha (closes_at) o, si no tiene, 30 días desde que se publicó.
    const until = a.closes_at ?? new Date(new Date(a.created_at).getTime() + 30 * DAY).toISOString().slice(0, 10);
    if (until < new Date().toISOString().slice(0, 10)) continue;
    out.push(item(`n${a.id}`, kind, a.title, a.body ? a.body.slice(0, 220) : null, a.lat, a.lng, `/noticias/${a.id}`, {
      date: a.created_at, fresh: true, until, retorno: null,
    }));
  }
  for (const c of companies) {
    if (c.slug) continue; // las del mapa (data/mapa/empresas.json) ya van abajo, en su sitio exacto
    const m = muniCoords(c.municipality_id);
    if (!m) continue;
    const j = jitter(m.lat, m.lng, `c${c.id}`, 1.4);
    out.push(item(`c${c.id}`, "empresa", c.name, c.summary, j.lat, j.lng, `/club/${c.id}`, {
      photo: c.photos?.[0] ?? null, place: m.name,
    }));
  }
  // Empresas asociadas y proyectos fijos de data/mapa (los fijos sustituyen a los puntos de su categoría)
  // Miguel (17-12): solo hay una Almendrehesa (la empresa, con el dibujo de Zújar): fuera los puntos sueltos de esa categoría
  const fijos = new Set([...DESTACADOS_FIJOS.map((d) => d.categoria), "almendrehesa"]);
  const all = out.filter((i) => !fijos.has(i.kind));
  for (const d of [...DESTACADOS_FIJOS, ...EMPRESAS_MAPA]) {
    if (d.lat == null || d.lon == null || !isMapKind(d.categoria)) continue;
    const m = muniCoords(d.municipio);
    // Las empresas asociadas llevan a su ficha del Club AlVelAl
    const href = EMPRESAS_MAPA.includes(d) ? `/club/${d.id}` : d.enlace ?? "/mapa";
    all.push(item(`d-${d.id}`, d.categoria, d.nombre, d.descripcion || null, d.lat, d.lon, href, {
      photo: d.foto, place: m?.name ?? null, sprite: d.sprite, cartel: d.cartel ?? null, verify: d.verificar_ubicacion,
    }));
  }
  // Los dos técnicos de AlVelAl (Miguel, 16-12): van en su vehículo de un sitio a otro (los mueve Vida); salen de Vélez-Rubio
  all.push(item("tec-natural", "tecnico_natural", "Técnico de zonas naturales de AlVelAl", "Seguro que va a un monitoreo…",
    37.648, -2.072, "/alvelal", { place: "AlVelAl" }));
  all.push(item("tec-agricola", "tecnico_agricola", "Técnico agrícola de AlVelAl", "Seguro que va a un asesoramiento…",
    37.648, -2.072, "/servicios/asesoramiento", { place: "AlVelAl" }));
  // El tren y las vías verdes (Miguel, 16-12, v4): un hito por línea, con su cartel en una estación (la app lo pone
  // en la casilla de esa estación, ver colocados.json «tren»). El subtítulo va en «place».
  for (const t of TREN_HITOS) {
    all.push(item(t.key, "tren", t.title, t.texto, t.lat, t.lng, "/mapa", { place: t.subtitulo, cartel: t.cartel }));
  }
  // Dibujo por categoría (p. ej. replantación solo en 5 puntos; el resto, con cartel)
  const used: Record<string, number> = {};
  for (const i of all) {
    const sp = SPRITES_POR_CATEGORIA[i.kind];
    if (!sp || i.sprite || i.until) continue;
    used[i.kind] = (used[i.kind] ?? 0) + 1;
    if (sp.max == null || used[i.kind] <= sp.max) i.sprite = sp.sprite;
  }
  // Solo lo que cae en el territorio (o muy cerca)
  return all.filter((i) => i.x > -20 && i.y > -20);
}

export { insideTerritory };
