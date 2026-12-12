"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { MapAvatar, MapItem } from "@/lib/data-mapa";
import { MAP_SAFE, MAP_TILES } from "@/lib/mapa/projection";
import ANIM from "../../../public/art/mapa/sprites/vida/animaciones.json";
import {
  CATEGORIA, CATEGORIAS, GRUPO_COLOR, burbuja, RETORNOS, RETORNOS_DATA, cartel, cartelSinPoste, cifra, hitoCorto, medallon,
  type Grupo, type Indicador, type RetornoId,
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
export type MapPark = { name: string; d: string; x: number; y: number };
export type MapLandmark = { key: string; name: string; about: string; place: string | null; sprite: string; x: number; y: number };
export type MapRoute = { id: string; kind: string; sprite: string; spriteLeft: string; speed: number; pts: [number, number][] };
export type MapComarca = { id: string; name: string; x: number; y: number; lines: [number, number][][] };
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
const ZONE_COLOR: Record<Zone, string> = { natural: "#6c9c44", combinada: "#d49a3c", economica: "#9A4124" };
const MAX_S = 1.5;
/** A partir de este zoom se cargan los trozos del mapa a tamaño real. */
const TILE_S = 0.075;
const INK = "#5c3c2c";

/** Grupo de un punto: su retorno, o «noticias» si viene de las noticias. */
function grupoOf(i: MapItem): Grupo {
  if (i.until || i.kind === "noticia" || i.kind === "plantacion" || i.kind === "jornada" || i.kind === "evento") return "noticias";
  return i.retorno ?? "noticias";
}

export function MapaVivo({
  width, height, items, kinds, avatars, towns, roads, parks, places, comarcas, landmarks, carcavas, routes, title, credits, fontClass,
}: {
  landmarks: MapLandmark[];
  carcavas: { x: number; y: number; v: number }[];
  routes: MapRoute[];
  comarcas: MapComarca[];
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
  roads: MapRoad[];
  places: MapPlace[];
}) {
  const t = useTranslations("mapa");
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ s: 0.5, x: 0, y: 0 });
  const [fit, setFit] = useState(0.5);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [ret, setRet] = useState<RetornoId | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [panel, setPanel] = useState<"retorno" | "noticias" | null>(null);
  const [tab, setTab] = useState<"objetivos" | "mapa">("objetivos");
  const [zone, setZone] = useState<Zone | null>(null);
  const [sel, setSel] = useState<Selected | null>(null);
  const [photoOk, setPhotoOk] = useState<Record<string, boolean>>({});
  const viewRef = useRef(view);
  viewRef.current = view;

  // ---------- encuadre ----------
  const clamp = useCallback(
    (v: { s: number; x: number; y: number }, w = size.w, h = size.h, f = fit) => clampTo(v, w, h, f),
    [size.w, size.h, fit],
  );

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
      const s0 = w < 640 ? Math.max(f, (h / height) * 1.5) : f;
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
      setSel(null);
    }
  };
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // De momento el mapa va sin animales ni personas: llegan en la fase de «vida».
  void avatars;

  // Carreteras y parques: los trazos se calculan una vez; al mover el mapa solo cambia la transformación
  const roadEls = useMemo(() => {
    const W = { autovia: [6, 4], principal: [5, 3], secundaria: [3, 2] } as const;
    const layer = (t: MapRoad["t"], what: "borde" | "asfalto" | "centro") => roads.filter((r) => r.t === t).map((r, k) => (
      <polyline key={`${t}${what}${k}`} points={r.p} fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="square"
        stroke={what === "borde" ? (t === "secundaria" ? "#b09a7c" : "#6c6a74") : what === "asfalto" ? (t === "secundaria" ? "#e4d4b0" : "#8c8a94") : "#f0e8c8"}
        strokeWidth={what === "centro" ? 1 : W[t][what === "borde" ? 0 : 1]} strokeDasharray={what === "centro" ? "4 4" : undefined} />
    ));
    return {
      main: [...layer("principal", "borde"), ...layer("autovia", "borde"), ...layer("principal", "asfalto"), ...layer("autovia", "asfalto"), ...layer("autovia", "centro")],
      sec: [...layer("secundaria", "borde"), ...layer("secundaria", "asfalto")],
    };
  }, [roads]);
  const parkEls = useMemo(() => parks.map((p) => (
    <path key={p.name} d={p.d} fill="url(#trama-parque)" stroke="#2f5a1c" strokeOpacity={0.8} strokeWidth={2} strokeDasharray="4 2" vectorEffect="non-scaling-stroke" />
  )), [parks]);

  // ---------- retornos, categorías y noticias ----------
  const visible = useMemo(() => items.filter((i) => !hidden.has(i.kind)), [items, hidden]);
  const news = useMemo(
    () => items.filter((i) => grupoOf(i) === "noticias").sort((a, b) => (a.until ?? "").localeCompare(b.until ?? "")),
    [items],
  );
  const kindCount = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of items) c[i.kind] = (c[i.kind] ?? 0) + 1;
    return c;
  }, [items]);
  // ---------- burbujas ----------
  const zl = view.s < Z1 ? 0 : view.s < Z2 ? 1 : 2;
  // escala redondeada a medios pasos de ×√2, para no recalcular en cada fotograma del zoom
  const sq = Math.pow(2, Math.round(Math.log2(view.s) * 2) / 2);
  const marks = useMemo<Mark[]>(() => {
    if (zl === 0) {
      // Todo el territorio: una burbuja por retorno y comarca
      const by = new Map<string, Pin[]>();
      for (const i of visible) {
        const k = `${i.com ?? ""}|${grupoOf(i)}`;
        if (!by.has(k)) by.set(k, []);
        by.get(k)!.push(i);
      }
      const out: Mark[] = [];
      for (const c of comarcas) {
        const gs = (["natural", "economico", "social", "inspiracion", "noticias"] as Grupo[]).filter((g) => by.has(`${c.id}|${g}`));
        gs.forEach((g, k) => out.push({ t: "group", key: `${c.id}-${g}`, x: c.x, y: c.y, g, items: by.get(`${c.id}|${g}`)!, slot: k, slots: gs.length, com: c.id }));
      }
      return out;
    }
    // Más cerca: los que se agrupan (fincas, empresas…) se juntan si están a menos de 40 px en pantalla
    const cell = CLUSTER_PX / sq;
    const grid = new Map<string, Pin[]>();
    const out: Mark[] = [];
    for (const i of visible) {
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
  }, [visible, zl, sq, comarcas]);
  const openGroup = (m: Extract<Mark, { t: "group" }>) => {
    setSel(null);
    const target = zl === 0 ? Math.max(Z1 * 1.25, view.s * 2) : Math.min(MAX_S, view.s * 2.5);
    const cx = zl === 0 ? m.x : m.x, cy = m.y;
    setView(clamp({ s: target, x: size.w / 2 - cx * target, y: size.h / 2 - cy * target }));
  };

  /** El grupo que se resalta: el retorno elegido, o las noticias si su panel está abierto. */
  const focusGroup: Grupo | null = panel === "noticias" ? "noticias" : ret;
  const pickRet = (r: RetornoId) => {
    if (ret === r && panel === "retorno") { setRet(null); setPanel(null); return; } // segundo toque: se apaga
    setRet(r);
    setPanel("retorno");
    setSel(null);
  };
  const allRet = () => { setRet(null); setPanel(null); setHidden(new Set()); };
  const toggleKind = (k: string) => setHidden((cur) => {
    const n = new Set(cur);
    if (n.has(k)) n.delete(k); else n.add(k);
    return n;
  });

  const s = view.s;
  const showLabels = s >= fit * 1.25;

  // ---------- globo ----------
  const selPos = sel
    ? sel.t === "item" ? { x: sel.item.x, y: sel.item.y } : sel.t === "avatar" ? { x: sel.a.x, y: sel.a.y } : sel.t === "landmark" ? { x: sel.l.x, y: sel.l.y } : { x: sel.p.x, y: sel.p.y }
    : null;
  const mobile = size.w < 640;
  const focus = (x: number, y: number) => {
    setView((v) => {
      const s2 = Math.max(v.s, mobile ? 0.15 : 0.12);
      return clamp({ s: s2, x: size.w / 2 - x * s2, y: (mobile ? size.h * 0.32 : size.h * 0.58) - y * s2 });
    });
  };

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
        <img src="/art/mapa/mapa.webp" alt={t("imageAlt")} width={width} height={height} draggable={false}
          className="absolute inset-0"
          style={{ width, height, imageRendering: s >= 0.075 ? "pixelated" : "auto" }} />
        {s >= TILE_S ? <Trozos view={view} size={size} /> : null}
        {/* Cárcavas del Geoparque: baldosas sobre el relieve más quebrado de la Hoya de Guadix-Baza */}
        {zl >= 1 ? carcavas.map((c) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${c.x}_${c.y}`} src={`/art/mapa/sprites/baldosas/terrenos/x2/carcavas_${c.v}.png`} alt="" width={160} height={104} draggable={false}
            className="pixelated absolute" style={{ left: c.x, top: c.y, width: 160, height: 104 }} />
        )) : null}
        {ZONES.map((z) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={z} src={`/art/mapa/zona-${z}.png`} alt="" width={width} height={height} draggable={false}
            className="pixelated absolute inset-0 transition-opacity duration-300"
            style={{ width, height, opacity: zone === z ? 0.5 : 0, mixBlendMode: "multiply" }} />
        ))}
      </div>
      {/* Parques (trama suave) y carreteras (cintas de asfalto), desde Z1 */}
      {zl >= 1 ? (
        <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden shapeRendering="crispEdges">
          <defs>
            <pattern id="trama-parque" patternUnits="userSpaceOnUse" width={8 / s} height={8 / s} patternTransform="rotate(45)">
              <rect width={2 / s} height={8 / s} fill="#2f5a1c" fillOpacity={0.3} />
            </pattern>
          </defs>
          <g transform={`translate(${view.x} ${view.y}) scale(${s})`}>
            {parkEls}
            {zl === 2 ? roadEls.sec : null}
            {roadEls.main}
          </g>
        </svg>
      ) : null}
      {/* Comarcas (Z0): límites punteados, dibujados en pantalla (un SVG del tamaño del mapa sería enorme) */}
      {zl === 0 ? (
        <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden>
          <g transform={`translate(${view.x} ${view.y}) scale(${s})`}>
            {comarcas.map((c) => c.lines.map((l, k) => (
              <polyline key={`${c.id}${k}`} points={l.map((p) => p.join(",")).join(" ")} fill="none" stroke={INK} strokeOpacity={0.6}
                strokeWidth={2} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            )))}
          </g>
        </svg>
      ) : null}
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${s})` }}
      >
        {/* Comarcas (Z0): nombres grandes */}
        {zl === 0 ? comarcas.map((c) => (
          <span key={c.id} className="pointer-events-none absolute" style={{ left: c.x, top: c.y }}>
            <span className="px-font block whitespace-nowrap text-[26px] font-semibold leading-none text-[#5c3c2c] [text-shadow:2px_0_0_#faf4e4,-2px_0_0_#faf4e4,0_2px_0_#faf4e4,0_-2px_0_#faf4e4,2px_2px_0_#faf4e4,-2px_-2px_0_#faf4e4,2px_-2px_0_#faf4e4,-2px_2px_0_#faf4e4]"
              style={{ transform: `scale(${1 / s}) translate(-50%, -160%)`, transformOrigin: "0 0" }}>{c.name}</span>
          </span>
        )) : null}

        {/* Parques: nombre en cursiva (desde Z1) */}
        {zl >= 1 ? parks.map((p) => (
          <span key={p.name} className="pointer-events-none absolute" style={{ left: p.x, top: p.y }}>
            <span className="block whitespace-nowrap text-[14px] font-bold italic leading-none text-[#3f6a2a] [text-shadow:1px_1px_0_#faf4e4,-1px_1px_0_#faf4e4,1px_-1px_0_#faf4e4,-1px_-1px_0_#faf4e4]"
              style={{ transform: `scale(${1 / s}) translate(-50%, -50%)`, transformOrigin: "0 0" }}>{p.name}</span>
          </span>
        )) : null}

        {/* Pueblos y lugares (desde Z1) */}
        {zl >= 1 ? towns.filter((tw) => tw.size >= (zl === 2 ? 1 : 3)).map((tw) => (
          <span key={tw.name} className="pointer-events-none absolute" style={{ left: tw.x, top: tw.y + 3 }}>
            <span className="px-font block -translate-x-1/2 whitespace-nowrap text-[14px] leading-none text-[#faf4e4] [text-shadow:1px_1px_0_#5c3c2c,-1px_1px_0_#5c3c2c,1px_-1px_0_#5c3c2c,-1px_-1px_0_#5c3c2c]"
              style={{ transform: `scale(${1 / s})`, transformOrigin: "top center" }}>{tw.name}</span>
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

        {/* Hitos del territorio (desde Z1) */}
        {zl >= 1 ? landmarks.map((l) => (
          <Sprite key={l.key} x={l.x} y={l.y} s={s} src={l.sprite} color={INK} dim={focusGroup !== null} active={sel?.t === "landmark" && sel.l.key === l.key}
            label={l.name} onPick={() => setSel({ t: "landmark", l })} />
        )) : null}
        {/* Rutas: la fila del Estraperlo andando en bucle */}
        {zl >= 1 ? routes.map((r) => (
          <Caminantes key={r.id} r={r} s={s} dim={focusGroup !== null && focusGroup !== "inspiracion"}
            onPick={() => { const it = items.find((x) => x.kind === r.kind); if (it) setSel({ t: "item", item: it }); }} />
        )) : null}

        {/* Carteles y burbujas: escala entera (×1, ×2) para que el pixel art se vea nítido */}
        {marks.map((m) => {
          if (m.t === "group") {
            const dim = focusGroup !== null && m.g !== focusGroup;
            const dx = m.slots ? (m.slot! - (m.slots - 1) / 2) * 42 : 0;
            return (
              <span key={m.key} className="absolute" style={{ left: m.x, top: m.y, zIndex: 40, opacity: dim ? 0.25 : 1, transition: "opacity 200ms" }}>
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
          if (i.sprite && zl >= 1) {
            const dim = focusGroup !== null && g !== focusGroup;
            const active = sel?.t === "item" && sel.item.key === i.key;
            return (
              <Sprite key={i.key} x={i.x} y={i.y} s={s} src={i.sprite} color={GRUPO_COLOR[g]} dim={dim} active={active}
                label={`${kinds[i.kind]?.name}: ${i.title}`} onPick={() => setSel({ t: "item", item: i })} />
            );
          }
          const k = s >= 0.12 ? 2 : 1;
          const dim = focusGroup !== null && g !== focusGroup;
          const active = sel?.t === "item" && sel.item.key === i.key;
          return (
            <span key={i.key} className="absolute" style={{ left: i.x, top: i.y, zIndex: active ? 50 : Math.round(i.y / 10), opacity: dim ? 0.25 : 1, transition: "opacity 200ms" }}>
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
                  className={`px-img pixelated block ${active ? "brightness-110" : ""}`} />
              </button>
            </span>
          );
        })}
      </div>

      {/* ===== Barra de arriba: título · cuatro retornos · noticias ===== */}
      <div data-nodrag className="absolute inset-x-0 top-0 z-[55] flex items-start gap-2 px-2 pt-[max(8px,env(safe-area-inset-top))] sm:gap-3">
        <h1 className={`px-panel px-font hidden shrink-0 px-3 py-2 text-[20px] leading-none md:block`}>{title}</h1>
        <h1 className="sr-only md:hidden">{title}</h1>
        <div className="mx-auto flex min-w-0 items-start gap-1 sm:gap-2" role="group" aria-label={t("returns")}>
          {RETORNOS.map((r) => {
            const d = RETORNOS_DATA.find((x) => x.id === r)!;
            const main = d.indicadores.find((x) => x.principal) ?? d.indicadores[0];
            const on = ret === r;
            return (
              <button key={r} type="button" onClick={() => pickRet(r)} aria-pressed={on}
                aria-label={`${t("returnName", { r: d.nombre })}: ${main.valor != null ? cifra(main.valor, main.unidad) : ""} ${main.corto ?? ""}`}
                className="flex w-[54px] flex-col items-center gap-0.5 sm:w-[96px]">
                <span className={`block transition-transform ${on ? "-translate-y-0.5" : ""}`}
                  style={{ filter: ret && !on ? "grayscale(0.6) opacity(0.7)" : undefined }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={medallon(r)} alt="" width={21} height={21} className="px-img pixelated block h-8 w-8 sm:h-[42px] sm:w-[42px]" />
                </span>
                <span className="px-panel flex flex-col items-center px-1.5 py-0.5" style={on ? { background: GRUPO_COLOR[r], color: "#faf4e4" } : undefined}>
                  <span className="px-font text-[13px] leading-none sm:text-[16px]">
                    {main.valor != null ? (mobile ? hitoCorto(main.valor, main.unidad) : cifra(main.valor, main.unidad)) : "—"}
                  </span>
                  <span className="hidden text-[10px] leading-tight sm:block">{main.corto}</span>
                </span>
              </button>
            );
          })}
          {ret || hidden.size ? (
            <button type="button" onClick={allRet} className="px-btn px-font mt-1 h-8 shrink-0 px-1.5 text-[13px] leading-none sm:px-2 sm:text-[14px]">{t("allReturns")}</button>
          ) : null}
        </div>
        <button type="button" onClick={() => { setPanel((p) => (p === "noticias" ? null : "noticias")); setSel(null); }}
          aria-pressed={panel === "noticias"} data-hundido={panel === "noticias"}
          className="px-btn relative flex h-10 shrink-0 items-center gap-1.5 px-2" aria-label={t("newsCount", { n: news.length })}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cartelSinPoste("evento")} alt="" width={19} height={19} className="px-img pixelated h-[19px] w-[19px]" />
          <span className="px-font hidden text-[16px] leading-none sm:inline">{t("news")}</span>
          {news.length ? (
            <span className="px-font absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center px-1 text-[13px] leading-none text-[#faf4e4]"
              style={{ background: GRUPO_COLOR.noticias, boxShadow: `0 0 0 2px ${INK}` }}>{news.length}</span>
          ) : null}
        </button>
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
        </div>
      </div>

      {/* Panel del retorno (a la derecha; en móvil, desde abajo) */}
      {panel === "retorno" && retData ? (
        <Panel mobile={mobile} bottom={NAV} color={GRUPO_COLOR[retData.id]} onClose={() => { setPanel(null); setRet(null); }}
          head={<>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={medallon(retData.id)} alt="" width={21} height={21} className="px-img pixelated h-8 w-8" />
            <h2 className="px-font text-[20px] leading-none text-[#faf4e4]">{t("returnName", { r: retData.nombre })}</h2>
          </>}
        >
          <div className="flex gap-2 px-3 pt-3" role="tablist">
            {(["objetivos", "mapa"] as const).map((x) => (
              <button key={x} type="button" role="tab" aria-selected={tab === x} data-hundido={tab === x} onClick={() => setTab(x)}
                className="px-btn px-font h-8 flex-1 text-[15px] leading-none"
                style={tab === x ? { background: GRUPO_COLOR[retData.id], color: "#faf4e4" } : undefined}>
                {x === "objetivos" ? t("tabGoals") : t("tabMap")}
              </button>
            ))}
          </div>
          {tab === "objetivos" ? (
            <ul className="flex flex-col px-3 py-2">
              {retData.indicadores.map((ind) => <Objetivo key={ind.id} ind={ind} color={GRUPO_COLOR[retData.id]} />)}
            </ul>
          ) : (
            <div className="flex flex-col gap-2 px-3 py-3">
              <ul className="flex flex-col gap-1.5">
                {CATEGORIAS.filter((c) => c.retorno === retData.id).map((c) => {
                  const on = !hidden.has(c.id);
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => toggleKind(c.id)} aria-pressed={on}
                        className="flex w-full items-center gap-2 px-1 py-1 text-left hover:bg-[rgb(92_60_44/0.06)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={cartelSinPoste(c.id)} alt="" width={19} height={19} className="px-img pixelated h-[19px] w-[19px] shrink-0" style={{ opacity: on ? 1 : 0.4 }} />
                        <span className="flex-1 text-[14px] leading-tight" style={{ opacity: on ? 1 : 0.5 }}>{c.nombre}</span>
                        <span className="px-font text-[15px] leading-none">{kindCount[c.id] ?? 0}</span>
                        <Interruptor on={on} color={GRUPO_COLOR[retData.id]} />
                      </button>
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
            <img src={cartelSinPoste("evento")} alt="" width={19} height={19} className="px-img pixelated h-[19px] w-[19px]" />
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
                          {[kinds[n.kind]?.name, n.place, n.until ? t("until", { date: new Date(n.until).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) }) : null].filter(Boolean).join(" · ")}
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
      {sel && selPos ? (
        <Globo
          mobile={mobile}
          x={selPos.x * s + view.x}
          y={selPos.y * s + view.y}
          stageW={size.w}
          bottom={NAV}
          onClose={() => setSel(null)}
        >
          {sel.t === "item" ? (
            <ItemCard item={sel.item} info={kinds[sel.item.kind]} photoOk={photoOk} setPhotoOk={setPhotoOk}
              onFocus={() => focus(sel.item.x, sel.item.y)} />
          ) : sel.t === "landmark" ? (
            <LandmarkCard l={sel.l} onFocus={() => focus(sel.l.x, sel.l.y)} />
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
        </Globo>
      ) : null}
    </div>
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

/** Una fila de «Objetivos»: valor actual y el camino de hitos (sin porcentajes). */
function Objetivo({ ind, color }: { ind: Indicador; color: string }) {
  const t = useTranslations("mapa");
  const v = ind.valor;
  const next = v == null ? -1 : ind.hitos.findIndex((h) => v < h);
  return (
    <li className="flex gap-2 border-b border-dashed border-[rgb(92_60_44/0.3)] py-2.5 last:border-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cartelSinPoste(ind.icono)} alt="" width={19} height={19} className="px-img pixelated mt-0.5 h-[19px] w-[19px] shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-bold leading-tight">{ind.nombre}{ind.ejemplo ? <span className="ml-1 text-[11px] font-normal opacity-60">({t("example")})</span> : null}</span>
          <span className="px-font shrink-0 text-[18px] leading-none" style={{ color: v == null ? undefined : INK, opacity: v == null ? 0.5 : 1 }}>
            {v == null ? t("toFill") : cifra(v, ind.unidad)}
          </span>
        </div>
        <ol className="flex items-center" aria-label={t("milestones")}>
          {ind.hitos.map((h, k) => {
            const done = v != null && v >= h;
            const isNext = k === next;
            return (
              <li key={h} className="flex flex-1 items-center" style={{ opacity: done || isNext ? 1 : 0.4 }}>
                <span className="h-[2px] flex-1" style={{ background: done ? color : INK, opacity: done ? 1 : 0.5 }} />
                <span className="flex flex-col items-center px-0.5">
                  <span className={`block h-2.5 w-2.5 ${isNext ? "hito-siguiente" : ""}`}
                    style={{ background: done ? color : "#faf4e4", border: `2px solid ${done ? color : INK}`, clipPath: "polygon(2px 0, calc(100% - 2px) 0, 100% 2px, 100% calc(100% - 2px), calc(100% - 2px) 100%, 2px 100%, 0 calc(100% - 2px), 0 2px)" }} />
                  <span className="px-font mt-1 whitespace-nowrap text-[12px] leading-none">
                    {hitoCorto(h, ind.unidad)}{done ? " ✓" : ""}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </li>
  );
}

function Interruptor({ on, color }: { on: boolean; color: string }) {
  return (
    <span aria-hidden className="relative inline-block h-4 w-7 shrink-0" style={{ background: on ? color : "#d8ccb4", boxShadow: `0 0 0 2px ${INK}` }}>
      <span className="absolute top-0 block h-4 w-3 bg-[#faf4e4] transition-[left]" style={{ left: on ? 16 : 0, boxShadow: `0 0 0 1px ${INK}` }} />
    </span>
  );
}

/** Las baldosas de detalle que caen en pantalla, según lo cerca que se mire. */
function Globo({ mobile, x, y, stageW, bottom, onClose, children }: { mobile: boolean; x: number; y: number; stageW: number; bottom: string; onClose: () => void; children: React.ReactNode }) {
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
  const below = y < 300;
  const left = Math.min(Math.max(8, x - W / 2), stageW - W - 8);
  return (
    <div data-nodrag role="dialog" className="absolute z-[72]" style={{ left, top: below ? y + 14 : undefined, bottom: below ? undefined : `calc(100% - ${y - 30}px)`, width: W }}>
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
          <img src={cartelSinPoste(item.kind)} alt="" width={19} height={19} className="px-img pixelated h-[19px] w-[19px]" />
          <span className="px-1.5 text-[12px] font-bold leading-5 text-[#faf4e4]" style={{ background: color }}>{info?.name}</span>
          <span className="text-[12px] font-bold" style={{ color }}>{g === "noticias" ? t("news") : t("retorno", { r: t(`layer.${g}`) })}</span>
        </div>
        <p className="font-bold leading-snug">{item.title}</p>
        {item.place ? <p className="text-[13px] opacity-75">{item.place}{item.verify ? ` · ${t("verify")}` : ""}</p> : null}
        <p className="text-[14px] leading-snug">{item.summary || info?.about}</p>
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


type Anim = { frame_w: number; frame_h: number; frames: number; ms_por_frame: number };
const ANIMS = ANIM as Record<string, Anim>;
const SP = "/art/mapa/sprites/";
/** «vida/proyectos/coloquios_tira.png» → su entrada de animaciones.json (o null si es un dibujo quieto). */
function animOf(src: string): Anim | null {
  const m = src.match(/vida\/(.+)_tira\.png$/);
  return m ? ANIMS[m[1]] ?? null : null;
}
/** Escala en pantalla de un sprite: la del mapa (las piezas van a ×2), pero nunca menos de ½ y en pasos enteros hasta ×3. */
function spriteScale(s: number) {
  const q = 2 * s;
  return q < 0.75 ? 0.5 : q < 1.5 ? 1 : q < 2.5 ? 2 : q < 3.5 ? 3 : q;
}

/** Máscara alfa de cada imagen, para pulsar solo sobre los píxeles opacos. */
const MASKS = new Map<string, ImageData | "cargando">();
function opaqueAt(src: string, x: number, y: number): boolean {
  const m = MASKS.get(src);
  if (!m) {
    MASKS.set(src, "cargando");
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = im.width; c.height = im.height;
      const g = c.getContext("2d")!;
      g.drawImage(im, 0, 0);
      MASKS.set(src, g.getImageData(0, 0, im.width, im.height));
    };
    im.src = src;
    return true; // mientras carga, vale todo el rectángulo
  }
  if (m === "cargando") return true;
  const px = Math.floor(x), py = Math.floor(y);
  if (px < 0 || py < 0 || px >= m.width || py >= m.height) return false;
  return m.data[(py * m.width + px) * 4 + 3] > 16;
}

function SpriteImg({ src, flip }: { src: string; flip?: boolean }) {
  const a = animOf(src);
  if (a) {
    return (
      <span className="sprite-img tira block" style={{
        width: a.frame_w, height: a.frame_h, backgroundImage: `url(${SP}${src})`,
        ["--tira-dx" as string]: `-${a.frame_w * a.frames}px`, ["--tira-n" as string]: a.frames, ["--tira-ms" as string]: `${a.frames * a.ms_por_frame}ms`,
        transform: flip ? "scaleX(-1)" : undefined,
      } as React.CSSProperties} />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={SP + src} alt="" draggable={false} className="sprite-img px-img pixelated block max-w-none" />;
}

/** Sprite de AlVelAl o hito del territorio: anclado por el pie, con contorno al pasar y clic solo en lo opaco. */
function Sprite({ x, y, s, src, color, dim, active, label, onPick }: {
  x: number; y: number; s: number; src: string; color: string; dim: boolean; active: boolean; label: string; onPick: () => void;
}) {
  const k = spriteScale(s);
  const a = animOf(src);
  return (
    <span className="absolute" style={{ left: x, top: y, zIndex: active ? 50 : 30, opacity: dim ? 0.25 : 1, transition: "opacity 200ms" }}>
      <button type="button" data-nodrag aria-label={label} data-activo={active}
        className="sprite-btn absolute bottom-0 left-0 block"
        style={{ transform: `scale(${k / s}) translateX(-50%)`, transformOrigin: "0 100%", ["--c" as string]: color } as React.CSSProperties}
        onClick={(e) => {
          const r = (e.currentTarget.firstChild as HTMLElement).getBoundingClientRect();
          const w = a ? a.frame_w : (e.currentTarget.firstChild as HTMLElement).offsetWidth;
          const h = a ? a.frame_h : (e.currentTarget.firstChild as HTMLElement).offsetHeight;
          const px = ((e.clientX - r.left) / r.width) * w, py = ((e.clientY - r.top) / r.height) * h;
          if (!opaqueAt(SP + src, px, py)) return;
          onPick();
        }}>
        <SpriteImg src={src} />
      </button>
    </span>
  );
}

/** Una fila de caminantes que recorre la ruta en bucle (unos 20 px/s del dibujo). Se mueve sola, sin repintar el mapa. */
function Caminantes({ r, s, dim, onPick }: { r: MapRoute; s: number; dim: boolean; onPick: () => void }) {
  const [pos, setPos] = useState({ x: r.pts[0][0], y: r.pts[0][1], left: false });
  const segs = useMemo(() => {
    const out: { x0: number; y0: number; dx: number; dy: number; len: number; at: number }[] = [];
    let at = 0;
    for (let k = 0; k < r.pts.length - 1; k++) {
      const [x0, y0] = r.pts[k], [x1, y1] = r.pts[k + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      out.push({ x0, y0, dx: x1 - x0, dy: y1 - y0, len, at });
      at += len;
    }
    return { out, total: at };
  }, [r.pts]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 80) return; // ~12 pasos por segundo bastan
      last = now;
      const d = (((now - t0) / 1000) * r.speed * 2) % segs.total; // ×2: las piezas del mapa van a doble tamaño
      const sg = segs.out.find((q) => d >= q.at && d < q.at + q.len) ?? segs.out[0];
      const f = (d - sg.at) / sg.len;
      setPos({ x: Math.round(sg.x0 + sg.dx * f), y: Math.round(sg.y0 + sg.dy * f), left: sg.dx < 0 });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [segs, r.speed]);
  const k = spriteScale(s);
  return (
    <span className="absolute" style={{ left: pos.x, top: pos.y, zIndex: 31, opacity: dim ? 0.25 : 1 }}>
      <button type="button" data-nodrag aria-label={r.id} onClick={onPick} className="sprite-btn absolute bottom-0 left-0 block"
        style={{ transform: `scale(${k / s}) translateX(-50%)`, transformOrigin: "0 100%", ["--c" as string]: GRUPO_COLOR.inspiracion } as React.CSSProperties}>
        <SpriteImg src={pos.left ? r.spriteLeft : r.sprite} />
      </button>
    </span>
  );
}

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
        <img key={k} src={`/art/mapa/t/${k}.webp`} alt="" draggable={false} decoding="async"
          className="absolute" style={{ left: c * T, top: r * T, width: T, height: T, imageRendering: view.s >= 0.9 ? "pixelated" : "auto" }} />,
      );
    }
  }
  return <>{out}</>;
}
