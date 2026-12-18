import type { Retorno } from "../types";

/**
 * Las cosas que salen en el mapa, según la leyenda del mapa «AlVelAl 2026»,
 * más las que vienen de otras partes de la app (proyectos, noticias, empresas del Club).
 * Cada una tiene su icono en public/art/mapa/iconos/<id>.png.
 */
export type MapKindId =
  | "finca" | "finca_ganadera" | "finca_apicola" | "finca_turistica" | "finca_educacion" | "finca_bodega"
  | "certificacion" | "restauracion"
  | "almendrehesa" | "habitat" | "procesamiento" | "empresa"
  | "alvelal8000" | "estraperlo" | "orgullo_rural" | "coloquios" | "regeneracion" | "cortijos_film"
  | "paisajes_sonoros" | "centro_interpretacion"
  | "maquinaria" | "alianza_educacion" | "manifiesto" | "cursos" | "socio"
  | "tecnico_natural" | "tecnico_agricola" | "tren"
  | "proyecto" | "noticia" | "plantacion" | "jornada" | "evento";

export type MapKind = {
  id: MapKindId;
  /** Retorno al que pertenece en la leyenda (las noticias y proyectos no tienen uno fijo). */
  retorno: Retorno | null;
  name: { es: string; en: string };
  /** Qué es, para el globo de información. */
  about: { es: string; en: string };
  /** Foto de ejemplo del territorio (ver photos.ts). */
  photo: string;
};

const k = (
  id: MapKindId, retorno: Retorno | null, es: string, en: string, aboutEs: string, aboutEn: string, photo: string,
): MapKind => ({ id, retorno, name: { es, en }, about: { es: aboutEs, en: aboutEn }, photo });

export const MAP_KINDS: MapKind[] = [
  // ---- Retorno natural ----
  k("finca", "natural", "Finca agrícola", "Farm",
    "Finca socia que cultiva con prácticas regenerativas: cubiertas vegetales, compost, setos y menos labranza para recuperar el suelo.",
    "Member farm using regenerative practices: cover crops, compost, hedges and less tillage to bring the soil back to life.", "almendros"),
  k("finca_ganadera", "natural", "Finca agrícola y ganadera", "Farm with livestock",
    "Finca que combina cultivo y ganado. El pastoreo bien llevado abona el suelo y controla la hierba sin herbicidas.",
    "Farm combining crops and livestock. Well-managed grazing fertilises the soil and controls weeds without herbicides.", "ovejas"),
  k("finca_apicola", "natural", "Finca agrícola y apícola", "Farm with beehives",
    "Finca con colmenas. Las abejas polinizan los almendros y los setos con flor les dan alimento todo el año.",
    "Farm with beehives. Bees pollinate the almond trees and flowering hedges feed them all year.", "colmenas"),
  k("finca_turistica", "natural", "Finca agrícola y turística", "Farm with rural tourism",
    "Finca que abre sus puertas a visitantes: alojamiento rural, paseos y la vida del campo contada desde dentro.",
    "Farm that welcomes visitors: rural lodging, walks and farm life told from the inside.", "cortijo"),
  k("finca_educacion", "natural", "Finca agrícola y educación", "Farm with education",
    "Finca que recibe a colegios y grupos para aprender cómo se cuida el suelo, el agua y la biodiversidad.",
    "Farm that hosts schools and groups to learn how soil, water and biodiversity are cared for.", "almendros2"),
  k("finca_bodega", "natural", "Finca agrícola y bodega", "Farm with winery",
    "Finca con viña y bodega propia, con viñedos de secano trabajados de forma regenerativa.",
    "Farm with vineyard and its own winery, with dry-farmed vines worked regeneratively.", "vina"),
  k("certificacion", "natural", "Certificación regenerativa", "Regenerative certification",
    "Finca o empresa con certificación regenerativa: un sello que garantiza que su forma de producir mejora el suelo y el paisaje.",
    "Farm or company with regenerative certification: a seal showing that the way it produces improves the soil and the landscape.", "almendros"),
  k("restauracion", "natural", "Restauración en zona natural", "Natural area restoration",
    "Actuación para recuperar una zona natural: plantación de especies autóctonas, freno de la erosión o cuidado de fuentes y riberas.",
    "Work to restore a natural area: planting native species, stopping erosion or caring for springs and riverbanks.", "maria"),
  // ---- Retorno económico ----
  k("almendrehesa", "economico", "Almendrehesa", "Almond dehesa",
    "Almendros con pastos y ganado debajo, como una dehesa: el ganado abona y la finca tiene más de una fuente de ingresos.",
    "Almond trees with pasture and livestock underneath, like a dehesa: animals fertilise and the farm has more than one income.", "almendros2"),
  k("habitat", "economico", "Habitat", "Habitat",
    "Proyecto Habitat de AlVelAl en el territorio.",
    "AlVelAl's Habitat project in the territory.", "baza"),
  k("procesamiento", "economico", "Centro de procesamiento", "Processing centre",
    "Instalación para transformar y dar valor a lo que se cultiva en el territorio, como la almendra.",
    "Facility to process and add value to what is grown in the territory, such as almonds.", "huescar"),
  k("empresa", "economico", "Empresa asociada", "Member company",
    "Empresa socia de AlVelAl que trabaja con productos del territorio y apuesta por la regeneración.",
    "AlVelAl member company working with local products and committed to regeneration.", "caravaca"),
  // ---- Retorno inspiración ----
  k("alvelal8000", "inspiracion", "AlVelAl 8000", "AlVelAl 8000",
    "AlVelAl 8000 es un indalo gigante plantado con aromáticas para los polinizadores en Los Vélez. Es también un proyecto de inclusión: lo han plantado personas con discapacidad. Y es una propuesta de turismo que une las aromáticas, la naturaleza y el patrimonio cultural de Los Vélez, empezando por el propio indalo, el símbolo que nació en la Cueva de los Letreros.",
    "AlVelAl 8000 is a giant indalo planted with aromatic herbs for pollinators in Los Vélez. It is also an inclusion project: it was planted by people with disabilities. And it is a tourism proposal that brings together the aromatic herbs, nature and cultural heritage of Los Vélez, starting with the indalo itself, the symbol that was born in the Cueva de los Letreros.", "sagra"),
  k("estraperlo", "inspiracion", "Rutas del Estraperlo", "Estraperlo routes",
    "Rutas a pie por los caminos históricos del territorio, para conocer su paisaje y su memoria.",
    "Walking routes along the territory's historic paths, to discover its landscape and memory.", "castril"),
  k("orgullo_rural", "inspiracion", "Festival del Orgullo Rural", "Rural Pride Festival",
    "Festival que celebra la vida en los pueblos y el orgullo de ser del campo.",
    "Festival celebrating village life and the pride of being rural.", "velez"),
  k("coloquios", "inspiracion", "Coloquios", "Talks",
    "Encuentros y charlas para hablar del territorio, la agricultura y el futuro de los pueblos.",
    "Meetings and talks about the territory, farming and the future of the villages.", "caravaca"),
  k("regeneracion", "inspiracion", "Festival Re-generación", "Re-generation Festival",
    "Festival Re-generación: música, cultura y regeneración del paisaje.",
    "Re-generation Festival: music, culture and landscape regeneration.", "sagra2"),
  k("cortijos_film", "inspiracion", "Cortijos Film Festival", "Cortijos Film Festival",
    "Festival de cine en cortijos del territorio.",
    "Film festival held in farmhouses across the territory.", "cortijo"),
  k("paisajes_sonoros", "inspiracion", "Paisajes sonoros de la resiliencia", "Soundscapes of resilience",
    "Grabaciones de los sonidos y las voces del territorio.",
    "Recordings of the sounds and voices of the territory.", "caravaca"),
  k("centro_interpretacion", "inspiracion", "Centro de interpretación de la agricultura regenerativa", "Regenerative agriculture interpretation centre",
    "Centro para conocer de cerca la agricultura regenerativa y el trabajo de AlVelAl.",
    "A centre to learn about regenerative agriculture and AlVelAl's work up close.", "almendros"),
  // ---- Retorno social ----
  // Los técnicos de AlVelAl (Miguel, 16-12): dos vehículos que van de un sitio a otro por el mapa
  k("tecnico_natural", "natural", "Técnico de zonas naturales de AlVelAl", "AlVelAl natural areas technician",
    "Seguro que va a un monitoreo…", "Probably off to do some monitoring…", "sagra"),
  k("tecnico_agricola", "natural", "Técnico agrícola de AlVelAl", "AlVelAl agricultural technician",
    "Seguro que va a un asesoramiento…", "Probably off to give some advice…", "almendros"),
  // El tren y las vías verdes (Miguel, 16-12, v4): cada línea es un hito, con su cartel en una estación
  k("tren", "social", "Tren y vías verdes", "Railway and greenways",
    "La línea de tren en servicio que cruza el territorio y las vías verdes que ocupan antiguas líneas de tren.",
    "The railway line still in service across the territory, and the greenways along old railway lines.", "guadix"),
  k("maquinaria", "social", "Banco de maquinaria compartida", "Shared machinery bank",
    "Máquinas de AlVelAl que los socios pueden reservar: esparcidor de estiércol con sónar de gran capacidad, pala autocargable con rejón, pala autocargable con disco esparcidor, trituradora y desbrozadoras 2100 y 2300.",
    "AlVelAl machines members can book: a high-capacity manure spreader with sonar, a self-loading shovel with spike, a self-loading shovel with spreader disc, a shredder and the 2100 and 2300 brush cutters.", "baza"),
  k("alianza_educacion", "social", "Alianza educación regenerativa", "Regenerative education alliance",
    "Red de centros educativos que llevan la regeneración del paisaje a las aulas.",
    "Network of schools bringing landscape regeneration into the classroom.", "guadix"),
  k("manifiesto", "social", "Manifiesto territorio regenerativo", "Regenerative territory manifesto",
    "Municipio adherido al manifiesto por un territorio regenerativo.",
    "Municipality that has signed the manifesto for a regenerative territory.", "guadix2"),
  k("cursos", "social", "Cursos, talleres y asesoramientos", "Courses, workshops and advice",
    "Formación y asesoramiento técnico para fincas y personas del territorio.",
    "Training and technical advice for farms and people in the territory.", "almendros2"),
  k("socio", "social", "Socio o socia sin finca", "Member without a farm",
    "Persona socia de AlVelAl que apoya la regeneración del territorio aunque no tenga finca.",
    "AlVelAl member who supports the territory's regeneration without owning a farm.", "baza"),
  // ---- De otras partes de la app ----
  k("proyecto", null, "Proyecto de AlVelAl", "AlVelAl project",
    "Proyecto en marcha de AlVelAl.", "Ongoing AlVelAl project.", "almendros"),
  k("noticia", null, "Noticia", "News",
    "Noticia publicada por AlVelAl.", "News published by AlVelAl.", "baza"),
  k("plantacion", null, "Plantación", "Planting",
    "Plantación de árboles, setos o cubiertas publicada en las noticias.", "Planting of trees, hedges or cover crops announced in the news.", "maria"),
  k("jornada", null, "Jornada", "Field day",
    "Jornada de campo o de formación anunciada por AlVelAl.", "Field or training day announced by AlVelAl.", "almendros2"),
  k("evento", null, "Evento", "Event",
    "Jornada o evento anunciado por AlVelAl.", "Event announced by AlVelAl.", "velez"),
];

export const KIND_BY_ID = Object.fromEntries(MAP_KINDS.map((x) => [x.id, x])) as Record<MapKindId, MapKind>;
export const LEGEND_KINDS = MAP_KINDS.filter((x) => x.retorno);
/** Tipos que se pueden poner a una noticia para que salga en el mapa. */
export const NEWS_MAP_KINDS: MapKindId[] = ["plantacion", "jornada", "evento", "restauracion", "noticia", "cursos", "coloquios"];

export function isMapKind(s: string): s is MapKindId {
  return s in KIND_BY_ID;
}
