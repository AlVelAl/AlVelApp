/**
 * Genera supabase/seed.sql a partir de los datos de ejemplo de src/lib/demo,
 * para que la demo y la base de datos tengan exactamente los mismos datos.
 * Uso: npm run seed:generate
 */
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { demoMunicipalities } from "../src/lib/demo/municipalities";
import { demoCategories } from "../src/lib/demo/categories";
import { buildDemoListings } from "../src/lib/demo/listings";
import { demoSettings } from "../src/lib/data-defaults";

const q = (v: string | null | undefined) => (v == null ? "null" : `'${v.replace(/'/g, "''")}'`);
const arr = (a: string[]) => `array[${a.map(q).join(",")}]::text[]`;
const uuid = (seed: string) => {
  const h = createHash("sha1").update(seed).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const out: string[] = [
  "-- Datos de ejemplo de Alvelapp (FICTICIOS). Generado por scripts/generate-seed.ts: no editar a mano.",
  "begin;",
  "",
  "-- Municipios (lista provisional, pendiente de revisar)",
];
for (const m of demoMunicipalities) {
  out.push(`insert into municipalities (id,name,comarca,province) values (${q(m.id)},${q(m.name)},${q(m.comarca)},${q(m.province)}) on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;`);
}
out.push("", "-- Categorías y subcategorías del tablón");
for (const c of demoCategories) {
  out.push(`insert into categories (id,slug,name_es,name_en,position) values (${q(c.id)},${q(c.slug)},${q(c.name.es)},${q(c.name.en)},${c.position}) on conflict (id) do nothing;`);
  for (const s of c.subcategories) {
    out.push(`insert into subcategories (id,category_id,slug,name_es,name_en,position) values (${q(s.id)},${q(c.id)},${q(s.slug)},${q(s.name.es)},${q(s.name.en)},${s.position}) on conflict (id) do nothing;`);
  }
}
out.push(
  "",
  "-- Configuración inicial (editable desde el panel)",
  `insert into app_settings (id,join_url,donate_url,member_portal_url,home_text_es,home_text_en) values (1,${q(demoSettings.join_url)},${q(demoSettings.donate_url)},${q(demoSettings.member_portal_url)},${q(demoSettings.home_text.es)},${q(demoSettings.home_text.en)}) on conflict (id) do nothing;`,
  "",
  "-- Personas y entidades ficticias (no pueden iniciar sesión: no tienen contraseña)",
);

const listings = buildDemoListings();
const authors = new Map<string, (typeof listings)[number]>();
for (const l of listings) if (!authors.has(l.author_id)) authors.set(l.author_id, l);
for (const [aid, l] of authors) {
  const id = uuid(aid);
  const muni = l.municipality_id;
  out.push(
    `insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('${id}','00000000-0000-0000-0000-000000000000','authenticated','authenticated',${q(`${aid}@ejemplo.alvelapp.invalid`)},jsonb_build_object('public_name',${q(l.author!.public_name)},'kind',${q(l.author!.kind)},'municipality_id',${q(muni)}),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;`,
    `update profiles set member_status=${q(l.author!.member_status)} where id='${id}';`,
  );
  for (const b of l.badges) out.push(`insert into profile_badges (profile_id,badge) values ('${id}',${q(b)}) on conflict do nothing;`);
}

out.push("", "-- Anuncios ficticios del tablón");
for (const l of listings) {
  out.push(
    `insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,whatsapp,created_at,expires_at) values ('${uuid(l.id)}','${uuid(l.author_id)}',${q(l.type)},${q(l.category_id)},${q(l.subcategory_id)},${q(l.title)},${q(l.description)},${q(l.municipality_id)},${q(l.price_text)},${q(l.quantity_text)},${arr(l.practices)},${q(l.whatsapp)}, now() - interval '${Math.round((Date.now() - Date.parse(l.created_at)) / 3600000)} hours', now() + interval '60 days') on conflict (id) do nothing;`,
  );
}
out.push("", "-- Los datos de ejemplo no cuentan como actividad del equipo.", "delete from activity_log where actor_id is null;", "", "commit;", "");
writeFileSync("supabase/seed.sql", out.join("\n"));
console.log(`seed.sql: ${demoMunicipalities.length} municipios, ${listings.length} anuncios, ${authors.size} autores`);
