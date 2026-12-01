import type { Municipality } from "../types";

// Las 5 comarcas de AlVelAl (82 municipios), confirmadas por Miguel el 1-12-2026.
const raw: [string, string, string][] = [
  // Altiplano de Granada (Granada) · 14 municipios
  ["Baza", "Altiplano de Granada", "Granada"],
  ["Benamaurel", "Altiplano de Granada", "Granada"],
  ["Caniles", "Altiplano de Granada", "Granada"],
  ["Castilléjar", "Altiplano de Granada", "Granada"],
  ["Castril", "Altiplano de Granada", "Granada"],
  ["Cortes de Baza", "Altiplano de Granada", "Granada"],
  ["Cuevas del Campo", "Altiplano de Granada", "Granada"],
  ["Cúllar", "Altiplano de Granada", "Granada"],
  ["Freila", "Altiplano de Granada", "Granada"],
  ["Galera", "Altiplano de Granada", "Granada"],
  ["Huéscar", "Altiplano de Granada", "Granada"],
  ["Orce", "Altiplano de Granada", "Granada"],
  ["Puebla de Don Fadrique", "Altiplano de Granada", "Granada"],
  ["Zújar", "Altiplano de Granada", "Granada"],
  // Guadix (Granada) · 32 municipios
  ["Albuñán", "Guadix", "Granada"],
  ["Aldeire", "Guadix", "Granada"],
  ["Alicún de Ortega", "Guadix", "Granada"],
  ["Alquife", "Guadix", "Granada"],
  ["Beas de Guadix", "Guadix", "Granada"],
  ["Benalúa", "Guadix", "Granada"],
  ["Cogollos de Guadix", "Guadix", "Granada"],
  ["Cortes y Graena", "Guadix", "Granada"],
  ["Darro", "Guadix", "Granada"],
  ["Dehesas de Guadix", "Guadix", "Granada"],
  ["Diezma", "Guadix", "Granada"],
  ["Dólar", "Guadix", "Granada"],
  ["Ferreira", "Guadix", "Granada"],
  ["Fonelas", "Guadix", "Granada"],
  ["Gobernador", "Guadix", "Granada"],
  ["Gor", "Guadix", "Granada"],
  ["Gorafe", "Guadix", "Granada"],
  ["Guadix", "Guadix", "Granada"],
  ["Huélago", "Guadix", "Granada"],
  ["Huéneja", "Guadix", "Granada"],
  ["Jérez del Marquesado", "Guadix", "Granada"],
  ["La Calahorra", "Guadix", "Granada"],
  ["La Peza", "Guadix", "Granada"],
  ["Lanteira", "Guadix", "Granada"],
  ["Lugros", "Guadix", "Granada"],
  ["Marchal", "Guadix", "Granada"],
  ["Morelábor", "Guadix", "Granada"],
  ["Pedro Martínez", "Guadix", "Granada"],
  ["Polícar", "Guadix", "Granada"],
  ["Purullena", "Guadix", "Granada"],
  ["Valle del Zalabí", "Guadix", "Granada"],
  ["Villanueva de las Torres", "Guadix", "Granada"],
  // Los Vélez (Almería) · 4 municipios
  ["Chirivel", "Los Vélez", "Almería"],
  ["María", "Los Vélez", "Almería"],
  ["Vélez-Blanco", "Los Vélez", "Almería"],
  ["Vélez-Rubio", "Los Vélez", "Almería"],
  // Alto Almanzora (Almería) · 27 municipios
  ["Albánchez", "Alto Almanzora", "Almería"],
  ["Albox", "Alto Almanzora", "Almería"],
  ["Alcóntar", "Alto Almanzora", "Almería"],
  ["Arboleas", "Alto Almanzora", "Almería"],
  ["Armuña de Almanzora", "Alto Almanzora", "Almería"],
  ["Bacares", "Alto Almanzora", "Almería"],
  ["Bayarque", "Alto Almanzora", "Almería"],
  ["Cantoria", "Alto Almanzora", "Almería"],
  ["Chercos", "Alto Almanzora", "Almería"],
  ["Cóbdar", "Alto Almanzora", "Almería"],
  ["Fines", "Alto Almanzora", "Almería"],
  ["Laroya", "Alto Almanzora", "Almería"],
  ["Líjar", "Alto Almanzora", "Almería"],
  ["Lúcar", "Alto Almanzora", "Almería"],
  ["Macael", "Alto Almanzora", "Almería"],
  ["Olula del Río", "Alto Almanzora", "Almería"],
  ["Oria", "Alto Almanzora", "Almería"],
  ["Partaloa", "Alto Almanzora", "Almería"],
  ["Purchena", "Alto Almanzora", "Almería"],
  ["Serón", "Alto Almanzora", "Almería"],
  ["Sierro", "Alto Almanzora", "Almería"],
  ["Somontín", "Alto Almanzora", "Almería"],
  ["Suflí", "Alto Almanzora", "Almería"],
  ["Taberno", "Alto Almanzora", "Almería"],
  ["Tíjola", "Alto Almanzora", "Almería"],
  ["Urrácal", "Alto Almanzora", "Almería"],
  ["Zurgena", "Alto Almanzora", "Almería"],
  // Noroeste de Murcia (Murcia) · 5 municipios
  ["Bullas", "Noroeste de Murcia", "Murcia"],
  ["Calasparra", "Noroeste de Murcia", "Murcia"],
  ["Caravaca de la Cruz", "Noroeste de Murcia", "Murcia"],
  ["Cehegín", "Noroeste de Murcia", "Murcia"],
  ["Moratalla", "Noroeste de Murcia", "Murcia"],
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
