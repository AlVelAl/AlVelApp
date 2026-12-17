"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { HomeButton } from "@/components/HomeButton";
import type { MapAvatar, MapItem } from "@/lib/data-mapa";
import { MAP_SAFE, MAP_TILES, conV } from "@/lib/mapa/projection";
import { SpriteImg } from "./sprites";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Vida, colocaFijos, colocaCeldas, LEYENDA_ANIMADA, type TecnicoVida } from "./Vida";
import { cargarSuelo, cima, idx, prof, type Suelo } from "@/lib/mapa/suelo";
import COLOCADOS from "@data/mapa/colocados.json";
import {
  CATEGORIA, CATEGORIAS, enRetorno, GRUPO_COLOR, burbuja, RETORNOS, retornosData, cartel, cartelSinPoste, cifra, destacado, hitoActual, medallon,
  type Grupo, type Indicador, type Lang, type RetornoId,
} from "@/lib/mapa/retornos";

const TILE_SET = new Set(MAP_TILES.list.split(","));

/** Encuadre: nunca se ve nada fuera del mapa. La escala mínima (f) llena la pantalla y el
 *  encuadre no sale del rectángulo sin huecos (MAP_SAFE). */
function clampTo(v: { s: number; x: number; y: number }, w: number, h: number, f: number) {
  const [sx0, sy0, sx1, sy1] = MAP_SAFE;
  const s = Math.min(Math.max(v.s, f), MAX_S);
  const x = Math.min(-sx0 * s, Math.max(w - sx1 * s, v.x));
  const y = Math.min(-sy0 * s, Math.max(h - sy1 * s, v.y));
  return { s, x, y };
}

export type KindInfo = {
  name: string;
  about: string;
  retorno: RetornoId | null;
  photo: { src: string; page: string; caption: string } | null;
};
export type MapPlace = { key: string; name: string; about: string; x: number; y: number; photo: KindInfo["photo"]; big: boolean };
export type MapTown = { name: string; x: number; y: number; size: number };
export type MapRoad = { t: "autovia" | "principal" | "secundaria"; p: string };
export type MapPark = { name: string; x: number; y: number };
export type MapLandmark = { key: string; name: string; about: string; place: string | null; sprite: string; x: number; y: number };
export type MapRoute = { id: string; kind: string; sprite: string; spriteLeft: string; speed: number; pts: [number, number][] };
export type MapComarca = { id: string; name: string; x: number; y: number; municipios: number; resumen: string };
type Pin = MapItem & { com?: string };
/** Lo que se pinta: un punto suelto o una burbuja con varios. */
type Mark =
  | { t: "one"; i: Pin }
  | { t: "group"; key: string; x: number; y: number; g: Grupo; items: Pin[]; slot?: number; slots?: number; com?: string };

/** Niveles de zoom: Z0 (todo el territorio), Z1 (comarca), Z2 (de cerca). */
const Z1 = 0.03;
const Z2 = 0.07;
/** Distancia en pantalla por debajo de la cual los puntos se juntan en una burbuja. */
const CLUSTER_PX = 40;

function mayoria(items: Pin[]): Grupo {
  const c: Partial<Record<Grupo, number>> = {};
  for (const i of items) { const g = grupoOf(i); c[g] = (c[g] ?? 0) + 1; }
  return (Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]) as Grupo;
}

/** Las tres zonas del paisaje. El nombre de cada una sale de un solo sitio: messages/*.json (mapa.zone.<id>). */
type Zone = "natural" | "combinada" | "economica";
type Selected =
  | { t: "item"; item: MapItem }
  | { t: "avatar"; a: MapAvatar }
  | { t: "place"; p: MapPlace }
  | { t: "landmark"; l: MapLandmark };

const ZONES: Zone[] = ["natural", "combinada", "economica"];
/** Versión de las escenas de las zonas: súbela al cambiar los GIF, para que el navegador no enseñe los de antes. */
const ESCENAS_V = "2";
const ZONE_COLOR: Record<Zone, string> = { natural: "#6c9c44", combinada: "#d49a3c", economica: "#9A4124" };
const MAX_S = 1.5;
/** Carteles de las salidas: a su tamaño (12 px) justo al aparecer (Z1), crecen con el zoom y como mucho llegan a ×2,5.
 *  scripts/art/mapa_voxel.py (CARTEL_*) usa estas medidas para que no pisen el territorio. */
const CARTEL_MAX = 1.6;
/** Dibujos y baldosas de la leyenda ya horneados en el mapa, por la clave del punto (tipo@lat,lng): mapa_voxel.py. */
const FIJOS_H = (COLOCADOS as unknown as { fijos?: Record<string, [number, number, number, number]> }).fijos ?? {};
const CELDAS_H = (COLOCADOS as unknown as { celdas?: Record<string, [number, number]> }).celdas ?? {};
/** El tren y las vías verdes (Miguel, 16-12, v4): trazado de cada línea y sus estaciones, como las dejó mapa_voxel.py. */
type LineaTrenH = { celdas: [number, number][]; puntos: [number, number][]; estaciones: [number, number, string, number, number, number][] };
const TREN_L = (COLOCADOS as unknown as { tren?: Record<string, LineaTrenH> }).tren ?? {};
/** Cada hito de línea lleva su cartel en una estación. */
const TREN_HITO: Record<string, [string, string]> = {
  "tren-ferrocarril": ["ferrocarril", "Guadix"],
  "tren-via_verde_almanzora": ["via_verde_almanzora", "Baza"],
  "tren-via_verde_noroeste": ["via_verde_noroeste", "Caravaca"],
};
const estacionDe = (key: string) => {
  const h = TREN_HITO[key];
  const e = h ? TREN_L[h[0]]?.estaciones.find((x) => x[2].includes(h[1])) : undefined;
  return e ? { x: e[4], y: e[5] } : null;
};
/** Lo que se mueve por el mapa con su icono encima (no tiene sitio fijo). */
const MOVILES = new Set(["estraperlo", "tecnico_natural", "tecnico_agricola"]);
const clavePunto = (i: { clave: string }) => i.clave;
const CARTELES = ((COLOCADOS as unknown as { carteles?: [string, number, number, string, number?, number?][] }).carteles ?? []);
/** Nombre del dibujo si es un hito especial (escena animada de 2 × 2): «vida/proyectos/hitos/manifiesto_tira.png» → «manifiesto». */
function hitoEspecial(src: string | null | undefined) {
  const m = src?.match(/vida\/proyectos\/hitos\/(.+)_tira\.png$/);
  return m ? m[1] : null;
}
/** A partir de este zoom se cargan los trozos del mapa a tamaño real. */
const TILE_S = 0.075;
const INK = "#5c3c2c";
const LOGO = "/art/mapa/sprites/interfaz/marca/logo-alvelal.png";
const BRUJULA = "/art/mapa/sprites/interfaz/marca/brujula.png";
const EXCLAMACION = "/art/mapa/sprites/interfaz/marca/exclamacion.png";

/** Grupo de un punto: su retorno, o «noticias» si viene de las noticias. */
function grupoOf(i: MapItem): Grupo {
  if (i.until || i.kind === "noticia" || i.kind === "plantacion" || i.kind === "jornada" || i.kind === "evento") return "noticias";
  return i.retorno ?? "noticias";
}

export function MapaVivo({
  width, height, items: itemsTodos, kinds, avatars, towns, parks, places, comarcas, borders, landmarks, routes, title, credits, fontClass,
}: {
  landmarks: MapLandmark[];
  routes: MapRoute[];
  comarcas: MapComarca[];
  borders: [number, number][][];
  parks: MapPark[];
  title: string;
  credits: string;
  fontClass?: string;
  width: number;
  height: number;
  items: Pin[];
  kinds: Record<string, KindInfo>;
  avatars: MapAvatar[];
  towns: MapTown[];
  places: MapPlace[];
}) {
  // (Miguel, 16-12) de la ruta del Estraperlo solo queda la fila que anda: un solo punto, sin carteles ni dibujos
  const items = useMemo(() => {
    let hay = false;
    return itemsTodos.filter((i) => i.kind !== "estraperlo" || (!hay && (hay = true)))
      // el cartel de cada línea de tren, en su estación
      .map((i) => { const e = i.kind === "tren" ? estacionDe(i.key) : null; return e ? { ...i, ...e } : i; });
  }, [itemsTodos]);
  const t = useTranslations("mapa");
  const lang: Lang = useLocale() === "en" ? "en" : "es";
  const RETORNOS_DATA = useMemo(() => retornosData(lang), [lang]);
  const router = useRouter();
  const pathname = usePathname();
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ s: 0.5, x: 0, y: 0 });
  const [fit, setFit] = useState(0.5);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [ret, setRet] = useState<RetornoId | null>(null);
  // Miguel (14-12): en «En el mapa», al pulsar una fila solo quedan en el mapa los puntos de esa categoría
  const [solo, setSolo] = useState<string | null>(null);
  const [panel, setPanel] = useState<"retorno" | "noticias" | null>(null);
  const [comarcaSel, setComarcaSel] = useState<string | null>(null);
  const [hoverRet, setHoverRet] = useState<RetornoId | null>(null);
  const [tab, setTab] = useState<"resumen" | "objetivos" | "mapa">("resumen");
  const [zone, setZone] = useState<Zone | null>(null);
  const [infoTerr, setInfoTerr] = useState<null | "raton" | "fijo">(null);
  const [sel, setSel] = useState<Selected | null>(null);
  const [photoOk, setPhotoOk] = useState<Record<string, boolean>>({});
  const viewRef = useRef(view);
  const iconoEstraperlo = useRef<HTMLButtonElement>(null);
  viewRef.current = view;
  const [suelo, setSuelo] = useState<Suelo | null>(null);
  useEffect(() => { cargarSuelo().then(setSuelo).catch(() => {}); }, []);

  // ---------- encuadre ----------
  const clamp = useCallback(
    (v: { s: number; x: number; y: number }, w = size.w, h = size.h, f = fit) => clampTo(v, w, h, f),
    [size.w, size.h, fit],
  );
  // Solo en desarrollo (o con ?pruebas en la dirección): ir a un punto del mapa desde las pruebas (window.__mapaIr(x, y, s))
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && !window.location.search.includes("pruebas")) return;
    (window as unknown as { __mapaIr: (x: number, y: number, s: number) => void }).__mapaIr = (x, y, s2) =>
      setView(clamp({ s: s2, x: size.w / 2 - x * s2, y: size.h / 2 - y * s2 }));
  }, [clamp, size]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const [sx0, sy0, sx1, sy1] = MAP_SAFE;
      const f = Math.max(w / (sx1 - sx0), h / (sy1 - sy0));   // alejado del todo, el mapa llena la pantalla
      setSize({ w, h });
      setFit(f);
      // En móvil se empieza más cerca, centrado en el altiplano
      // (alejado del todo se ve el borde blanco y el mar; se empieza un poco más cerca)
      const s0 = w < 640 ? Math.max(f, (h / height) * 1.5) : f * 1.08;
      const cx = width * 0.5, cy = height * 0.52;
      setView((v) => (v.s === 0.5 && v.x === 0 ? clampTo({ s: s0, x: w / 2 - cx * s0, y: h / 2 - cy * s0 }, w, h, f) : v));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);

  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      setView((v) => {
        const s = Math.min(Math.max(v.s * factor, fit), MAX_S);
        const k = s / v.s;
        return clamp({ s, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
      });
    },
    [clamp, fit],
  );

  // ---------- arrastrar, rueda y pellizco ----------
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef({ moved: 0, startDist: 0, startS: 1, lastX: 0, lastY: 0 });
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-nodrag]")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current.moved = 0;
    drag.current.lastX = e.clientX;
    drag.current.lastY = e.clientY;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      drag.current.startDist = Math.hypot(a.x - b.x, a.y - b.y);
      drag.current.startS = viewRef.current.s;
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = stage.current!.getBoundingClientRect();
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2 - rect.left, cy = (a.y + b.y) / 2 - rect.top;
      const target = drag.current.startS * (d / Math.max(1, drag.current.startDist));
      zoomAt(target / viewRef.current.s, cx, cy);
      drag.current.moved += 10;
      return;
    }
    const dx = e.clientX - drag.current.lastX, dy = e.clientY - drag.current.lastY;
    drag.current.lastX = e.clientX;
    drag.current.lastY = e.clientY;
    drag.current.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.current.moved > 6) setSigue(null);      // al arrastrar, la cámara deja de seguir y se queda donde está
    setView((v) => clamp({ s: v.s, x: v.x + dx, y: v.y + dy }));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const wasTap = pointers.current.size === 1 && drag.current.moved < 6;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()];
      drag.current.lastX = p.x;
      drag.current.lastY = p.y;
    }
    if (wasTap && !(e.target as HTMLElement).closest("[data-nodrag]")) {
      setSigue(null);
      setSel(null);
    }
  };
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // sobre un panel o una ficha, la rueda mueve su lista (no acerca el mapa)
      if ((e.target as HTMLElement).closest?.("[data-nodrag]")) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // Miguel (16-12): la ficha de la comarca se cierra al tocar en cualquier otro sitio (mapa, botones o paneles)
  useEffect(() => {
    if (!comarcaSel) return;
    const cierra = (e: PointerEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("[data-ficha-comarca]") || el.closest("[data-nombre-comarca]")) return;
      setComarcaSel(null);
    };
    document.addEventListener("pointerdown", cierra, true);
    return () => document.removeEventListener("pointerdown", cierra, true);
  }, [comarcaSel]);

  // De momento el mapa va sin animales ni personas: llegan en la fase de «vida».
  void avatars;

  // ---------- retornos, categorías y noticias ----------
  // las baldosas (dibujos y baldosas animadas) salen siempre; el filtro solo quita carteles e iconos (Miguel, 14-12)
  const visible = useMemo(() => (solo ? items.filter((i) => i.kind === solo) : items), [items, solo]);
  const news = useMemo(
    () => items.filter((i) => grupoOf(i) === "noticias").sort((a, b) => (a.until ?? "").localeCompare(b.until ?? "")),
    [items],
  );
  const kindCount = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of items) c[i.kind] = (c[i.kind] ?? 0) + 1;
    return c;
  }, [items]);
  // ---------- dibujos con forma de baldosa: cada uno en una casilla llana y libre ----------
  const placed = useMemo(() => {
    if (!suelo) return [];
    type P = { key: string; x: number; y: number; src: string; label: string; item?: Pin; lm?: MapLandmark; ref: { key: string }; bloque?: [number, number, number] };
    const list: P[] = [];
    const bloques = (COLOCADOS as unknown as { bloques?: Record<string, [number, number, number]> }).bloques ?? {};
    for (const l of landmarks) {
      if (l.key === "pico-de-la-sagra" || l.key === "carcavas-del-geoparque") continue;
      list.push({ key: `l:${l.key}`, x: l.x, y: l.y, src: l.sprite, label: l.name, lm: l, ref: l, bloque: bloques[l.key] });
    }
    // los hitos especiales (escenas animadas de 2 × 2) traen su bloque del mapa, que ya les ha dejado sitio (Miguel, 16-12)
    // (Miguel, 16-12) todos los dibujos van horneados en el mapa, en su bloque; aquí solo se sabe dónde están
    const horneados: (P & { fx: number; fy: number; d: number; cx: number; cy: number; sc: number; horneado: boolean })[] = [];
    for (const i of items) if (i.sprite && !MOVILES.has(i.kind) && (!LEYENDA_ANIMADA[i.kind] || hitoEspecial(i.sprite))) {
      const label = `${kinds[i.kind]?.name}: ${i.title}`;
      const h = FIJOS_H[clavePunto(i)];
      if (h) {
        const [bi, bj, lv, n] = h, top = cima(bi, bj, lv);
        horneados.push({ key: `i:${i.key}`, x: i.x, y: i.y, src: i.sprite, label, item: i, ref: i,
          fx: top.x - 160, fy: top.y + n * 80 + 24, d: prof(bi + n - 1, bj + n - 1), cx: top.x, cy: top.y + n * 40, sc: 2, horneado: true });
        continue;
      }
      list.push({ key: `i:${i.key}`, x: i.x, y: i.y, src: i.sprite, label, item: i, ref: i });
    }
    const out: (ReturnType<typeof colocaFijos<P>>[number] & { horneado?: boolean })[] = [...horneados, ...colocaFijos(suelo, list)];
    // el hito de las cárcavas ya va pintado en el mapa (3 × 3 casillas)
    const hz = (COLOCADOS as unknown as { hitos: Record<string, [number, number]> }).hitos;
    const lc = landmarks.find((l) => l.key === "carcavas-del-geoparque");
    if (lc && hz[lc.key]) out.push({ key: `l:${lc.key}`, x: 0, y: 0, src: "", label: lc.name, lm: lc, ref: lc, fx: 0, fy: 0, d: 0, sc: 3, cx: hz[lc.key][0], cy: hz[lc.key][1] + 40 });
    return out;
  }, [suelo, landmarks, items, kinds]);
  const placedKeys = useMemo(() => new Set(placed.filter((p) => p.item).map((p) => p.item!.key)), [placed]);

  // ---------- burbujas ----------
  const zl = view.s < Z1 ? 0 : view.s < Z2 ? 1 : 2;
  // escala redondeada a medios pasos de ×√2, para no recalcular en cada fotograma del zoom
  const sq = Math.pow(2, Math.round(Math.log2(view.s) * 2) / 2);
  const marks = useMemo<Mark[]>(() => {
    // Miguel (12-12): de lejos del todo, las comarcas y las noticias; un poco más cerca, además los hitos
    // (van aparte, en su casilla); y más cerca aún, las fincas y todo lo demás
    if (zl < 2) return visible.filter((i) => grupoOf(i) === "noticias" && !MOVILES.has(i.kind)).map((i) => ({ t: "one" as const, i }));
    // Más cerca: los que se agrupan (fincas, empresas…) se juntan si están a menos de 40 px en pantalla
    const cell = CLUSTER_PX / sq;
    const grid = new Map<string, Pin[]>();
    const out: Mark[] = [];
    for (const i of visible) {
      if (MOVILES.has(i.kind)) continue;      // la ruta y los técnicos van por el mapa, con su icono
      if (LEYENDA_ANIMADA[i.kind]) continue;      // de cerca, cada uno en su casilla con su baldosa animada
      const agrupa = CATEGORIA[i.kind]?.agrupa ?? false;
      if (!agrupa || i.sprite || i.until) { out.push({ t: "one", i }); continue; }
      const k = `${Math.floor(i.x / cell)}_${Math.floor(i.y / cell)}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k)!.push(i);
    }
    for (const [k, list] of grid) {
      if (list.length === 1) { out.push({ t: "one", i: list[0] }); continue; }
      const x = list.reduce((a, i) => a + i.x, 0) / list.length, y = list.reduce((a, i) => a + i.y, 0) / list.length;
      out.push({ t: "group", key: k, x, y, g: mayoria(list), items: list });
    }
    return out;
  }, [visible, zl, sq]);
  const openGroup = (m: Extract<Mark, { t: "group" }>) => {
    setSel(null);
    const target = zl === 0 ? Math.max(Z1 * 1.25, view.s * 2) : Math.min(MAX_S, view.s * 2.5);
    const cx = zl === 0 ? m.x : m.x, cy = m.y;
    setView(clamp({ s: target, x: size.w / 2 - cx * target, y: size.h / 2 - cy * target }));
  };

  /** El grupo que se resalta: el retorno elegido, o las noticias si su panel está abierto. */
  const focusGroup: Grupo | null = panel === "noticias" ? "noticias" : ret;
  const fijos = useMemo(() => placed.filter((p) => p.src).map((p) => ({
    key: p.key, src: p.src, x: p.fx, y: p.fy, d: p.d, sc: p.sc, horneado: !!(p.lm && p.bloque) || !!(p as { horneado?: boolean }).horneado,
    dim: p.item ? focusGroup !== null && grupoOf(p.item) !== focusGroup : focusGroup !== null,
  })), [placed, focusGroup]);
  // Miguel (14-12): de cerca, cada punto de la leyenda se ve en su casilla con su baldosa animada y un cartel pequeño
  const celdas = useMemo(() => {
    if (!suelo) return [];
    const ley = items.filter((i) => LEYENDA_ANIMADA[i.kind] && !hitoEspecial(i.sprite));
    // los horneados en el mapa ya tienen su casilla; los demás (puntos nuevos), en la libre más cercana
    const hechas = ley.filter((i) => CELDAS_H[clavePunto(i)]).map((i) => {
      const [ci, cj] = CELDAS_H[clavePunto(i)], top = cima(ci, cj, suelo.lev[idx(ci, cj)]);
      return { key: i.key, x: i.x, y: i.y, k: LEYENDA_ANIMADA[i.kind], item: i, mx: top.x - 80, my: top.y, d: prof(ci, cj), cx: top.x, cy: top.y + 40, horneada: true };
    });
    const resto = colocaCeldas(suelo, ley.filter((i) => !CELDAS_H[clavePunto(i)])
      .map((i) => ({ key: i.key, x: i.x, y: i.y, k: LEYENDA_ANIMADA[i.kind], item: i })));
    return [...hechas, ...resto.map((c) => ({ ...c, horneada: false }))];
  }, [suelo, items]);
  // Miguel (15-12): en el zoom intermedio, lo que de cerca sale con su cartel (fincas, empresas, cursos, puntos de
  // la leyenda…) se ve ya como un cuadradito del color de su retorno; al acercarse sale entero
  const cuadritos = useMemo(() => {
    const enCelda = new Map(celdas.map((c) => [c.item.key, c]));
    return visible
      .filter((i) => grupoOf(i) !== "noticias" && !MOVILES.has(i.kind) && !placedKeys.has(i.key))
      .map((i) => { const c = enCelda.get(i.key); return { i, x: c ? c.cx : i.x, y: c ? c.cy : i.y }; });
  }, [visible, celdas, placedKeys]);
  const celdasVida = useMemo(() => celdas.filter((c) => !c.horneada), [celdas]);
  const estraperlo = useMemo(() => ["Chirivel", "Oria", "Cúllar"].map((n) => towns.find((t) => t.name === n))
    .filter((t): t is MapTown => !!t).map((t) => [t.x, t.y] as [number, number]), [towns]);
  const estraperloItem = useMemo(() => items.find((i) => i.kind === "estraperlo") ?? null, [items]);
  // Los técnicos (Miguel, 16-12): el de zonas naturales va a zonas naturales, al geoparque y a fincas con zonas de
  // regeneración; el agrícola, a fincas, almazaras, cooperativas y centros de procesamiento
  const tecIconoN = useRef<HTMLButtonElement>(null), tecIconoA = useRef<HTMLButtonElement>(null);
  const tecPosN = useRef<{ x: number; y: number } | null>(null), tecPosA = useRef<{ x: number; y: number } | null>(null);
  const tecItems = useMemo(() => items.filter((i) => i.kind === "tecnico_natural" || i.kind === "tecnico_agricola"), [items]);
  const tecnicos = useMemo((): TecnicoVida[] => {
    const xy = (l: { x: number; y: number }[]) => l.map((p) => [p.x, p.y] as [number, number]);
    const nat = [...items.filter((i) => i.kind === "restauracion"), ...parks, ...landmarks.filter((l) => l.key === "carcavas-del-geoparque")];
    const agr = items.filter((i) => i.kind.startsWith("finca") || ["habitat", "procesamiento", "empresa"].includes(i.kind));
    return [
      { id: "tecnico_natural", veh: "todoterreno_tecnico_campo", destinos: xy(nat), icono: tecIconoN, pos: tecPosN },
      { id: "tecnico_agricola", veh: "furgoneta_tecnico_agricola", destinos: xy(agr), icono: tecIconoA, pos: tecPosA },
    ];
  }, [items, parks, landmarks]);
  const tecPos = (k: string) => (k === "tecnico_natural" ? tecPosN : k === "tecnico_agricola" ? tecPosA : null);
  const pickRet = (r: RetornoId) => {
    if (ret === r && panel === "retorno") { setRet(null); setPanel(null); return; } // segundo toque: se apaga
    setRet(r);
    setSolo(null);
    setPanel("retorno");
    setSel(null);
  };
  const allRet = () => { setRet(null); setPanel(null); setSolo(null); };
  // Miguel (17-12): los hitos con varios sitios, al pulsarlos en la leyenda, despliegan debajo la lista de todos (con buscador)
  const [abierta, setAbierta] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const eligeSolo = (k: string) => {
    setAbierta((cur) => (cur === k || (kindCount[k] ?? 0) < 2 ? null : k));
    setBusca("");
    setSolo((cur) => (cur === k ? null : k));   // segundo toque: vuelven todos
  };

  const s = view.s;
  const showLabels = s >= fit * 1.25;

  // ---------- globo ----------
  // Miguel (15-12): el globo sale encima del icono que se ha pulsado, que no siempre está en el punto exacto (los hitos
  // y dibujos van en su casilla, los puntos de la leyenda también). x, y: el pie del icono en el mapa; h: su alto en pantalla.
  const selPos = useMemo((): { x: number; y: number; h: number } | null => {
    if (!sel) return null;
    const kHito = 32;
    const kCartel = (s >= 0.12 ? 2 : 1) * 25;
    if (sel.t === "item" && tecPos(sel.item.kind)?.current) {
      const p = tecPos(sel.item.kind)!.current!;
      return { x: p.x, y: p.y - 50, h: 34 };
    }
    if (sel.t === "landmark" || sel.t === "item") {
      const key = sel.t === "item" ? sel.item.key : sel.l.key;
      const pl = zl >= 1 ? placed.find((p) => (sel.t === "item" ? p.item?.key : p.lm?.key) === key) : undefined;
      if (pl) return { x: pl.cx, y: pl.cy - 96 * pl.sc, h: kHito };
      if (sel.t === "landmark") return { x: sel.l.x, y: sel.l.y, h: 10 };
      // zoom intermedio: el cuadradito (Miguel, 16-12: al pulsarlo sale su información)
      const q = zl === 1 ? cuadritos.find((c) => c.i.key === key) : undefined;
      if (q) return { x: q.x, y: q.y, h: 10 };
      const ce = zl === 2 ? celdas.find((c) => c.item.key === key) : undefined;
      if (ce) return { x: ce.cx, y: ce.my + 8, h: 25 };
      return { x: sel.item.x, y: sel.item.y, h: kCartel + (grupoOf(sel.item) === "noticias" ? 21 : 0) };
    }
    if (sel.t === "avatar") return { x: sel.a.x, y: sel.a.y, h: 30 };
    return { x: sel.p.x, y: sel.p.y, h: 12 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, s, zl, placed, celdas, cuadritos, view.x, view.y]);
  const mobile = size.w < 640;
  const resaltados = useMemo(() => {
    // Miguel (17-12): si se ha elegido uno de la lista (o se ha pulsado), solo se ilumina ese; los que se mueven
    // (técnicos y ruta del Estraperlo) no llevan círculo
    const uno = sel?.t === "item" && (!solo || sel.item.kind === solo);
    const lista = uno ? [sel.item] : solo ? visible : [];
    return lista.filter((i) => !MOVILES.has(i.kind)).map((i) => {
      const pl = placed.find((p) => p.item?.key === i.key);
      const ce = pl ? undefined : celdas.find((c) => c.item.key === i.key);
      return { k: i.key, x: pl ? pl.cx : ce ? ce.cx : i.x, y: pl ? pl.cy : ce ? ce.cy : i.y };
    });
  }, [solo, visible, sel, placed, celdas]);
  // la ruta del Estraperlo: el globo va encima de quien encabeza la fila y se mueve con ella (lo mueve Vida)
  const globoRuta = useRef<HTMLDivElement>(null);
  const lider = useRef<{ x: number; y: number } | null>(null);
  const esRuta = sel?.t === "item" && sel.item.kind === "estraperlo";
  // Lo que se mueve (la ruta del Estraperlo y los dos técnicos). Miguel (17-12): el doble clic en la leyenda y «Acercar»
  // hacen lo mismo: acercan la cámara a su dibujo y la dejan fija en él. Al arrastrar o tocar el mapa la cámara se
  // suelta y se queda donde está (antes, al soltarla, saltaba a la ruta del Estraperlo).
  const [sigue, setSigue] = useState<string | null>(null);
  const posMovil = (k: string) => (k === "estraperlo" ? lider : tecPos(k));
  const centroMovil = (p: { x: number; y: number }, s2: number) =>
    ({ s: s2, x: size.w / 2 - p.x * s2, y: (mobile ? size.h * 0.32 : size.h * 0.62) - p.y * s2 });
  useEffect(() => {
    if (!sigue) return;
    const r = posMovil(sigue);
    let raf = 0;
    const paso = () => {
      const l = r?.current;
      if (l) setView((v) => clamp(centroMovil(l, v.s)));
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sigue, clamp, size, mobile]);
  // si se cierra su ficha o se elige otra cosa, la cámara se suelta (sin moverse)
  useEffect(() => { if (sigue && !(sel?.t === "item" && sel.item.kind === sigue)) setSigue(null); }, [sel, sigue]);
  const S_MOVIL = 0.45;
  const seguirMovil = (it: Pin) => {
    setSel({ t: "item", item: it });
    const p = posMovil(it.kind)?.current ?? posDe(it);
    setView(clamp(centroMovil(p, S_MOVIL)));
    setSigue(it.kind);
  };
  const focus = (x: number, y: number) => {
    setView((v) => {
      const s2 = Math.max(v.s, mobile ? 0.15 : 0.12);
      return clamp({ s: s2, x: size.w / 2 - x * s2, y: (mobile ? size.h * 0.32 : size.h * 0.58) - y * s2 });
    });
  };

  /** Dónde se ve un punto en el mapa: su bloque o su casilla si va horneado; si no, su sitio. */
  const posDe = (i: Pin) => {
    const pl = placed.find((p) => p.item?.key === i.key);
    if (pl) return { x: pl.cx, y: pl.cy };
    const ce = celdas.find((c) => c.item.key === i.key);
    if (ce) return { x: ce.cx, y: ce.cy };
    return { x: i.x, y: i.y };
  };
  /** Desde la lista desplegable de la leyenda: la cámara va a ese sitio en concreto y abre su ficha. */
  const irAUno = (it: Pin) => {
    setSel({ t: "item", item: it });
    const p = posDe(it), s2 = 0.6;
    setView(clamp({ s: s2, x: size.w / 2 - p.x * s2, y: (mobile ? size.h * 0.4 : size.h * 0.55) - p.y * s2 }));
    if (mobile) setPanel(null);
  };
  /** (Miguel, 16-12) doble clic en una fila de «En el mapa»: la cámara va al hito, centrado y de cerca, y abre su ficha. */
  const irAHito = (kind: string) => {
    const it = items.find((i) => i.kind === kind);
    if (!it) return;
    setSolo(kind);
    if (MOVILES.has(kind)) {
      seguirMovil(it);
      if (mobile) setPanel(null);
      return;
    }
    setSel({ t: "item", item: it });
    const p = posDe(it), s2 = 0.6;
    setView(clamp({ s: s2, x: size.w / 2 - p.x * s2, y: (mobile ? size.h * 0.4 : size.h * 0.55) - p.y * s2 }));
    if (mobile) setPanel(null);
  };

  // Desde la ficha de una empresa 4R («Ver en el mapa»): /mapa?punto=<clave> abre ese punto
  const irA = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (irA.current === undefined) irA.current = new URLSearchParams(window.location.search).get("punto");
    const k = irA.current;
    if (!k || !stage.current || stage.current.clientWidth !== size.w) return; // espera a tener medida la pantalla
    irA.current = null;
    const it = items.find((i) => i.key === k);
    if (!it) return;
    setSel({ t: "item", item: it });
    focus(it.x, it.y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, fit, items]);

  const NAV = "calc(76px + env(safe-area-inset-bottom))";
  const retData = ret ? RETORNOS_DATA.find((r) => r.id === ret)! : null;

  return (
    <div
      ref={stage}
      className={`mapa-ui ${fontClass ?? ""} fixed inset-0 z-30 touch-none select-none overflow-hidden`}
      style={{ background: "#F1EFE8", cursor: "grab" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      aria-label={t("mapLabel")}
      role="region"
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${s})` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={conV("/art/mapa/mapa.webp")} alt={t("imageAlt")} width={width} height={height} draggable={false}
          className="absolute inset-0"
          style={{ width, height, imageRendering: s >= 0.075 ? "pixelated" : "auto" }} />
        {s >= TILE_S ? <Trozos view={view} size={size} /> : null}
        {ZONES.map((z) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={z} src={conV(`/art/mapa/zona-${z}.png`)} alt="" width={width} height={height} draggable={false}
            className="pixelated absolute inset-0 transition-opacity duration-300"
            style={{ width, height, opacity: zone === z ? 0.5 : 0, mixBlendMode: "multiply" }} />
        ))}
      </div>
      {/* Vida: coches, gente, animales, dibujos de proyectos y baldosas animadas, pegados al suelo */}
      <Vida view={viewRef} size={size} fijos={fijos} rutas={routes} zl={zl} celdas={celdasVida} estraperlo={estraperlo} iconoRuta={iconoEstraperlo} globoRuta={globoRuta} lider={lider} tecnicos={tecnicos} />
      {/* Los técnicos: su icono va encima de su vehículo (lo mueve Vida); al pulsarlo, su ficha y la cámara lo sigue */}
      {tecItems.map((ti) => {
        const ref = ti.kind === "tecnico_natural" ? tecIconoN : tecIconoA;
        return (
          <button key={ti.key} ref={ref} type="button" data-nodrag aria-label={ti.title}
            onClick={() => setSel({ t: "item", item: ti })}
            className="hito-icono absolute left-0 top-0 z-[35] hidden"
            style={{ visibility: (focusGroup !== null && !enRetorno(CATEGORIA[ti.kind], focusGroup) && grupoOf(ti) !== focusGroup) || (solo && solo !== ti.kind) ? "hidden" : undefined }}>
            <span className="relative flex h-[26px] w-[26px] items-center justify-center"
              style={{ left: -13, top: -26, background: "#faf4e4", boxShadow: `0 0 0 2px ${GRUPO_COLOR[grupoOf(ti)]}, 0 0 0 4px ${INK}`,
                clipPath: "polygon(3px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px), 0 3px)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cartelSinPoste(ti.kind)} alt="" width={19} height={19} draggable={false} className="px-img pixelated block h-[19px] w-[19px]" />
            </span>
          </button>
        );
      })}
      {/* El único icono de la ruta del Estraperlo: va encima de quien encabeza la fila (lo mueve Vida) */}
      {estraperloItem ? (
        <button ref={iconoEstraperlo} type="button" data-nodrag aria-label={`${kinds.estraperlo?.name ?? ""}: ${estraperloItem.title}`}
          onClick={() => setSel({ t: "item", item: estraperloItem })}
          className="hito-icono absolute left-0 top-0 z-[35] hidden" style={{ visibility: (focusGroup !== null && grupoOf(estraperloItem) !== focusGroup) || (solo && solo !== "estraperlo") ? "hidden" : undefined }}>
          <span className="relative flex h-[32px] w-[32px] items-center justify-center"
            style={{ left: -16, top: -32, background: "#faf4e4", boxShadow: `0 0 0 2px ${GRUPO_COLOR[grupoOf(estraperloItem)]}, 0 0 0 4px ${INK}`,
              clipPath: "polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cartelSinPoste(estraperloItem.cartel ?? "estraperlo")} alt="" width={19} height={19} draggable={false} className="px-img pixelated block h-[24px] w-[24px]" />
          </span>
        </button>
      ) : null}
      {/* Ficha de la comarca (Z0): por encima de los paneles (Miguel, 14-12: la tapaba el selector de zonas), debajo
          de su nombre o encima si no cabe, y siempre dentro de la pantalla */}
      {zl === 0 && comarcaSel ? (() => {
        const c = comarcas.find((x) => x.id === comarcaSel);
        if (!c) return null;
        const W = 260, H = 190;
        const sx = view.x + c.x * s, sy = view.y + c.y * s;
        const left = Math.max(8, Math.min(size.w - W - 8, sx - W / 2));
        const abajo = sy + 22 + H < size.h - 90;
        const top = abajo ? sy + 22 : Math.max(8, sy - 22 - H);
        return (
          <span data-nodrag data-ficha-comarca className="mapa-ui px-panel absolute z-[85] block p-3 text-left" style={{ left, top, width: W }}>
            <span className="px-font block text-[18px] leading-none">{c.name}</span>
            <span className="mt-1 block text-[12px] font-bold opacity-70">{t("comarcaMunis", { n: c.municipios })}</span>
            <span className="mt-2 block text-[13px] leading-snug">{c.resumen}</span>
            <button type="button" onClick={() => {
              setComarcaSel(null);
              const target = Z2 * 1.1;
              setView(clamp({ s: target, x: size.w / 2 - c.x * target, y: size.h / 2 - c.y * target }));
            }} className="px-btn mt-3 block w-full px-2 py-1.5 text-[13px] font-bold">{t("comarcaZoom")}</button>
          </span>
        );
      })() : null}
      {/* Comarcas (Z0): límites punteados, dibujados en pantalla (un SVG del tamaño del mapa sería enorme) */}
      {zl === 0 ? (
        <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden>
          <g transform={`translate(${view.x} ${view.y}) scale(${s})`}>
            {borders.map((l, k) => (
              <polyline key={k} points={l.map((p) => p.join(",")).join(" ")} fill="none" stroke={INK} strokeOpacity={0.6}
                strokeWidth={2} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            ))}
          </g>
        </svg>
      ) : null}
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${s})` }}
      >
        {/* Comarcas (Z0): nombres grandes */}
        {zl === 0 ? comarcas.map((c) => (
          <span key={c.id} className="absolute" style={{ left: c.x, top: c.y, zIndex: comarcaSel === c.id ? 60 : 20 }}>
            <span className="absolute block" style={{ transform: `scale(${1 / s})`, transformOrigin: "0 0" }}>
              <button type="button" data-nodrag data-nombre-comarca onClick={() => setComarcaSel((cur) => (cur === c.id ? null : c.id))}
                aria-expanded={comarcaSel === c.id}
                className="px-font block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[26px] font-semibold leading-none text-[#5c3c2c] hover:text-[#8c4c2c] [text-shadow:2px_0_0_#faf4e4,-2px_0_0_#faf4e4,0_2px_0_#faf4e4,0_-2px_0_#faf4e4,2px_2px_0_#faf4e4,-2px_-2px_0_#faf4e4,2px_-2px_0_#faf4e4,-2px_2px_0_#faf4e4]">
                {c.name}
              </button>
            </span>
          </span>
        )) : null}

        {/* Parques: nombre en cursiva (desde Z1) */}
        {zl >= 1 ? parks.map((p) => (
          <span key={p.name} className="pointer-events-none absolute" style={{ left: p.x, top: p.y }}>
            <span className="block whitespace-nowrap text-[18px] font-extrabold italic leading-none tracking-wide text-[#2f5c1e] [text-shadow:2px_0_0_#faf4e4,-2px_0_0_#faf4e4,0_2px_0_#faf4e4,0_-2px_0_#faf4e4,2px_2px_0_#faf4e4,-2px_-2px_0_#faf4e4,2px_-2px_0_#faf4e4,-2px_2px_0_#faf4e4,0_4px_0_rgb(47_92_30/0.25)]"
              style={{ transform: `scale(${1 / s}) translate(-50%, -50%)`, transformOrigin: "0 0" }}>{p.name}</span>
          </span>
        )) : null}

        {/* Carteles de las salidas del territorio (Miguel, 16-12): pequeños y discretos, pegados al final de cada vía que
            sale, justo fuera del borde. No se pueden pulsar; de lejos del todo, no salen */}
        {zl >= 1 ? CARTELES.map(([txt, x, y, cls, ux = 0, uy = 0]) => (
          <span key={txt} className="pointer-events-none absolute" aria-hidden
            style={{ left: x, top: y, opacity: Math.min(1, (s - Z1) / (Z1 * 0.25)), zIndex: 8,
              transform: `scale(${Math.min(1 / Z1, CARTEL_MAX / s)})`, transformOrigin: "0 0" }}>
            <span className={`cartel-salida px-font block whitespace-nowrap ${cls === "autovia" ? "autovia" : ""}`}
              style={{ transform: `translate(calc(-50% + ${ux * 0.56}%), calc(-50% + ${uy * 0.9}%))` }}>{txt}</span>
          </span>
        )) : null}

        {/* Pueblos y lugares (desde Z1) */}
        {/* (Miguel, 16-12) lo elegido (una categoría de «En el mapa» o un punto) se resalta a cualquier zoom, también de
            lejos del todo: un halo que nunca se oculta, por encima de los demás iconos */}
        {/* una línea de tren o vía verde elegida: se resalta todo su trazado y sus estaciones, a cualquier zoom */}
        {resaltados.some((r) => TREN_HITO[r.k]) ? (
          <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1} aria-hidden style={{ zIndex: 39 }}>
            {resaltados.filter((r) => TREN_HITO[r.k]).map((r) => {
              const l = TREN_L[TREN_HITO[r.k][0]];
              if (!l) return null;
              const pts = l.puntos.map(([x, y]) => `${x},${y}`).join(" ");
              return (
                <g key={r.k} className="resalte-linea">
                  <polyline points={pts} fill="none" stroke="#fff4b0" strokeOpacity={0.55} strokeWidth={Math.max(14, 10 / s)} strokeLinejoin="round" strokeLinecap="round" />
                  <polyline points={pts} fill="none" stroke="#f0a020" strokeWidth={Math.max(5, 4 / s)} strokeLinejoin="round" strokeLinecap="round" />
                  {l.estaciones.map((e) => <circle key={e[2]} cx={e[4]} cy={e[5]} r={Math.max(16, 9 / s)} fill="#fff4b0" fillOpacity={0.7} stroke="#f0a020" strokeWidth={Math.max(3, 2.5 / s)} />)}
                </g>
              );
            })}
          </svg>
        ) : null}
        {resaltados.map((r) => (
          <span key={r.k} className="resalte-hito pointer-events-none absolute" aria-hidden
            style={{ left: r.x, top: r.y, zIndex: 40, transform: `scale(${1 / s})` }} />
        ))}
        {zl >= 1 ? towns.filter((tw) => tw.size >= (zl === 2 ? 1 : 2)).map((tw) => (
          // los nombres, siempre por encima de iconos y carteles; los pueblos principales, en una placa
          <span key={tw.name} className="pointer-events-none absolute" style={{ left: tw.x, top: tw.y + 3, zIndex: tw.size >= 2 ? 9001 : 9000 }}>
            {tw.size >= 2 ? (
              // como los nombres de las comarcas: letra pixel marrón con borde crema, sin recuadro
              <span className="px-font block -translate-x-1/2 whitespace-nowrap font-semibold leading-none text-[#5c3c2c] [text-shadow:2px_0_0_#faf4e4,-2px_0_0_#faf4e4,0_2px_0_#faf4e4,0_-2px_0_#faf4e4,2px_2px_0_#faf4e4,-2px_-2px_0_#faf4e4,2px_-2px_0_#faf4e4,-2px_2px_0_#faf4e4]"
                style={{ fontSize: tw.size >= 3 ? 22 : 18, transform: `scale(${1 / s})`, transformOrigin: "top center" }}>{tw.name}</span>
            ) : (
              <span className="px-font block -translate-x-1/2 whitespace-nowrap text-[14px] leading-none text-[#faf4e4] [text-shadow:1px_1px_0_#5c3c2c,-1px_1px_0_#5c3c2c,1px_-1px_0_#5c3c2c,-1px_-1px_0_#5c3c2c]"
                style={{ transform: `scale(${1 / s})`, transformOrigin: "top center" }}>{tw.name}</span>
            )}
          </span>
        )) : null}
        {zl >= 1 ? places.filter((p) => p.big || showLabels).map((p) => (
          <span key={p.key} className="absolute" style={{ left: p.x, top: p.y }}>
            <button type="button" data-nodrag
              onClick={() => { setSel({ t: "place", p }); }}
              className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-[rgb(92_60_44/0.6)] px-1.5 py-0.5 text-[13px] italic leading-none text-[#faf4e4] hover:bg-[rgb(92_60_44/0.85)]"
              style={{ transform: `translate(-50%, -50%) scale(${1 / s})` }}>
              {p.name}
            </button>
          </span>
        )) : null}

        {/* Dibujos de proyectos e hitos: van pintados en su casilla; aquí, lo que se pulsa y el icono que flota encima */}
        {zl >= 1 ? placed.map((p) => {
          const active = sel?.t === "item" ? sel.item.key === p.ref.key : sel?.t === "landmark" && p.lm?.key === sel.l.key;
          const dim = p.item ? focusGroup !== null && grupoOf(p.item) !== focusGroup : focusGroup !== null;
          if (dim || (solo && p.item?.kind !== solo)) return null;     // el cartel desaparece; la baldosa se queda
          const color = p.item ? GRUPO_COLOR[grupoOf(p.item)] : INK;
          const icon = p.item ? cartelSinPoste(p.item.cartel ?? p.item.kind) : cartelSinPoste("centro_interpretacion");
          const pick = () => (p.item ? setSel({ t: "item", item: p.item }) : p.lm ? setSel({ t: "landmark", l: p.lm }) : undefined);
          return (
            <span key={p.key} className="absolute" style={{ left: p.cx, top: p.cy, zIndex: active ? 50 : 30, }}>
              {/* zona activa: el rombo de sus 2 × 2 casillas (Miguel, 16-12) */}
              <button type="button" data-nodrag aria-label={p.label} onClick={pick}
                className="absolute block" style={p.sc === 2
                  ? { left: -160, top: -80, width: 320, height: 160, clipPath: "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)" }
                  : { left: -80 * p.sc, top: -70 * p.sc, width: 160 * p.sc, height: 110 * p.sc }} />
              <button type="button" data-nodrag aria-label={p.label} onClick={pick} tabIndex={-1}
                className="hito-icono absolute block" style={{ left: 0, top: -96 * p.sc, transform: `scale(${1 / s}) translate(-50%, -100%)`, transformOrigin: "0 0" }}>
                {/* centrado justo encima de su dibujo (Miguel, 15-12); Miguel (17-12): del mismo tamaño que el de los técnicos */}
                <span className="flex h-[26px] w-[26px] items-center justify-center"
                  style={{ background: "#faf4e4", boxShadow: `0 0 0 2px ${color}, 0 0 0 4px ${INK}, 0 0 0 6px #ffffff, 0 0 10px 6px rgb(255 240 180 / 0.9)`,
                    clipPath: "polygon(4px 0, calc(100% - 4px) 0, 100% 4px, 100% calc(100% - 4px), calc(100% - 4px) 100%, 4px 100%, 0 calc(100% - 4px), 0 4px)" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={icon} alt="" width={19} height={19} draggable={false} className="px-img pixelated block h-[19px] w-[19px]" />
                </span>
              </button>
              {p.lm?.key === "carcavas-del-geoparque" ? (
                // el nombre del hito de las cárcavas, pequeño, justo debajo de su icono (desde el zoom intermedio)
                <span className="pointer-events-none absolute block" style={{ left: 0, top: -96 * p.sc + 6 / s }}>
                  <span className="px-font block -translate-x-1/2 whitespace-nowrap text-[13px] leading-none text-[#faf4e4] [text-shadow:1px_1px_0_#7a3f22,-1px_1px_0_#7a3f22,1px_-1px_0_#7a3f22,-1px_-1px_0_#7a3f22]"
                    style={{ transform: `scale(${1 / s})`, transformOrigin: "top center" }}>{t("geoparkLabel")}</span>
                </span>
              ) : null}
            </span>
          );
        }) : null}

        {/* Zoom intermedio: los puntos menores, como cuadraditos del color de su retorno; al pulsar, se acerca */}
        {zl === 1 ? cuadritos.map(({ i, x, y }) => {
          const g = grupoOf(i);
          if (focusGroup !== null && g !== focusGroup) return null;
          return (
            <span key={`q:${i.key}`} className="absolute" style={{ left: x, top: y, zIndex: 15 }}>
              <button type="button" data-nodrag aria-label={`${kinds[i.kind]?.name ?? ""}: ${i.title}`}
                title={kinds[i.kind]?.name}
                onClick={() => setSel({ t: "item", item: i })}
                className="absolute block p-[3px]" style={{ left: 0, top: 0, transform: `scale(${1 / s}) translate(-50%, -50%)`, transformOrigin: "0 0" }}>
                <span className="block h-[9px] w-[9px] transition-transform hover:scale-125"
                  style={{ background: GRUPO_COLOR[g], boxShadow: `0 0 0 1.5px ${INK}, 0 0 0 3px rgb(250 244 228 / 0.85)` }} />
              </button>
            </span>
          );
        }) : null}

        {/* Puntos de la leyenda de cerca: toda la casilla se puede tocar; el cartel, pequeño, encima */}
        {zl === 2 ? celdas.map((c) => {
          const i = c.item;
          const active = sel?.t === "item" && sel.item.key === i.key;
          const dim = focusGroup !== null && grupoOf(i) !== focusGroup;
          if (dim || (solo && i.kind !== solo)) return null;
          const pick = () => setSel({ t: "item", item: i });
          return (
            <span key={`c:${c.key}`} className="absolute" style={{ left: c.cx, top: c.cy, zIndex: active ? 50 : 20 }}>
              <button type="button" data-nodrag aria-label={`${kinds[i.kind]?.name}: ${i.title}`} onClick={pick}
                className="absolute block" style={{ left: -80, top: -40, width: 160, height: 80, clipPath: "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)" }} />
              <button type="button" data-nodrag tabIndex={-1} aria-hidden onClick={pick} className="absolute block"
                style={{ left: -10, top: c.my - c.cy + 8 - 25, width: 19, height: 25, transform: `scale(${1 / s})`, transformOrigin: "50% 100%" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cartel(i.cartel ?? i.kind)} alt="" width={19} height={25} draggable={false}
                  className={`cartel-borde px-img pixelated block h-[25px] w-[19px] ${active ? "brightness-110" : ""}`} />
              </button>
            </span>
          );
        }) : null}

        {/* Carteles y burbujas: escala entera (×1, ×2) para que el pixel art se vea nítido */}
        {marks.map((m) => {
          if (m.t === "group") {
            if (focusGroup !== null && m.g !== focusGroup) return null;
            const dx = m.slots ? (m.slot! - (m.slots - 1) / 2) * 42 : 0;
            return (
              <span key={m.key} className="absolute" style={{ left: m.x, top: m.y, zIndex: 40 }}>
                <button type="button" data-nodrag onClick={() => openGroup(m)}
                  aria-label={t("groupLabel", { n: m.items.length })}
                  className="absolute block hover:-translate-y-0.5"
                  style={{ transform: `scale(${1 / s}) translate(${dx - 18}px, -18px)`, transformOrigin: "0 0", width: 36, height: 36 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={burbuja(m.g)} alt="" width={18} height={18} draggable={false} className="px-img pixelated absolute inset-0 h-9 w-9" />
                  <span className="px-font absolute inset-0 flex items-center justify-center text-[15px] font-semibold leading-none text-white [text-shadow:1px_1px_0_rgb(60_40_28/0.8)]">
                    {m.items.length}
                  </span>
                </button>
              </span>
            );
          }
          const i = m.i;
          const g = grupoOf(i);
          if (i.sprite && zl >= 1 && placedKeys.has(i.key)) return null;
          const k = s >= 0.12 ? 2 : 1;
          if (focusGroup !== null && g !== focusGroup) return null;
          const active = sel?.t === "item" && sel.item.key === i.key;
          return (
            <span key={i.key} className="absolute" style={{ left: i.x, top: i.y, zIndex: active ? 50 : Math.round(i.y / 10) }}>
              <button
                type="button"
                data-nodrag
                onClick={() => { setSel({ t: "item", item: i }); }}
                aria-label={`${kinds[i.kind]?.name}: ${i.title}`}
                className="absolute block"
                style={{ transform: `scale(${k / s})`, transformOrigin: "bottom center", left: -10, top: -25, width: 19, height: 25 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cartel(i.cartel ?? i.kind)} alt="" width={19} height={25} draggable={false}
                  className={`cartel-borde px-img pixelated block ${active ? "brightness-110" : ""}`} />
                {g === "noticias" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={EXCLAMACION} alt="" width={14} height={18} draggable={false} className="salto-noticia px-img pixelated absolute left-[2.5px] top-[-21px] block h-[18px] w-[14px]" />
                ) : null}
              </button>
            </span>
          );
        })}
      </div>


      {/* ===== Barra de arriba: título · cuatro retornos · noticias ===== */}
      <div data-nodrag className="absolute inset-x-0 top-0 z-[55] flex items-start gap-2 px-2 pt-[max(8px,env(safe-area-inset-top))] sm:gap-3">
        <div className="hidden shrink-0 flex-col items-center gap-1 md:flex">
          <div className="flex items-stretch gap-1.5">
            {/* Miguel (17-12): al pasar el ratón por el título sale un texto corto sobre el territorio; al pulsarlo se queda */}
            <div className="relative" onMouseEnter={() => setInfoTerr((v) => (v === "fijo" ? v : "raton"))}
              onMouseLeave={() => setInfoTerr((v) => (v === "fijo" ? v : null))}>
              <h1 className="px-panel px-font flex leading-none" aria-label={title}>
                <button type="button" onClick={() => setInfoTerr((v) => (v === "fijo" ? null : "fijo"))} aria-expanded={infoTerr !== null}
                  aria-controls="info-territorio" className="flex items-center gap-2 px-3 py-1.5 text-[22px] leading-none"
                  style={infoTerr === "fijo" ? { boxShadow: `inset 0 0 0 2px ${INK}` } : undefined}>
                  <span aria-hidden>{t("territory")}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={LOGO} alt="" width={93} height={36} className="block h-[34px] w-auto" aria-hidden />
                </button>
              </h1>
              {infoTerr ? (
                <div id="info-territorio" className="px-panel absolute left-0 top-full z-[60] mt-1.5 w-[330px] p-3">
                  <p className="text-[13px] leading-snug">{t("territoryInfo")}</p>
                </div>
              ) : null}
            </div>
            <CambiaIdioma lang={lang} onClick={() => router.replace(pathname, { locale: lang === "es" ? "en" : "es" })} />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BRUJULA} alt={t("north")} title={t("north")} width={22} height={30} className="px-img pixelated block h-[60px] w-[44px]" />
        </div>
        <h1 className="sr-only md:hidden">{title}</h1>
        {/* en móvil no cabe el título: el botón de idioma va solo, arriba a la izquierda */}
        <span className="shrink-0 md:hidden">
          <CambiaIdioma lang={lang} onClick={() => router.replace(pathname, { locale: lang === "es" ? "en" : "es" })} />
        </span>
        <div className="mx-auto flex min-w-0 items-start gap-1 sm:gap-2" role="group" aria-label={t("returns")}>
          {RETORNOS.map((r) => {
            const d = RETORNOS_DATA.find((x) => x.id === r)!;
            const dest = destacado(d.indicadores);
            const ha = hitoActual(dest);
            const p = ha.p;
            const on = ret === r;
            return (
              <span key={r} className="relative">
              <button type="button" onClick={() => pickRet(r)} aria-pressed={on}
                onMouseEnter={() => setHoverRet(r)} onMouseLeave={() => setHoverRet((h) => (h === r ? null : h))}
                onFocus={() => setHoverRet(r)} onBlur={() => setHoverRet((h) => (h === r ? null : h))}
                aria-label={`${t("returnName", { r: d.nombre })}: ${dest.nombre}, ${cifra(ha.valor, dest.unidad, lang)} / ${cifra(ha.meta, dest.unidad, lang)}`}
                className="flex flex-col items-center gap-1 sm:flex-row sm:gap-1.5">
                <span className={`block shrink-0 transition-transform ${on ? "-translate-y-0.5" : ""}`}
                  style={{ filter: ret && !on ? "grayscale(0.6) opacity(0.7)" : undefined }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={medallon(r)} alt="" width={21} height={21} className="px-img pixelated block h-9 w-9 sm:h-[42px] sm:w-[42px]" />
                </span>
                <PixelBar value={p} color={GRUPO_COLOR[r]} segs={mobile ? 6 : 10} className="w-[52px] sm:w-[88px]" h={mobile ? 6 : 9} glow={on} />
              </button>
              {hoverRet === r && !on && !mobile ? (
                // al pasar el ratón: el nombre del retorno, su objetivo destacado y cuánto lleva
                <span role="tooltip" className="mapa-ui px-panel pointer-events-none absolute left-1/2 top-[52px] z-[70] block w-[230px] -translate-x-1/2 px-3 py-2 text-left">
                  <span className="block text-[11px] font-bold uppercase tracking-wide" style={{ color: GRUPO_COLOR[r] }}>{t("returnName", { r: d.nombre })}</span>
                  <span className="mt-0.5 block text-[13px] font-bold leading-tight">{dest.nombre}</span>
                  <span className="px-font mt-1 block text-[18px] leading-none">
                    {cifra(ha.valor, dest.unidad, lang)} <span className="text-[14px] opacity-60">/ {cifra(ha.meta, dest.unidad, lang)} {dest.unidad !== "€" ? dest.unidad : ""}</span>
                  </span>
                  <PixelBar value={ha.p} color={GRUPO_COLOR[r]} segs={14} h={8} className="mt-1.5 w-full" />
                </span>
              ) : null}
              </span>
            );
          })}
          {ret || solo ? (
            <button type="button" onClick={allRet} className="px-btn px-font mt-1 h-8 shrink-0 px-1.5 text-[13px] leading-none sm:px-2 sm:text-[14px]">{t("allReturns")}</button>
          ) : null}
        </div>
        <button type="button" onClick={() => { setPanel((p) => (p === "noticias" ? null : "noticias")); setSel(null); }}
          aria-pressed={panel === "noticias"} data-hundido={panel === "noticias"}
          className="px-btn relative flex h-10 shrink-0 items-center gap-1.5 px-2" aria-label={t("newsCount", { n: news.length })}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={EXCLAMACION} alt="" width={14} height={18} className={`px-img pixelated h-[22px] w-[17px] ${news.length ? "salto-noticia" : ""}`} />
          <span className="px-font hidden text-[16px] leading-none sm:inline">{t("news")}</span>
          {news.length ? (
            <span className="px-font absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center px-1 text-[13px] leading-none text-[#faf4e4]"
              style={{ background: GRUPO_COLOR.noticias, boxShadow: `0 0 0 2px ${INK}` }}>{news.length}</span>
          ) : null}
        </button>
        <HomeButton variant="mapa" />
      </div>

      {/* Izquierda: zoom */}
      <div data-nodrag className="absolute left-2 top-1/2 z-[54] flex -translate-y-1/2 flex-col gap-2.5">
        <button type="button" onClick={() => zoomAt(1.5, size.w / 2, size.h / 2)} aria-label={t("zoomIn")} className="px-btn px-font flex h-9 w-9 items-center justify-center text-[22px] leading-none">+</button>
        <button type="button" onClick={() => zoomAt(1 / 1.5, size.w / 2, size.h / 2)} aria-label={t("zoomOut")} className="px-btn px-font flex h-9 w-9 items-center justify-center text-[22px] leading-none">−</button>
        <button type="button" onClick={() => { setSel(null); setView(clamp({ s: fit, x: (size.w - width * fit) / 2, y: (size.h - height * fit) / 2 })); }}
          aria-label={t("zoomAll")} className="px-btn flex h-9 w-9 items-center justify-center text-[11px] font-bold">{t("all")}</button>
      </div>

      {/* Abajo a la izquierda: zonas del paisaje */}
      <div data-nodrag className="absolute left-2 z-[54] max-w-[calc(100%-16px)] sm:max-w-[400px]" style={{ bottom: `calc(${NAV} + 4px)` }}>
        <div className="px-panel flex flex-col gap-1.5 p-1.5">
          <div className="flex gap-1.5" role="group" aria-label={t("zones")}>
            {ZONES.map((z) => (
              <button key={z} type="button" onClick={() => setZone((c) => (c === z ? null : z))} aria-pressed={zone === z} data-hundido={zone === z}
                className="px-btn px-font flex h-8 flex-1 items-center justify-center gap-1.5 px-2 text-[15px] leading-none"
                style={zone === z ? { background: ZONE_COLOR[z], color: "#faf4e4" } : undefined}>
                <span className="inline-block h-2.5 w-2.5" style={{ background: ZONE_COLOR[z], boxShadow: `0 0 0 1px ${INK}` }} aria-hidden />
                {t(`zone.${z}.short`)}
              </button>
            ))}
          </div>
          <p className="px-1 text-[12px] leading-snug sm:text-[13px]">
            {zone ? <><b>{t(`zone.${zone}.name`)}.</b> {t(`zone.${zone}.about`)}</> : t("zonesHint")}
          </p>
          {/* Miguel (17-12): debajo, una escena animada de la zona (scripts/art/zonas_escenas.py, 200 × 56 px) */}
          {zone ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={zone} src={`/art/mapa/zonas/${zone}.gif?v=${ESCENAS_V}`} alt="" width={200} height={56} draggable={false}
              className="pixelated block h-auto w-full" style={{ aspectRatio: "200 / 56", boxShadow: `0 0 0 2px ${INK}` }} />
          ) : null}
        </div>
      </div>

      {/* Panel del retorno (a la derecha; en móvil, desde abajo) */}
      {panel === "retorno" && retData ? (
        <Panel mobile={mobile} bottom={NAV} color={GRUPO_COLOR[retData.id]} onClose={() => { setPanel(null); setRet(null); setSolo(null); }}
          head={<>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={medallon(retData.id)} alt="" width={21} height={21} className="px-img pixelated h-8 w-8" />
            <h2 className="px-font text-[20px] leading-none text-[#faf4e4]">{t("returnName", { r: retData.nombre })}</h2>
          </>}
        >
          <div className="flex gap-2 px-3 pt-3" role="tablist">
            {(["resumen", "objetivos", "mapa"] as const).map((x) => (
              <button key={x} type="button" role="tab" aria-selected={tab === x} data-hundido={tab === x} onClick={() => setTab(x)}
                className="px-btn px-font h-8 flex-1 text-[15px] leading-none"
                style={tab === x ? { background: GRUPO_COLOR[retData.id], color: "#faf4e4" } : undefined}>
                {x === "resumen" ? t("tabSummary") : x === "objetivos" ? t("tabGoals") : t("tabMap")}
              </button>
            ))}
          </div>
          {tab === "resumen" ? (
            <div className="flex flex-col gap-3 px-3 py-3">
              {retData.resumen.map((par, k) => <p key={k} className="text-[14px] leading-snug">{par}</p>)}
              <ObjetivoDestacado ind={destacado(retData.indicadores)} color={GRUPO_COLOR[retData.id]} />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setTab("objetivos")} className="px-btn px-font h-8 px-3 text-[15px] leading-none">{t("seeGoals")}</button>
                <Link href="/colabora" className="px-btn px-font flex h-8 items-center px-3 text-[15px] leading-none text-[#faf4e4]"
                  style={{ background: GRUPO_COLOR[retData.id] }}>{t("collaborate")}</Link>
              </div>
            </div>
          ) : tab === "objetivos" ? (
            <div className="flex flex-col gap-1 px-3 py-3">
              <ObjetivoDestacado ind={destacado(retData.indicadores)} color={GRUPO_COLOR[retData.id]} />
              <ul className="flex flex-col pt-1">
                {retData.indicadores.filter((ind) => ind !== destacado(retData.indicadores)).map((ind) => <Objetivo key={ind.id} ind={ind} color={GRUPO_COLOR[retData.id]} />)}
              </ul>
            </div>
          ) : (
            <div className="flex flex-col gap-2 px-3 py-3">
              <p className="text-[12px] leading-snug opacity-80">{solo ? t("soloOn") : t("soloHint")}</p>
              <ul className="flex flex-col gap-1.5">
                {CATEGORIAS.filter((c) => enRetorno(c, retData.id)).map((c) => {
                  const elegida = solo === c.id;
                  const on = !solo || elegida;
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => eligeSolo(c.id)} onDoubleClick={() => irAHito(c.id)} aria-pressed={elegida}
                        className="flex w-full items-center gap-2 px-1 py-1 text-left hover:bg-[rgb(92_60_44/0.06)]"
                        style={elegida ? { background: GRUPO_COLOR[retData.id], color: "#faf4e4", boxShadow: `0 0 0 2px ${INK}` } : undefined}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={cartelSinPoste(c.id)} alt="" width={19} height={19} className="px-img pixelated h-[19px] w-[19px] shrink-0" style={{ opacity: on ? 1 : 0.4 }} />
                        {c.id === "tren" ? (
                          // el tren y la vía verde, cada uno con su icono
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cartelSinPoste("via_verde")} alt="" width={19} height={19} className="px-img pixelated -ml-1 h-[19px] w-[19px] shrink-0" style={{ opacity: on ? 1 : 0.4 }} />
                        ) : null}
                        <span className="flex-1 text-[14px] leading-tight" style={{ opacity: on ? 1 : 0.5 }}>{lang === "en" ? kinds[c.id]?.name ?? c.nombre : c.nombre}</span>
                        <span className="px-font text-[15px] leading-none">{kindCount[c.id] ?? 0}</span>
                      </button>
                      {abierta === c.id && elegida ? (() => {
                        const q = busca.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                        const lista = items.filter((i) => i.kind === c.id)
                          .map((i) => ({ i, n: `${i.title}${i.place && !i.title.includes(i.place) ? ` · ${i.place}` : ""}` }))
                          .filter(({ n }) => !q || n.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(q))
                          .sort((a, b) => a.n.localeCompare(b.n, "es"));
                        return (
                          <div className="ml-6 mt-1 flex flex-col gap-1 border-l-2 pl-2" style={{ borderColor: GRUPO_COLOR[retData.id] }}>
                            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t("searchPlaces")}
                              aria-label={t("searchPlaces")}
                              className="h-8 w-full border-2 bg-[#faf4e4] px-2 text-[14px] outline-none" style={{ borderColor: INK }} />
                            <ul className="flex max-h-[30vh] flex-col overflow-y-auto overscroll-contain" data-nodrag
                              onPointerDown={(e) => e.stopPropagation()}>
                              {lista.map(({ i, n }) => (
                                <li key={i.key}>
                                  <button type="button" onClick={() => irAUno(i)} aria-current={sel?.t === "item" && sel.item.key === i.key}
                                    className="w-full px-1 py-1 text-left text-[13px] leading-tight hover:bg-[rgb(92_60_44/0.08)]"
                                    style={sel?.t === "item" && sel.item.key === i.key ? { fontWeight: 700 } : undefined}>{n}</button>
                                </li>
                              ))}
                              {lista.length === 0 ? <li className="px-1 py-1 text-[13px] opacity-60">{t("searchNone")}</li> : null}
                            </ul>
                          </div>
                        );
                      })() : null}
                    </li>
                  );
                })}
              </ul>
              <p className="text-[11px] leading-snug opacity-70">{credits}</p>
            </div>
          )}
        </Panel>
      ) : null}

      {/* Panel de noticias */}
      {panel === "noticias" ? (
        <Panel mobile={mobile} bottom={NAV} color={GRUPO_COLOR.noticias} onClose={() => setPanel(null)}
          head={<>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={EXCLAMACION} alt="" width={14} height={18} className="px-img pixelated h-[22px] w-[17px]" />
            <h2 className="px-font text-[20px] leading-none text-[#faf4e4]">{t("news")}</h2>
          </>}
        >
          <div className="flex flex-col gap-1 px-3 py-3">
            {news.length ? (
              <ul className="flex flex-col">
                {news.map((n) => (
                  <li key={n.key} className="border-b border-dashed border-[rgb(92_60_44/0.3)] last:border-0">
                    <button type="button" onClick={() => { setSel({ t: "item", item: n }); focus(n.x, n.y); if (mobile) setPanel(null); }}
                      className="flex w-full items-start gap-2 py-2 text-left hover:bg-[rgb(92_60_44/0.06)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cartelSinPoste(n.kind)} alt="" width={19} height={19} className="px-img pixelated mt-0.5 h-[19px] w-[19px] shrink-0" />
                      <span className="flex flex-col">
                        <span className="text-[14px] font-bold leading-snug">{n.title}</span>
                        <span className="text-[12px] opacity-75">
                          {[kinds[n.kind]?.name, n.place, n.until ? t("until", { date: new Date(n.until).toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", { day: "numeric", month: "short" }) }) : null].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[14px]">{t("newsEmpty")}</p>}
            <p className="text-[12px] leading-snug opacity-70">{t("newsHelp")}</p>
          </div>
        </Panel>
      ) : null}

      {/* Globo de información */}
      {sel && selPos ? (() => {
        const contenido = (
          <>
            {sel.t === "item" ? (
              <ItemCard item={sel.item} info={kinds[sel.item.kind]} photoOk={photoOk} setPhotoOk={setPhotoOk}
                onFocus={() => {
                  if (MOVILES.has(sel.item.kind)) seguirMovil(sel.item);
                  else focus(selPos?.x ?? sel.item.x, selPos?.y ?? sel.item.y);
                }} />
            ) : sel.t === "landmark" ? (
              <LandmarkCard l={sel.l} onFocus={() => focus(selPos?.x ?? sel.l.x, selPos?.y ?? sel.l.y)} />
            ) : sel.t === "avatar" ? (
              <div className="flex items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/art/mapa/avatares/${sel.a.avatar}.png`} alt="" width={28} height={48} className="pixelated h-12 w-auto" />
                <div>
                  <p className="font-bold">{sel.a.name}</p>
                  <p className="text-[14px] opacity-75">{t("avatarNear", { place: sel.a.place })}</p>
                </div>
              </div>
            ) : (
              <PlaceCard p={sel.p} photoOk={photoOk} setPhotoOk={setPhotoOk} />
            )}
          </>
        );
        // la ruta del Estraperlo (en escritorio): el globo va en una caja que Vida pone encima de quien va en cabeza
        if (esRuta && !mobile) {
          return (
            <div ref={globoRuta} className="pointer-events-none absolute left-0 top-0 z-[72] hidden h-0 w-0">
              <div className="pointer-events-auto">
                <Globo mobile={false} libre x={0} y={0} h={34} stageW={size.w} bottom={NAV} onClose={() => setSel(null)}>{contenido}</Globo>
              </div>
            </div>
          );
        }
        return (
          <Globo mobile={mobile} x={selPos.x * s + view.x} y={selPos.y * s + view.y} h={selPos.h} stageW={size.w} bottom={NAV} onClose={() => setSel(null)}>
            {contenido}
          </Globo>
        );
      })() : null}
    </div>
  );
}

/** Botón para pasar el mapa a inglés o a español (Miguel, 15-12: junto a «Territorio AlVelAl»). */
function CambiaIdioma({ lang, onClick }: { lang: Lang; onClick: () => void }) {
  const t = useTranslations("mapa");
  const next = lang === "es" ? "EN" : "ES";
  return (
    <button type="button" onClick={onClick} lang={lang === "es" ? "en" : "es"} aria-label={t("switchLanguage")} title={t("switchLanguage")}
      className="px-btn px-font flex h-10 min-w-10 items-center justify-center gap-1 px-2 text-[16px] leading-none md:h-auto">
      <PixelIcon name="globe" px={2} />
      {next}
    </button>
  );
}

/** Panel lateral con cabecera del color del grupo. En móvil sale desde abajo. */
function Panel({ mobile, bottom, color, head, onClose, children }: {
  mobile: boolean; bottom: string; color: string; head: React.ReactNode; onClose: () => void; children: React.ReactNode;
}) {
  const t = useTranslations("mapa");
  return (
    <div data-nodrag role="dialog"
      className="px-panel absolute z-[70] flex flex-col overflow-hidden"
      style={mobile
        ? { left: 6, right: 6, bottom: `calc(${bottom} + 4px)`, maxHeight: "56%" }
        : { right: 10, top: 96, bottom: `calc(${bottom} + 6px)`, width: 380 }}>
      <div className="flex shrink-0 items-center gap-2 px-3 py-2" style={{ background: color }}>
        {head}
        <button type="button" onClick={onClose} aria-label={t("close")} className="px-font ml-auto text-[24px] leading-none text-[#faf4e4]">×</button>
      </div>
      <div className="overflow-y-auto overscroll-contain">{children}</div>
    </div>
  );
}

/** Una fila de «Objetivos»: solo el hito que toca ahora (cuando se cumple, sale el siguiente). */
function Objetivo({ ind, color }: { ind: Indicador; color: string }) {
  const t = useTranslations("mapa");
  return (
    <li className="flex gap-2 border-b border-dashed border-[rgb(92_60_44/0.3)] py-2.5 last:border-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cartelSinPoste(ind.icono)} alt="" width={19} height={19} className="px-img pixelated mt-0.5 h-[19px] w-[19px] shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[13px] font-bold leading-tight">{ind.nombre}{ind.ejemplo ? <span className="ml-1 text-[11px] font-normal opacity-60">({t("example")})</span> : null}</span>
        <MetaActual ind={ind} color={color} />
      </div>
    </li>
  );
}

/** Valor / meta del hito actual, con su barra. */
function MetaActual({ ind, color, big }: { ind: Indicador; color: string; big?: boolean }) {
  const t = useTranslations("mapa");
  const lang: Lang = useLocale() === "en" ? "en" : "es";
  if (ind.valor == null) return <span className="px-font text-[16px] leading-none opacity-50">{t("toFill")}</span>;
  const ha = hitoActual(ind);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className={`px-font leading-none ${big ? "text-[22px]" : "text-[17px]"}`}>
          {cifra(ha.valor, ind.unidad, lang)} <span className={`${big ? "text-[16px]" : "text-[13px]"} opacity-60`}>/ {cifra(ha.meta, ind.unidad, lang)}</span>
        </span>
        {ha.hecho ? <span className="shrink-0 text-[11px] font-bold opacity-70">{t("goalDone")}</span> : null}
      </div>
      <PixelBar value={ha.p} color={color} segs={big ? 18 : 20} h={big ? 12 : 9} className="w-full" />
    </div>
  );
}

/** El objetivo destacado del retorno, resaltado. */
function ObjetivoDestacado({ ind, color }: { ind: Indicador; color: string }) {
  const t = useTranslations("mapa");
  return (
    <div className="flex flex-col gap-1.5 p-2.5" style={{ background: `${color}22`, boxShadow: `inset 0 0 0 2px ${color}` }}>
      <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color }}>{t("featuredGoal")}</span>
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cartelSinPoste(ind.icono)} alt="" width={19} height={19} className="px-img pixelated h-[24px] w-[24px] shrink-0" />
        <span className="text-[14px] font-bold leading-tight">{ind.nombre}{ind.ejemplo ? <span className="ml-1 text-[11px] font-normal opacity-60">({t("example")})</span> : null}</span>
      </div>
      <MetaActual ind={ind} color={color} big />
    </div>
  );
}

/** Barra de progreso en pixel art: marco oscuro con esquinas en escalón y casillas que se llenan. */
function PixelBar({ value, color, segs, h, className, glow }: { value: number; color: string; segs: number; h: number; className?: string; glow?: boolean }) {
  const full = value * segs;
  return (
    <span aria-hidden className={`block p-[2px] ${className ?? ""}`}
      style={{ background: INK, clipPath: "polygon(2px 0, calc(100% - 2px) 0, 100% 2px, 100% calc(100% - 2px), calc(100% - 2px) 100%, 2px 100%, 0 calc(100% - 2px), 0 2px)", boxShadow: glow ? `0 0 0 2px #faf4e4` : undefined }}>
      <span className="flex gap-[2px] bg-[#3c2a20]">
        {Array.from({ length: segs }, (_, k) => {
          const f = Math.max(0, Math.min(1, full - k));
          return (
            <span key={k} className="relative block flex-1 overflow-hidden bg-[#d8ccb4]" style={{ height: h, boxShadow: "inset 0 2px 0 rgb(255 255 255 / 0.5)" }}>
              {f > 0 ? <span className="absolute inset-y-0 left-0 block" style={{ width: `${f * 100}%`, background: color, boxShadow: "inset 0 2px 0 rgb(255 255 255 / 0.45), inset 0 -2px 0 rgb(0 0 0 / 0.22)" }} /> : null}
            </span>
          );
        })}
      </span>
    </span>
  );
}

/** Las baldosas de detalle que caen en pantalla, según lo cerca que se mire. */
/** Globo de información. (x, y): el pie del icono en pantalla; h: lo que mide el icono hacia arriba, para que el globo
 *  salga justo encima (o debajo, si no cabe). `libre`: va dentro de una caja que se mueve sola (la fila del Estraperlo). */
function Globo({ mobile, x, y, h = 30, libre, stageW, bottom, onClose, children }: { mobile: boolean; x: number; y: number; h?: number; libre?: boolean; stageW: number; bottom: string; onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations("mapa");
  const W = 300;
  const close = (
    <button type="button" onClick={onClose} aria-label={t("close")}
      className="absolute right-1 top-1 z-10 flex h-8 w-8 items-center justify-center rounded-[3px] bg-[rgb(38_38_31/0.6)] font-pixel text-[20px] text-crema">×</button>
  );
  if (mobile) {
    return (
      <div data-nodrag className="px-panel absolute inset-x-2 z-[72] max-h-[62%] overflow-y-auto" style={{ bottom: `calc(${bottom} + 4px)` }} role="dialog">
        {close}
        {children}
      </div>
    );
  }
  const below = !libre && y - h < 300;
  const left = libre ? x - W / 2 : Math.min(Math.max(8, x - W / 2), stageW - W - 8);
  return (
    <div data-nodrag role="dialog" className="absolute z-[72]" style={{ left, top: below ? y + 14 : undefined, bottom: below ? undefined : `calc(100% - ${y - h - 12}px)`, width: W }}>
      <div className="px-panel relative">
        {close}
        {children}
      </div>
      <span aria-hidden className="absolute h-3 w-3 rotate-45 border-[#5c3c2c] bg-[#faf4e4]"
        style={{ left: Math.min(W - 18, Math.max(6, x - left - 6)), ...(below ? { top: -5, borderLeftWidth: 2, borderTopWidth: 2 } : { bottom: -5, borderRightWidth: 2, borderBottomWidth: 2 }) }} />
    </div>
  );
}

function Foto({ src, alt, credit, creditUrl, photoOk, setPhotoOk, fallback }: {
  src: string | null; alt: string; credit?: string | null; creditUrl?: string | null;
  photoOk: Record<string, boolean>; setPhotoOk: React.Dispatch<React.SetStateAction<Record<string, boolean>>>; fallback: string;
}) {
  const t = useTranslations("mapa");
  if (!src || photoOk[src] === false) {
    return (
      <div className="flex h-24 items-center justify-center bg-[linear-gradient(#8FC6F0,#D3EBFA)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fallback} alt="" width={36} height={44} className="pixelated h-11 w-9" />
      </div>
    );
  }
  return (
    <figure className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="h-36 w-full object-cover" onError={() => setPhotoOk((m) => ({ ...m, [src]: false }))} />
      {credit ? (
        <figcaption className="absolute bottom-0 right-0 bg-[rgb(38_38_31/0.6)] px-1.5 text-[11px] text-crema">
          {creditUrl ? <a href={creditUrl} target="_blank" rel="noreferrer" className="underline">{t("photoCredit", { caption: credit })}</a> : credit}
        </figcaption>
      ) : null}
    </figure>
  );
}

function ItemCard({ item, info, photoOk, setPhotoOk, onFocus }: {
  item: MapItem; info: KindInfo | undefined; photoOk: Record<string, boolean>;
  setPhotoOk: React.Dispatch<React.SetStateAction<Record<string, boolean>>>; onFocus: () => void;
}) {
  const t = useTranslations("mapa");
  const g = grupoOf(item);
  const color = GRUPO_COLOR[g];
  const src = item.photo ?? info?.photo?.src ?? null;
  return (
    <div className="flex flex-col">
      <div className="h-1.5 shrink-0" style={{ background: color }} />
      {item.sprite && (item.photoPage || !item.photo) ? (
        // Sin foto propia, el dibujo del proyecto
        <div className="flex items-end justify-center bg-[linear-gradient(#cfe4f2,#faf4e4)] px-3 pt-3"><SpriteImg src={item.sprite} /></div>
      ) : (
        <Foto src={src} alt={item.title} credit={item.photo ? null : info?.photo?.caption} creditUrl={item.photo ? null : info?.photo?.page}
          photoOk={photoOk} setPhotoOk={setPhotoOk} fallback={cartel(item.kind)} />
      )}
      <div className="flex flex-col gap-1.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cartelSinPoste(item.cartel ?? item.kind)} alt="" width={19} height={19} className="px-img pixelated h-[19px] w-[19px]" />
          <span className="px-1.5 text-[12px] font-bold leading-5 text-[#faf4e4]" style={{ background: color }}>{info?.name}</span>
          <span className="text-[12px] font-bold" style={{ color }}>{g === "noticias" ? t("news") : t("retorno", { r: t(`layer.${g}`) })}</span>
        </div>
        <p className="font-bold leading-snug">{item.title}</p>
        {item.place ? <p className="text-[13px] opacity-75">{item.place}{item.verify ? ` · ${t("verify")}` : ""}</p> : null}
        <p className="max-h-[34vh] overflow-y-auto whitespace-pre-line text-[14px] leading-snug">{item.summary || info?.about}</p>
        <div className="mt-1 flex items-center gap-2">
          {item.href.startsWith("http") ? (
            <a href={item.href} target="_blank" rel="noreferrer" className="px-btn flex h-9 flex-1 items-center justify-center px-3 font-bold text-[#faf4e4]" style={{ background: color }}>{t("more")}</a>
          ) : item.href !== "/mapa" ? (
            <Link href={item.href} className="px-btn flex h-9 flex-1 items-center justify-center px-3 font-bold text-[#faf4e4]" style={{ background: color }}>
              {t("more")}
            </Link>
          ) : <span className="flex-1" />}
          <button type="button" onClick={onFocus} className="px-btn flex h-9 items-center px-3 text-[14px] font-bold">{t("zoomHere")}</button>
        </div>
      </div>
    </div>
  );
}

function PlaceCard({ p, photoOk, setPhotoOk }: { p: MapPlace; photoOk: Record<string, boolean>; setPhotoOk: React.Dispatch<React.SetStateAction<Record<string, boolean>>> }) {
  return (
    <div className="flex flex-col">
      <Foto src={p.photo?.src ?? null} alt={p.name} credit={p.photo?.caption} creditUrl={p.photo?.page} photoOk={photoOk} setPhotoOk={setPhotoOk} fallback={cartel("restauracion")} />
      <div className="flex flex-col gap-1 p-3">
        <p className="px-font text-[20px] leading-tight">{p.name}</p>
        <p className="text-[14px] leading-snug">{p.about}</p>
      </div>
    </div>
  );
}


/** Máscara alfa de cada imagen, para pulsar solo sobre los píxeles opacos. */
function LandmarkCard({ l, onFocus }: { l: MapLandmark; onFocus: () => void }) {
  const t = useTranslations("mapa");
  return (
    <div className="flex flex-col">
      <div className="h-1.5" style={{ background: INK }} />
      <div className="flex items-end justify-center bg-[linear-gradient(#cfe4f2,#faf4e4)] px-3 pt-3">
        <SpriteImg src={l.sprite} />
      </div>
      <div className="flex flex-col gap-1.5 p-3">
        <p className="text-[12px] font-bold opacity-70">{t("landmark")}</p>
        <p className="px-font text-[20px] leading-tight">{l.name}</p>
        {l.place ? <p className="text-[13px] opacity-75">{l.place}</p> : null}
        <p className="text-[14px] leading-snug">{l.about}</p>
        <button type="button" onClick={onFocus} className="px-btn mt-1 flex h-9 items-center justify-center px-3 text-[14px] font-bold">{t("zoomHere")}</button>
      </div>
    </div>
  );
}

/** Los trozos del mapa a tamaño real que se ven ahora (y uno más alrededor). */
function Trozos({ view, size }: { view: { s: number; x: number; y: number }; size: { w: number; h: number } }) {
  const T = MAP_TILES.size;
  const x0 = Math.floor(-view.x / view.s / T) - 1, x1 = Math.floor((size.w - view.x) / view.s / T) + 1;
  const y0 = Math.floor(-view.y / view.s / T) - 1, y1 = Math.floor((size.h - view.y) / view.s / T) + 1;
  const out: React.ReactNode[] = [];
  for (let r = Math.max(0, y0); r <= Math.min(MAP_TILES.rows - 1, y1); r++) {
    for (let c = Math.max(0, x0); c <= Math.min(MAP_TILES.cols - 1, x1); c++) {
      const k = `${c}_${r}`;
      if (!TILE_SET.has(k)) continue;
      out.push(
        // eslint-disable-next-line @next/next/no-img-element
        <img key={k} src={conV(`/art/mapa/t/${k}.webp`)} alt="" draggable={false} decoding="async"
          className="absolute" style={{ left: c * T, top: r * T, width: T, height: T, imageRendering: view.s >= 0.9 ? "pixelated" : "auto" }} />,
      );
    }
  }
  return <>{out}</>;
}
