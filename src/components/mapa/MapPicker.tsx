"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MAP_H, MAP_W, conV, insideTerritory, project, unproject } from "@/lib/mapa/projection";
import MUNIS from "@/lib/mapa/municipios.json";

/**
 * Elegir un lugar en el mapa: se elige el municipio y, si se quiere, se
 * pulsa en el dibujo para afinar. Guarda latitud y longitud en campos ocultos.
 */
export function MapPicker({
  defaultLat, defaultLng, defaultMuni, kind = "noticia", required = false,
}: {
  defaultLat?: number | null;
  defaultLng?: number | null;
  defaultMuni?: string | null;
  kind?: string;
  required?: boolean;
}) {
  const t = useTranslations("panelMapa");
  const [muni, setMuni] = useState(defaultMuni ?? "");
  const [ll, setLl] = useState<{ lat: number; lng: number } | null>(
    defaultLat != null && defaultLng != null ? { lat: defaultLat, lng: defaultLng } : null,
  );
  const [zoom, setZoom] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const munis = [...MUNIS].sort((a, b) => a.name.localeCompare(b.name, "es"));
  const pos = ll ? project(ll.lat, ll.lng) : null;
  const Z = zoom ? 3 : 1;
  // Con zoom, se centra en el punto elegido
  const center = pos ?? { x: MAP_W / 2, y: MAP_H / 2 };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = box.current!;
    const r = el.getBoundingClientRect();
    const k = (r.width / MAP_W) * Z;
    const ox = zoom ? r.width / 2 - center.x * k : 0;
    const oy = zoom ? r.height / 2 - center.y * k : 0;
    const x = (e.clientX - r.left - ox) / k;
    const y = (e.clientY - r.top - oy) / k;
    const p = unproject(x, y);
    setLl(p);
  };

  const pickMuni = (id: string) => {
    setMuni(id);
    const m = MUNIS.find((x) => x.id === id);
    if (m) setLl({ lat: m.lat, lng: m.lng });
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-[15px] font-bold">
        {t("municipality")}
        <select name="municipality_id" value={muni} onChange={(e) => pickMuni(e.target.value)} required={required}
          className="h-12 rounded-xl border-[1.5px] border-linea bg-papel px-3 text-[16px] font-normal">
          <option value="">{t("chooseMuni")}</option>
          {munis.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
      <p className="text-[14px] text-gris">{t("pickHelp")}</p>
      <div
        ref={box}
        onClick={onClick}
        className="relative w-full cursor-crosshair overflow-hidden rounded-[5px] border-2 border-linea"
        style={{ aspectRatio: `${MAP_W} / ${MAP_H}`, background: "#B5DBF6" }}
      >
        <div className="absolute left-0 top-0 origin-top-left"
          style={{
            width: "100%", height: "100%",
            transform: zoom ? `translate(${50 - (center.x / MAP_W) * 100 * Z}%, ${50 - (center.y / MAP_H) * 100 * Z}%) scale(${Z})` : undefined,
          }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={conV("/art/mapa/mapa.webp")} alt="" className="pixelated absolute inset-0 h-full w-full" draggable={false} />
          {pos ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/art/mapa/iconos/${kind}.png`} alt="" width={18} height={22}
              className="pixelated absolute"
              style={{ left: `${(pos.x / MAP_W) * 100}%`, top: `${(pos.y / MAP_H) * 100}%`, width: 18 / Z * 1.4, height: 22 / Z * 1.4, transform: "translate(-50%, -100%)" }} />
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-[14px]">
        <button type="button" onClick={() => setZoom((z) => !z)} className="h-10 rounded-lg border-[1.5px] border-linea bg-crema px-3 font-bold">
          {zoom ? t("zoomOut") : t("zoomIn")}
        </button>
        {ll ? (
          <span className={insideTerritory(ll.lat, ll.lng) ? "text-gris" : "font-bold text-tierra"}>
            {insideTerritory(ll.lat, ll.lng) ? t("chosen", { lat: ll.lat.toFixed(4), lng: ll.lng.toFixed(4) }) : t("outside")}
          </span>
        ) : <span className="text-gris">{t("noPlace")}</span>}
        {ll ? <button type="button" onClick={() => { setLl(null); setMuni(""); }} className="font-bold text-tierra underline underline-offset-4">{t("clear")}</button> : null}
      </div>
      <input type="hidden" name="lat" value={ll?.lat ?? ""} />
      <input type="hidden" name="lng" value={ll?.lng ?? ""} />
    </div>
  );
}
