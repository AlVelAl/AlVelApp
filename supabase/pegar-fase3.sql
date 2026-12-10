-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene la Fase 3 (0007: solicitudes, convocatorias, proyectos y Empresas 4R) y sus datos de ejemplo, más los avisos por correo (0006) por si faltaban. Para el proyecto que ya tiene la 0005.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

-- Avisos por correo: quien lo pida recibe también por correo los avisos de la
-- campanita (anuncios nuevos que le interesan, avisos de AlVelAl y su alta de socio).
-- Por defecto está apagado. Se puede ejecutar más de una vez.

alter table user_settings add column if not exists email_avisos boolean not null default false;
alter table notifications add column if not exists emailed_at timestamptz;

-- settings_for devuelve valores por defecto para quien aún no ha guardado ajustes.
-- Se rehace por nombre de columna, para que valga aunque la tabla gane columnas.
create or replace function public.settings_for(uid uuid) returns user_settings
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s from user_settings s where s.profile_id = uid),
    jsonb_populate_record(null::user_settings, jsonb_build_object(
      'profile_id', uid, 'listings_mode', 'ninguno', 'listing_categories', '{}'::text[],
      'listing_subcategories', '{}'::text[], 'listing_types', '{busco,ofrezco}'::text[],
      'notify_alvelal', true, 'notify_expiry', true, 'notify_contact', true, 'notify_member', true,
      'email_expiry', true, 'email_avisos', false, 'updated_at', now()))
  )
$$;
revoke all on function public.settings_for(uuid) from public, anon, authenticated;

-- La app (con la clave de servicio) recoge los avisos pendientes de enviar por correo
-- y los marca como enviados en el mismo paso, para no mandar nunca uno dos veces.
create or replace function public.claim_email_notifications(max_rows int default 90)
returns table (id bigint, kind text, title text, body text, data jsonb, url text, email text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with pending as (
    select n.id
    from notifications n
    join user_settings s on s.profile_id = n.profile_id and s.email_avisos
    join profiles p on p.id = n.profile_id and p.blocked_at is null
    where n.emailed_at is null
      and n.kind in ('anuncio', 'alvelal', 'socio')
      and n.created_at > now() - interval '2 days'
    order by n.created_at
    limit max_rows
    for update of n skip locked
  ), marked as (
    update notifications n set emailed_at = now()
    from pending where n.id = pending.id
    returning n.id, n.kind, n.title, n.body, n.data, n.url, n.profile_id
  )
  select m.id, m.kind, m.title, m.body, m.data, m.url, pp.email
  from marked m join profiles_private pp on pp.id = m.profile_id
  where pp.email is not null;
end $$;
revoke all on function public.claim_email_notifications(int) from public, anon, authenticated;


-- =====================================================================
-- Alvelapp · Fase 3 · AlVelAl y Empresas 4R
-- 1. Pedir servicios desde la app (solicitudes) y banco de maquinaria.
-- 2. Convocatorias con fecha de cierre y «Avísame».
-- 3. Proyectos de AlVelAl por retornos.
-- 4. Directorio de Empresas 4R (con puente al tablón).
-- Necesita la 0006 (avisos por correo). Se puede ejecutar más de una vez.
-- =====================================================================

-- ---------- Avisos: tipos nuevos en la campanita ----------
alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('anuncio', 'alvelal', 'caducidad', 'contacto', 'socio', 'solicitud', 'convocatoria', 'empresa'));

-- «Avísame cuando se abra una convocatoria nueva» (aunque no quiera el resto de avisos de AlVelAl).
alter table user_settings add column if not exists notify_calls boolean not null default false;

create or replace function public.settings_for(uid uuid) returns user_settings
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s from user_settings s where s.profile_id = uid),
    jsonb_populate_record(null::user_settings, jsonb_build_object(
      'profile_id', uid, 'listings_mode', 'ninguno', 'listing_categories', '{}'::text[],
      'listing_subcategories', '{}'::text[], 'listing_types', '{busco,ofrezco}'::text[],
      'notify_alvelal', true, 'notify_expiry', true, 'notify_contact', true, 'notify_member', true,
      'email_expiry', true, 'email_avisos', false, 'notify_calls', false, 'updated_at', now()))
  )
$$;
revoke all on function public.settings_for(uuid) from public, anon, authenticated;

-- =====================================================================
-- 1. Convocatorias: fecha de cierre, a quién va dirigida y «Avísame»
-- =====================================================================
alter table announcements add column if not exists closes_at date;
alter table announcements add column if not exists audience text;
alter table announcements drop constraint if exists announcements_audience_check;
alter table announcements add constraint announcements_audience_check check (char_length(audience) <= 160);

-- Aviso de AlVelAl: llega a quien no los haya desactivado. Si es una convocatoria,
-- también a quien pidió «Avísame de las convocatorias nuevas».
create or replace function public.notify_announcement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (profile_id, kind, title, body, url)
  select p.id, 'alvelal', new.title, new.body, new.url
  from profiles p
  where (settings_for(p.id)).notify_alvelal
     or (new.kind = 'convocatoria' and coalesce((settings_for(p.id)).notify_calls, false));
  return new;
end $$;

-- Convocatorias que cada persona sigue («Avísame antes de que cierre»).
create table if not exists call_reminders (
  profile_id uuid not null references profiles(id) on delete cascade,
  announcement_id bigint not null references announcements(id) on delete cascade,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (profile_id, announcement_id)
);
alter table call_reminders enable row level security;
drop policy if exists "mis recordatorios" on call_reminders;
create policy "mis recordatorios" on call_reminders for select to authenticated using (profile_id = auth.uid());
drop policy if exists "apuntarme a recordatorio" on call_reminders;
create policy "apuntarme a recordatorio" on call_reminders for insert to authenticated
  with check (profile_id = auth.uid() and notified_at is null);
drop policy if exists "quitar recordatorio" on call_reminders;
create policy "quitar recordatorio" on call_reminders for delete to authenticated using (profile_id = auth.uid());

-- La tarea diaria avisa unos días antes del cierre (una sola vez por persona y convocatoria).
create or replace function public.notify_call_reminders(days int default 5) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with due as (
    update call_reminders r set notified_at = now()
    from announcements a
    where a.id = r.announcement_id
      and r.notified_at is null
      and a.closes_at is not null
      and a.closes_at >= current_date
      and a.closes_at <= current_date + days
    returning r.profile_id, a.id, a.title, a.closes_at
  ), ins as (
    insert into notifications (profile_id, kind, data, url)
    select d.profile_id, 'convocatoria', jsonb_build_object('title', d.title, 'closes_at', d.closes_at), '/noticias/' || d.id
    from due d join profiles p on p.id = d.profile_id and p.blocked_at is null
    returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;
revoke all on function public.notify_call_reminders(int) from public, anon, authenticated;

-- =====================================================================
-- 2. Banco de maquinaria y solicitudes de servicios
-- =====================================================================
create table if not exists machines (
  id bigserial primary key,
  name text not null check (char_length(name) between 2 and 80),
  description text check (char_length(description) <= 500),
  municipality_id text references municipalities(id) on delete set null,
  available boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table machines enable row level security;
drop policy if exists "leer maquinaria" on machines;
create policy "leer maquinaria" on machines for select using (true);
drop policy if exists "equipo maquinaria" on machines;
create policy "equipo maquinaria" on machines for all to authenticated using (is_staff()) with check (is_staff());

create table if not exists service_requests (
  id bigserial primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  service text not null check (service in ('asesoramiento', 'maquinaria', 'certificacion', 'ciar')),
  machine_id bigint references machines(id) on delete set null,
  message text not null check (char_length(message) between 10 and 1000),
  dates_text text check (char_length(dates_text) <= 80),
  place text check (char_length(place) <= 80),
  municipality_id text references municipalities(id) on delete set null,
  phone text check (phone ~ '^[0-9 +]{9,15}$'),
  status text not null default 'nueva' check (status in ('nueva', 'en_marcha', 'resuelta')),
  reply text check (char_length(reply) <= 600),
  replied_by uuid references profiles(id) on delete set null,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_requests_inbox_idx on service_requests (status, created_at desc);
create index if not exists service_requests_mine_idx on service_requests (profile_id, created_at desc);

alter table service_requests enable row level security;
drop policy if exists "ver solicitudes" on service_requests;
create policy "ver solicitudes" on service_requests for select to authenticated
  using (profile_id = auth.uid() or is_staff());
drop policy if exists "pedir servicio" on service_requests;
create policy "pedir servicio" on service_requests for insert to authenticated
  with check (profile_id = auth.uid() and status = 'nueva' and reply is null and replied_by is null and not is_blocked());
drop policy if exists "equipo gestiona solicitudes" on service_requests;
create policy "equipo gestiona solicitudes" on service_requests for update to authenticated
  using (is_staff()) with check (is_staff());
drop policy if exists "borrar solicitud" on service_requests;
create policy "borrar solicitud" on service_requests for delete to authenticated
  using ((profile_id = auth.uid() and status = 'nueva') or is_staff());

-- Como mucho 5 solicitudes al día por persona (para evitar abusos).
create or replace function public.limit_daily_requests() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() and (
    select count(*) from service_requests
    where profile_id = new.profile_id and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Has llegado al límite de solicitudes por hoy';
  end if;
  return new;
end $$;
drop trigger if exists limit_daily_requests on service_requests;
create trigger limit_daily_requests before insert on service_requests
  for each row execute function public.limit_daily_requests();

-- El equipo solo cambia el estado y la respuesta; lo que escribió la persona no se toca.
create or replace function public.protect_service_request() returns trigger
language plpgsql as $$
begin
  if new.profile_id is distinct from old.profile_id or new.service is distinct from old.service
     or new.message is distinct from old.message or new.dates_text is distinct from old.dates_text
     or new.place is distinct from old.place or new.phone is distinct from old.phone
     or new.machine_id is distinct from old.machine_id or new.municipality_id is distinct from old.municipality_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Solo se puede cambiar el estado y la respuesta de una solicitud';
  end if;
  new.updated_at := now();
  if new.reply is distinct from old.reply then
    new.replied_by := auth.uid();
    new.replied_at := now();
  end if;
  return new;
end $$;
drop trigger if exists protect_service_request on service_requests;
create trigger protect_service_request before update on service_requests
  for each row execute function public.protect_service_request();

-- Cuando el equipo cambia el estado o responde, le llega un aviso a la persona.
create or replace function public.notify_service_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status or new.reply is distinct from old.reply then
    insert into notifications (profile_id, kind, data, url)
    values (new.profile_id, 'solicitud',
      jsonb_build_object('service', new.service, 'status', new.status, 'reply', new.reply),
      '/mi-espacio#solicitudes');
  end if;
  return new;
end $$;
drop trigger if exists notify_service_request on service_requests;
create trigger notify_service_request after update on service_requests
  for each row execute function public.notify_service_request();

-- =====================================================================
-- 3. Proyectos de AlVelAl
-- =====================================================================
create table if not exists projects (
  id bigserial primary key,
  title text not null check (char_length(title) between 3 and 120),
  summary text not null check (char_length(summary) between 10 and 300),
  body text check (char_length(body) <= 4000),
  retornos text[] not null default '{}' check (retornos <@ array['inspiracion', 'social', 'natural', 'economico']::text[]),
  municipality_id text references municipalities(id) on delete set null,
  place text check (char_length(place) <= 120),
  -- Ubicación para el mapa (Fase 4). Opcional.
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  url text check (url ~ '^https?://'),
  published boolean not null default true,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_recent_idx on projects (created_at desc);
alter table projects enable row level security;
drop policy if exists "leer proyectos" on projects;
create policy "leer proyectos" on projects for select using (published or is_staff());
drop policy if exists "equipo proyectos" on projects;
create policy "equipo proyectos" on projects for all to authenticated using (is_staff()) with check (is_staff());

-- =====================================================================
-- 4. Empresas 4R
-- =====================================================================
create table if not exists companies (
  id bigserial primary key,
  name text not null check (char_length(name) between 2 and 90),
  summary text not null check (char_length(summary) between 10 and 300),
  description text check (char_length(description) <= 3000),
  products text check (char_length(products) <= 300),
  product_types text[] not null default '{}' check (product_types <@ array[
    'aceite', 'almendra', 'vino', 'cereales', 'huerta', 'ganaderia', 'miel', 'aromaticas',
    'elaborados', 'turismo', 'servicios', 'otros']::text[]),
  municipality_id text references municipalities(id) on delete set null,
  certifications text[] not null default '{}' check (certifications <@ array[
    'eco_regenerativa', 'ecologico', 'empresa_4r', 'socio']::text[]),
  web_url text check (web_url ~ '^https?://'),
  shop_url text check (shop_url ~ '^https?://'),
  email text check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  phone text check (phone ~ '^[0-9 +]{9,15}$'),
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  -- Su cuenta en la app: une la ficha con sus anuncios del tablón.
  profile_id uuid references profiles(id) on delete set null,
  status text not null default 'pendiente' check (status in ('pendiente', 'publicada', 'rechazada')),
  review_note text check (char_length(review_note) <= 300),
  requested_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists companies_profile_idx on companies (profile_id) where profile_id is not null;
create index if not exists companies_status_idx on companies (status, name);
alter table companies enable row level security;
drop policy if exists "leer empresas" on companies;
create policy "leer empresas" on companies for select
  using (status = 'publicada' or requested_by = auth.uid() or is_staff());
-- Una empresa puede pedir aparecer: entra como pendiente, a su nombre, y la revisa el equipo.
drop policy if exists "pedir ficha de empresa" on companies;
create policy "pedir ficha de empresa" on companies for insert to authenticated
  with check (is_staff() or (requested_by = auth.uid() and profile_id = auth.uid() and status = 'pendiente'
    and review_note is null and not is_blocked()));
drop policy if exists "equipo edita empresas" on companies;
create policy "equipo edita empresas" on companies for update to authenticated using (is_staff()) with check (is_staff());
drop policy if exists "borrar empresa" on companies;
create policy "borrar empresa" on companies for delete to authenticated
  using (is_staff() or (requested_by = auth.uid() and status in ('pendiente', 'rechazada')));

-- Quien pide la ficha no puede ponerse sellos ni marcar nada él mismo: eso lo decide el equipo.
create or replace function public.guard_company() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    new.certifications := '{}';
    new.status := 'pendiente';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_company on companies;
create trigger guard_company before insert or update on companies
  for each row execute function public.guard_company();

-- Cuando el equipo publica o rechaza una petición, le llega un aviso a quien la pidió.
create or replace function public.notify_company_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.requested_by is not null and new.status is distinct from old.status and new.status in ('publicada', 'rechazada') then
    insert into notifications (profile_id, kind, data, url)
    values (new.requested_by, 'empresa',
      jsonb_build_object('name', new.name, 'status', new.status, 'note', new.review_note),
      case when new.status = 'publicada' then '/productos/' || new.id else '/mi-espacio' end);
  end if;
  return new;
end $$;
drop trigger if exists notify_company_review on companies;
create trigger notify_company_review after update on companies
  for each row execute function public.notify_company_review();

-- =====================================================================
-- Fotos de proyectos y empresas (las sube el equipo desde el panel)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('alvelal-fotos', 'alvelal-fotos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
drop policy if exists "equipo sube fotos alvelal" on storage.objects;
create policy "equipo sube fotos alvelal" on storage.objects for insert to authenticated
  with check (bucket_id = 'alvelal-fotos' and is_staff());
drop policy if exists "equipo borra fotos alvelal" on storage.objects;
create policy "equipo borra fotos alvelal" on storage.objects for delete to authenticated
  using (bucket_id = 'alvelal-fotos' and is_staff());

-- =====================================================================
-- Registro de actividad del equipo y avisos por correo
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['machines', 'projects', 'companies'] loop
    execute format('drop trigger if exists log_%1$s on %1$s', t);
    execute format('create trigger log_%1$s after insert or update or delete on %1$s
      for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- Las solicitudes solo se registran cuando el equipo las cambia.
drop trigger if exists log_service_requests on service_requests;
create trigger log_service_requests after update on service_requests
  for each row execute function public.log_activity();

-- Los avisos nuevos (solicitudes, convocatorias, empresas) también salen por correo a quien lo pidió.
create or replace function public.claim_email_notifications(max_rows int default 90)
returns table (id bigint, kind text, title text, body text, data jsonb, url text, email text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with pending as (
    select n.id
    from notifications n
    join user_settings s on s.profile_id = n.profile_id and s.email_avisos
    join profiles p on p.id = n.profile_id and p.blocked_at is null
    where n.emailed_at is null
      and n.kind in ('anuncio', 'alvelal', 'socio', 'solicitud', 'convocatoria', 'empresa')
      and n.created_at > now() - interval '2 days'
    order by n.created_at
    limit max_rows
    for update of n skip locked
  ), marked as (
    update notifications n set emailed_at = now()
    from pending where n.id = pending.id
    returning n.id, n.kind, n.title, n.body, n.data, n.url, n.profile_id
  )
  select m.id, m.kind, m.title, m.body, m.data, m.url, pp.email
  from marked m join profiles_private pp on pp.id = m.profile_id
  where pp.email is not null;
end $$;
revoke all on function public.claim_email_notifications(int) from public, anon, authenticated;

-- ---------- Permisos de acceso de la app ----------
grant select on machines, projects, companies to anon;
grant select, insert, update, delete on machines, projects, companies, service_requests, call_reminders to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;


-- Datos de ejemplo de la Fase 3 (FICTICIOS: empiezan por «Ejemplo»). Solo si las tablas están vacías.
do $$
begin
  if not exists (select 1 from machines) then
    insert into machines (name, description, municipality_id, available, position) values ('Ejemplo: sembradora de siembra directa', 'Para sembrar cubiertas y cereal sin labrar. 3 m de ancho. Necesita tractor de 90 CV o más.', (select id from municipalities where id = 'velez-rubio'), true, 0);
    insert into machines (name, description, municipality_id, available, position) values ('Ejemplo: desbrozadora de martillos', 'Para segar cubiertas vegetales entre calles de almendro y olivo.', (select id from municipalities where id = 'baza'), true, 1);
    insert into machines (name, description, municipality_id, available, position) values ('Ejemplo: biotrituradora de restos de poda', 'Tritura los restos de poda para dejarlos como acolchado en la finca.', (select id from municipalities where id = 'chirivel'), false, 2);
    insert into machines (name, description, municipality_id, available, position) values ('Ejemplo: keyline (subsolador Yeomans)', 'Para descompactar y ayudar a que el agua de lluvia se infiltre siguiendo las curvas del terreno.', (select id from municipalities where id = 'huescar'), true, 3);
  end if;
  if not exists (select 1 from projects) then
    insert into projects (title, summary, body, retornos, municipality_id, place, lat, lng, url, published, created_at) values ('Ejemplo: setos vivos en fincas de almendro', 'Plantación de setos de especies autóctonas en los lindes de fincas de almendro para dar refugio a polinizadores y frenar la erosión.', 'Proyecto ficticio de ejemplo. Varias fincas socias plantan setos con encina, coscoja, retama, romero y lavanda. Los setos sirven de refugio a abejas e insectos útiles, cortan el viento y sujetan el suelo.

El equipo técnico acompaña el diseño, la elección de plantas y el seguimiento durante los primeros años.', array['natural','inspiracion']::text[], (select id from municipalities where id = 'velez-blanco'), 'Fincas de Vélez-Blanco y María', 37.69, -2.09, null, true, now() - interval '20 days');
    insert into projects (title, summary, body, retornos, municipality_id, place, lat, lng, url, published, created_at) values ('Ejemplo: escuela de pastores del territorio', 'Formación para nuevos pastores y pastoras que quieren vivir del pastoreo regenerativo en el altiplano.', 'Proyecto ficticio de ejemplo. Cursos prácticos con pastores veteranos, acuerdos con fincas para el pastoreo en cubiertas y apoyo para poner en marcha el propio rebaño.', array['social','economico']::text[], (select id from municipalities where id = 'puebla-de-don-fadrique'), 'Sierra de la Sagra', 37.96, -2.44, null, true, now() - interval '45 days');
    insert into projects (title, summary, body, retornos, municipality_id, place, lat, lng, url, published, created_at) values ('Ejemplo: recuperación de aljibes y balsas', 'Restauración de aljibes antiguos para guardar el agua de lluvia en fincas de secano.', 'Proyecto ficticio de ejemplo. Se limpian y reparan aljibes tradicionales y se crean pequeñas charcas que también sirven a anfibios y aves.', array['natural','social']::text[], (select id from municipalities where id = 'cullar'), 'Cúllar', 37.58, -2.57, null, true, now() - interval '70 days');
    insert into projects (title, summary, body, retornos, municipality_id, place, lat, lng, url, published, created_at) values ('Ejemplo: marca de almendra regenerativa', 'Venta conjunta de almendra de fincas regenerativas con una historia y un precio justo para quien la cultiva.', 'Proyecto ficticio de ejemplo. Las fincas certificadas venden su almendra juntas, con una etiqueta que cuenta cómo se cultiva y de dónde viene.', array['economico','inspiracion']::text[], (select id from municipalities where id = 'chirivel'), 'CIAR, Chirivel', 37.6, -2.27, null, true, now() - interval '100 days');
    insert into projects (title, summary, body, retornos, municipality_id, place, lat, lng, url, published, created_at) values ('Ejemplo: aulas en el campo para colegios', 'Visitas de colegios a fincas regenerativas para aprender cómo se cuida el suelo y el agua.', 'Proyecto ficticio de ejemplo. Alumnos de primaria y secundaria de las cinco comarcas visitan fincas, hacen un pequeño experimento con el suelo y plantan un árbol.', array['inspiracion','social']::text[], (select id from municipalities where id = 'caravaca-de-la-cruz'), 'Noroeste de Murcia', 38.1, -1.86, null, true, now() - interval '130 days');
  end if;
  if not exists (select 1 from companies) then
    insert into companies (name, summary, description, products, product_types, municipality_id, certifications, web_url, shop_url, email, phone, profile_id, status) values ('Finca El Chaparral', 'Ejemplo: almendra de secano cultivada con cubierta vegetal y pastoreo de ovejas.', 'Ficha ficticia de ejemplo. Finca familiar de almendro de secano que lleva años con cubiertas vegetales, setos y pastoreo. Vende almendra en cáscara y grano.', 'Almendra Guara y Marcona, en cáscara y en grano', array['almendra']::text[], (select id from municipalities where id = 'velez-blanco'), array['empresa_4r','socio']::text[], null, null, null, null, (select id from profiles where id = '988ca351-8bf7-5dc5-aaee-34e0ed80d0e9'), 'publicada');
    insert into companies (name, summary, description, products, product_types, municipality_id, certifications, web_url, shop_url, email, phone, profile_id, status) values ('Almazara Sierra de María', 'Ejemplo: aceite de oliva virgen extra de olivos centenarios, con sello ecorregenerativo.', 'Ficha ficticia de ejemplo. Almazara pequeña que muele aceituna de olivares regenerativos de la comarca.', 'Aceite de oliva virgen extra, garrafas y botellas', array['aceite']::text[], (select id from municipalities where id = 'maria'), array['eco_regenerativa','ecologico','socio']::text[], null, null, null, null, (select id from profiles where id = 'ab83ec03-b26a-57e8-a19d-215d6d78ab65'), 'publicada');
    insert into companies (name, summary, description, products, product_types, municipality_id, certifications, web_url, shop_url, email, phone, profile_id, status) values ('Coop. Altiplano Vivo', 'Ejemplo: cooperativa de cereal y harinas de trigos antiguos del altiplano.', 'Ficha ficticia de ejemplo. Cooperativa que reúne a agricultores del altiplano. Muele trigo de variedades locales en molino de piedra y organiza formación.', 'Harina de trigo antiguo, cereal en grano, cursos', array['cereales','elaborados','servicios']::text[], (select id from municipalities where id = 'huescar'), array['eco_regenerativa','empresa_4r','ecologico','socio']::text[], null, null, null, null, (select id from profiles where id = '4d0d0bf3-7e5b-590c-a4dc-20ace8904d34'), 'publicada');
    insert into companies (name, summary, description, products, product_types, municipality_id, certifications, web_url, shop_url, email, phone, profile_id, status) values ('Bodega Noroeste', 'Ejemplo: vino monastrell de viñas viejas en vaso, de secano.', 'Ficha ficticia de ejemplo. Pequeña bodega que trabaja viñas viejas con cubiertas y sin herbicidas.', 'Vino tinto monastrell, cajas de 6 botellas', array['vino']::text[], (select id from municipalities where id = 'bullas'), array['empresa_4r','ecologico','socio']::text[], null, null, null, null, (select id from profiles where id = '779041cf-5fea-5d6b-a5ff-270fcb9c581a'), 'publicada');
    insert into companies (name, summary, description, products, product_types, municipality_id, certifications, web_url, shop_url, email, phone, profile_id, status) values ('Ejemplo: Mieles de la Sagra', 'Ejemplo: miel cruda de romero y tomillo de colmenas trashumantes.', 'Ficha ficticia de ejemplo. Apicultores que mueven sus colmenas por las sierras del territorio siguiendo la floración.', 'Miel de romero, tomillo y milflores', array['miel']::text[], (select id from municipalities where id = 'huescar'), array['ecologico']::text[], null, null, null, null, null, 'publicada');
  end if;
  -- Convocatorias de ejemplo con fecha de cierre (sin mandar avisos a nadie).
  update announcements set closes_at = current_date + 45, audience = 'Fincas del territorio AlVelAl' where title = 'Ejemplo: abierta la convocatoria de ayudas para setos y biodiversidad' and closes_at is null;
  if not exists (select 1 from announcements where title = 'Ejemplo: Fondo Semilla para pequeños proyectos regenerativos') then
    alter table announcements disable trigger notify_announcement;
    insert into announcements (title, body, url, kind, featured, closes_at, audience) values ('Ejemplo: Fondo Semilla para pequeños proyectos regenerativos', 'Convocatoria de prueba. Ayudas de hasta 3.000 € para poner en marcha pequeños proyectos en fincas y pueblos: setos, compost, charcas, formación…', '/servicios/convocatorias', 'convocatoria', true, current_date + 4, 'Socios y socias de AlVelAl con finca en el territorio');
    alter table announcements enable trigger notify_announcement;
  end if;
end $$;
-- Los datos de ejemplo no cuentan como actividad del equipo.
delete from activity_log where actor_id is null and table_name in ('machines', 'projects', 'companies');