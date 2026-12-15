/**
 * Genera supabase/seed.sql a partir de los datos de ejemplo de src/lib/demo,
 * para que la demo y la base de datos tengan exactamente los mismos datos.
 * Uso: npm run seed:generate
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { demoMunicipalities } from "../src/lib/demo/municipalities";
import { demoCategories } from "../src/lib/demo/categories";
import { buildDemoListings, DEMO_EXPIRING_ID, DEMO_REPORTS } from "../src/lib/demo/listings";
import { demoSettings } from "../src/lib/data-defaults";
import { demoCallSetos, demoCallsExtra, demoCompanies, demoMachines, demoProjects } from "../src/lib/demo/fase3";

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
    `insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('${uuid(l.id)}','${uuid(l.author_id)}',${q(l.type)},${q(l.category_id)},${q(l.subcategory_id)},${q(l.title)},${q(l.description)},${q(l.municipality_id)},${q(l.price_text)},${q(l.quantity_text)},${arr(l.practices)}, now() - interval '${Math.round((Date.now() - Date.parse(l.created_at)) / 3600000)} hours', now() + interval '60 days') on conflict (id) do nothing;`,
  );
  if (l.phone) {
    out.push(`insert into listing_contacts (listing_id, phone, whatsapp) values ('${uuid(l.id)}', ${q(l.phone)}, ${l.phone_whatsapp}) on conflict (listing_id) do nothing;`);
  }
}

out.push("", "-- Fase 2: un anuncio a punto de caducar y un par de denuncias para enseñar el panel");
const soon = listings.find((l) => l.id === DEMO_EXPIRING_ID)!;
out.push(`update listings set expires_at = now() + interval '3 days' where id = '${uuid(soon.id)}';`);
for (const r of DEMO_REPORTS) {
  out.push(
    `insert into reports (listing_id, reporter_id, reason, comment) values ('${uuid(r.listing)}', '${uuid(r.reporter)}', ${q(r.reason)}, ${q(r.comment)}) on conflict (listing_id, reporter_id) do nothing;`,
  );
}
out.push("", "-- Los datos de ejemplo no cuentan como actividad del equipo.", "delete from activity_log where actor_id is null;", "", "commit;", "");
writeFileSync("supabase/seed.sql", out.join("\n"));

// Archivos listos para pegar en el editor SQL de Supabase.
const sep = "\n\n";
const m1 = readFileSync("supabase/migrations/0001_base.sql", "utf8");
const m2 = readFileSync("supabase/migrations/0002_fase2.sql", "utf8");
const m3 = readFileSync("supabase/migrations/0003_ajustes_avisos.sql", "utf8");
const m4 = readFileSync("supabase/migrations/0004_avisos_alvelal.sql", "utf8");
const m5 = readFileSync("supabase/migrations/0005_avisos_destacados.sql", "utf8");
const m6 = readFileSync("supabase/migrations/0006_avisos_por_correo.sql", "utf8");
const m7 = readFileSync("supabase/migrations/0007_fase3.sql", "utf8");
const m8 = readFileSync("supabase/migrations/0008_calendario_maquinaria.sql", "utf8");
const m9 = readFileSync("supabase/migrations/0009_mapa.sql", "utf8");
const m10 = readFileSync("supabase/migrations/0010_servicios_diciembre.sql", "utf8");
// Puntos de ejemplo del mapa (los genera scripts/art/mapa_puntos.py)
const seedMapa = readFileSync("supabase/seed-mapa.sql", "utf8") + "\ndelete from activity_log where actor_id is null and table_name in ('map_points', 'map_goals');";

// Datos de ejemplo de la Fase 3 (solo se meten si las tablas están vacías).
const num = (v: number | null) => (v == null ? "null" : String(v));
const f3 = [
  "-- Datos de ejemplo de la Fase 3 (FICTICIOS: empiezan por «Ejemplo»). Solo si las tablas están vacías.",
  "do $$",
  "begin",
  "  if not exists (select 1 from machines) then",
  ...demoMachines.map(
    (m) => `    insert into machines (name, description, municipality_id, available, position) values (${q(m.name)}, ${q(m.description)}, (select id from municipalities where id = ${q(m.municipality_id)}), ${m.available}, ${m.position});`,
  ),
  "  end if;",
  "  if not exists (select 1 from projects) then",
  ...demoProjects.map(
    (p) => `    insert into projects (title, summary, body, retornos, municipality_id, place, lat, lng, url, published, created_at) values (${q(p.title)}, ${q(p.summary)}, ${q(p.body)}, ${arr(p.retornos)}, (select id from municipalities where id = ${q(p.municipality_id)}), ${q(p.place)}, ${num(p.lat)}, ${num(p.lng)}, ${q(p.url)}, ${p.published}, now() - interval '${p.daysAgo} days');`,
  ),
  "  end if;",
  "  if not exists (select 1 from companies) then",
  ...demoCompanies.map(
    (c) => `    insert into companies (name, summary, description, products, product_types, municipality_id, certifications, web_url, shop_url, email, phone, profile_id, status) values (${q(c.name)}, ${q(c.summary)}, ${q(c.description)}, ${q(c.products)}, ${arr(c.product_types)}, (select id from municipalities where id = ${q(c.municipality_id)}), ${arr(c.certifications)}, ${q(c.web_url)}, ${q(c.shop_url)}, ${q(c.email)}, ${q(c.phone)}, ${c.demoAuthor ? `(select id from profiles where id = '${uuid(c.demoAuthor)}')` : "null"}, 'publicada');`,
  ),
  "  end if;",
  "  -- Convocatorias de ejemplo con fecha de cierre (sin mandar avisos a nadie).",
  `  update announcements set closes_at = current_date + ${demoCallSetos.closesInDays}, audience = ${q(demoCallSetos.audience)} where title = ${q(demoCallSetos.title)} and closes_at is null;`,
  `  if not exists (select 1 from announcements where title = ${q(demoCallsExtra.title)}) then`,
  "    alter table announcements disable trigger notify_announcement;",
  `    insert into announcements (title, body, url, kind, featured, closes_at, audience) values (${q(demoCallsExtra.title)}, ${q(demoCallsExtra.body)}, '/servicios/convocatorias', 'convocatoria', true, current_date + ${demoCallsExtra.closesInDays}, ${q(demoCallsExtra.audience)});`,
  "    alter table announcements enable trigger notify_announcement;",
  "  end if;",
  "end $$;",
  "-- Los datos de ejemplo no cuentan como actividad del equipo.",
  "delete from activity_log where actor_id is null and table_name in ('machines', 'projects', 'companies');",
].join("\n");
const seed = out.join("\n");
const header = (what: string) =>
  [
    "-- =====================================================================",
    "-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).",
    `-- Contiene ${what}.`,
    "-- Se puede ejecutar más de una vez sin romper nada.",
    "-- Generado por scripts/generate-seed.ts: no editar a mano.",
    "-- =====================================================================",
  ].join("\n");
writeFileSync(
  "supabase/pegar-en-supabase.sql",
  [header("todo: estructura (0001 a 0010) y datos de ejemplo. Para un proyecto de Supabase nuevo"), m1, m2, m3, m4, m5, m6, seed, m7, f3, m8, m9, seedMapa, m10].join(sep),
);
writeFileSync(
  "supabase/pegar-fase2.sql",
  [header("los cambios de la Fase 2 (0002) y los datos de ejemplo nuevos. Para el proyecto que ya tiene la Fase 1"), m2, seed].join(sep),
);
writeFileSync(
  "supabase/pegar-ajustes-avisos.sql",
  [header("los ajustes y avisos (0003). Para el proyecto que ya tiene la Fase 2"), m3].join(sep),
);
writeFileSync(
  "supabase/pegar-avisos-alvelal.sql",
  [header("los tipos de aviso de AlVelAl (0004). Para el proyecto que ya tiene los ajustes y avisos"), m4].join(sep),
);
writeFileSync(
  "supabase/pegar-avisos-destacados.sql",
  [header("los avisos destacados del inicio (0005). Para el proyecto que ya tiene la 0004"), m5].join(sep),
);
writeFileSync(
  "supabase/pegar-avisos-por-correo.sql",
  [header("los avisos por correo (0006). Para el proyecto que ya tiene la 0005"), m6].join(sep),
);
writeFileSync(
  "supabase/pegar-fase3.sql",
  [header("la Fase 3 (0007: solicitudes, convocatorias, proyectos y Empresas 4R) y sus datos de ejemplo, más los avisos por correo (0006) por si faltaban. Para el proyecto que ya tiene la 0005"), m6, m7, f3].join(sep),
);
writeFileSync(
  "supabase/pegar-calendario-maquinaria.sql",
  [header("el calendario del banco de maquinaria (0008) y las máquinas del banco. Para el proyecto que ya tiene la Fase 3"), m8].join(sep),
);
writeFileSync(
  "supabase/pegar-mapa.sql",
  [header("el mapa vivo de la Fase 4 (0009): puntos de la leyenda, objetivos por retorno, noticias con lugar y avatares. Para el proyecto que ya tiene la 0008"), m9, seedMapa].join(sep),
);
writeFileSync(
  "supabase/pegar-servicios-diciembre.sql",
  [header("los cambios de Servicios del 15-12 (0010): convocatoria Fondo Semilla y esparcidora en vez de tractores. Para el proyecto que ya tiene la 0009"), m10].join(sep),
);
console.log(`seed.sql: ${demoMunicipalities.length} municipios, ${listings.length} anuncios, ${authors.size} autores`);
