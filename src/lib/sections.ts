import type { BitmapName } from "@/components/pixel/PixelIcon";
type SpherePalette = { base: string; light: string; shade: string };

export type SectionId = "tablon" | "alvelal" | "mapa" | "productos" | "miespacio" | "colabora" | "servicios";

export const SECTIONS: {
  id: SectionId;
  href: string;
  icon: BitmapName;
  palette: SpherePalette;
  /** Si sale en la barra de abajo (Servicios y Colabora solo están en el inicio). */
  nav: boolean;
}[] = [
  { id: "tablon", href: "/tablon", icon: "tablon", palette: { base: "#E9B85A", light: "#F8DFA4", shade: "#C08A2C" }, nav: true },
  { id: "servicios", href: "/servicios", icon: "servicios", palette: { base: "#9AB0D8", light: "#D6E0F2", shade: "#6A82B4" }, nav: false },
  { id: "alvelal", href: "/alvelal", icon: "alvelal", palette: { base: "#8DBF6A", light: "#CFE6B5", shade: "#64934A" }, nav: true },
  { id: "mapa", href: "/mapa", icon: "mapa", palette: { base: "#7FC3F0", light: "#C8E7FB", shade: "#4E9BCF" }, nav: true },
  { id: "productos", href: "/productos", icon: "productos", palette: { base: "#E59A72", light: "#F5C9B0", shade: "#BF6E46" }, nav: true },
  { id: "miespacio", href: "/mi-espacio", icon: "miespacio", palette: { base: "#B9A8DC", light: "#E0D7F3", shade: "#8F7BC2" }, nav: true },
  { id: "colabora", href: "/colabora", icon: "colabora", palette: { base: "#EE9AAE", light: "#FAD3DC", shade: "#C9667E" }, nav: false },
];
