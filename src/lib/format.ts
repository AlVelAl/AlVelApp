import type { Category, Localized, Municipality } from "./types";

export function loc(l: Localized, locale: string) {
  return (locale === "en" ? l.en : l.es) || l.es;
}

export function categoryName(cats: Category[], id: string | null, locale: string) {
  const c = cats.find((x) => x.id === id);
  return c ? loc(c.name, locale) : "";
}

export function subcategoryName(cats: Category[], id: string | null, locale: string) {
  for (const c of cats) {
    const s = c.subcategories.find((x) => x.id === id);
    if (s) return loc(s.name, locale);
  }
  return "";
}

export function municipalityName(munis: Municipality[], id: string | null) {
  return munis.find((m) => m.id === id)?.name ?? "";
}

export function timeAgo(iso: string, locale: string, now = Date.now()) {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const diff = (new Date(iso).getTime() - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return rtf.format(Math.round(diff / (86400 * 30)), "month");
}

export function formatDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}
