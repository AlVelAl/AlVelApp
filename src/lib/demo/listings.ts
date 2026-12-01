import type { Badge, Listing, ListingType, MemberStatus, ProfileKind } from "../types";

// Datos ficticios para la demo. Ninguna persona ni empresa es real.
type Author = { id: string; public_name: string; kind: ProfileKind; member_status: MemberStatus; badges: Badge[] };

const A: Record<string, Author> = {
  chaparral: { id: "u-chaparral", public_name: "Finca El Chaparral", kind: "entidad", member_status: "verificado", badges: ["socio", "empresa_4r"] },
  lucia: { id: "u-lucia", public_name: "Lucía M.", kind: "persona", member_status: "verificado", badges: ["socio"] },
  paco: { id: "u-paco", public_name: "Paco el del tractor", kind: "persona", member_status: "no_socio", badges: [] },
  almazara: { id: "u-almazara", public_name: "Almazara Sierra de María", kind: "entidad", member_status: "verificado", badges: ["socio", "eco_regenerativa"] },
  rosa: { id: "u-rosa", public_name: "Rosa Aromáticas", kind: "entidad", member_status: "verificado", badges: ["socio"] },
  javi: { id: "u-javi", public_name: "Javi R.", kind: "persona", member_status: "pendiente", badges: [] },
  cooperativa: { id: "u-coop", public_name: "Coop. Altiplano Vivo", kind: "entidad", member_status: "verificado", badges: ["socio", "empresa_4r", "eco_regenerativa"] },
  marta: { id: "u-marta", public_name: "Marta (pastora)", kind: "persona", member_status: "verificado", badges: ["socio"] },
  vivero: { id: "u-vivero", public_name: "Vivero La Encina", kind: "entidad", member_status: "no_socio", badges: [] },
  casarural: { id: "u-casa", public_name: "Cortijo Los Almendros", kind: "entidad", member_status: "verificado", badges: ["socio"] },
  ana: { id: "u-ana", public_name: "Ana B.", kind: "persona", member_status: "no_socio", badges: [] },
  bodega: { id: "u-bodega", public_name: "Bodega Noroeste", kind: "entidad", member_status: "verificado", badges: ["socio", "empresa_4r"] },
};

type Row = [
  type: ListingType, cat: string, sub: string | null, title: string, desc: string,
  muni: string, author: keyof typeof A, daysAgo: number,
  extra?: { price?: string; qty?: string; practices?: string[]; phone?: string; whatsapp?: boolean },
];

const rows: Row[] = [
  ["ofrezco", "producto", "alimentacion", "Almendra ecológica en cáscara", "Almendra Guara de secano, cultivada con cubierta vegetal y pastoreo de ovejas. Seca, limpia y en sacos de 25 kg. Se puede visitar la finca antes de cerrar el trato.", "velez-blanco", "chaparral", 1, { price: "A convenir", qty: "4.000 kg", practices: ["ecologico", "regenerativo"], phone: "600000001" }],
  ["busco", "servicio", "trabajos-agricolas", "Busco poda de almendros en enero", "Tengo 6 ha de almendros jóvenes en Orce. Busco a alguien con experiencia en poda de formación para dos semanas de enero.", "orce", "javi", 0],
  ["ofrezco", "producto", "alimentacion", "Aceite de oliva virgen extra, cosecha temprana", "Picual y lechín de olivos centenarios. Garrafas de 5 L y botellas de 750 ml. Recogida en la almazara o envío por la comarca.", "maria", "almazara", 2, { price: "9 €/L", qty: "Garrafas de 5 L", practices: ["ecologico"] }],
  ["ofrezco", "servicio", "trabajos-agricolas", "Tractor con desbrozadora para cubiertas", "Desbrozo cubiertas vegetales en almendro y olivar sin voltear la tierra. Zona de Baza, Caniles y Zújar.", "baza", "paco", 3, { price: "Por hora, a convenir", phone: "600000002", whatsapp: false }],
  ["busco", "producto", "plantas-semillas", "Semilla de esparceta y veza para cubierta", "Necesito unos 200 kg de mezcla de leguminosas para sembrar cubierta en otoño. Mejor si es semilla local.", "huescar", "lucia", 4, { qty: "200 kg", practices: ["variedad-local"] }],
  ["ofrezco", "producto", "alimentacion", "Lavanda y romero secos a granel", "Flor de lavanda y hoja de romero secadas a la sombra. Ideal para infusiones, cosmética natural o saquitos.", "galera", "rosa", 5, { price: "18 €/kg", qty: "50 kg", practices: ["ecologico"] }],
  ["ofrezco", "producto", "ganado", "Corderos segureños criados en pastoreo", "Corderos de raza segureña, pastoreo extensivo en la Sierra de la Sagra. Disponibles para enero.", "puebla-de-don-fadrique", "marta", 2, { qty: "20 cabezas", practices: ["regenerativo"], phone: "600000003" }],
  ["busco", "empleo", "trabajo-finca", "Buscamos persona para la campaña de almendra", "Contrato de septiembre a noviembre para recolección y mantenimiento. Se valora carné de tractor.", "cullar", "cooperativa", 6],
  ["ofrezco", "servicio", "formacion", "Taller de compost y biofertilizantes", "Taller práctico de un día: compost en montón, té de compost y bocashi. Plazas limitadas.", "velez-rubio", "cooperativa", 1, { price: "Gratis para socios" }],
  ["ofrezco", "producto", "plantas-semillas", "Plantones de encina y coscoja de vivero", "Planta forestal autóctona en alveolo, de semilla recogida en la comarca. Para setos y restauración.", "caravaca-de-la-cruz", "vivero", 7, { price: "1,20 €/ud", qty: "3.000 plantones", practices: ["variedad-local"] }],
  ["busco", "producto", "maquinaria-aperos", "Busco subsolador de segunda mano", "Para descompactar sin voltear. Que esté en buen estado. Zona Los Vélez o alrededores.", "chirivel", "ana", 8],
  ["ofrezco", "servicio", "turismo", "Estancias en cortijo entre almendros", "Casa rural de 4 habitaciones en finca regenerativa. Rutas a pie, observación de aves y visita a la finca.", "benamaurel", "casarural", 3, { price: "Desde 80 €/noche" }],
  ["ofrezco", "producto", "alimentacion", "Vino tinto monastrell de secano", "Vino de viñas viejas en vaso, vendimia a mano. Cajas de 6 botellas.", "bullas", "bodega", 9, { price: "60 €/caja", practices: ["ecologico"] }],
  ["busco", "servicio", "asesoramiento", "Asesoramiento para pasar a ecológico", "Tengo 12 ha de cereal y quiero empezar la conversión. Busco alguien que me guíe con el papeleo y el plan de rotaciones.", "castillejar", "javi", 10],
  ["ofrezco", "producto", "insumos", "Estiércol de oveja compostado", "Estiércol compostado durante un año. Lo cargo con pala en el remolque.", "maria", "marta", 4, { price: "A convenir", qty: "30 toneladas" }],
  ["ofrezco", "producto", "artesania", "Cestas de esparto hechas a mano", "Cestas, serones y capazos de esparto tradicional. Se hacen por encargo.", "seron", "lucia", 11, { price: "Desde 25 €" }],
  ["busco", "servicio", "transporte", "Transporte de 3 palés a Murcia", "Necesito llevar 3 palés de almendra a Murcia capital a mediados de diciembre.", "velez-rubio", "chaparral", 0],
  ["ofrezco", "empleo", "transformacion", "Puesto en almazara: campaña de invierno", "Buscamos dos personas para la campaña de aceituna, de diciembre a febrero.", "maria", "almazara", 5],
  ["busco", "producto", "alimentacion", "Pistacho para tienda local", "Tienda de productos de la comarca busca pistacho tostado de productor cercano.", "guadix", "ana", 12, { qty: "100 kg al mes" }],
  ["ofrezco", "servicio", "construccion-oficios", "Construcción de balsas y aljibes", "Restauro aljibes antiguos y hago pequeñas balsas para recoger agua de lluvia.", "cehegin", "paco", 13],
  ["ofrezco", "producto", "alimentacion", "Miel de romero de colmenas trashumantes", "Miel cruda sin pasteurizar. Botes de 500 g y 1 kg.", "moratalla", "rosa", 6, { price: "8 €/kg", practices: ["ecologico"] }],
  ["busco", "producto", "ganado", "Busco rebaño para pastar en mi finca", "Ofrezco pasto en 20 ha de almendro a cambio de pastoreo controlado durante el invierno.", "zujar", "lucia", 2, { practices: ["regenerativo"] }],
  ["ofrezco", "servicio", "formacion", "Curso de poda de olivo (2 días)", "Curso teórico-práctico con prácticas en finca. Incluye comida.", "caniles", "cooperativa", 14, { price: "40 €" }],
  ["ofrezco", "otros", null, "Préstamo de libros sobre agricultura regenerativa", "Tengo una pequeña biblioteca y la presto entre vecinos. Pídeme el listado.", "gor", "ana", 15],
  ["busco", "empleo", "otros-empleo", "Busco trabajo de pastor o ayudante", "Tengo experiencia con ovino y cabras. Disponible desde enero en cualquier comarca.", "olula-del-rio", "javi", 1],
  ["ofrezco", "producto", "alimentacion", "Harina de trigo antiguo molida a piedra", "Trigo de variedad local (rubial) molido en molino de piedra. Sacos de 5 y 25 kg.", "huescar", "cooperativa", 3, { price: "2,50 €/kg", practices: ["ecologico", "variedad-local"] }],
];

const DAY = 86_400_000;

export function buildDemoListings(now = Date.now()): Listing[] {
  return rows.map(([type, cat, sub, title, desc, muni, author, daysAgo, extra], i) => {
    const a = A[author];
    const created = now - daysAgo * DAY - i * 3_600_000;
    return {
      id: `demo-${i + 1}`,
      type,
      category_id: cat,
      subcategory_id: sub,
      title,
      description: desc,
      municipality_id: muni,
      price_text: extra?.price ?? null,
      quantity_text: extra?.qty ?? null,
      practices: extra?.practices ?? [],
      photos: [],
      phone: extra?.phone ?? null,
      phone_whatsapp: extra?.whatsapp ?? true,
      status: "activo",
      expires_at: new Date(i === 16 ? now + 3 * DAY : created + 60 * DAY).toISOString(),
      created_at: new Date(created).toISOString(),
      author_id: a.id,
      author: { public_name: a.public_name, kind: a.kind, member_status: a.member_status },
      badges: a.badges,
    };
  });
}

// Fase 2: datos para enseñar la caducidad y la moderación.
export const DEMO_EXPIRING_ID = "demo-17";
export const DEMO_REPORTS = [
  { listing: "demo-24", reporter: "u-paco", reason: "spam", comment: "Parece publicidad de una librería." },
  { listing: "demo-24", reporter: "u-javi", reason: "otro", comment: null },
];
