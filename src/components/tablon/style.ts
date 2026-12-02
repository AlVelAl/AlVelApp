import type { BitmapName } from "../pixel/PixelIcon";

// Colores por categoría: "Busco" en tonos tierra y "Ofrezco" en tonos verdes.
export const CATEGORY_STYLE: Record<string, { icon: BitmapName; bg: string; ink: string }> = {
  producto: { icon: "producto", bg: "#F4E6C4", ink: "#7A5418" },
  servicio: { icon: "servicio", bg: "#DDE6E8", ink: "#2F5560" },
  empleo: { icon: "empleo", bg: "#E7E0F0", ink: "#5A4683" },
  otros: { icon: "otros", bg: "#ECE6DC", ink: "#5E4E3A" },
};
export const DEFAULT_STYLE = { icon: "otros" as BitmapName, bg: "#ECE6DC", ink: "#5E4E3A" };

export const TYPE_STYLE = {
  ofrezco: { bg: "#E3EAD6", ink: "#3E5C2F", solid: "#3E5C2F" },
  busco: { bg: "#F5E1D6", ink: "#9A4124", solid: "#9A4124" },
} as const;
