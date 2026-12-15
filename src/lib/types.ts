export type ListingType = "busco" | "ofrezco";
export type ProfileKind = "persona" | "entidad";
export type MemberStatus = "no_socio" | "pendiente" | "verificado";
export type Role = "usuario" | "equipo" | "admin";

export type Localized = { es: string; en: string };

export type Category = {
  id: string;
  slug: string;
  name: Localized;
  position: number;
  subcategories: Subcategory[];
};

export type Subcategory = {
  id: string;
  category_id: string;
  slug: string;
  name: Localized;
  position: number;
  active: boolean;
};

export type Municipality = {
  id: string;
  name: string;
  comarca: string;
  province: string;
};

export type Badge = "socio" | "empresa_4r" | "eco_regenerativa";

export type Listing = {
  id: string;
  type: ListingType;
  category_id: string;
  subcategory_id: string | null;
  title: string;
  description: string;
  municipality_id: string;
  price_text: string | null;
  quantity_text: string | null;
  practices: string[];
  photos: string[];
  phone: string | null;
  phone_whatsapp: boolean;
  status: "activo" | "oculto" | "pausado";
  hidden_reason?: string | null;
  /** El equipo lo ha destacado en el inicio. */
  home_featured?: boolean;
  expires_at: string;
  created_at: string;
  author_id: string;
  author: {
    public_name: string;
    kind: ProfileKind;
    member_status: MemberStatus;
  } | null;
  badges: Badge[];
};

export type BoardLimits = {
  max_listings_per_day: number;
  max_messages_per_day: number;
  reports_to_hide: number;
  expiry_notice_days: number;
};

export type AppSettings = BoardLimits & {
  join_url: string;
  donate_url: string;
  member_portal_url: string;
  home_text: Localized;
} & AssociationContact;

export const CONTACT_FIELDS = ["web_url", "contact_email", "contact_phone", "instagram_url", "facebook_url", "youtube_url"] as const;
export type AssociationContact = Record<(typeof CONTACT_FIELDS)[number], string>;

export type Profile = {
  id: string;
  public_name: string;
  kind: ProfileKind;
  municipality_id: string | null;
  description: string | null;
  member_status: MemberStatus;
  role: Role;
  blocked_at: string | null;
  blocked_reason: string | null;
  created_at: string;
};

export type ReportReason = "fraude" | "ofensivo" | "prohibido" | "spam" | "otro";
export const REPORT_REASONS: ReportReason[] = ["fraude", "ofensivo", "prohibido", "spam", "otro"];

export type ListingsMode = "ninguno" | "elegidos" | "todos";

export type UserSettings = {
  listings_mode: ListingsMode;
  listing_categories: string[];
  listing_subcategories: string[];
  listing_types: ListingType[];
  notify_alvelal: boolean;
  notify_expiry: boolean;
  notify_contact: boolean;
  notify_member: boolean;
  email_expiry: boolean;
  email_avisos: boolean;
  notify_calls: boolean;
  phone_default: string | null;
};

export const DEFAULT_USER_SETTINGS: UserSettings = {
  listings_mode: "ninguno",
  listing_categories: [],
  listing_subcategories: [],
  listing_types: ["busco", "ofrezco"],
  notify_alvelal: true,
  notify_expiry: true,
  notify_contact: true,
  notify_member: true,
  email_expiry: true,
  email_avisos: false,
  notify_calls: false,
  phone_default: null,
};

export type NotificationKind = "anuncio" | "alvelal" | "caducidad" | "contacto" | "socio" | "solicitud" | "convocatoria" | "empresa";

export type AnnouncementKind = "aviso" | "convocatoria" | "jornada";
export const ANNOUNCEMENT_KINDS: AnnouncementKind[] = ["aviso", "convocatoria", "jornada"];
export type Announcement = {
  id: number;
  title: string;
  body: string | null;
  url: string | null;
  kind: AnnouncementKind;
  /** Sale en el rectángulo de avisos del inicio. */
  featured: boolean;
  /** Convocatorias: último día para presentarse (AAAA-MM-DD). */
  closes_at?: string | null;
  /** Convocatorias: a quién va dirigida. */
  audience?: string | null;
  /** Mapa (Fase 4): tipo de punto y lugar, si la noticia sale en el mapa. */
  map_kind?: string | null;
  lat?: number | null;
  lng?: number | null;
  created_at: string;
};

export type AppNotification = {
  id: number;
  kind: NotificationKind;
  title: string | null;
  body: string | null;
  data: {
    type?: ListingType; title?: string; municipality?: string; expires_at?: string;
    service?: RequestableService; status?: string; reply?: string | null; closes_at?: string; name?: string; note?: string | null;
  };
  url: string | null;
  created_at: string;
  read_at: string | null;
};

// ---------- Fase 3 ----------

/** Servicios que se pueden pedir desde la app. */
export type RequestableService = "asesoramiento" | "maquinaria" | "certificacion" | "ciar";
export const REQUESTABLE_SERVICES: RequestableService[] = ["asesoramiento", "maquinaria", "certificacion", "ciar"];
export type RequestStatus = "nueva" | "en_marcha" | "resuelta";
export const REQUEST_STATUSES: RequestStatus[] = ["nueva", "en_marcha", "resuelta"];

export type Machine = {
  id: number;
  name: string;
  description: string | null;
  municipality_id: string | null;
  available: boolean;
  position: number;
};

export type ServiceRequest = {
  id: number;
  profile_id: string;
  service: RequestableService;
  machine_id: number | null;
  message: string;
  dates_text: string | null;
  place: string | null;
  municipality_id: string | null;
  phone: string | null;
  /** Reservas de maquinaria: primer y último día (AAAA-MM-DD). */
  start_date?: string | null;
  end_date?: string | null;
  /** Asesoramiento: sobre qué. */
  topic?: AdviceTopic | null;
  status: RequestStatus;
  reply: string | null;
  replied_at: string | null;
  created_at: string;
};

export type Retorno = "inspiracion" | "social" | "natural" | "economico";
export const RETORNOS: Retorno[] = ["inspiracion", "social", "natural", "economico"];
export const RETORNO_COLOR: Record<Retorno, string> = {
  natural: "#4F833B",
  economico: "#B8681E",
  social: "#B24E2B",
  inspiracion: "#3D6E93",
};

export type Project = {
  id: number;
  title: string;
  summary: string;
  body: string | null;
  retornos: Retorno[];
  municipality_id: string | null;
  place: string | null;
  lat: number | null;
  lng: number | null;
  photos: string[];
  url: string | null;
  published: boolean;
  created_at: string;
};

export const PRODUCT_TYPES = [
  "aceite", "almendra", "vino", "cereales", "huerta", "ganaderia", "miel", "aromaticas",
  "elaborados", "turismo", "servicios", "otros",
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];
export const CERTIFICATIONS = ["eco_regenerativa", "empresa_4r", "ecologico", "socio"] as const;
export type Certification = (typeof CERTIFICATIONS)[number];
export type CompanyStatus = "pendiente" | "publicada" | "rechazada";

export type Company = {
  id: number;
  name: string;
  summary: string;
  description: string | null;
  products: string | null;
  product_types: ProductType[];
  municipality_id: string | null;
  certifications: Certification[];
  web_url: string | null;
  shop_url: string | null;
  email: string | null;
  phone: string | null;
  photos: string[];
  profile_id: string | null;
  status: CompanyStatus;
  review_note: string | null;
  created_at: string;
  /** Solo las empresas asociadas que vienen del mapa (data/mapa/empresas.json): su ficha va en /productos/<slug>. */
  slug?: string;
  /** Clave de su punto en el mapa, para el enlace «Ver en el mapa» (si tiene sitio). */
  mapKey?: string | null;
};

/** Días ocupados de una máquina (sin datos de quién la tiene). */
export type MachineBusy = { machine_id: number; start_date: string; end_date: string; status: "nueva" | "en_marcha" };

export const ADVICE_TOPICS = ["agricultura_regenerativa", "zonas_naturales"] as const;
export type AdviceTopic = (typeof ADVICE_TOPICS)[number];
/** Logo de cada tipo de asesoramiento (en public/art). */
export const ADVICE_ART: Record<AdviceTopic, string> = {
  agricultura_regenerativa: "agricultura-regenerativa",
  zonas_naturales: "zonas-naturales",
};

// ---------- Fase 4: mapa ----------
export type MapPoint = {
  id: number;
  kind: string;
  title: string;
  summary: string | null;
  body: string | null;
  lat: number;
  lng: number;
  municipality_id: string | null;
  photo_url: string | null;
  url: string | null;
  published: boolean;
  created_at: string;
};

export type MapGoal = {
  retorno: Retorno;
  goal: string;
  current: number;
  target: number;
  unit: string | null;
  achievements: string | null;
};

export const AVATARS = ["agricultora", "agricultor", "pastora", "apicultor", "nino", "tecnica", "abuelo", "ciclista"] as const;
export type AvatarId = (typeof AVATARS)[number];
