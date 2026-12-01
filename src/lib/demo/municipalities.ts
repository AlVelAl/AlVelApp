import type { Municipality } from "../types";

// Lista provisional del territorio AlVelAl. PENDIENTE de revisar con el equipo.
const raw: [string, string, string][] = [
  // Comarca de Huéscar (Granada)
  ["Huéscar", "Huéscar", "Granada"],
  ["Castilléjar", "Huéscar", "Granada"],
  ["Castril", "Huéscar", "Granada"],
  ["Galera", "Huéscar", "Granada"],
  ["Orce", "Huéscar", "Granada"],
  ["Puebla de Don Fadrique", "Huéscar", "Granada"],
  // Comarca de Baza (Granada)
  ["Baza", "Baza", "Granada"],
  ["Benamaurel", "Baza", "Granada"],
  ["Caniles", "Baza", "Granada"],
  ["Cortes de Baza", "Baza", "Granada"],
  ["Cuevas del Campo", "Baza", "Granada"],
  ["Cúllar", "Baza", "Granada"],
  ["Freila", "Baza", "Granada"],
  ["Zújar", "Baza", "Granada"],
  // Comarca de Guadix (Granada)
  ["Guadix", "Guadix", "Granada"],
  ["Gor", "Guadix", "Granada"],
  ["Gorafe", "Guadix", "Granada"],
  ["Pedro Martínez", "Guadix", "Granada"],
  ["Dehesas de Guadix", "Guadix", "Granada"],
  // Los Vélez (Almería)
  ["Vélez-Blanco", "Los Vélez", "Almería"],
  ["Vélez-Rubio", "Los Vélez", "Almería"],
  ["María", "Los Vélez", "Almería"],
  ["Chirivel", "Los Vélez", "Almería"],
  // Noroeste de Murcia
  ["Caravaca de la Cruz", "Noroeste", "Murcia"],
  ["Cehegín", "Noroeste", "Murcia"],
  ["Moratalla", "Noroeste", "Murcia"],
  ["Bullas", "Noroeste", "Murcia"],
  ["Calasparra", "Noroeste", "Murcia"],
];

function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const demoMunicipalities: Municipality[] = raw.map(([name, comarca, province]) => ({
  id: slug(name),
  name,
  comarca,
  province,
}));
