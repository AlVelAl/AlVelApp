import type { Company, Machine, Project } from "../types";

// Datos de ejemplo de la Fase 3 (FICTICIOS): maquinaria, proyectos y empresas.
// Todos empiezan por «Ejemplo» para que se distingan de los reales.

export const demoMachines: Omit<Machine, "id">[] = [
  { name: "Esparcidor de estiércol con sónar de gran capacidad", description: "Esparce estiércol y compost; el sónar ajusta la dosis. Gran capacidad.", municipality_id: null, available: true, position: 0 },
  { name: "Pala autocargable – Rejón", description: "Pala que se carga sola, con rejón para mover pacas y fardos.", municipality_id: null, available: true, position: 1 },
  { name: "Pala autocargable – Disco esparcidor", description: "Pala que se carga sola, con disco para esparcir compost y enmiendas.", municipality_id: null, available: true, position: 2 },
  { name: "Trituradora", description: "Tritura restos de poda y de cubierta vegetal para devolverlos al suelo.", municipality_id: null, available: true, position: 3 },
  { name: "Desbrozadora 2100", description: "Desbrozadora de 2,10 m de ancho para cubiertas y lindes.", municipality_id: null, available: true, position: 4 },
  { name: "Desbrozadora 2300", description: "Desbrozadora de 2,30 m de ancho para cubiertas y lindes.", municipality_id: null, available: true, position: 5 },
];

type DemoProject = Omit<Project, "id" | "created_at" | "photos"> & { daysAgo: number };
export const demoProjects: DemoProject[] = [
  {
    title: "Ejemplo: setos vivos en fincas de almendro",
    summary: "Plantación de setos de especies autóctonas en los lindes de fincas de almendro para dar refugio a polinizadores y frenar la erosión.",
    body: "Proyecto ficticio de ejemplo. Varias fincas socias plantan setos con encina, coscoja, retama, romero y lavanda. Los setos sirven de refugio a abejas e insectos útiles, cortan el viento y sujetan el suelo.\n\nEl equipo técnico acompaña el diseño, la elección de plantas y el seguimiento durante los primeros años.",
    retornos: ["natural", "inspiracion"],
    municipality_id: "velez-blanco", place: "Fincas de Vélez-Blanco y María", lat: 37.69, lng: -2.09, url: null, published: true, daysAgo: 20,
  },
  {
    title: "Ejemplo: escuela de pastores del territorio",
    summary: "Formación para nuevos pastores y pastoras que quieren vivir del pastoreo regenerativo en el altiplano.",
    body: "Proyecto ficticio de ejemplo. Cursos prácticos con pastores veteranos, acuerdos con fincas para el pastoreo en cubiertas y apoyo para poner en marcha el propio rebaño.",
    retornos: ["social", "economico"],
    municipality_id: "puebla-de-don-fadrique", place: "Sierra de la Sagra", lat: 37.96, lng: -2.44, url: null, published: true, daysAgo: 45,
  },
  {
    title: "Ejemplo: recuperación de aljibes y balsas",
    summary: "Restauración de aljibes antiguos para guardar el agua de lluvia en fincas de secano.",
    body: "Proyecto ficticio de ejemplo. Se limpian y reparan aljibes tradicionales y se crean pequeñas charcas que también sirven a anfibios y aves.",
    retornos: ["natural", "social"],
    municipality_id: "cullar", place: "Cúllar", lat: 37.58, lng: -2.57, url: null, published: true, daysAgo: 70,
  },
  {
    title: "Ejemplo: marca de almendra regenerativa",
    summary: "Venta conjunta de almendra de fincas regenerativas con una historia y un precio justo para quien la cultiva.",
    body: "Proyecto ficticio de ejemplo. Las fincas certificadas venden su almendra juntas, con una etiqueta que cuenta cómo se cultiva y de dónde viene.",
    retornos: ["economico", "inspiracion"],
    municipality_id: "chirivel", place: "CIAR, Chirivel", lat: 37.6, lng: -2.27, url: null, published: true, daysAgo: 100,
  },
  {
    title: "Ejemplo: aulas en el campo para colegios",
    summary: "Visitas de colegios a fincas regenerativas para aprender cómo se cuida el suelo y el agua.",
    body: "Proyecto ficticio de ejemplo. Alumnos de primaria y secundaria de las cinco comarcas visitan fincas, hacen un pequeño experimento con el suelo y plantan un árbol.",
    retornos: ["inspiracion", "social"],
    municipality_id: "caravaca-de-la-cruz", place: "Noroeste de Murcia", lat: 38.1, lng: -1.86, url: null, published: true, daysAgo: 130,
  },
];

type DemoCompany = Omit<Company, "id" | "created_at" | "photos" | "profile_id" | "status" | "review_note"> & {
  /** Autor de los anuncios de ejemplo del tablón (para el puente con el tablón). */
  demoAuthor: string | null;
};
export const demoCompanies: DemoCompany[] = [
  {
    name: "Finca El Chaparral", demoAuthor: "u-chaparral",
    summary: "Ejemplo: almendra de secano cultivada con cubierta vegetal y pastoreo de ovejas.",
    description: "Ficha ficticia de ejemplo. Finca familiar de almendro de secano que lleva años con cubiertas vegetales, setos y pastoreo. Vende almendra en cáscara y grano.",
    products: "Almendra Guara y Marcona, en cáscara y en grano", product_types: ["almendra"],
    municipality_id: "velez-blanco", certifications: ["empresa_4r", "socio"],
    web_url: null, shop_url: null, email: null, phone: null,
  },
  {
    name: "Almazara Sierra de María", demoAuthor: "u-almazara",
    summary: "Ejemplo: aceite de oliva virgen extra de olivos centenarios, con sello ecorregenerativo.",
    description: "Ficha ficticia de ejemplo. Almazara pequeña que muele aceituna de olivares regenerativos de la comarca.",
    products: "Aceite de oliva virgen extra, garrafas y botellas", product_types: ["aceite"],
    municipality_id: "maria", certifications: ["eco_regenerativa", "ecologico", "socio"],
    web_url: null, shop_url: null, email: null, phone: null,
  },
  {
    name: "Coop. Altiplano Vivo", demoAuthor: "u-coop",
    summary: "Ejemplo: cooperativa de cereal y harinas de trigos antiguos del altiplano.",
    description: "Ficha ficticia de ejemplo. Cooperativa que reúne a agricultores del altiplano. Muele trigo de variedades locales en molino de piedra y organiza formación.",
    products: "Harina de trigo antiguo, cereal en grano, cursos", product_types: ["cereales", "elaborados", "servicios"],
    municipality_id: "huescar", certifications: ["eco_regenerativa", "empresa_4r", "ecologico", "socio"],
    web_url: null, shop_url: null, email: null, phone: null,
  },
  {
    name: "Bodega Noroeste", demoAuthor: "u-bodega",
    summary: "Ejemplo: vino monastrell de viñas viejas en vaso, de secano.",
    description: "Ficha ficticia de ejemplo. Pequeña bodega que trabaja viñas viejas con cubiertas y sin herbicidas.",
    products: "Vino tinto monastrell, cajas de 6 botellas", product_types: ["vino"],
    municipality_id: "bullas", certifications: ["empresa_4r", "ecologico", "socio"],
    web_url: null, shop_url: null, email: null, phone: null,
  },
  {
    name: "Ejemplo: Mieles de la Sagra", demoAuthor: null,
    summary: "Ejemplo: miel cruda de romero y tomillo de colmenas trashumantes.",
    description: "Ficha ficticia de ejemplo. Apicultores que mueven sus colmenas por las sierras del territorio siguiendo la floración.",
    products: "Miel de romero, tomillo y milflores", product_types: ["miel"],
    municipality_id: "huescar", certifications: ["ecologico"],
    web_url: null, shop_url: null, email: null, phone: null,
  },
];

/** Convocatoria de ejemplo que cierra pronto (la otra ya existe desde la migración 0004). */
export const demoCallsExtra = {
  title: "Ejemplo: Fondo Semilla para pequeños proyectos regenerativos",
  body: "Convocatoria de prueba. Ayudas de hasta 3.000 € para poner en marcha pequeños proyectos en fincas y pueblos: setos, compost, charcas, formación…",
  audience: "Socios y socias de AlVelAl con finca en el territorio",
  closesInDays: 4,
};
export const demoCallSetos = {
  title: "Ejemplo: abierta la convocatoria de ayudas para setos y biodiversidad",
  audience: "Fincas del territorio AlVelAl",
  closesInDays: 45,
};
