import type { MapKindId } from "./kinds";

/** Carreteras principales (trazado aproximado), las mismas que dibuja scripts/art/mapa.py. */
export const ROADS: [number, number][][] = [
  [[37.30, -3.13], [37.34, -3.05], [37.40, -2.93], [37.45, -2.85], [37.49, -2.77], [37.53, -2.70], [37.575, -2.60], [37.59, -2.50], [37.60, -2.40], [37.60, -2.27], [37.62, -2.18], [37.645, -2.08], [37.63, -1.97], [37.60, -1.85]],
  [[37.30, -3.13], [37.33, -3.22], [37.33, -3.34]],
  [[37.49, -2.77], [37.44, -2.70], [37.40, -2.62], [37.36, -2.52], [37.345, -2.44], [37.35, -2.36], [37.356, -2.30], [37.37, -2.22], [37.39, -2.15], [37.38, -2.05]],
  [[37.809, -2.54], [37.75, -2.56], [37.65, -2.58], [37.585, -2.57]],
  [[37.809, -2.54], [37.88, -2.48], [37.958, -2.437], [38.03, -2.20], [38.08, -1.98], [38.106, -1.861], [38.093, -1.798], [38.06, -1.72], [38.047, -1.67]],
  [[38.106, -1.861], [38.189, -1.892]],
  [[38.093, -1.798], [38.17, -1.75], [38.23, -1.70]],
  [[37.648, -2.072], [37.692, -2.097], [37.71, -2.165]],
];

/** Lugares con nombre en el mapa: sierras, embalses y paisajes. */
export const PLACES: { key: string; lat: number; lng: number; photo: string; big: boolean; name: { es: string; en: string }; about: { es: string; en: string } }[] = [
  { key: "sagra", lat: 37.955, lng: -2.565, photo: "sagra", big: true,
    name: { es: "Sierra de la Sagra", en: "Sierra de la Sagra" },
    about: { es: "Parque natural y techo del territorio: La Sagra supera los 2.300 metros. Pinares, sabinas y pastos de altura.", en: "Natural park and the territory's highest point: La Sagra rises above 2,300 m. Pine forests, junipers and mountain pastures." } },
  { key: "castril", lat: 37.86, lng: -2.74, photo: "castril", big: false,
    name: { es: "Sierra de Castril", en: "Sierra de Castril" },
    about: { es: "Parque natural de roca caliza, barrancos y el río Castril, en el límite del territorio.", en: "Limestone natural park with gorges and the Castril river, on the edge of the territory." } },
  { key: "maria", lat: 37.69, lng: -2.19, photo: "maria", big: true,
    name: { es: "Sierra María-Los Vélez", en: "Sierra María-Los Vélez" },
    about: { es: "Parque natural de pinares y encinares sobre los pueblos de Los Vélez, con fauna como la cabra montés y el águila real.", en: "Natural park of pine and holm oak forests above the Los Vélez villages, home to Iberian ibex and golden eagles." } },
  { key: "baza", lat: 37.36, lng: -2.86, photo: "sierrabaza", big: true,
    name: { es: "Sierra de Baza", en: "Sierra de Baza" },
    about: { es: "Parque natural con grandes pinares de repoblación y encinares, entre la Hoya de Baza y la de Guadix.", en: "Natural park with large pine and holm oak forests between the Baza and Guadix basins." } },
  { key: "nevada", lat: 37.15, lng: -3.12, photo: "nevada", big: false,
    name: { es: "Sierra Nevada (Marquesado)", en: "Sierra Nevada (Marquesado)" },
    about: { es: "La cara norte de Sierra Nevada, sobre los pueblos del Marquesado del Zenete.", en: "The northern face of Sierra Nevada, above the villages of the Marquesado del Zenete." } },
  { key: "negratin", lat: 37.575, lng: -2.95, photo: "negratin", big: false,
    name: { es: "Embalse del Negratín", en: "Negratín reservoir" },
    about: { es: "El gran embalse del altiplano, junto al cerro Jabalcón.", en: "The plateau's large reservoir, next to the Jabalcón hill." } },
  { key: "gorafe", lat: 37.47, lng: -3.07, photo: "cortijo", big: false,
    name: { es: "Hoya de Guadix y Gorafe", en: "Guadix basin and Gorafe" },
    about: { es: "Paisaje de cárcavas y barrancos de arcilla roja: tierras castigadas por la erosión, donde regenerar el suelo es más urgente.", en: "Badlands of red clay gullies: land hit hard by erosion, where regenerating the soil is most urgent." } },
  { key: "almanzora", lat: 37.36, lng: -2.40, photo: "olivar", big: false,
    name: { es: "Valle del Almanzora", en: "Almanzora valley" },
    about: { es: "Valle seco entre la Sierra de las Estancias y la de los Filabres, con olivos, almendros y pueblos del mármol.", en: "Dry valley between the Estancias and Filabres ranges, with olives, almonds and marble villages." } },
  { key: "noroeste", lat: 38.12, lng: -1.95, photo: "caravaca", big: false,
    name: { es: "Noroeste de Murcia", en: "Northwest Murcia" },
    about: { es: "Comarca de viñedos, almendros y sierras alrededor de Caravaca, Cehegín, Moratalla, Bullas y Calasparra.", en: "Area of vineyards, almonds and mountains around Caravaca, Cehegín, Moratalla, Bullas and Calasparra." } },
];

/** Enlace a la parte de la app que tiene que ver con cada tipo, si la hay. */
export const KIND_LINK: Partial<Record<MapKindId, string>> = {
  maquinaria: "/servicios/maquinaria",
  certificacion: "/servicios/certificacion",
  cursos: "/servicios/asesoramiento",
  centro_interpretacion: "/servicios/ciar",
  empresa: "/productos",
  restauracion: "/servicios/asesoramiento",
};
