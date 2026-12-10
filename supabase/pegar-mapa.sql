-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene el mapa vivo de la Fase 4 (0009): puntos de la leyenda, objetivos por retorno, noticias con lugar y avatares. Para el proyecto que ya tiene la 0008.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

-- =====================================================================
-- Fase 4: el mapa vivo del territorio.
--   map_points: lo que sale en el mapa según la leyenda de AlVelAl
--               (fincas, festivales, coloquios, maquinaria...).
--   map_goals:  las cuatro barras de objetivos, una por retorno, con sus logros.
--   announcements: las noticias pueden llevar un lugar y salir en el mapa.
--   profiles:  avatar y si quiere salir paseando en el mapa (cerca de su
--              municipio, nunca en su ubicación exacta).
-- Se puede ejecutar más de una vez.
-- =====================================================================

create table if not exists map_points (
  id bigserial primary key,
  kind text not null,
  title text not null check (char_length(title) between 2 and 140),
  summary text check (char_length(summary) <= 400),
  body text check (char_length(body) <= 4000),
  lat double precision not null check (lat between 36 and 39.5),
  lng double precision not null check (lng between -4.5 and -0.5),
  municipality_id text references municipalities(id) on delete set null,
  photo_url text,
  url text,
  published boolean not null default true,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table map_points drop constraint if exists map_points_kind_check;
alter table map_points add constraint map_points_kind_check check (kind in (
  'finca', 'finca_ganadera', 'finca_apicola', 'finca_turistica', 'finca_educacion', 'finca_bodega',
  'certificacion', 'restauracion', 'almendrehesa', 'habitat', 'procesamiento', 'empresa',
  'alvelal8000', 'estraperlo', 'orgullo_rural', 'coloquios', 'regeneracion', 'cortijos_film',
  'paisajes_sonoros', 'centro_interpretacion', 'maquinaria', 'alianza_educacion', 'manifiesto',
  'cursos', 'socio', 'proyecto', 'noticia', 'plantacion', 'evento'));
alter table map_points enable row level security;
drop policy if exists "leer puntos del mapa" on map_points;
create policy "leer puntos del mapa" on map_points for select using (published or is_staff());
drop policy if exists "equipo puntos del mapa" on map_points;
create policy "equipo puntos del mapa" on map_points for all to authenticated using (is_staff()) with check (is_staff());

create table if not exists map_goals (
  retorno text primary key check (retorno in ('natural', 'economico', 'social', 'inspiracion')),
  goal text not null check (char_length(goal) between 3 and 160),
  current numeric not null default 0 check (current >= 0),
  target numeric not null default 100 check (target > 0),
  unit text check (char_length(unit) <= 30),
  achievements text check (char_length(achievements) <= 2000),
  updated_at timestamptz not null default now()
);
alter table map_goals enable row level security;
drop policy if exists "leer objetivos" on map_goals;
create policy "leer objetivos" on map_goals for select using (true);
drop policy if exists "equipo objetivos" on map_goals;
create policy "equipo objetivos" on map_goals for all to authenticated using (is_staff()) with check (is_staff());

-- Objetivos de ejemplo (FICTICIOS, para la demo). El equipo los cambia en Panel > Mapa.
insert into map_goals (retorno, goal, current, target, unit, achievements) values
  ('natural', 'Ejemplo: hectáreas de suelo en regeneración', 6200, 10000, 'ha',
   E'Ejemplo: 42 km de setos plantados\nEjemplo: 18 charcas y aljibes recuperados\nEjemplo: 3 laderas reforestadas en zonas naturales'),
  ('economico', 'Ejemplo: fincas y empresas con venta conjunta', 58, 100, 'socios',
   E'Ejemplo: marca de almendra regenerativa en marcha\nEjemplo: 2 centros de procesamiento\nEjemplo: 19 empresas asociadas'),
  ('social', 'Ejemplo: personas formadas en el territorio', 740, 1000, 'personas',
   E'Ejemplo: banco de maquinaria con 5 máquinas\nEjemplo: 12 municipios en el manifiesto\nEjemplo: alianza con 20 colegios'),
  ('inspiracion', 'Ejemplo: personas en festivales y rutas', 3100, 5000, 'personas',
   E'Ejemplo: 4 festivales al año\nEjemplo: 2 rutas del Estraperlo señalizadas\nEjemplo: paisajes sonoros grabados en 8 pueblos')
on conflict (retorno) do nothing;

-- Noticias con lugar en el mapa
alter table announcements add column if not exists map_kind text;
alter table announcements add column if not exists lat double precision;
alter table announcements add column if not exists lng double precision;
alter table announcements drop constraint if exists announcements_map_kind_check;
alter table announcements add constraint announcements_map_kind_check
  check (map_kind is null or map_kind in ('plantacion', 'restauracion', 'evento', 'noticia', 'cursos', 'coloquios'));

-- Avatar en el mapa
alter table profiles add column if not exists avatar text;
alter table profiles add column if not exists show_on_map boolean not null default false;
alter table profiles drop constraint if exists profiles_avatar_check;
alter table profiles add constraint profiles_avatar_check check (avatar is null or avatar in (
  'agricultora', 'agricultor', 'pastora', 'apicultor', 'nino', 'tecnica', 'abuelo', 'ciclista'));

grant select on map_points, map_goals to anon;
grant select, insert, update, delete on map_points, map_goals to authenticated;
grant usage, select on sequence map_points_id_seq to authenticated;

-- Registro de actividad del equipo, como en las otras tablas
drop trigger if exists log_map_points on map_points;
create trigger log_map_points after insert or update or delete on map_points
  for each row execute function public.log_activity();
drop trigger if exists log_map_goals on map_goals;
create trigger log_map_goals after update on map_goals
  for each row execute function public.log_activity();


-- Puntos de ejemplo del mapa (generado con scripts/art/mapa_puntos.py). Solo si la tabla está vacía.
do $$ begin
  if not exists (select 1 from map_points) then
    insert into map_points (kind, title, summary, lat, lng, municipality_id) values
  ('certificacion', 'Certificación regenerativa · Calasparra', null, 38.2326, -1.679, 'calasparra'),
  ('paisajes_sonoros', 'Paisajes sonoros de la resiliencia · Moratalla', null, 38.2096, -1.8821, 'moratalla'),
  ('coloquios', 'Coloquio · Moratalla', null, 38.1697, -1.8978, 'moratalla'),
  ('coloquios', 'Coloquio · Puebla de Don Fadrique', null, 37.9441, -2.4395, 'puebla-de-don-fadrique'),
  ('coloquios', 'Coloquio · Vélez-Blanco', null, 37.6726, -2.1118, 'velez-blanco'),
  ('coloquios', 'Coloquio · Suflí', null, 37.338, -2.3776, 'sufli'),
  ('coloquios', 'Coloquio · La Calahorra', null, 37.1752, -3.0622, 'la-calahorra'),
  ('cursos', 'Cursos, talleres y asesoramientos · Calasparra', null, 38.174, -1.753, 'calasparra'),
  ('finca_educacion', 'Finca El Romeral (ejemplo)', 'Finca que recibe a colegios y grupos para aprender sobre el suelo vivo.', 38.1278, -2.061, 'moratalla'),
  ('finca_educacion', 'Cortijo Los Majuelos (ejemplo)', 'Finca que recibe a colegios y grupos para aprender sobre el suelo vivo.', 38.0896, -1.89, 'caravaca-de-la-cruz'),
  ('finca_educacion', 'Cortijo Las Viñas (ejemplo)', 'Finca que recibe a colegios y grupos para aprender sobre el suelo vivo.', 37.3285, -3.2139, 'purullena'),
  ('finca_educacion', 'Cortijo Las Viñas (ejemplo)', 'Finca que recibe a colegios y grupos para aprender sobre el suelo vivo.', 37.4954, -2.2964, 'oria'),
  ('finca_turistica', 'Cortijo La Noguera (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 38.1867, -2.1027, 'moratalla'),
  ('finca_turistica', 'Finca El Cerrillo (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 38.1898, -1.9623, 'moratalla'),
  ('finca_turistica', 'Finca El Romeral (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 38.0717, -1.7704, 'cehegin'),
  ('finca_turistica', 'Cortijo Los Cerezos (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.809, -2.5201, 'huescar'),
  ('finca_turistica', 'Finca La Fuente (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.709, -2.5375, 'galera'),
  ('finca_turistica', 'Cortijo Los Cerezos (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.5395, -2.904, 'freila'),
  ('finca_turistica', 'Finca Las Lomas (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.749, -2.0836, 'velez-blanco'),
  ('finca_turistica', 'Finca Las Lomas (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.3108, -3.1812, 'purullena'),
  ('finca_turistica', 'Finca La Rambla (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.3834, -3.0633, 'gor'),
  ('finca_turistica', 'Finca Los Tomillares (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.2756, -2.3693, 'laroya'),
  ('finca_turistica', 'Finca Las Pozas (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.2552, -2.2093, 'cobdar'),
  ('finca_turistica', 'Cortijo El Royo (ejemplo)', 'Finca regenerativa con alojamiento rural y visitas guiadas.', 37.4612, -2.2728, 'oria'),
  ('finca_bodega', 'Finca La Rambla (ejemplo)', 'Viñas viejas de secano trabajadas sin herbicidas y bodega propia.', 37.9951, -1.7365, 'bullas'),
  ('finca_bodega', 'Cortijo La Balsa (ejemplo)', 'Viñas viejas de secano trabajadas sin herbicidas y bodega propia.', 37.5523, -2.0054, 'velez-rubio'),
  ('finca_bodega', 'Finca La Cañada Real (ejemplo)', 'Viñas viejas de secano trabajadas sin herbicidas y bodega propia.', 37.2572, -2.9397, 'valle-del-zalabi'),
  ('finca_bodega', 'Cortijo El Moral (ejemplo)', 'Viñas viejas de secano trabajadas sin herbicidas y bodega propia.', 37.5655, -2.1092, 'velez-rubio'),
  ('finca_apicola', 'Cortijo El Moral (ejemplo)', 'Finca con colmenas entre los almendros y setos con flor para las abejas.', 37.9751, -1.7328, 'bullas'),
  ('finca_apicola', 'Finca El Saliente (ejemplo)', 'Finca con colmenas entre los almendros y setos con flor para las abejas.', 37.5827, -2.3777, 'chirivel'),
  ('finca_apicola', 'Cortijo El Moral (ejemplo)', 'Finca con colmenas entre los almendros y setos con flor para las abejas.', 37.4377, -2.2561, 'partaloa'),
  ('finca_apicola', 'Cortijo El Moral (ejemplo)', 'Finca con colmenas entre los almendros y setos con flor para las abejas.', 37.6926, -2.1286, 'velez-blanco'),
  ('restauracion', 'Restauración en zona natural · Huéscar', null, 37.8973, -2.5277, 'huescar'),
  ('restauracion', 'Restauración en zona natural · María', null, 37.8668, -2.1597, 'maria'),
  ('restauracion', 'Restauración en zona natural · Chirivel', null, 37.6027, -2.3699, 'chirivel'),
  ('restauracion', 'Restauración en zona natural · Chirivel', null, 37.6789, -2.2809, 'chirivel'),
  ('restauracion', 'Restauración en zona natural · Chirivel', null, 37.6141, -2.2466, 'chirivel'),
  ('restauracion', 'Restauración en zona natural · Taberno', null, 37.502, -2.1197, 'taberno'),
  ('restauracion', 'Restauración en zona natural · Baza', null, 37.4626, -2.75, 'baza'),
  ('restauracion', 'Restauración en zona natural · Puebla de Don Fadrique', null, 37.9316, -2.194, 'puebla-de-don-fadrique'),
  ('almendrehesa', 'Almendrehesa · Zújar', null, 37.5216, -2.8308, 'zujar'),
  ('habitat', 'Habitat · Baza', null, 37.5215, -2.7874, 'baza'),
  ('procesamiento', 'Centro de procesamiento · Huéscar', null, 37.782, -2.531, 'huescar'),
  ('alvelal8000', 'AlVelAl 8000 · Vélez-Rubio', null, 37.6783, -2.0422, 'velez-rubio'),
  ('estraperlo', 'Rutas del Estraperlo · Cúllar', null, 37.5738, -2.5761, 'cullar'),
  ('estraperlo', 'Rutas del Estraperlo · Oria', null, 37.4731, -2.3086, 'oria'),
  ('orgullo_rural', 'Festival del Orgullo Rural · Galera', null, 37.7291, -2.5499, 'galera'),
  ('orgullo_rural', 'Festival del Orgullo Rural · Serón', null, 37.336, -2.518, 'seron'),
  ('regeneracion', 'Festival Re-generación · María', null, 37.847, -2.2355, 'maria'),
  ('cortijos_film', 'Cortijos Film Festival · Puebla de Don Fadrique', null, 37.92, -2.2232, 'puebla-de-don-fadrique'),
  ('cortijos_film', 'Cortijos Film Festival · Orce', null, 37.6969, -2.386, 'orce'),
  ('cortijos_film', 'Cortijos Film Festival · Oria', null, 37.532, -2.343, 'oria'),
  ('centro_interpretacion', 'Centro de interpretación de la agricultura regenerativa · Chirivel', null, 37.5848, -2.2721, 'chirivel'),
  ('maquinaria', 'Banco de maquinaria compartida · Caniles', null, 37.4154, -2.7225, 'caniles'),
  ('alianza_educacion', 'Alianza educación regenerativa · Cúllar', null, 37.6326, -2.5643, 'cullar'),
  ('manifiesto', 'Manifiesto territorio regenerativo · Benalúa', null, 37.3777, -3.117, 'benalua'),
  ('socio', 'Socio o socia sin finca (ejemplo)', 'Persona socia de AlVelAl que apoya la regeneración del territorio.', 37.7089, -2.4796, 'orce'),
  ('socio', 'Socio o socia sin finca (ejemplo)', 'Persona socia de AlVelAl que apoya la regeneración del territorio.', 37.5847, -2.2431, 'chirivel'),
  ('socio', 'Socio o socia sin finca (ejemplo)', 'Persona socia de AlVelAl que apoya la regeneración del territorio.', 37.5183, -2.9003, 'freila'),
  ('socio', 'Socio o socia sin finca (ejemplo)', 'Persona socia de AlVelAl que apoya la regeneración del territorio.', 37.385, -2.3762, 'somontin'),
  ('socio', 'Socio o socia sin finca (ejemplo)', 'Persona socia de AlVelAl que apoya la regeneración del territorio.', 38.1013, -1.8636, 'caravaca-de-la-cruz'),
  ('finca', 'Cortijo El Royo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6363, -2.7737, 'cortes-de-baza'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9766, -2.3298, 'puebla-de-don-fadrique'),
  ('finca', 'Finca La Fuente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3638, -3.0616, 'gor'),
  ('finca', 'Cortijo Los Almendros (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4538, -2.681, 'caniles'),
  ('finca', 'Finca Las Lomas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.852, -2.5714, 'huescar'),
  ('finca', 'Cortijo del Llano (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8744, -2.4308, 'puebla-de-don-fadrique'),
  ('finca', 'Finca El Romeral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5329, -2.4687, 'cullar'),
  ('finca', 'Finca El Collado (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4649, -2.5827, 'caniles'),
  ('finca', 'Cortijo La Balsa (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.682, -2.8563, 'cortes-de-baza'),
  ('finca', 'Finca El Romeral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6343, -2.0599, 'velez-rubio'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5772, -2.0195, 'velez-rubio'),
  ('finca', 'Cortijo Los Almendros (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7276, -2.883, 'castril'),
  ('finca', 'Cortijo La Balsa (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7048, -2.8557, 'cortes-de-baza'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.1695, -2.1003, 'moratalla'),
  ('finca', 'Finca El Espartal (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6933, -2.8, 'cortes-de-baza'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6139, -2.9283, 'cuevas-del-campo'),
  ('finca', 'Finca El Espartal (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5319, -2.1048, 'taberno'),
  ('finca', 'Cortijo Los Majuelos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6572, -2.1012, 'velez-rubio'),
  ('finca', 'Cortijo El Pinar (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.0438, -1.936, 'caravaca-de-la-cruz'),
  ('finca', 'Cortijo El Aljibe (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5781, -2.3275, 'chirivel'),
  ('finca', 'Cortijo Las Cañadas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5888, -2.0892, 'velez-rubio'),
  ('finca', 'Finca La Umbría (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4426, -2.7513, 'caniles'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9751, -1.784, 'bullas'),
  ('finca', 'Finca La Umbría (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7029, -2.1558, 'maria'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3736, -2.4874, 'seron'),
  ('finca', 'Cortijo El Aljibe (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7483, -2.1125, 'maria'),
  ('finca', 'Finca La Cañada Real (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3864, -3.0189, 'gor'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6703, -2.7307, 'cortes-de-baza'),
  ('finca', 'Cortijo La Noguera (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3727, -2.1655, 'albox'),
  ('finca', 'Cortijo del Llano (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8403, -2.4458, 'huescar'),
  ('finca', 'Finca La Cañada Real (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2618, -3.2325, 'policar'),
  ('finca', 'Cortijo Los Majuelos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3076, -3.3152, 'diezma'),
  ('finca', 'Cortijo del Llano (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4074, -2.3744, 'urracal'),
  ('finca', 'Finca La Rambla (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8297, -2.7261, 'castril'),
  ('finca', 'Finca La Rambla (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3635, -2.9636, 'gor'),
  ('finca', 'Finca El Collado (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.522, -2.637, 'cullar'),
  ('finca', 'Finca El Collado (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4529, -2.3451, 'oria'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3618, -2.3337, 'purchena'),
  ('finca', 'Cortijo La Solana (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.1929, -3.0385, 'ferreira'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5901, -2.5371, 'cullar'),
  ('finca', 'Cortijo La Noguera (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8748, -2.5708, 'huescar'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9655, -2.4422, 'puebla-de-don-fadrique'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.0091, -1.727, 'bullas'),
  ('finca', 'Cortijo El Royo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5664, -2.2298, 'chirivel'),
  ('finca', 'Finca El Collado (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2821, -2.3501, 'laroya'),
  ('finca', 'Cortijo Los Almendros (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2155, -2.9679, 'dolar'),
  ('finca', 'Finca El Cerrillo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.1688, -1.8483, 'moratalla'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5222, -2.721, 'baza'),
  ('finca', 'Finca La Umbría (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2842, -3.1059, 'guadix'),
  ('finca', 'Finca La Umbría (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6114, -2.0325, 'velez-rubio'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6592, -2.829, 'cortes-de-baza'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8409, -2.6557, 'huescar'),
  ('finca', 'Cortijo del Llano (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6118, -2.1725, 'chirivel'),
  ('finca', 'Cortijo El Aljibe (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5324, -2.2588, 'oria'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3385, -2.1525, 'cantoria'),
  ('finca', 'Cortijo El Royo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6117, -2.1445, 'velez-rubio'),
  ('finca', 'Finca La Rambla (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2271, -3.0376, 'la-calahorra'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4992, -2.6377, 'caniles'),
  ('finca', 'Finca El Cerrillo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6008, -2.3128, 'chirivel'),
  ('finca', 'Finca El Romeral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4884, -2.848, 'zujar'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7273, -2.771, 'castril'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.17, -2.9832, 'dolar'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8514, -2.3475, 'puebla-de-don-fadrique'),
  ('finca', 'Cortijo El Moral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7275, -2.841, 'castril'),
  ('finca', 'Finca El Cerrillo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7038, -2.5058, 'orce'),
  ('finca', 'Finca Las Lomas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4758, -2.3864, 'oria'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9877, -2.2315, 'puebla-de-don-fadrique'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.1697, -2.1563, 'moratalla'),
  ('finca', 'Cortijo El Aljibe (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.543, -1.9785, 'taberno'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3301, -3.2445, 'cortes-y-graena'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.374, -2.6273, 'alcontar'),
  ('finca', 'Cortijo Las Cañadas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6704, -2.7727, 'cortes-de-baza'),
  ('finca', 'Finca El Cerrillo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2615, -3.1345, 'albunan'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7838, -2.5874, 'huescar'),
  ('finca', 'Cortijo El Royo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5889, -2.1172, 'velez-rubio'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.397, -2.7247, 'caniles'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5439, -2.3144, 'oria'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8625, -2.2492, 'maria'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7379, -2.4768, 'orce'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4539, -2.709, 'caniles'),
  ('finca', 'Cortijo Los Almendros (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2153, -2.8979, 'hueneja'),
  ('finca', 'Cortijo El Royo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4211, -3.2139, 'fonelas'),
  ('finca', 'Finca La Fuente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.533, -2.4967, 'cullar'),
  ('finca', 'Cortijo El Moral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5327, -2.3708, 'oria'),
  ('finca', 'Cortijo La Solana (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3954, -2.1368, 'albox'),
  ('finca', 'Cortijo La Balsa (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7027, -2.0859, 'velez-blanco'),
  ('finca', 'Finca La Hoya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5896, -2.3831, 'chirivel'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7835, -2.5034, 'huescar'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.714, -2.0575, 'velez-blanco'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7033, -2.2958, 'maria'),
  ('finca', 'Finca El Espartal (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6801, -2.1705, 'maria'),
  ('finca', 'Finca El Romeral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2498, -3.0229, 'valle-del-zalabi'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.1475, -3.0679, 'aldeire'),
  ('finca', 'Finca Las Lomas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2263, -2.7576, 'hueneja'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5554, -2.3421, 'chirivel'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5435, -2.1745, 'chirivel'),
  ('finca', 'Cortijo La Solana (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7728, -2.7277, 'castril'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6464, -2.3115, 'chirivel'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8504, -1.9976, 'velez-blanco'),
  ('finca', 'Finca La Fuente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4754, -2.2465, 'oria'),
  ('finca', 'Finca El Cerrillo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9655, -2.4142, 'puebla-de-don-fadrique'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5224, -2.777, 'baza'),
  ('finca', 'Finca El Romeral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5095, -2.2455, 'oria'),
  ('finca', 'Cortijo La Noguera (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5666, -2.2998, 'chirivel'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6811, -2.5204, 'orce'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3866, -3.0889, 'benalua'),
  ('finca', 'Finca El Espartal (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5098, -2.3434, 'oria'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7843, -2.7834, 'castril'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3965, -2.5287, 'seron'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4522, -2.1072, 'taberno'),
  ('finca', 'Finca La Rambla (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8524, -2.6974, 'castril'),
  ('finca', 'Cortijo Las Cañadas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6932, -2.772, 'cortes-de-baza'),
  ('finca', 'Finca La Rambla (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7144, -2.2115, 'maria'),
  ('finca', 'Cortijo El Aljibe (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7844, -2.8114, 'castril'),
  ('finca', 'Finca El Espartal (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4431, -2.9053, 'gor'),
  ('finca', 'Finca El Collado (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8626, -2.2912, 'puebla-de-don-fadrique'),
  ('finca', 'Finca La Rambla (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4877, -2.596, 'cullar'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.1928, -2.9826, 'dolar'),
  ('finca', 'Cortijo La Noguera (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6119, -2.2145, 'chirivel'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7264, -2.4211, 'orce'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2156, -2.9959, 'dolar'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5664, -2.2018, 'chirivel'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9313, -2.4291, 'puebla-de-don-fadrique'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2268, -2.9256, 'hueneja'),
  ('finca', 'Cortijo El Aljibe (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4532, -2.4571, 'lucar'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6585, -2.5911, 'castillejar'),
  ('finca', 'Cortijo El Pinar (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3185, -3.1469, 'guadix'),
  ('finca', 'Finca El Collado (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.1928, -3.0106, 'dolar'),
  ('finca', 'Cortijo La Balsa (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8175, -2.4465, 'huescar'),
  ('finca', 'Cortijo Las Cañadas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6347, -2.1998, 'chirivel'),
  ('finca', 'Cortijo Los Almendros (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5228, -2.931, 'freila'),
  ('finca', 'Finca La Hoya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3871, -3.2429, 'huelago'),
  ('finca', 'Cortijo La Solana (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6001, -2.0609, 'velez-rubio'),
  ('finca', 'Cortijo La Noguera (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.566, -2.0618, 'velez-rubio'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4769, -2.7783, 'baza'),
  ('finca', 'Finca Las Lomas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8298, -2.768, 'castril'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8296, -2.6981, 'castril'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.556, -2.5661, 'cullar'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5668, -2.3698, 'chirivel'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7501, -2.7564, 'castril'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4313, -2.7797, 'caniles'),
  ('finca', 'Finca La Umbría (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9429, -2.4848, 'puebla-de-don-fadrique'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7719, -2.4198, 'orce'),
  ('finca', 'Cortijo El Pinar (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.3053, -1.7744, 'calasparra'),
  ('finca', 'Cortijo Las Cañadas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7951, -2.5591, 'huescar'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6014, -2.5087, 'cullar'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8288, -2.4181, 'huescar'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6349, -2.2838, 'chirivel'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.1699, -2.9552, 'hueneja'),
  ('finca', 'Cortijo El Moral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9994, -2.3432, 'puebla-de-don-fadrique'),
  ('finca', 'Cortijo La Balsa (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.761, -2.5881, 'galera'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.0892, -1.8506, 'caravaca-de-la-cruz'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8632, -2.4871, 'huescar'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.942, -2.1769, 'puebla-de-don-fadrique'),
  ('finca', 'Finca La Rambla (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5223, -2.749, 'baza'),
  ('finca', 'Finca El Espartal (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4769, -2.8063, 'baza'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2382, -2.9532, 'valle-del-zalabi'),
  ('finca', 'Finca La Hoya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3525, -3.1039, 'benalua'),
  ('finca', 'Cortijo La Balsa (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4864, -2.1202, 'taberno'),
  ('finca', 'Finca El Collado (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2843, -3.1479, 'guadix'),
  ('finca', 'Cortijo Los Majuelos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5787, -2.5654, 'cullar'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7723, -2.5458, 'galera'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3642, -3.2295, 'benalua'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4085, -2.7523, 'caniles'),
  ('finca', 'Finca El Romeral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4413, -2.2894, 'oria'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.0107, -2.2869, 'puebla-de-don-fadrique'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.1932, -3.1505, 'jerez-del-marquesado'),
  ('finca', 'Cortijo Los Olivos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 38.0204, -1.6987, 'bullas'),
  ('finca', 'Finca Las Pozas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9636, -1.7423, 'bullas'),
  ('finca', 'Cortijo Las Viñas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5905, -2.691, 'benamaurel'),
  ('finca', 'Cortijo Las Cañadas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.7943, -2.2932, 'maria'),
  ('finca', 'Cortijo La Vega (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6363, -2.8017, 'cortes-de-baza'),
  ('finca', 'Finca La Atalaya (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2503, -3.1909, 'beas-de-guadix'),
  ('finca', 'Finca Las Encinas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3413, -3.1742, 'benalua'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5111, -2.8053, 'baza'),
  ('finca', 'Cortijo La Balsa (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3497, -2.0961, 'arboleas'),
  ('finca', 'Finca La Cañada Real (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3963, -2.4727, 'lucar'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5324, -2.2868, 'oria'),
  ('finca', 'Cortijo del Llano (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.623, -2.0882, 'velez-rubio'),
  ('finca', 'Cortijo La Noguera (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5547, -2.1042, 'velez-rubio'),
  ('finca', 'Cortijo Las Cañadas (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8062, -2.4748, 'huescar'),
  ('finca', 'Cortijo Los Cerezos (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.4658, -2.9046, 'freila'),
  ('finca', 'Finca El Saliente (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.6799, -2.0725, 'velez-blanco'),
  ('finca', 'Finca La Umbría (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.5892, -2.2291, 'chirivel'),
  ('finca', 'Finca El Romeral (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.8861, -2.5285, 'huescar'),
  ('finca', 'Cortijo El Pinar (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.2846, -3.2319, 'cortes-y-graena'),
  ('finca', 'Finca La Cañada Real (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.1816, -3.0669, 'la-calahorra'),
  ('finca', 'Finca El Cerrillo (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.9427, -2.4008, 'puebla-de-don-fadrique'),
  ('finca', 'Finca Los Tomillares (ejemplo)', 'Finca de secano que cultiva con cubiertas vegetales, compost y setos.', 37.3167, -2.517, 'seron'),
  ('finca_ganadera', 'Cortijo La Solana (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.4641, -2.2888, 'oria'),
  ('finca_ganadera', 'Cortijo La Vega (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.829, -2.4601, 'huescar'),
  ('finca_ganadera', 'Finca La Atalaya (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6019, -2.7047, 'benamaurel'),
  ('finca_ganadera', 'Cortijo Los Almendros (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5894, -2.2991, 'chirivel'),
  ('finca_ganadera', 'Cortijo del Llano (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.4084, -2.7103, 'caniles'),
  ('finca_ganadera', 'Cortijo Los Almendros (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6345, -2.1438, 'velez-rubio'),
  ('finca_ganadera', 'Cortijo La Vega (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6232, -2.1862, 'chirivel'),
  ('finca_ganadera', 'Cortijo El Royo (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.4306, -2.5277, 'lucar'),
  ('finca_ganadera', 'Finca La Rambla (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.4886, -2.918, 'freila'),
  ('finca_ganadera', 'Finca La Atalaya (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7504, -2.8683, 'castril'),
  ('finca_ganadera', 'Cortijo La Balsa (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.33, -3.2025, 'purullena'),
  ('finca_ganadera', 'Cortijo del Llano (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7377, -2.4068, 'orce'),
  ('finca_ganadera', 'Finca Las Lomas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.1701, -3.0112, 'ferreira'),
  ('finca_ganadera', 'Finca Las Pozas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.25, -3.1069, 'albunan'),
  ('finca_ganadera', 'Cortijo El Pinar (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5092, -2.1335, 'taberno'),
  ('finca_ganadera', 'Finca La Fuente (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7842, -2.7554, 'castril'),
  ('finca_ganadera', 'Finca El Romeral (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7373, -2.2388, 'maria'),
  ('finca_ganadera', 'Finca Las Lomas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.4198, -2.738, 'caniles'),
  ('finca_ganadera', 'Finca La Hoya (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5436, -2.2165, 'chirivel'),
  ('finca_ganadera', 'Cortijo El Moral (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6364, -2.8157, 'cortes-de-baza'),
  ('finca_ganadera', 'Finca La Rambla (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.977, -2.4558, 'puebla-de-don-fadrique'),
  ('finca_ganadera', 'Cortijo Las Cañadas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.9193, -2.1775, 'maria'),
  ('finca_ganadera', 'Finca El Espartal (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7716, -2.3078, 'maria'),
  ('finca_ganadera', 'Cortijo El Moral (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 38.3054, -1.8164, 'calasparra'),
  ('finca_ganadera', 'Cortijo La Noguera (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6005, -2.2008, 'chirivel'),
  ('finca_ganadera', 'Finca La Umbría (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.9878, -2.2595, 'puebla-de-don-fadrique'),
  ('finca_ganadera', 'Cortijo La Solana (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5667, -2.3418, 'chirivel'),
  ('finca_ganadera', 'Cortijo Los Almendros (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.8972, -2.4301, 'puebla-de-don-fadrique'),
  ('finca_ganadera', 'Cortijo Los Majuelos (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7712, -2.1679, 'maria'),
  ('finca_ganadera', 'Finca El Espartal (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.692, -2.3381, 'chirivel'),
  ('finca_ganadera', 'Cortijo El Royo (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.2496, -2.9389, 'valle-del-zalabi'),
  ('finca_ganadera', 'Cortijo El Royo (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7047, -2.8277, 'cortes-de-baza'),
  ('finca_ganadera', 'Cortijo El Moral (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 38.0205, -1.7127, 'bullas'),
  ('finca_ganadera', 'Finca La Atalaya (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6913, -2.1002, 'velez-blanco'),
  ('finca_ganadera', 'Finca El Cerrillo (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.1588, -3.0395, 'ferreira'),
  ('finca_ganadera', 'Finca El Saliente (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.8516, -2.4315, 'huescar'),
  ('finca_ganadera', 'Cortijo Los Olivos (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6347, -2.2138, 'chirivel'),
  ('finca_ganadera', 'Finca La Cañada Real (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.2386, -3.0792, 'albunan'),
  ('finca_ganadera', 'Cortijo La Solana (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7033, -2.3098, 'chirivel'),
  ('finca_ganadera', 'Finca La Rambla (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.543, -2.0065, 'taberno'),
  ('finca_ganadera', 'Finca La Fuente (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.7496, -2.5744, 'galera'),
  ('finca_ganadera', 'Finca El Saliente (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.3301, -3.2305, 'cortes-y-graena'),
  ('finca_ganadera', 'Cortijo El Royo (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6912, -2.0442, 'velez-blanco'),
  ('finca_ganadera', 'Cortijo La Solana (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6456, -2.0455, 'velez-rubio'),
  ('finca_ganadera', 'Finca Las Lomas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6685, -2.0729, 'velez-rubio'),
  ('finca_ganadera', 'Cortijo Los Cerezos (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.307, -3.1192, 'guadix'),
  ('finca_ganadera', 'Cortijo Los Olivos (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 38.0661, -1.7673, 'cehegin'),
  ('finca_ganadera', 'Cortijo Las Viñas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.2959, -3.2035, 'marchal'),
  ('finca_ganadera', 'Finca El Collado (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.2708, -2.3644, 'laroya'),
  ('finca_ganadera', 'Cortijo del Llano (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.4642, -2.3168, 'oria'),
  ('finca_ganadera', 'Finca Los Tomillares (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.464, -2.2608, 'oria'),
  ('finca_ganadera', 'Finca El Espartal (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6684, -2.0309, 'velez-rubio'),
  ('finca_ganadera', 'Finca Las Encinas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5782, -2.3694, 'chirivel'),
  ('finca_ganadera', 'Finca La Atalaya (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5778, -2.2295, 'chirivel'),
  ('finca_ganadera', 'Cortijo La Solana (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.397, -2.7387, 'caniles'),
  ('finca_ganadera', 'Finca Las Pozas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.4425, -2.7093, 'caniles'),
  ('finca_ganadera', 'Finca Las Pozas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5667, -2.3138, 'chirivel'),
  ('finca_ganadera', 'Finca La Atalaya (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5112, -2.8473, 'zujar'),
  ('finca_ganadera', 'Cortijo El Royo (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5339, -2.8187, 'zujar'),
  ('finca_ganadera', 'Finca El Collado (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.534, -2.8467, 'zujar'),
  ('finca_ganadera', 'Cortijo Las Viñas (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.6912, -2.0722, 'velez-blanco'),
  ('finca_ganadera', 'Finca Los Tomillares (ejemplo)', 'Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.', 37.5224, -2.763, 'baza'),
  ('empresa', 'Empresa asociada en Galera (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.7496, -2.5884, 'galera'),
  ('empresa', 'Empresa asociada en Lúcar (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.3849, -2.4731, 'lucar'),
  ('empresa', 'Empresa asociada en Cortes de Baza (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.6589, -2.717, 'cortes-de-baza'),
  ('empresa', 'Empresa asociada en Moratalla (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 38.1917, -1.8617, 'moratalla'),
  ('empresa', 'Empresa asociada en María (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.6915, -2.1702, 'maria'),
  ('empresa', 'Empresa asociada en Bullas (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.9863, -1.7277, 'bullas'),
  ('empresa', 'Empresa asociada en Benamaurel (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.5904, -2.677, 'benamaurel'),
  ('empresa', 'Empresa asociada en Bullas (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 38.009, -1.699, 'bullas'),
  ('empresa', 'Empresa asociada en Oria (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.5324, -2.2728, 'oria'),
  ('empresa', 'Empresa asociada en Benalúa (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.3413, -3.1602, 'benalua'),
  ('empresa', 'Empresa asociada en Albuñán (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.2046, -3.1362, 'albunan'),
  ('empresa', 'Empresa asociada en Taberno (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.5433, -2.1045, 'taberno'),
  ('empresa', 'Empresa asociada en Cortes de Baza (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.7162, -2.8553, 'cortes-de-baza'),
  ('empresa', 'Empresa asociada en Vélez-Rubio (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.5775, -2.1175, 'velez-rubio'),
  ('empresa', 'Empresa asociada en Darro (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.3643, -3.2435, 'darro'),
  ('empresa', 'Empresa asociada en Huéscar (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.8064, -2.5448, 'huescar'),
  ('empresa', 'Empresa asociada en Bullas (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 38.0318, -1.6983, 'bullas'),
  ('empresa', 'Empresa asociada en Vélez-Rubio (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.6229, -2.0742, 'velez-rubio'),
  ('empresa', 'Empresa asociada en Vélez-Blanco (ejemplo)', 'Empresa socia que trabaja con productos del territorio.', 37.6799, -2.1005, 'velez-blanco');
  end if;
end $$;

-- Noticias de ejemplo con lugar en el mapa (sin mandar avisos a nadie)
do $$ begin
  update announcements set map_kind = 'evento', lat = 37.70, lng = -2.115
    where title = 'Ejemplo: jornada de poda de almendros en Vélez-Blanco' and map_kind is null;
  if not exists (select 1 from announcements where title = 'Ejemplo: plantamos 2.000 encinas y coscojas en la Sierra de Baza') then
    alter table announcements disable trigger notify_announcement;
    insert into announcements (title, body, kind, featured, map_kind, lat, lng, created_at) values
      ('Ejemplo: plantamos 2.000 encinas y coscojas en la Sierra de Baza',
       'Aviso de prueba. Voluntariado, colegios y fincas socias plantaron especies autóctonas en una ladera quemada. Gracias a todas las personas que vinieron.',
       'aviso', false, 'plantacion', 37.40, -2.83, now() - interval '9 days'),
      ('Ejemplo: nuevos setos vivos en fincas de Huéscar',
       'Aviso de prueba. Cuatro fincas socias han plantado 3 km de setos con romero, lavanda, retama y almendro.',
       'aviso', false, 'plantacion', 37.84, -2.50, now() - interval '14 days');
    alter table announcements enable trigger notify_announcement;
  end if;
end $$;

delete from activity_log where actor_id is null and table_name in ('map_points', 'map_goals');