/**
 * Configuración del menú de inicio: enlaces de las bolas que se abren al pulsar la bola central
 * «AlVelAl» y la bola «Apóyanos». Los textos están en messages (menuInicio), siempre con t(...).
 *
 * Para cambiar un enlace, cámbialo aquí. Un enlace vacío ("") deja la bola sin enlace
 * (se ve, pero no hace nada todavía).
 */
export const ENLACES = {
  web: "https://alvelal.es",
  contacto: {
    email: "info@alvelal.es",
    // Sacado de alvelal.es/contacto (20-12-2026)
    telefono: "+34 604 410 392",
    formulario: "https://alvelal.es/contacto",
  },
  // Canal «AlVelAl» de YouTube: no está enlazado en alvelal.es; encontrado en YouTube (20-12-2026)
  youtube: "https://www.youtube.com/channel/UC0TFIvebH8V-ebaydQj8raw",
  instagram: "https://www.instagram.com/asociacionalvelal",
  facebook: "https://www.facebook.com/asociacionAlVelAl",
  linkedin: "https://www.linkedin.com/company/alvelal",
  hazteSocio: "/hazte-socio",
  dona: "", // pendiente: de momento no hace nada
  merchandising: "", // pendiente: de momento no hace nada
} as const;

export type BolaMenu = {
  id: string;
  /** Esfera: /art/burbuja-<esfera>.png */
  esfera: string;
  /** Logo de la red en pixel art encima de la esfera: /art/icono-<icono>.png (22×22) */
  icono?: string;
  /** Enlace externo (se abre en otra pestaña), ruta de la app o "" (sin enlace). */
  href?: string;
  /** Acción especial en vez de enlace. */
  accion?: "contacto";
};

/** Bola central «AlVelAl»: seis bolas alrededor. */
export const BOLAS_ALVELAL: BolaMenu[] = [
  { id: "web", esfera: "web", href: ENLACES.web },
  { id: "contacto", esfera: "contacto", accion: "contacto" },
  { id: "youtube", esfera: "youtube", icono: "youtube", href: ENLACES.youtube },
  { id: "instagram", esfera: "instagram", icono: "instagram", href: ENLACES.instagram },
  { id: "facebook", esfera: "facebook", icono: "facebook", href: ENLACES.facebook },
  { id: "linkedin", esfera: "linkedin", icono: "linkedin", href: ENLACES.linkedin },
];

/** Bola «Apóyanos»: tres bolas alrededor. */
export const BOLAS_APOYANOS: BolaMenu[] = [
  { id: "hazteSocio", esfera: "hazte-socio", href: ENLACES.hazteSocio },
  { id: "dona", esfera: "dona", href: ENLACES.dona },
  { id: "merchandising", esfera: "merchandising", href: ENLACES.merchandising },
];
