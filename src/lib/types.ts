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
  phone_default: null,
};

export type NotificationKind = "anuncio" | "alvelal" | "caducidad" | "contacto" | "socio";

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
  created_at: string;
};

export type AppNotification = {
  id: number;
  kind: NotificationKind;
  title: string | null;
  body: string | null;
  data: { type?: ListingType; title?: string; municipality?: string; expires_at?: string };
  url: string | null;
  created_at: string;
  read_at: string | null;
};
