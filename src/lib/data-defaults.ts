import type { AppSettings } from "./types";

// Valores por defecto (modo demostración). En producción se editan desde el panel.
export const demoSettings: AppSettings = {
  join_url: "https://www.alvelal.es",
  donate_url: "https://www.alvelal.es",
  member_portal_url: "https://alvelal.landscape.computer",
  web_url: "https://www.alvelal.es",
  contact_email: "",
  contact_phone: "",
  instagram_url: "",
  facebook_url: "",
  youtube_url: "",
  max_listings_per_day: 5,
  max_messages_per_day: 10,
  reports_to_hide: 3,
  expiry_notice_days: 5,
  home_text: {
    es: "Personas, fincas y empresas regenerando el altiplano.",
    en: "People, farms and businesses regenerating the highlands.",
  },
};
