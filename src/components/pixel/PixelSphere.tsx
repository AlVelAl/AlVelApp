export type SpherePalette = { base: string; light: string; shade: string; outline?: string };

const N = 16;

/** Burbuja pixel art (16x16) con brillo y sombra, heredada del prototipo. */
export function PixelSphere({ palette, size }: { palette: SpherePalette; size: number }) {
  const c = (N - 1) / 2;
  const r2 = (N / 2) * (N / 2);
  const inside = (x: number, y: number) => (x - c) ** 2 + (y - c) ** 2 < r2;
  const outline = palette.outline ?? "#26261F";
  const rects: React.ReactNode[] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1);
      let col: string;
      if (edge) col = outline;
      else {
        const hd = (x - (c - 3.2)) ** 2 + (y - (c - 3.2)) ** 2;
        if (hd < 1.6) col = "#FFFFFF";
        else if (hd < 6.5) col = palette.light;
        else if (x - c + (y - c) > 4.5) col = palette.shade;
        else col = palette.base;
      }
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={col} />);
    }
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${N} ${N}`}
      shapeRendering="crispEdges"
      aria-hidden
      className="absolute inset-0"
    >
      {rects}
    </svg>
  );
}
