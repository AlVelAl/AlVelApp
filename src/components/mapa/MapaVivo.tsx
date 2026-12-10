"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { MapAvatar, MapItem } from "@/lib/data-mapa";
import { RETORNO_COLOR, type Retorno } from "@/lib/types";
import { startLife, type LifeHandle, type LifeInput } from "./vida";

export type KindInfo = {
  name: string;
  about: string;
  retorno: Retorno | null;
  photo: { src: string; page: string; caption: string } | null;
};
export type MapPlace = { key: string; name: string; about: string; x: number; y: number; photo: KindInfo["photo"]; big: boolean };
export type MapTown = { name: string; x: number; y: number; size: number };

type Layer = Retorno | "noticias" | "proyectos";
type Zone = "natural" | "mixta" | "economica";
type Selected =
  | { t: "item"; item: MapItem }
  | { t: "avatar"; a: MapAvatar }
  | { t: "place"; p: MapPlace };

const LAYERS: Layer[] = ["natural", "economico", "social", "inspiracion", "noticias", "proyectos"];
const LAYER_COLOR: Record<Layer, string> = { ...RETORNO_COLOR, noticias: "#C9962A", proyectos: "#6B4E8F" };
const ZONES: Zone[] = ["natural", "mixta", "economica"];
const ZONE_COLOR: Record<Zone, string> = { natural: "#2E7D32", mixta: "#D9A441", economica: "#9A4124" };
/** Fincas y empresas: muchas; de lejos se ven como puntitos. */
const SMALL_KINDS = new Set(["finca", "finca_ganadera", "empresa", "socio"]);
const NEWS_KINDS = new Set(["noticia", "plantacion", "evento"]);

function layerOf(i: MapItem): Layer {
  if (i.kind === "proyecto") return "proyectos";
  if (NEWS_KINDS.has(i.kind) || i.fresh) return "noticias";
  return i.retorno ?? "noticias";
}

export function MapaVivo({
  width, height, items, kinds, avatars, towns, roads, places,
}: {
  width: number;
  height: number;
  items: MapItem[];
  kinds: Record<string, KindInfo>;
  avatars: MapAvatar[];
  towns: MapTown[];
  roads: { x: number; y: number }[][];
  places: MapPlace[];
}) {
  const t = useTranslations("mapa");
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const life = useRef<LifeHandle | null>(null);
  const [view, setView] = useState({ s: 0.5, x: 0, y: 0 });
  const [fit, setFit] = useState(0.5);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [layers, setLayers] = useState<Set<Layer>>(() => new Set(LAYERS));
  const [zone, setZone] = useState<Zone | null>(null);
  const [kindFilter, setKindFilter] = useState<string | null>(null);
  const [sel, setSel] = useState<Selected | null>(null);
  const [lifeOn, setLifeOn] = useState(true);
  const [photoOk, setPhotoOk] = useState<Record<string, boolean>>({});
  const viewRef = useRef(view);
  viewRef.current = view;

  // ---------- encuadre ----------
  const clamp = useCallback(
    (v: { s: number; x: number; y: number }, w = size.w, h = size.h, f = fit) => {
      const s = Math.min(Math.max(v.s, f * 0.9), 4);
      const mw = width * s, mh = height * s;
      const padX = w * 0.35, padY = h * 0.35;
      const x = mw + padX * 2 < w ? (w - mw) / 2 : Math.min(padX, Math.max(w - mw - padX, v.x));
      const y = mh + padY * 2 < h ? (h - mh) / 2 : Math.min(padY, Math.max(h - mh - padY, v.y));
      return { s, x, y };
    },
    [size.w, size.h, fit, width, height],
  );

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const f = Math.min(w / width, h / height) * 0.98;
      setSize({ w, h });
      setFit(f);
      // En móvil se empieza más cerca, centrado en el altiplano
      const s0 = w < 640 ? Math.max(f, (h / height) * 1.05) : Math.max(f, (h / height) * 0.82);
      const cx = width * 0.47, cy = height * 0.5;
      setView((v) => (v.s === 0.5 && v.x === 0 ? { s: s0, x: w / 2 - cx * s0, y: h / 2 - cy * s0 } : v));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height]);

  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      setView((v) => {
        const s = Math.min(Math.max(v.s * factor, fit * 0.9), 4);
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
      // ¿Ha tocado a alguien que pasea por el mapa?
      const rect = stage.current!.getBoundingClientRect();
      const v = viewRef.current;
      const mx = (e.clientX - rect.left - v.x) / v.s, my = (e.clientY - rect.top - v.y) / v.s;
      const hit = life.current?.hitAvatar(mx, my, 10 / v.s + 4);
      if (hit) setSel({ t: "avatar", a: hit });
      else setSel(null);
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

  // ---------- vida: rebaños, gente, coches, animales ----------
  useEffect(() => {
    if (!canvas.current) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const input: LifeInput = {
      canvas: canvas.current, width, height, towns, roads, avatars,
      bees: items.filter((i) => i.kind === "finca_apicola").map((i) => ({ x: i.x, y: i.y })),
      animate: !reduced,
    };
    const h = startLife(input);
    life.current = h;
    return () => h.stop();
  }, [width, height, towns, roads, avatars, items]);
  useEffect(() => {
    life.current?.setRunning(lifeOn);
  }, [lifeOn]);

  // ---------- filtros ----------
  const visible = useMemo(
    () => items.filter((i) => layers.has(layerOf(i)) && (!kindFilter || i.kind === kindFilter)),
    [items, layers, kindFilter],
  );
  const toggleLayer = (l: Layer) => {
    setKindFilter(null);
    setLayers((cur) => {
      const n = new Set(cur);
      if (n.size === LAYERS.length) return new Set([l]); // primer toque: solo esa capa
      if (n.has(l)) n.delete(l);
      else n.add(l);
      return n.size ? n : new Set(LAYERS);
    });
  };
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of items) c[layerOf(i)] = (c[layerOf(i)] ?? 0) + 1;
    return c;
  }, [items]);

  const near = view.s >= 1.5; // muy de cerca: todas las chinchetas
  const s = view.s;
  const showLabels = s >= fit * 1.25;

  // ---------- globo ----------
  const selPos = sel
    ? sel.t === "item" ? { x: sel.item.x, y: sel.item.y } : sel.t === "avatar" ? life.current?.avatarPos(sel.a.id) ?? { x: sel.a.x, y: sel.a.y } : { x: sel.p.x, y: sel.p.y }
    : null;
  const mobile = size.w < 640;
  const focus = (x: number, y: number) => {
    setView((v) => {
      const s2 = Math.max(v.s, mobile ? 0.75 : 0.6);
      return clamp({ s: s2, x: size.w / 2 - x * s2, y: (mobile ? size.h * 0.32 : size.h * 0.58) - y * s2 });
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Capas */}
      <div className="flex flex-col gap-2 px-4">
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={t("layers")}>
          {LAYERS.map((l) => {
            const on = layers.has(l) && !kindFilter;
            return (
              <button
                key={l}
                type="button"
                onClick={() => toggleLayer(l)}
                aria-pressed={on}
                className="pixel-box-sm flex h-9 shrink-0 items-center gap-1.5 px-2.5 text-[14px] font-bold"
                style={on ? { background: LAYER_COLOR[l], color: "#FFFCF4", borderColor: LAYER_COLOR[l] } : { background: "#FFFCF4", color: LAYER_COLOR[l] }}
              >
                {t(`layer.${l}`)}
                <span className="text-[12px] opacity-80">{counts[l] ?? 0}</span>
              </button>
            );
          })}
        </div>
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={t("zones")}>
          <span className="shrink-0 text-[14px] font-bold text-gris">{t("zones")}:</span>
          {ZONES.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZone((c) => (c === z ? null : z))}
              aria-pressed={zone === z}
              className="pixel-box-sm flex h-9 shrink-0 items-center gap-1.5 px-2.5 text-[14px] font-bold"
              style={zone === z ? { background: ZONE_COLOR[z], color: "#FFFCF4", borderColor: ZONE_COLOR[z] } : { background: "#FFFCF4" }}
            >
              <span className="inline-block h-3 w-3" style={{ background: ZONE_COLOR[z] }} aria-hidden />
              {t(`zone.${z}.name`)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setLifeOn((v) => !v)}
            aria-pressed={lifeOn}
            className="pixel-box-sm ml-auto flex h-9 shrink-0 items-center px-2.5 text-[14px] font-bold"
            style={{ background: lifeOn ? "#E3EAD6" : "#FFFCF4" }}
          >
            {lifeOn ? t("lifeOn") : t("lifeOff")}
          </button>
        </div>
        {zone ? <p className="pixel-box-sm bg-papel px-3 py-2 text-[15px]">{t(`zone.${zone}.about`)}</p> : null}
        {kindFilter ? (
          <p className="flex items-center gap-2 text-[15px]">
            {t("onlyKind", { kind: kinds[kindFilter]?.name ?? "" })}
            <button type="button" onClick={() => setKindFilter(null)} className="font-bold text-oliva underline underline-offset-4">{t("showAll")}</button>
          </p>
        ) : null}
      </div>

      {/* El mapa */}
      <div
        ref={stage}
        className="relative h-[68vh] min-h-[380px] touch-none select-none overflow-hidden border-y-2 border-linea md:mx-4 md:h-[72vh] md:border-2"
        style={{ background: "linear-gradient(#5E9FDB 0 18%, #74B4E8 18% 40%, #8FC6F0 40% 62%, #B5DBF6 62% 82%, #D3EBFA 82%)", cursor: "grab" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-label={t("mapLabel")}
        role="region"
      >
        <Nubes />
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${s})` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/art/mapa/mapa-base.webp" alt={t("imageAlt")} width={width} height={height} draggable={false}
            className="pixelated absolute inset-0 drop-shadow-[0_18px_14px_rgba(30,50,80,0.35)]" />
          {ZONES.map((z) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={z} src={`/art/mapa/zona-${z}.png`} alt="" width={width} height={height} draggable={false}
              className="pixelated absolute inset-0 transition-opacity duration-300"
              style={{ opacity: zone === z ? 0.5 : 0, mixBlendMode: "multiply" }} />
          ))}
          <canvas ref={canvas} width={width} height={height} className="pixelated pointer-events-none absolute inset-0" style={{ width, height }} />

          {/* Pueblos y lugares */}
          {showLabels
            ? towns.filter((tw) => tw.size >= (s > 0.85 ? 1 : s > 0.4 ? 2 : 3)).map((tw) => (
                <span key={tw.name} className="pointer-events-none absolute" style={{ left: tw.x, top: tw.y + 3 }}>
                  <span className="block -translate-x-1/2 whitespace-nowrap font-pixel text-[15px] leading-none text-[#FFFCF4] [text-shadow:1px_1px_0_#26261F,-1px_1px_0_#26261F,1px_-1px_0_#26261F,-1px_-1px_0_#26261F]"
                    style={{ transform: `scale(${1 / s})`, transformOrigin: "top center" }}>{tw.name}</span>
                </span>
              ))
            : null}
          {places.filter((p) => p.big || showLabels).map((p) => (
            <span key={p.key} className="absolute" style={{ left: p.x, top: p.y }}>
              <button type="button" data-nodrag
                onClick={() => { setSel({ t: "place", p }); }}
                className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-[3px] bg-[rgb(38_38_31/0.55)] px-1.5 py-0.5 font-pixel text-[15px] leading-none text-[#F3F7E6] hover:bg-[rgb(38_38_31/0.8)]"
                style={{ transform: `translate(-50%, -50%) scale(${1 / s})` }}>
                {p.name}
              </button>
            </span>
          ))}

          {/* Chinchetas */}
          {visible.map((i) => {
            const small = SMALL_KINDS.has(i.kind) && !near;
            const pinScale = (near ? 1.35 : 1.1) / s;
            const color = i.retorno ? RETORNO_COLOR[i.retorno] : LAYER_COLOR[layerOf(i)];
            const active = sel?.t === "item" && sel.item.key === i.key;
            return (
              <span key={i.key} className="absolute" style={{ left: i.x, top: i.y, zIndex: active ? 50 : Math.round(i.y) }}>
                <button
                  type="button"
                  data-nodrag
                  onClick={() => { setSel({ t: "item", item: i }); }}
                  aria-label={`${kinds[i.kind]?.name}: ${i.title}`}
                  className="absolute block"
                  style={{ transform: `scale(${small ? 1 / s : pinScale})`, transformOrigin: small ? "center" : "bottom center",
                    left: small ? -3 : -9, top: small ? -3 : -22, width: small ? 6 : 18, height: small ? 6 : 22 }}
                >
                  {small ? (
                    <span className="block h-1.5 w-1.5 shadow-[0_0_0_1px_rgb(255_252_244/0.85)]" style={{ background: color }} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/art/mapa/iconos/${i.kind}.png`} alt="" width={18} height={22} draggable={false}
                      className={`pixelated block ${i.fresh ? "animate-bounce" : ""} ${active ? "brightness-110" : ""}`} />
                  )}
                </button>
              </span>
            );
          })}
        </div>

        {/* Zoom */}
        <div data-nodrag className="absolute right-2 top-2 flex flex-col gap-1.5">
          <button type="button" onClick={() => zoomAt(1.5, size.w / 2, size.h / 2)} aria-label={t("zoomIn")}
            className="pixel-box-sm flex h-10 w-10 items-center justify-center bg-papel font-pixel text-[24px]">+</button>
          <button type="button" onClick={() => zoomAt(1 / 1.5, size.w / 2, size.h / 2)} aria-label={t("zoomOut")}
            className="pixel-box-sm flex h-10 w-10 items-center justify-center bg-papel font-pixel text-[24px]">−</button>
          <button type="button" onClick={() => { setSel(null); setView(clamp({ s: fit, x: (size.w - width * fit) / 2, y: (size.h - height * fit) / 2 })); }}
            aria-label={t("zoomAll")} className="pixel-box-sm flex h-10 w-10 items-center justify-center bg-papel text-[13px] font-bold">{t("all")}</button>
        </div>
        <Brujula />
        {!sel ? <p className="pointer-events-none absolute bottom-2 left-2 rounded-[3px] bg-[rgb(255_252_244/0.85)] px-2 py-1 text-[13px] text-gris">{t("hint")}</p> : null}

        {/* Globo de información */}
        {sel && selPos ? (
          <Globo
            mobile={mobile}
            x={selPos.x * s + view.x}
            y={selPos.y * s + view.y}
            stageW={size.w}
            onClose={() => setSel(null)}
          >
            {sel.t === "item" ? (
              <ItemCard item={sel.item} info={kinds[sel.item.kind]} photoOk={photoOk} setPhotoOk={setPhotoOk}
                onKind={() => { setKindFilter(sel.item.kind); setSel(null); }} onFocus={() => focus(sel.item.x, sel.item.y)} />
            ) : sel.t === "avatar" ? (
              <div className="flex items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/art/mapa/avatares/${sel.a.avatar}.png`} alt="" width={28} height={44} className="pixelated h-11 w-7" />
                <div>
                  <p className="font-bold">{sel.a.name}</p>
                  <p className="text-[14px] text-gris">{t("avatarNear", { place: sel.a.place })}</p>
                </div>
              </div>
            ) : (
              <PlaceCard p={sel.p} photoOk={photoOk} setPhotoOk={setPhotoOk} />
            )}
          </Globo>
        ) : null}
      </div>
    </div>
  );
}

function Globo({ mobile, x, y, stageW, onClose, children }: { mobile: boolean; x: number; y: number; stageW: number; onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations("mapa");
  const W = 300;
  const close = (
    <button type="button" onClick={onClose} aria-label={t("close")}
      className="absolute right-1 top-1 z-10 flex h-8 w-8 items-center justify-center rounded-[3px] bg-[rgb(38_38_31/0.6)] font-pixel text-[20px] text-crema">×</button>
  );
  if (mobile) {
    return (
      <div data-nodrag className="absolute inset-x-2 bottom-2 z-[60] max-h-[70%] overflow-y-auto pixel-box bg-papel" role="dialog">
        {close}
        {children}
      </div>
    );
  }
  const below = y < 300;
  const left = Math.min(Math.max(8, x - W / 2), stageW - W - 8);
  return (
    <div data-nodrag role="dialog" className="absolute z-[60]" style={{ left, top: below ? y + 14 : undefined, bottom: below ? undefined : `calc(100% - ${y - 30}px)`, width: W }}>
      <div className="relative pixel-box bg-papel">
        {close}
        {children}
      </div>
      <span aria-hidden className="absolute h-3 w-3 rotate-45 border-linea bg-papel"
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

function ItemCard({ item, info, photoOk, setPhotoOk, onKind, onFocus }: {
  item: MapItem; info: KindInfo | undefined; photoOk: Record<string, boolean>;
  setPhotoOk: React.Dispatch<React.SetStateAction<Record<string, boolean>>>; onKind: () => void; onFocus: () => void;
}) {
  const t = useTranslations("mapa");
  const color = item.retorno ? RETORNO_COLOR[item.retorno] : LAYER_COLOR[layerOf(item)];
  const src = item.photo ?? info?.photo?.src ?? null;
  return (
    <div className="flex flex-col">
      <Foto src={src} alt={item.title} credit={item.photo ? null : info?.photo?.caption} creditUrl={item.photo ? null : info?.photo?.page}
        photoOk={photoOk} setPhotoOk={setPhotoOk} fallback={`/art/mapa/iconos/${item.kind}.png`} />
      <div className="flex flex-col gap-1.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={onKind} className="flex items-center gap-1 rounded-[3px] px-1.5 text-[12px] font-bold leading-5 text-crema" style={{ background: color }}>
            {info?.name}
          </button>
          {item.retorno ? <span className="text-[12px] font-bold" style={{ color }}>{t("retorno", { r: t(`layer.${item.retorno}`) })}</span> : null}
          {item.fresh ? <span className="rounded-[3px] bg-ocre px-1.5 text-[12px] font-bold leading-5 text-tinta">{t("new")}</span> : null}
        </div>
        <p className="font-bold leading-snug">{item.title}</p>
        {item.place ? <p className="text-[13px] text-gris">{item.place}</p> : null}
        <p className="text-[14px] leading-snug">{item.summary || info?.about}</p>
        <div className="mt-1 flex items-center gap-2">
          <Link href={item.href} className="flex h-10 flex-1 items-center justify-center rounded-[5px] bg-oliva px-3 font-bold text-crema">
            {t("more")}
          </Link>
          <button type="button" onClick={onFocus} className="flex h-10 items-center rounded-[5px] border-2 border-linea bg-crema px-3 text-[14px] font-bold">{t("zoomHere")}</button>
        </div>
      </div>
    </div>
  );
}

function PlaceCard({ p, photoOk, setPhotoOk }: { p: MapPlace; photoOk: Record<string, boolean>; setPhotoOk: React.Dispatch<React.SetStateAction<Record<string, boolean>>> }) {
  return (
    <div className="flex flex-col">
      <Foto src={p.photo?.src ?? null} alt={p.name} credit={p.photo?.caption} creditUrl={p.photo?.page} photoOk={photoOk} setPhotoOk={setPhotoOk} fallback="/art/mapa/iconos/restauracion.png" />
      <div className="flex flex-col gap-1 p-3">
        <p className="font-pixel text-[20px] leading-tight">{p.name}</p>
        <p className="text-[14px] leading-snug">{p.about}</p>
      </div>
    </div>
  );
}

function Brujula() {
  // En la vista isométrica el norte queda arriba a la derecha
  return (
    <div aria-label="N" className="pointer-events-none absolute left-2 top-2 flex h-12 w-12 items-center justify-center">
      <svg viewBox="0 0 48 48" width={48} height={48} shapeRendering="crispEdges" aria-hidden>
        <g transform="rotate(60 24 24)">
          <path d="M24 6 L29 24 L24 22 L19 24 Z" fill="#B24E2B" stroke="#26261F" strokeWidth="1.5" />
          <path d="M24 42 L29 24 L24 26 L19 24 Z" fill="#FFFCF4" stroke="#26261F" strokeWidth="1.5" />
        </g>
        <text x="38" y="12" fontFamily="monospace" fontWeight="bold" fontSize="12" fill="#26261F">N</text>
      </svg>
    </div>
  );
}

function Nubes() {
  const nubes = [
    { n: 1, top: 4, dur: 160, delay: -20, w: 150 },
    { n: 3, top: 14, dur: 210, delay: -120, w: 120 },
    { n: 5, top: 70, dur: 180, delay: -60, w: 170 },
    { n: 7, top: 84, dur: 240, delay: -170, w: 130 },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {nubes.map((c) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={c.n} src={`/art/nube-${c.n}.png`} alt="" className="nube-mapa pixelated absolute opacity-90"
          style={{ top: `${c.top}%`, width: c.w, left: "-20%", animation: `nube-mapa ${c.dur}s linear ${c.delay}s infinite` }} />
      ))}
    </div>
  );
}
