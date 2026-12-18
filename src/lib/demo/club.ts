import type { Discount, DiscountKind } from "../types";

// =====================================================================
// DESCUENTOS DE EJEMPLO del Club AlVelAl (FICTICIOS, 18-12-2026).
// Inventados para cada empresa que ya sale en la app (las del mapa, data/mapa/empresas.json,
// y las de ejemplo de src/lib/demo/fase3.ts), acordes con lo que hace cada una.
// Salen en el talonario marcados como «ejemplo» hasta que cada empresa publique los suyos.
// Para quitarlos: dejar EXAMPLE_DISCOUNTS vacío.
// =====================================================================

type D = { title: string; kind: DiscountKind; value?: string; conditions?: string; redeem?: string };

/** Clave: nombre de la empresa en minúsculas y sin tildes. */
export const EXAMPLE_DISCOUNTS: Record<string, D[]> = {
  "esencias del paisaje": [
    { title: "10 % en aceites esenciales", kind: "porcentaje", value: "10 %", conditions: "En la tienda de la destilería. No acumulable con otras ofertas." },
    { title: "2×1 en la visita a la destilería", kind: "dos_por_uno", value: "2×1", conditions: "Visitas guiadas con cita previa, de abril a octubre." },
  ],
  "la almendrehesa": [
    { title: "Precio socio en almendra en grano", kind: "precio_socio", value: "-15 %", conditions: "Bolsas de 1 kg. Pedido mínimo de 3 bolsas." },
    { title: "Envío gratis en tu pedido", kind: "envio_gratis", value: "Envío gratis", conditions: "Pedidos de más de 30 € a la península." },
  ],
  "habitat": [
    { title: "10 % en aceite de oliva virgen extra", kind: "porcentaje", value: "10 %", conditions: "Garrafas de 5 L y cajas de botellas." },
  ],
  "arkilakis": [
    { title: "Una botella de regalo con tu caja", kind: "regalo", value: "Regalo", conditions: "Por cada caja de 6 botellas de 500 ml." },
    { title: "Visita al olivar de altura", kind: "experiencia", value: "Visita gratis", conditions: "Grupos de hasta 8 personas, con cita previa." },
  ],
  "lasolana2": [
    { title: "8 % en aceite ecológico de la finca", kind: "porcentaje", value: "8 %", conditions: "En pedidos directos a la finca." },
  ],
  "valles opere": [
    { title: "10 % en aceite de Campo Cámara", kind: "porcentaje", value: "10 %", conditions: "En la tienda y en pedidos por teléfono." },
  ],
  "bodegas jabalcon": [
    { title: "2×1 en la visita con cata", kind: "dos_por_uno", value: "2×1", conditions: "Fines de semana, con reserva." },
    { title: "10 % en vinos de la bodega", kind: "porcentaje", value: "10 %", conditions: "En la tienda de la bodega." },
  ],
  "bodega balcona": [
    { title: "Visita y cata en el paraje de Aceniche", kind: "experiencia", value: "-20 %", conditions: "Precio especial para socios en la visita con cata de tres vinos." },
    { title: "10 % en cajas de 6 botellas", kind: "porcentaje", value: "10 %" },
  ],
  "bodegas monastrell": [
    { title: "Una botella de regalo con tu caja", kind: "regalo", value: "Regalo", conditions: "Por cada caja de 6 botellas de vino ecológico." },
  ],
  "vegavilanos": [
    { title: "Una muestra de regalo con tu pedido", kind: "regalo", value: "Regalo", conditions: "Un tarro pequeño de paté vegetal en pedidos de más de 20 €." },
    { title: "Envío gratis", kind: "envio_gratis", value: "Envío gratis", conditions: "Pedidos de más de 35 €." },
  ],
  "cortijo los gorros": [
    { title: "2 noches al precio de una entre semana", kind: "dos_por_uno", value: "2×1", conditions: "De domingo a jueves, salvo puentes y festivos. Con reserva." },
  ],
  "cortesano": [
    { title: "10 % en aceite de oliva regenerativo", kind: "porcentaje", value: "10 %" },
  ],
  "santiaga sanchez": [
    { title: "5 % en tu compra", kind: "porcentaje", value: "5 %", conditions: "En compras directas." },
  ],
  "pistasol": [
    { title: "10 % en pistachos", kind: "porcentaje", value: "10 %", conditions: "Bolsas de 500 g y 1 kg." },
    { title: "Una bolsa de regalo con tu pedido", kind: "regalo", value: "Regalo", conditions: "Una bolsa de 100 g en pedidos de más de 25 €." },
  ],
  "pistachos luna": [
    { title: "Precio socio en pistacho tostado", kind: "precio_socio", value: "-12 %", conditions: "En la tienda online, con el código que te dan al enseñar el carné." },
  ],
  "el zariz": [
    { title: "5 % en tu compra", kind: "porcentaje", value: "5 %" },
  ],
  "guatazales": [
    { title: "Una muestra de regalo con tu pedido", kind: "regalo", value: "Regalo" },
  ],
  "campo de aviacion": [
    { title: "5 % en tu compra", kind: "porcentaje", value: "5 %" },
  ],
  "ecointegrasol": [
    { title: "Envío gratis en tu pedido", kind: "envio_gratis", value: "Envío gratis", conditions: "Pedidos de más de 30 €." },
  ],
  "la ramblilla": [
    { title: "5 % en tu compra", kind: "porcentaje", value: "5 %" },
  ],
  // Empresas de ejemplo de la versión sin base de datos (src/lib/demo/fase3.ts)
  "finca el chaparral": [
    { title: "10 % en almendra en cáscara", kind: "porcentaje", value: "10 %", conditions: "Sacos de 5 y 25 kg." },
    { title: "Visita a la finca con pastoreo", kind: "experiencia", value: "Visita gratis", conditions: "Primavera y otoño, con cita previa." },
  ],
  "almazara sierra de maria": [
    { title: "Una botella de regalo con tu garrafa", kind: "regalo", value: "Regalo", conditions: "Una botella de 250 ml por cada garrafa de 5 L." },
    { title: "2×1 en la visita a la almazara", kind: "dos_por_uno", value: "2×1", conditions: "Durante la campaña de molienda, de noviembre a enero." },
  ],
  "coop. altiplano vivo": [
    { title: "Precio socio en harina de trigo antiguo", kind: "precio_socio", value: "-15 %", conditions: "Sacos de 5 kg." },
    { title: "10 % en los cursos de la cooperativa", kind: "porcentaje", value: "10 %" },
    { title: "Envío gratis", kind: "envio_gratis", value: "Envío gratis", conditions: "Pedidos de más de 40 €." },
  ],
  "bodega noroeste": [
    { title: "10 % en cajas de monastrell", kind: "porcentaje", value: "10 %", conditions: "Cajas de 6 botellas." },
  ],
  "ejemplo: mieles de la sagra": [
    { title: "Un tarro pequeño de regalo", kind: "regalo", value: "Regalo", conditions: "Con cada tarro de 1 kg." },
  ],
};

export function normName(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Descuentos de ejemplo de una empresa (con ids negativos para no chocar con los de verdad). */
export function exampleDiscountsFor(companyId: number, name: string, seed: number): Discount[] {
  const list = EXAMPLE_DISCOUNTS[normName(name)] ?? [];
  return list.map((d, i) => ({
    id: -(seed * 10 + i + 1),
    company_id: companyId,
    title: d.title,
    kind: d.kind,
    value: d.value ?? null,
    conditions: d.conditions ?? null,
    valid_from: null,
    valid_until: null,
    redeem: d.redeem ?? null,
    status: "publicado",
    paused: false,
    review_note: null,
    created_at: "2026-12-18T00:00:00.000Z",
    example: true,
  }));
}

/** Lista provisional de exclusiones (la de verdad está en la base de datos y la edita el equipo). */
export const DEMO_EXCLUSIONS = [
  "Gasolineras y estaciones de servicio",
  "Estancos y venta de tabaco o vapeo",
  "Casas de apuestas, salones de juego y loterías privadas",
  "Armerías",
  "Venta de fitosanitarios o fertilizantes químicos de síntesis como actividad principal",
  "Grandes cadenas y franquicias que no sean del territorio",
];
