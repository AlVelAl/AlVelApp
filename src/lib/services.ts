/** Servicios de AlVelAl: salen alrededor de la burbuja «Servicios» del inicio. */
export type ServiceId = "convocatorias" | "asesoramiento" | "maquinaria" | "certificacion" | "ciar";

export const SERVICES: { id: ServiceId; href: string }[] = [
  { id: "convocatorias", href: "/servicios/convocatorias" },
  { id: "asesoramiento", href: "/servicios/asesoramiento" },
  { id: "maquinaria", href: "/servicios/maquinaria" },
  { id: "certificacion", href: "/servicios/certificacion" },
  { id: "ciar", href: "/servicios/ciar" },
];
