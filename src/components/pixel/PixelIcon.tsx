import { BITMAPS, type BitmapName } from "./bitmaps";

type Props = {
  name: BitmapName;
  /** Tamaño de cada "pixel" en px de pantalla. */
  px?: number;
  color?: string;
  highlight?: string;
  shade?: string;
  className?: string;
  label?: string;
};

/** Dibuja un icono pixel art como SVG nítido (sin imágenes que descargar). */
export function PixelIcon({
  name,
  px = 3,
  color = "currentColor",
  highlight = "#FFFFFF",
  shade,
  className,
  label,
}: Props) {
  const rows = BITMAPS[name];
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const rects: React.ReactNode[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const fill = ch === "#" ? color : ch === "h" ? highlight : ch === "d" ? (shade ?? color) : null;
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill} />);
    }
  });
  return (
    <svg
      width={w * px}
      height={h * px}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rects}
    </svg>
  );
}
