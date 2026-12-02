import type { BitmapName } from "@/components/pixel/PixelIcon";
type SpherePalette = { base: string; light: string; shade: string };

export type SectionId = "tablon" | "alvelal" | "mapa" | "productos" | "miespacio";

export const SECTIONS: {
  id: SectionId;
  href: string;
  icon: BitmapName;
  palette: SpherePalette;
}[] = [
  { id: "tablon", href: "/tablon", icon: "tablon", palette: { base: "#E9B85A", light: "#F8DFA4", shade: "#C08A2C" } },
  { id: "alvelal", href: "/alvelal", icon: "alvelal", palette: { base: "#8DBF6A", light: "#CFE6B5", shade: "#64934A" } },
  { id: "mapa", href: "/mapa", icon: "mapa", palette: { base: "#7FC3F0", light: "#C8E7FB", shade: "#4E9BCF" } },
  { id: "productos", href: "/productos", icon: "productos", palette: { base: "#E59A72", light: "#F5C9B0", shade: "#BF6E46" } },
  { id: "miespacio", href: "/mi-espacio", icon: "miespacio", palette: { base: "#B9A8DC", light: "#E0D7F3", shade: "#8F7BC2" } },
];
