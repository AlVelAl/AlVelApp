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
