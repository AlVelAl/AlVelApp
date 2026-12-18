/**
 * PLANTILLAS de textos legales. PENDIENTE DE REVISIÓN LEGAL por AlVelAl.
 * Los datos entre [corchetes] los tiene que completar la asociación.
 */
type Doc = { title: string; sections: { h: string; p: string[] }[] };
type Docs = Record<"aviso-legal" | "privacidad" | "cookies" | "condiciones", Doc>;

const es: Docs = {
  "aviso-legal": {
    title: "Aviso legal",
    sections: [
      { h: "Titular", p: ["Alvelapp es un servicio de la Asociación AlVelAl, con CIF [CIF], domicilio en [DIRECCIÓN] y correo de contacto [CORREO]. Inscrita en [REGISTRO]."] },
      { h: "Objeto", p: ["Alvelapp es una aplicación gratuita para la comunidad de agricultura regenerativa del territorio AlVelAl: tablón de oferta y demanda, servicios y proyectos de la asociación, mapa y Club AlVelAl de descuentos para socios.", "En la app no se realizan pagos. Las donaciones y compras se hacen en webs externas."] },
      { h: "Responsabilidad", p: ["Los anuncios del tablón los publican las personas usuarias, que son responsables de su contenido. AlVelAl modera el tablón y retira el contenido que incumpla las condiciones de uso."] },
    ],
  },
  privacidad: {
    title: "Política de privacidad",
    sections: [
      { h: "Responsable del tratamiento", p: ["Asociación AlVelAl, CIF [CIF], [DIRECCIÓN]. Contacto para protección de datos: [CORREO]."] },
      { h: "Qué datos tratamos", p: ["Datos de cuenta: correo electrónico y contraseña (cifrada).", "Perfil: nombre público o alias, tipo de cuenta (persona o entidad), municipio y, si lo añades, una descripción.", "Anuncios que publicas y sus fotos.", "Nunca guardamos tu ubicación exacta: solo el municipio que eliges."] },
      { h: "Para qué", p: ["Prestar el servicio de la app, mostrar tus anuncios, gestionar tu condición de socio o socia y moderar el tablón. Base legal: la ejecución del servicio que solicitas y tu consentimiento."] },
      { h: "Con quién se comparten", p: ["Con los proveedores técnicos que alojan la app (Supabase y Vercel), con servidores en la Unión Europea siempre que sea posible y con garantías adecuadas. No vendemos ni cedemos tus datos."] },
      { h: "Tus derechos", p: ["Puedes descargar todos tus datos y borrar tu cuenta desde Mi espacio en cualquier momento. También puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a [CORREO], y reclamar ante la Agencia Española de Protección de Datos (aepd.es)."] },
      { h: "Edad mínima", p: ["Para crear una cuenta hay que tener al menos 14 años."] },
    ],
  },
  cookies: {
    title: "Política de cookies",
    sections: [
      { h: "Qué usamos", p: ["Alvelapp solo usa cookies técnicas imprescindibles para mantener tu sesión iniciada y recordar el idioma. No usamos cookies de terceros, publicidad ni analítica que te rastree."] },
    ],
  },
  condiciones: {
    title: "Condiciones de uso del tablón",
    sections: [
      { h: "Qué se puede publicar", p: ["Ofertas y demandas de productos, servicios y empleo relacionados con el territorio y con la agricultura y la vida rural."] },
      { h: "Qué no se puede publicar", p: ["Contenido ilegal, engañoso, ofensivo o discriminatorio; productos prohibidos; datos personales de terceras personas; publicidad masiva o repetida; animales en condiciones que no cumplan la normativa."] },
      { h: "Cómo denunciar", p: ["Cada anuncio tendrá un botón «Denunciar». El equipo de AlVelAl revisa las denuncias y puede ocultar anuncios y bloquear cuentas que incumplan estas condiciones."] },
      { h: "Caducidad y límites", p: ["Los anuncios caducan a los 30, 60 o 90 días y se pueden renovar. Hay un límite de anuncios por día para evitar el spam."] },
    ],
  },
};

const en: Docs = {
  "aviso-legal": {
    title: "Legal notice",
    sections: [
      { h: "Owner", p: ["Alvelapp is a service of the AlVelAl Association, tax ID [CIF], address [ADDRESS], contact [EMAIL]."] },
      { h: "Purpose", p: ["Alvelapp is a free app for the regenerative farming community of the AlVelAl territory. No payments are made in the app; donations and purchases happen on external websites."] },
      { h: "Liability", p: ["Board listings are published by users, who are responsible for their content. AlVelAl moderates the board and removes content that breaks the terms of use."] },
    ],
  },
  privacidad: {
    title: "Privacy policy",
    sections: [
      { h: "Data controller", p: ["AlVelAl Association, tax ID [CIF], [ADDRESS]. Data protection contact: [EMAIL]."] },
      { h: "What data we process", p: ["Account: email and password (encrypted). Profile: public name or alias, account type, municipality and an optional description. Listings you publish and their photos. We never store your exact location, only the municipality you choose."] },
      { h: "Your rights", p: ["You can download all your data and delete your account from My space at any time, or write to [EMAIL]. You may also complain to the Spanish Data Protection Agency (aepd.es)."] },
      { h: "Minimum age", p: ["You must be at least 14 years old to create an account."] },
    ],
  },
  cookies: {
    title: "Cookie policy",
    sections: [{ h: "What we use", p: ["Only essential technical cookies to keep you signed in and remember your language. No third-party, advertising or tracking cookies."] }],
  },
  condiciones: {
    title: "Board terms of use",
    sections: [
      { h: "Allowed", p: ["Offers and requests for products, services and jobs related to the territory and rural life."] },
      { h: "Not allowed", p: ["Illegal, misleading, offensive or discriminatory content; third parties' personal data; spam."] },
      { h: "Reporting", p: ["Each listing will have a «Report» button. The AlVelAl team reviews reports and can hide listings and block accounts."] },
    ],
  },
};

export const LEGAL = { es, en };
export const LEGAL_SLUGS = Object.keys(es) as (keyof Docs)[];
