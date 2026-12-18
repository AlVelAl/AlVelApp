import type { Fair } from "../types";

// FERIAS DE EJEMPLO (18-12-2026). Las mismas que mete la migración 0012 (es_ejemplo).
// BIOFACH 2027 y Fruit Attraction 2026 son reales: fechas comprobadas en sus webs oficiales.
// «Feria aromáticas» y «Feria turismo» son genéricas, sin nombre real.
export const demoFairs: Fair[] = [
  {
    id: 1, name: "BIOFACH 2027", place: "Núremberg (Alemania)",
    starts_on: "2027-02-16", ends_on: "2027-02-19", apply_from: "2026-12-01", apply_until: "2027-01-20",
    description: "Feria de ejemplo. La feria mundial de alimentación ecológica: cuatro días con compradores de todo el mundo.",
    offer: "Un espacio en el estand compartido de AlVelAl, con transporte de muestras.", seats: 6, url: "https://www.biofach.de",
    destinatarios: "ambos", requisitos: ["solo_ecologico"], state_override: null, published: true, example: true, created_at: "2026-12-18T00:00:00.000Z",
  },
  {
    id: 2, name: "Fruit Attraction 2026", place: "IFEMA Madrid",
    starts_on: "2026-10-06", ends_on: "2026-10-08", apply_from: "2026-07-01", apply_until: "2026-09-01",
    description: "Feria de ejemplo. La gran feria de frutas y hortalizas en Madrid.",
    offer: "Plazas en el pabellón compartido del territorio.", seats: 8, url: "https://www.ifema.es/fruit-attraction",
    destinatarios: "ambos", requisitos: ["solo_vegetal"], state_override: null, published: true, example: true, created_at: "2026-12-18T00:00:00.000Z",
  },
  {
    id: 3, name: "Feria aromáticas", place: "Por confirmar",
    starts_on: null, ends_on: null, apply_from: null, apply_until: null,
    description: "Feria de ejemplo. Encuentro de plantas aromáticas y aceites esenciales.",
    offer: "Espacio en el estand compartido.", seats: null, url: null,
    destinatarios: "ambos", requisitos: ["solo_aromaticas", "solo_eco_regenerativa"], state_override: null, published: true, example: true, created_at: "2026-12-18T00:00:00.000Z",
  },
  {
    id: 4, name: "Feria turismo", place: "Por confirmar",
    starts_on: null, ends_on: null, apply_from: null, apply_until: null,
    description: "Feria de ejemplo. Feria de turismo rural y de naturaleza.",
    offer: "Mostrador compartido para alojamientos y experiencias del territorio.", seats: null, url: null,
    destinatarios: "empresas", requisitos: ["solo_turismo"], state_override: null, published: true, example: true, created_at: "2026-12-18T00:00:00.000Z",
  },
];
