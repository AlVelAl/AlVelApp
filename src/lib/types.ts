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
  whatsapp: string | null;
  status: "activo" | "oculto";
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

export type AppSettings = {
  join_url: string;
  donate_url: string;
  member_portal_url: string;
  home_text: Localized;
};

export type Profile = {
  id: string;
  public_name: string;
  kind: ProfileKind;
  municipality_id: string | null;
  description: string | null;
  member_status: MemberStatus;
  role: Role;
  created_at: string;
};
