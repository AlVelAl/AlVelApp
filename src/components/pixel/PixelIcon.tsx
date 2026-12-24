import { icono } from "@/lib/arte";

/**
 * Iconos de Alvelapp.
 * - Los de interfaz (buscar, cerrar, campana...) son trazos limpios y suaves.
 * - Los ilustrados (secciones y categorías) son pixel art suave en /public/art,
 *   generado con scripts/art/icons.py.
 */
export const LINE_ICONS = {
  back: "M15 5l-7 7 7 7",
  bell: "M6 16V11a6 6 0 0112 0v5l1.5 2h-15L6 16zM10 20.5a2 2 0 004 0",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  door: "M14 4h4.5A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5H14M4 12h11M11 8l4 4-4 4",
  gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z",
  home: "M4 11.5L12 4.5l8 7M6.5 9.8v9.7h11V9.8M10 19.5v-5h4v5",
  heart: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.3 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z",
  phone: "M6.5 3.5h3l1.5 4-2 1.3a10.5 10.5 0 006.2 6.2l1.3-2 4 1.5v3a2 2 0 01-2.2 2A16.5 16.5 0 014.5 5.7a2 2 0 012-2.2z",
  pin: "M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0113 0c0 4.9-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z",
  plus: "M12 5v14M5 12h14",
  search: "M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.3 15.3L20 20",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z",
  user: "M12 4a4 4 0 100 8 4 4 0 000-8zM4.5 20a7.5 7.5 0 0115 0",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  camera: "M7 4h10a3 3 0 013 3v10a3 3 0 01-3 3H7a3 3 0 01-3-3V7a3 3 0 013-3zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM17 6.8v.4",
  facebook: "M14 8h2V4.5h-2.5A3.5 3.5 0 0010 8v2.5H8V14h2v6h3.5v-6H16l.5-3.5h-3V8.5a.5.5 0 01.5-.5z",
  play: "M4 7a3 3 0 013-3h10a3 3 0 013 3v10a3 3 0 01-3 3H7a3 3 0 01-3-3zM10 9l5 3-5 3z",
  lock: "M7 11V8a5 5 0 0110 0v3M5.5 11h13v9h-13zM12 14.5v2.5",
  ticket: "M3.5 7h17v3a2 2 0 000 4v3h-17v-3a2 2 0 000-4zM9 7v10",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
} as const;

export const ART_ICONS = [
  "tablon", "alvelal", "mapa", "productos", "club", "ferias", "miespacio", "colabora", "servicios",
  "convocatorias", "asesoramiento", "maquinaria", "certificacion", "ciar",
  "producto", "servicio", "empleo", "otros",
] as const;

export type LineIconName = keyof typeof LINE_ICONS;
export type ArtIconName = (typeof ART_ICONS)[number];
export type BitmapName = LineIconName | ArtIconName;

type Props = {
  name: BitmapName;
  /** Escala (heredada del diseño anterior): el icono mide unos px × 8 (trazo) o px × 12 (ilustrado). */
  px?: number;
  color?: string;
  highlight?: string;
  shade?: string;
  className?: string;
  label?: string;
};

export function PixelIcon({ name, px = 3, color = "currentColor", className, label }: Props) {
  if ((ART_ICONS as readonly string[]).includes(name)) {
    const size = px * 12;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={icono(name)}
        width={size}
        height={size}
        alt={label ?? ""}
        aria-hidden={label ? undefined : true}
        className={`pixelated shrink-0 ${className ?? ""}`}
        draggable={false}
      />
    );
  }
  const size = Math.round(px * 8.5);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className ?? ""}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={LINE_ICONS[name as LineIconName]} />
    </svg>
  );
}
