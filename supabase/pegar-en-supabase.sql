-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene todo: estructura (0001 a 0010) y datos de ejemplo. Para un proyecto de Supabase nuevo.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

-- =====================================================================
-- Alvelapp · Fase 1 · Estructura base de la base de datos
-- Tablas, permisos (Row Level Security) y registro de actividad.
-- Los permisos se aplican AQUÍ, en la base de datos, no solo en la app.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tipos ----------
do $$ begin
  create type profile_kind as enum ('persona', 'entidad');
  create type member_status as enum ('no_socio', 'pendiente', 'verificado');
  create type app_role as enum ('usuario', 'equipo', 'admin');
  create type listing_type as enum ('busco', 'ofrezco');
  create type listing_status as enum ('activo', 'oculto');
  create type badge as enum ('socio', 'empresa_4r', 'eco_regenerativa');
exception when duplicate_object then null; end $$;

-- ---------- Catálogos ----------
create table if not exists municipalities (
  id text primary key,
  name text not null,
  comarca text not null,
  province text not null
);

create table if not exists categories (
  id text primary key,
  slug text not null unique,
  name_es text not null,
  name_en text not null,
  position int not null default 0
);

create table if not exists subcategories (
  id text primary key default gen_random_uuid()::text,
  category_id text not null references categories(id) on delete cascade,
  slug text not null unique,
  name_es text not null,
  name_en text not null,
  position int not null default 0,
  active boolean not null default true
);

-- ---------- Perfiles ----------
-- Tres cosas separadas: tipo de perfil (kind), estado de socio y rol.
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  public_name text not null check (char_length(public_name) between 2 and 60),
  kind profile_kind not null default 'persona',
  municipality_id text references municipalities(id),
  description text check (char_length(description) <= 400),
  member_status member_status not null default 'no_socio',
  role app_role not null default 'usuario',
  show_avatar boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Datos privados: solo los ve la propia persona y el equipo.
create table if not exists profiles_private (
  id uuid primary key references profiles(id) on delete cascade,
  email text,
  age_confirmed boolean not null default false,
  privacy_accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists profile_badges (
  profile_id uuid not null references profiles(id) on delete cascade,
  badge badge not null,
  granted_by uuid references profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (profile_id, badge)
);

-- ---------- Tablón ----------
create table if not exists listings (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  type listing_type not null,
  category_id text not null references categories(id),
  subcategory_id text references subcategories(id) on delete set null,
  title text not null check (char_length(title) between 4 and 90),
  description text not null check (char_length(description) between 10 and 2000),
  municipality_id text not null references municipalities(id),
  price_text text check (char_length(price_text) <= 40),
  quantity_text text check (char_length(quantity_text) <= 40),
  practices text[] not null default '{}',
  photos text[] not null default '{}' check (cardinality(photos) <= 3),
  whatsapp text check (whatsapp ~ '^[0-9 ]{9,12}$'),
  status listing_status not null default 'activo',
  expires_at timestamptz not null default now() + interval '60 days'
    check (expires_at <= now() + interval '91 days'),
  created_at timestamptz not null default now()
);
create index if not exists listings_feed_idx on listings (status, expires_at, created_at desc);
create index if not exists listings_author_idx on listings (author_id);

-- ---------- Configuración (una sola fila) ----------
create table if not exists app_settings (
  id int primary key default 1 check (id = 1),
  join_url text,
  donate_url text,
  member_portal_url text,
  home_text_es text,
  home_text_en text,
  updated_at timestamptz not null default now()
);

-- ---------- Registro de actividad ----------
create table if not exists activity_log (
  id bigserial primary key,
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  row_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_created_idx on activity_log (created_at desc);

-- =====================================================================
-- Funciones de ayuda para los permisos
-- =====================================================================
create or replace function public.my_role() returns app_role
language sql stable security definer set search_path = public as $$
  select coalesce((select role from profiles where id = auth.uid()), 'usuario'::app_role)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and my_role() in ('equipo', 'admin')
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and my_role() = 'admin'
$$;

-- Crear el perfil automáticamente al registrarse.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  muni text := meta->>'municipality_id';
begin
  if muni is not null and not exists (select 1 from municipalities where id = muni) then
    muni := null;
  end if;
  insert into profiles (id, public_name, kind, municipality_id)
  values (
    new.id,
    coalesce(nullif(trim(meta->>'public_name'), ''), split_part(new.email, '@', 1)),
    case when meta->>'kind' = 'entidad' then 'entidad'::profile_kind else 'persona'::profile_kind end,
    muni
  );
  insert into profiles_private (id, email, age_confirmed, privacy_accepted_at)
  values (
    new.id,
    new.email,
    coalesce((meta->>'age_confirmed')::boolean, false),
    case when (meta->>'privacy_accepted')::boolean then now() end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nadie puede subirse de rol ni marcarse como socio a sí mismo.
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() vacío = editor SQL de Supabase o clave de servicio: se permite.
  if auth.uid() is not null and new.role is distinct from old.role and not is_admin() then
    raise exception 'Solo un admin puede cambiar roles';
  end if;
  if auth.uid() is not null and new.member_status is distinct from old.member_status and not is_staff() then
    raise exception 'Solo el equipo puede cambiar el estado de socio';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists protect_profile_fields on profiles;
create trigger protect_profile_fields
  before update on profiles
  for each row execute function public.protect_profile_fields();

-- Límite de publicaciones por día (anti-spam). Valor inicial: 5.
create or replace function public.limit_daily_listings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() and (
    select count(*) from listings
    where author_id = new.author_id and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Has llegado al límite de anuncios por hoy';
  end if;
  return new;
end $$;

drop trigger if exists limit_daily_listings on listings;
create trigger limit_daily_listings
  before insert on listings
  for each row execute function public.limit_daily_listings();

-- Registro de actividad automático: quién cambió qué y cuándo.
create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rid text;
  diff jsonb;
begin
  if tg_op = 'DELETE' then
    rid := (to_jsonb(old)->>'id');
    diff := to_jsonb(old);
  elsif tg_op = 'INSERT' then
    rid := (to_jsonb(new)->>'id');
    diff := to_jsonb(new);
  else
    rid := (to_jsonb(new)->>'id');
    select jsonb_object_agg(n.key, n.value) into diff
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and n.key not in ('updated_at');
  end if;
  insert into activity_log (actor_id, action, table_name, row_id, details)
  values (auth.uid(), lower(tg_op), tg_table_name, rid, diff);
  return coalesce(new, old);
end $$;

-- En perfiles solo se registran los cambios que hace el equipo (rol, socio).
create or replace function public.log_profile_staff_changes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role or new.member_status is distinct from old.member_status then
    insert into activity_log (actor_id, action, table_name, row_id, details)
    values (auth.uid(), 'update', 'profiles', new.id::text,
      jsonb_build_object('role', new.role, 'member_status', new.member_status, 'public_name', new.public_name));
  end if;
  return new;
end $$;

drop trigger if exists log_profiles on profiles;
create trigger log_profiles after update on profiles
  for each row execute function public.log_profile_staff_changes();

do $$
declare t text;
begin
  foreach t in array array['categories', 'subcategories', 'app_settings', 'municipalities'] loop
    execute format('drop trigger if exists log_%1$s on %1$s', t);
    execute format('create trigger log_%1$s after insert or update or delete on %1$s
      for each row execute function public.log_activity()', t);
  end loop;
end $$;

create or replace function public.log_badges() returns trigger
language plpgsql security definer set search_path = public as $$
declare r profile_badges;
begin
  r := coalesce(new, old);
  insert into activity_log (actor_id, action, table_name, row_id, details)
  values (auth.uid(), lower(tg_op), 'profile_badges', r.profile_id::text, jsonb_build_object('badge', r.badge));
  return r;
end $$;
drop trigger if exists log_profile_badges on profile_badges;
create trigger log_profile_badges after insert or delete on profile_badges
  for each row execute function public.log_badges();

-- Cuando el equipo oculta o borra el anuncio de otra persona, queda registrado.
create or replace function public.log_listing_moderation() returns trigger
language plpgsql security definer set search_path = public as $$
declare r listings;
begin
  r := coalesce(new, old);
  if auth.uid() is distinct from r.author_id then
    insert into activity_log (actor_id, action, table_name, row_id, details)
    values (auth.uid(), lower(tg_op), 'listings', r.id::text,
      jsonb_build_object('title', r.title, 'status', r.status));
  end if;
  return r;
end $$;
drop trigger if exists log_listings on listings;
create trigger log_listings after update or delete on listings
  for each row execute function public.log_listing_moderation();

-- RGPD: borrar mi cuenta (y en cascada mi perfil y mis anuncios).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth, storage as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from storage.objects where bucket_id = 'listing-photos' and owner = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table municipalities enable row level security;
alter table categories enable row level security;
alter table subcategories enable row level security;
alter table profiles enable row level security;
alter table profiles_private enable row level security;
alter table profile_badges enable row level security;
alter table listings enable row level security;
alter table app_settings enable row level security;
alter table activity_log enable row level security;

-- ---------- Permisos de acceso para la app ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on function public.my_role(), public.is_staff(), public.is_admin() to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated;

-- Catálogos: los lee cualquiera; los cambia el admin.
drop policy if exists "leer municipios" on municipalities;
create policy "leer municipios" on municipalities for select using (true);
drop policy if exists "admin municipios" on municipalities;
create policy "admin municipios" on municipalities for all using (is_admin()) with check (is_admin());

drop policy if exists "leer categorias" on categories;
create policy "leer categorias" on categories for select using (true);
drop policy if exists "admin categorias" on categories;
create policy "admin categorias" on categories for all using (is_admin()) with check (is_admin());

drop policy if exists "leer subcategorias" on subcategories;
create policy "leer subcategorias" on subcategories for select using (true);
drop policy if exists "admin subcategorias" on subcategories;
create policy "admin subcategorias" on subcategories for all using (is_admin()) with check (is_admin());

-- Perfiles públicos: los lee cualquiera; cada cual edita el suyo; el equipo, todos.
drop policy if exists "leer perfiles" on profiles;
create policy "leer perfiles" on profiles for select using (true);
drop policy if exists "editar mi perfil" on profiles;
create policy "editar mi perfil" on profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "equipo edita perfiles" on profiles;
create policy "equipo edita perfiles" on profiles for update using (is_staff()) with check (is_staff());

-- Datos privados: la propia persona y el equipo.
drop policy if exists "leer mis datos privados" on profiles_private;
create policy "leer mis datos privados" on profiles_private for select using (id = auth.uid() or is_staff());

-- Distintivos: los ve cualquiera; solo el equipo los da o quita.
drop policy if exists "leer distintivos" on profile_badges;
create policy "leer distintivos" on profile_badges for select using (true);
drop policy if exists "equipo distintivos" on profile_badges;
create policy "equipo distintivos" on profile_badges for all using (is_staff()) with check (is_staff());

-- Anuncios: públicos si están activos y sin caducar; el autor y el equipo ven los suyos/todos.
drop policy if exists "leer anuncios" on listings;
create policy "leer anuncios" on listings for select
  using ((status = 'activo' and expires_at > now()) or author_id = auth.uid() or is_staff());
drop policy if exists "publicar anuncio" on listings;
create policy "publicar anuncio" on listings for insert to authenticated
  with check (author_id = auth.uid() and status = 'activo');
drop policy if exists "editar mi anuncio" on listings;
create policy "editar mi anuncio" on listings for update
  using (author_id = auth.uid() or is_staff()) with check (author_id = auth.uid() or is_staff());
drop policy if exists "borrar mi anuncio" on listings;
create policy "borrar mi anuncio" on listings for delete using (author_id = auth.uid() or is_staff());

-- Configuración: la lee cualquiera; la cambia el admin.
drop policy if exists "leer configuracion" on app_settings;
create policy "leer configuracion" on app_settings for select using (true);
drop policy if exists "admin configuracion" on app_settings;
create policy "admin configuracion" on app_settings for update using (is_admin()) with check (is_admin());

-- Registro de actividad: solo lo lee el equipo. Nadie escribe a mano (lo hacen los disparadores).
drop policy if exists "equipo lee actividad" on activity_log;
create policy "equipo lee actividad" on activity_log for select using (is_staff());

-- =====================================================================
-- Fotos de anuncios (almacenamiento)
-- Públicas para leer; cada persona sube y borra solo en su carpeta.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "subir mis fotos" on storage.objects;
create policy "subir mis fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "borrar mis fotos" on storage.objects;
create policy "borrar mis fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and ((storage.foldername(name))[1] = auth.uid()::text or is_staff()));


-- =====================================================================
-- Alvelapp · Fase 2 · Tablón completo
-- Contacto por correo, teléfono opcional, denuncias, bloqueos,
-- caducidad (pausar, renovar, avisos) y límites editables desde el panel.
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- ---------- Ajustes del tablón (editables en el panel) ----------
alter table app_settings add column if not exists max_listings_per_day int not null default 5 check (max_listings_per_day between 1 and 100);
alter table app_settings add column if not exists max_messages_per_day int not null default 10 check (max_messages_per_day between 1 and 200);
alter table app_settings add column if not exists reports_to_hide int not null default 3 check (reports_to_hide between 1 and 50);
alter table app_settings add column if not exists expiry_notice_days int not null default 5 check (expiry_notice_days between 1 and 30);

create or replace function public.setting_int(col text) returns int
language plpgsql stable security definer set search_path = public as $$
declare v int;
begin
  execute format('select %I from app_settings where id = 1', col) into v;
  return v;
end $$;

-- ---------- Bloqueos ----------
alter table profiles add column if not exists blocked_at timestamptz;
alter table profiles add column if not exists blocked_reason text check (char_length(blocked_reason) <= 300);

create or replace function public.is_blocked(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select blocked_at is not null from profiles where id = uid), false)
$$;

create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() vacío = editor SQL de Supabase o clave de servicio: se permite.
  if auth.uid() is not null and new.role is distinct from old.role and not is_admin() then
    raise exception 'Solo un admin puede cambiar roles';
  end if;
  if auth.uid() is not null and new.member_status is distinct from old.member_status and not is_staff() then
    raise exception 'Solo el equipo puede cambiar el estado de socio';
  end if;
  if auth.uid() is not null and (new.blocked_at is distinct from old.blocked_at or new.blocked_reason is distinct from old.blocked_reason) and not is_staff() then
    raise exception 'Solo el equipo puede bloquear cuentas';
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.log_profile_staff_changes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role or new.member_status is distinct from old.member_status
     or new.blocked_at is distinct from old.blocked_at then
    insert into activity_log (actor_id, action, table_name, row_id, details)
    values (auth.uid(), 'update', 'profiles', new.id::text,
      jsonb_build_object('role', new.role, 'member_status', new.member_status, 'public_name', new.public_name,
        'bloqueada', new.blocked_at is not null, 'motivo', new.blocked_reason));
  end if;
  return new;
end $$;

-- ---------- Anuncios: pausar, avisos de caducidad, teléfono aparte ----------
alter type listing_status add value if not exists 'pausado';
alter table listings add column if not exists expiry_notified_at timestamptz;
alter table listings add column if not exists hidden_reason text;

-- El teléfono va en una tabla aparte: solo lo ve quien tiene cuenta.
create table if not exists listing_contacts (
  listing_id uuid primary key references listings(id) on delete cascade,
  phone text not null check (phone ~ '^[0-9 +]{9,15}$'),
  whatsapp boolean not null default true
);
do $$ begin
  if exists (select 1 from information_schema.columns where table_name = 'listings' and column_name = 'whatsapp') then
    insert into listing_contacts (listing_id, phone)
      select id, whatsapp from listings where whatsapp is not null
      on conflict (listing_id) do nothing;
    alter table listings drop column whatsapp;
  end if;
end $$;

-- Quien publica no puede volver a mostrar un anuncio que ha ocultado el equipo.
create or replace function public.protect_listing_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff()
     and coalesce(current_setting('alvelapp.auto_hide', true), '') <> '1' then
    if old.status = 'oculto' and new.status is distinct from old.status then
      raise exception 'Este anuncio lo ha ocultado el equipo';
    end if;
    if new.status = 'oculto' and old.status is distinct from 'oculto' then
      raise exception 'Solo el equipo puede ocultar anuncios';
    end if;
    if new.hidden_reason is distinct from old.hidden_reason then
      raise exception 'Solo el equipo puede cambiar el motivo';
    end if;
  end if;
  if new.expires_at is distinct from old.expires_at then
    new.expiry_notified_at := null;
  end if;
  return new;
end $$;
drop trigger if exists protect_listing_fields on listings;
create trigger protect_listing_fields before update on listings
  for each row execute function public.protect_listing_fields();

-- Límite de anuncios al día, ahora leído de los ajustes.
create or replace function public.limit_daily_listings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() and (
    select count(*) from listings
    where author_id = new.author_id and created_at > now() - interval '1 day'
  ) >= coalesce(setting_int('max_listings_per_day'), 5) then
    raise exception 'Has llegado al límite de anuncios por hoy';
  end if;
  return new;
end $$;

-- ¿El autor de un anuncio está bloqueado? (para esconder sus anuncios)
create or replace function public.author_blocked(aid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select blocked_at is not null from profiles where id = aid), false)
$$;

drop policy if exists "leer anuncios" on listings;
create policy "leer anuncios" on listings for select
  using ((status = 'activo' and expires_at > now() and not author_blocked(author_id)) or author_id = auth.uid() or is_staff());
drop policy if exists "publicar anuncio" on listings;
create policy "publicar anuncio" on listings for insert to authenticated
  with check (author_id = auth.uid() and status = 'activo' and not is_blocked());
drop policy if exists "editar mi anuncio" on listings;
create policy "editar mi anuncio" on listings for update
  using ((author_id = auth.uid() and not is_blocked()) or is_staff())
  with check ((author_id = auth.uid() and not is_blocked()) or is_staff());

alter table listing_contacts enable row level security;
drop policy if exists "ver telefono con cuenta" on listing_contacts;
create policy "ver telefono con cuenta" on listing_contacts for select to authenticated
  using (exists (select 1 from listings l where l.id = listing_id));
drop policy if exists "gestionar mi telefono" on listing_contacts;
create policy "gestionar mi telefono" on listing_contacts for all to authenticated
  using (exists (select 1 from listings l where l.id = listing_id and (l.author_id = auth.uid() or is_staff())))
  with check (exists (select 1 from listings l where l.id = listing_id and l.author_id = auth.uid()) and not is_blocked());

-- ---------- Registro de contactos (sin el texto del mensaje) ----------
create table if not exists contact_log (
  id bigserial primary key,
  listing_id uuid not null references listings(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists contact_log_sender_idx on contact_log (sender_id, created_at desc);

create or replace function public.check_contact() returns trigger
language plpgsql security definer set search_path = public as $$
declare l listings;
begin
  select * into l from listings where id = new.listing_id;
  if l.id is null or l.status <> 'activo' or l.expires_at <= now() then
    raise exception 'Este anuncio ya no está disponible';
  end if;
  if l.author_id = new.sender_id then
    raise exception 'No puedes contactar con tu propio anuncio';
  end if;
  if (select count(*) from contact_log where sender_id = new.sender_id and created_at > now() - interval '1 day')
     >= coalesce(setting_int('max_messages_per_day'), 10) then
    raise exception 'Has llegado al límite de mensajes por hoy';
  end if;
  return new;
end $$;
drop trigger if exists check_contact on contact_log;
create trigger check_contact before insert on contact_log
  for each row execute function public.check_contact();

alter table contact_log enable row level security;
drop policy if exists "registrar mi contacto" on contact_log;
create policy "registrar mi contacto" on contact_log for insert to authenticated
  with check (sender_id = auth.uid() and not is_blocked());
drop policy if exists "ver contactos" on contact_log;
create policy "ver contactos" on contact_log for select using (sender_id = auth.uid() or is_staff());

-- ---------- Denuncias ----------
do $$ begin
  create type report_reason as enum ('fraude', 'ofensivo', 'prohibido', 'spam', 'otro');
  create type report_status as enum ('pendiente', 'descartada', 'resuelta');
exception when duplicate_object then null; end $$;

create table if not exists reports (
  id bigserial primary key,
  listing_id uuid not null references listings(id) on delete cascade,
  reporter_id uuid not null references profiles(id) on delete cascade,
  reason report_reason not null,
  comment text check (char_length(comment) <= 500),
  status report_status not null default 'pendiente',
  resolved_by uuid references profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (listing_id, reporter_id)
);
create index if not exists reports_pending_idx on reports (status, created_at desc);

-- Al llegar a N denuncias pendientes, el anuncio se oculta hasta que lo revise el equipo.
create or replace function public.auto_hide_reported() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from reports where listing_id = new.listing_id and status = 'pendiente')
     >= coalesce(setting_int('reports_to_hide'), 3) then
    perform set_config('alvelapp.auto_hide', '1', true);
    update listings set status = 'oculto', hidden_reason = 'denuncias'
    where id = new.listing_id and status = 'activo';
    perform set_config('alvelapp.auto_hide', '', true);
  end if;
  return new;
end $$;
drop trigger if exists auto_hide_reported on reports;
create trigger auto_hide_reported after insert on reports
  for each row execute function public.auto_hide_reported();

create or replace function public.log_report_resolution() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into activity_log (actor_id, action, table_name, row_id, details)
    values (auth.uid(), 'update', 'reports', new.id::text, jsonb_build_object('estado', new.status, 'anuncio', new.listing_id));
  end if;
  return new;
end $$;
drop trigger if exists log_reports on reports;
create trigger log_reports after update on reports
  for each row execute function public.log_report_resolution();

alter table reports enable row level security;
drop policy if exists "denunciar" on reports;
create policy "denunciar" on reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'pendiente' and not is_blocked());
drop policy if exists "ver denuncias" on reports;
create policy "ver denuncias" on reports for select using (reporter_id = auth.uid() or is_staff());
drop policy if exists "resolver denuncias" on reports;
create policy "resolver denuncias" on reports for update using (is_staff()) with check (is_staff());

-- ---------- Permisos de acceso de la app a las tablas nuevas ----------
grant select, insert, update, delete on listing_contacts, contact_log, reports to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on function public.is_blocked(uuid), public.author_blocked(uuid), public.setting_int(text) to anon, authenticated;


-- =====================================================================
-- Alvelapp · Ajustes y avisos (notificaciones dentro de la app)
-- Cada persona elige qué avisos quiere: anuncios nuevos de ciertas
-- categorías o de todas, avisos de AlVelAl, caducidad de sus anuncios...
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- ---------- Preferencias de cada persona ----------
create table if not exists user_settings (
  profile_id uuid primary key references profiles(id) on delete cascade,
  -- Anuncios nuevos del tablón: 'ninguno', 'elegidos' (categorías/subcategorías) o 'todos'
  listings_mode text not null default 'ninguno' check (listings_mode in ('ninguno', 'elegidos', 'todos')),
  listing_categories text[] not null default '{}',
  listing_subcategories text[] not null default '{}',
  listing_types text[] not null default '{busco,ofrezco}',
  notify_alvelal boolean not null default true,
  notify_expiry boolean not null default true,
  notify_contact boolean not null default true,
  notify_member boolean not null default true,
  email_expiry boolean not null default true,
  phone_default text check (phone_default ~ '^[0-9 +]{9,15}$'),
  updated_at timestamptz not null default now()
);

alter table user_settings enable row level security;
drop policy if exists "mis ajustes" on user_settings;
create policy "mis ajustes" on user_settings for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Preferencias de cada persona, con valores por defecto si aún no ha guardado nada.
-- Si la tabla ya existía con otras columnas, se completa.
alter table user_settings add column if not exists email_expiry boolean not null default true;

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

-- ---------- Avisos de AlVelAl (los escribe el equipo) ----------
create table if not exists announcements (
  id bigserial primary key,
  title text not null check (char_length(title) between 3 and 120),
  body text check (char_length(body) <= 1000),
  url text check (url ~ '^(https?://|/)'),
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table announcements enable row level security;
drop policy if exists "leer avisos alvelal" on announcements;
create policy "leer avisos alvelal" on announcements for select using (true);
drop policy if exists "equipo publica avisos" on announcements;
create policy "equipo publica avisos" on announcements for insert to authenticated
  with check (is_staff() and created_by = auth.uid());
drop policy if exists "equipo borra avisos" on announcements;
create policy "equipo borra avisos" on announcements for delete to authenticated using (is_staff());

-- ---------- Bandeja de avisos de cada persona ----------
create table if not exists notifications (
  id bigserial primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  -- 'anuncio' (anuncio nuevo que te interesa), 'alvelal', 'caducidad', 'contacto', 'socio'
  kind text not null check (kind in ('anuncio', 'alvelal', 'caducidad', 'contacto', 'socio')),
  -- Para los avisos automáticos el texto se compone en la app (en el idioma de cada cual)
  -- a partir de 'data'; title/body solo se usan para los avisos de AlVelAl.
  title text,
  body text,
  data jsonb not null default '{}',
  url text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_inbox_idx on notifications (profile_id, created_at desc);
create index if not exists notifications_unread_idx on notifications (profile_id) where read_at is null;

alter table notifications enable row level security;
drop policy if exists "mis avisos" on notifications;
create policy "mis avisos" on notifications for select to authenticated using (profile_id = auth.uid());
drop policy if exists "marcar mis avisos" on notifications;
create policy "marcar mis avisos" on notifications for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
drop policy if exists "borrar mis avisos" on notifications;
create policy "borrar mis avisos" on notifications for delete to authenticated using (profile_id = auth.uid());
-- Nadie inserta avisos directamente: los crean las funciones de abajo.

-- Solo se puede marcar como leído; el resto del aviso no se toca.
create or replace function public.protect_notification() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and (new.title is distinct from old.title or new.body is distinct from old.body
     or new.url is distinct from old.url or new.data is distinct from old.data or new.kind is distinct from old.kind or new.profile_id is distinct from old.profile_id) then
    raise exception 'Solo se puede marcar el aviso como leído';
  end if;
  return new;
end $$;
drop trigger if exists protect_notification on notifications;
create trigger protect_notification before update on notifications
  for each row execute function public.protect_notification();

-- ---------- Avisos automáticos ----------

-- Anuncio nuevo: avisa a quien lo haya pedido (todas o esa categoría/subcategoría).
create or replace function public.notify_new_listing() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'activo' or author_blocked(new.author_id) then return new; end if;
  insert into notifications (profile_id, kind, data, url)
  select s.profile_id, 'anuncio',
         jsonb_build_object('type', new.type, 'title', new.title,
           'municipality', (select name from municipalities where id = new.municipality_id)),
         '/tablon/' || new.id
  from user_settings s
  join profiles p on p.id = s.profile_id
  where s.profile_id <> new.author_id
    and p.blocked_at is null
    and new.type::text = any (s.listing_types)
    and (s.listings_mode = 'todos'
         or (s.listings_mode = 'elegidos'
             and (new.category_id = any (s.listing_categories)
                  or new.subcategory_id = any (s.listing_subcategories))));
  return new;
end $$;
drop trigger if exists notify_new_listing on listings;
create trigger notify_new_listing after insert on listings
  for each row execute function public.notify_new_listing();

-- Aviso de AlVelAl: llega a todas las personas que no lo hayan desactivado.
create or replace function public.notify_announcement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (profile_id, kind, title, body, url)
  select p.id, 'alvelal', new.title, new.body, new.url
  from profiles p
  where (settings_for(p.id)).notify_alvelal;
  return new;
end $$;
drop trigger if exists notify_announcement on announcements;
create trigger notify_announcement after insert on announcements
  for each row execute function public.notify_announcement();

-- Alta de socio confirmada.
create or replace function public.notify_member_verified() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.member_status = 'verificado' and old.member_status is distinct from 'verificado'
     and (settings_for(new.id)).notify_member then
    insert into notifications (profile_id, kind, url) values (new.id, 'socio', '/mi-espacio');
  end if;
  return new;
end $$;
drop trigger if exists notify_member_verified on profiles;
create trigger notify_member_verified after update on profiles
  for each row execute function public.notify_member_verified();

-- Mensaje recibido por un anuncio (el correo ya lo envía la app; esto deja constancia en la campanita).
create or replace function public.notify_contact() returns trigger
language plpgsql security definer set search_path = public as $$
declare l record;
begin
  select id, title, author_id into l from listings where id = new.listing_id;
  if l.id is not null and (settings_for(l.author_id)).notify_contact then
    insert into notifications (profile_id, kind, data, url)
    values (l.author_id, 'contacto', jsonb_build_object('title', l.title), '/tablon/' || l.id);
  end if;
  return new;
end $$;
drop trigger if exists notify_contact on contact_log;
create trigger notify_contact after insert on contact_log
  for each row execute function public.notify_contact();

-- Caducidad: la llama la tarea diaria (con la clave de servicio).
create or replace function public.notify_expiry(lid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l record;
begin
  select id, title, author_id, expires_at into l from listings where id = lid;
  if l.id is not null and (settings_for(l.author_id)).notify_expiry then
    insert into notifications (profile_id, kind, data, url)
    values (l.author_id, 'caducidad', jsonb_build_object('title', l.title, 'expires_at', l.expires_at), '/mi-espacio');
  end if;
end $$;
revoke all on function public.notify_expiry(uuid) from public, anon, authenticated;

-- ---------- Permisos de acceso de la app ----------
grant select, insert, update, delete on user_settings, announcements, notifications to authenticated;
grant select on announcements to anon;
grant usage, select on all sequences in schema public to anon, authenticated;
-- settings_for lee ajustes de cualquiera (incluido el teléfono): solo la usan las funciones internas.
revoke all on function public.settings_for(uuid) from public, anon, authenticated;


-- Avisos de AlVelAl con tipo (aviso, convocatoria, jornada) para el tablón y el inicio,
-- y datos de contacto de la asociación.
-- Se puede ejecutar más de una vez.

alter table announcements add column if not exists kind text not null default 'aviso';
alter table announcements drop constraint if exists announcements_kind_check;
alter table announcements add constraint announcements_kind_check check (kind in ('aviso', 'convocatoria', 'jornada'));
create index if not exists announcements_recent_idx on announcements (created_at desc);

-- Web, redes y contacto de la asociación (página «La asociación»), editables en el panel.
alter table app_settings add column if not exists web_url text default 'https://www.alvelal.es';
alter table app_settings add column if not exists contact_email text;
alter table app_settings add column if not exists contact_phone text;
alter table app_settings add column if not exists instagram_url text;
alter table app_settings add column if not exists facebook_url text;
alter table app_settings add column if not exists youtube_url text;
update app_settings set web_url = 'https://www.alvelal.es' where id = 1 and web_url is null;

-- Tres avisos de ejemplo (ficticios), solo si todavía no hay ninguno.
-- Se desactiva el envío a la campanita para no mandarlos a nadie.
do $$
begin
  if not exists (select 1 from announcements) then
    alter table announcements disable trigger notify_announcement;
    insert into announcements (title, body, url, kind, created_at) values
      ('Ejemplo: abierta la convocatoria de ayudas para setos y biodiversidad',
       'Aviso de prueba. Ayudas para plantar setos, islas de biodiversidad y charcas en fincas del territorio. Plazo hasta el 31 de enero.',
       '/servicios/convocatorias', 'convocatoria', now() - interval '1 day'),
      ('Ejemplo: jornada de poda de almendros en Vélez-Blanco',
       'Aviso de prueba. Sábado por la mañana, en una finca de un socio. Trae guantes y tijeras si tienes.',
       null, 'jornada', now() - interval '3 days'),
      ('Ejemplo: el banco de maquinaria tiene una sembradora directa libre',
       'Aviso de prueba. Disponible las dos próximas semanas para socios.',
       '/servicios/maquinaria', 'aviso', now() - interval '6 days');
    alter table announcements enable trigger notify_announcement;
  end if;
end $$;


-- Destacados del inicio: el equipo elige qué avisos de AlVelAl (y qué anuncios) salen en el
-- rectángulo que los va pasando en bucle. Se puede ejecutar más de una vez.

alter table announcements add column if not exists featured boolean not null default false;
create index if not exists announcements_featured_idx on announcements (created_at desc) where featured;

-- El equipo puede marcar y desmarcar avisos como destacados (solo eso: el resto no cambia).
drop policy if exists "equipo destaca avisos" on announcements;
create policy "equipo destaca avisos" on announcements for update to authenticated
  using (is_staff()) with check (is_staff());

create or replace function public.protect_announcement() returns trigger
language plpgsql as $$
begin
  if new.title is distinct from old.title or new.body is distinct from old.body
     or new.url is distinct from old.url or new.kind is distinct from old.kind
     or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'Solo se puede cambiar si un aviso está destacado';
  end if;
  return new;
end $$;
drop trigger if exists protect_announcement on announcements;
create trigger protect_announcement before update on announcements
  for each row execute function public.protect_announcement();

-- Los avisos de ejemplo salen destacados.
update announcements set featured = true where title like 'Ejemplo:%' and not featured;

-- También se pueden destacar anuncios del tablón (de vez en cuando, alguno de la gente).
alter table listings add column if not exists home_featured boolean not null default false;
create index if not exists listings_home_featured_idx on listings (created_at desc) where home_featured;

-- Solo el equipo puede destacar un anuncio en el inicio.
create or replace function public.guard_home_featured() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    new.home_featured := case when tg_op = 'UPDATE' then old.home_featured else false end;
  end if;
  return new;
end $$;
drop trigger if exists guard_home_featured on listings;
create trigger guard_home_featured before insert or update on listings
  for each row execute function public.guard_home_featured();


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


-- Datos de ejemplo de Alvelapp (FICTICIOS). Generado por scripts/generate-seed.ts: no editar a mano.
begin;

-- Municipios (lista provisional, pendiente de revisar)
insert into municipalities (id,name,comarca,province) values ('baza','Baza','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('benamaurel','Benamaurel','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('caniles','Caniles','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('castillejar','Castilléjar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('castril','Castril','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cortes-de-baza','Cortes de Baza','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cuevas-del-campo','Cuevas del Campo','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cullar','Cúllar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('freila','Freila','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('galera','Galera','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('huescar','Huéscar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('orce','Orce','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('puebla-de-don-fadrique','Puebla de Don Fadrique','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('zujar','Zújar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('albunan','Albuñán','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('aldeire','Aldeire','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('alicun-de-ortega','Alicún de Ortega','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('alquife','Alquife','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('beas-de-guadix','Beas de Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('benalua','Benalúa','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cogollos-de-guadix','Cogollos de Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cortes-y-graena','Cortes y Graena','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('darro','Darro','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('dehesas-de-guadix','Dehesas de Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('diezma','Diezma','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('dolar','Dólar','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('ferreira','Ferreira','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('fonelas','Fonelas','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('gobernador','Gobernador','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('gor','Gor','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('gorafe','Gorafe','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('guadix','Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('huelago','Huélago','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('hueneja','Huéneja','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('jerez-del-marquesado','Jérez del Marquesado','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('la-calahorra','La Calahorra','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('la-peza','La Peza','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lanteira','Lanteira','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lugros','Lugros','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('marchal','Marchal','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('morelabor','Morelábor','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('pedro-martinez','Pedro Martínez','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('policar','Polícar','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('purullena','Purullena','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('valle-del-zalabi','Valle del Zalabí','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('villanueva-de-las-torres','Villanueva de las Torres','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('chirivel','Chirivel','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('maria','María','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('velez-blanco','Vélez-Blanco','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('velez-rubio','Vélez-Rubio','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('albanchez','Albánchez','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('albox','Albox','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('alcontar','Alcóntar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('arboleas','Arboleas','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('armuna-de-almanzora','Armuña de Almanzora','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('bacares','Bacares','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('bayarque','Bayarque','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cantoria','Cantoria','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('chercos','Chercos','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cobdar','Cóbdar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('fines','Fines','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('laroya','Laroya','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lijar','Líjar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lucar','Lúcar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('macael','Macael','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('olula-del-rio','Olula del Río','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('oria','Oria','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('partaloa','Partaloa','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('purchena','Purchena','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('seron','Serón','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('sierro','Sierro','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('somontin','Somontín','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('sufli','Suflí','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('taberno','Taberno','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('tijola','Tíjola','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('urracal','Urrácal','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('zurgena','Zurgena','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('bullas','Bullas','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('calasparra','Calasparra','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('caravaca-de-la-cruz','Caravaca de la Cruz','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cehegin','Cehegín','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('moratalla','Moratalla','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;

-- Categorías y subcategorías del tablón
insert into categories (id,slug,name_es,name_en,position) values ('producto','producto','Producto','Product',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('alimentacion','producto','alimentacion','Alimentación','Food',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('plantas-semillas','producto','plantas-semillas','Plantas y semillas','Plants and seeds',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('ganado','producto','ganado','Ganado','Livestock',2) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('maquinaria-aperos','producto','maquinaria-aperos','Maquinaria y aperos','Machinery and tools',3) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('insumos','producto','insumos','Insumos','Farm inputs',4) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('artesania','producto','artesania','Artesanía','Crafts',5) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('otros-producto','producto','otros-producto','Otros','Other',6) on conflict (id) do nothing;
insert into categories (id,slug,name_es,name_en,position) values ('servicio','servicio','Servicio','Service',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('trabajos-agricolas','servicio','trabajos-agricolas','Trabajos agrícolas','Farm work',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('asesoramiento','servicio','asesoramiento','Asesoramiento','Advice',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('formacion','servicio','formacion','Formación','Training',2) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('turismo','servicio','turismo','Turismo','Tourism',3) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('transporte','servicio','transporte','Transporte','Transport',4) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('construccion-oficios','servicio','construccion-oficios','Construcción y oficios','Building and trades',5) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('otros-servicio','servicio','otros-servicio','Otros','Other',6) on conflict (id) do nothing;
insert into categories (id,slug,name_es,name_en,position) values ('empleo','empleo','Empleo','Jobs',2) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('trabajo-finca','empleo','trabajo-finca','Trabajo en finca','Farm jobs',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('transformacion','empleo','transformacion','Transformación y almacén','Processing and warehouse',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('otros-empleo','empleo','otros-empleo','Otros','Other',2) on conflict (id) do nothing;
insert into categories (id,slug,name_es,name_en,position) values ('otros','otros','Otros','Other',3) on conflict (id) do nothing;

-- Configuración inicial (editable desde el panel)
insert into app_settings (id,join_url,donate_url,member_portal_url,home_text_es,home_text_en) values (1,'https://www.alvelal.es','https://www.alvelal.es','https://alvelal.landscape.computer','Personas, fincas y empresas regenerando el altiplano.','People, farms and businesses regenerating the highlands.') on conflict (id) do nothing;

-- Personas y entidades ficticias (no pueden iniciar sesión: no tienen contraseña)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('988ca351-8bf7-5dc5-aaee-34e0ed80d0e9','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-chaparral@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Finca El Chaparral','kind','entidad','municipality_id','velez-blanco'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='988ca351-8bf7-5dc5-aaee-34e0ed80d0e9';
insert into profile_badges (profile_id,badge) values ('988ca351-8bf7-5dc5-aaee-34e0ed80d0e9','socio') on conflict do nothing;
insert into profile_badges (profile_id,badge) values ('988ca351-8bf7-5dc5-aaee-34e0ed80d0e9','empresa_4r') on conflict do nothing;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('440a62c1-95f6-57f3-a31a-db774e2967aa','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-javi@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Javi R.','kind','persona','municipality_id','orce'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='pendiente' where id='440a62c1-95f6-57f3-a31a-db774e2967aa';
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('ab83ec03-b26a-57e8-a19d-215d6d78ab65','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-almazara@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Almazara Sierra de María','kind','entidad','municipality_id','maria'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='ab83ec03-b26a-57e8-a19d-215d6d78ab65';
insert into profile_badges (profile_id,badge) values ('ab83ec03-b26a-57e8-a19d-215d6d78ab65','socio') on conflict do nothing;
insert into profile_badges (profile_id,badge) values ('ab83ec03-b26a-57e8-a19d-215d6d78ab65','eco_regenerativa') on conflict do nothing;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('33efa073-ab10-5fcb-a265-db4e22c3ca3a','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-paco@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Paco el del tractor','kind','persona','municipality_id','baza'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='no_socio' where id='33efa073-ab10-5fcb-a265-db4e22c3ca3a';
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('20cca063-75a6-5c35-ae31-ad7754bd079e','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-lucia@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Lucía M.','kind','persona','municipality_id','huescar'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='20cca063-75a6-5c35-ae31-ad7754bd079e';
insert into profile_badges (profile_id,badge) values ('20cca063-75a6-5c35-ae31-ad7754bd079e','socio') on conflict do nothing;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('8813ae43-1e7a-53a6-abb0-29c8a0d6b916','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-rosa@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Rosa Aromáticas','kind','entidad','municipality_id','galera'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='8813ae43-1e7a-53a6-abb0-29c8a0d6b916';
insert into profile_badges (profile_id,badge) values ('8813ae43-1e7a-53a6-abb0-29c8a0d6b916','socio') on conflict do nothing;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('d1818edf-699b-50f0-ab08-eb8f5b03a70a','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-marta@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Marta (pastora)','kind','persona','municipality_id','puebla-de-don-fadrique'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='d1818edf-699b-50f0-ab08-eb8f5b03a70a';
insert into profile_badges (profile_id,badge) values ('d1818edf-699b-50f0-ab08-eb8f5b03a70a','socio') on conflict do nothing;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-coop@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Coop. Altiplano Vivo','kind','entidad','municipality_id','cullar'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='4d0d0bf3-7e5b-590c-a4dc-20ace8904d34';
insert into profile_badges (profile_id,badge) values ('4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','socio') on conflict do nothing;
insert into profile_badges (profile_id,badge) values ('4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','empresa_4r') on conflict do nothing;
insert into profile_badges (profile_id,badge) values ('4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','eco_regenerativa') on conflict do nothing;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('fe76d9c6-b85e-5120-a4fc-2a0544290c81','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-vivero@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Vivero La Encina','kind','entidad','municipality_id','caravaca-de-la-cruz'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='no_socio' where id='fe76d9c6-b85e-5120-a4fc-2a0544290c81';
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('02a895df-d7fa-5f88-afb9-50783871d7fd','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-ana@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Ana B.','kind','persona','municipality_id','chirivel'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='no_socio' where id='02a895df-d7fa-5f88-afb9-50783871d7fd';
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('84a352cc-9d2c-597e-acaf-a5b3573a62c8','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-casa@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Cortijo Los Almendros','kind','entidad','municipality_id','benamaurel'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='84a352cc-9d2c-597e-acaf-a5b3573a62c8';
insert into profile_badges (profile_id,badge) values ('84a352cc-9d2c-597e-acaf-a5b3573a62c8','socio') on conflict do nothing;
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at) values ('779041cf-5fea-5d6b-a5ff-270fcb9c581a','00000000-0000-0000-0000-000000000000','authenticated','authenticated','u-bodega@ejemplo.alvelapp.invalid',jsonb_build_object('public_name','Bodega Noroeste','kind','entidad','municipality_id','bullas'),'{"provider":"email","providers":["email"]}'::jsonb, now(), now()) on conflict (id) do nothing;
update profiles set member_status='verificado' where id='779041cf-5fea-5d6b-a5ff-270fcb9c581a';
insert into profile_badges (profile_id,badge) values ('779041cf-5fea-5d6b-a5ff-270fcb9c581a','socio') on conflict do nothing;
insert into profile_badges (profile_id,badge) values ('779041cf-5fea-5d6b-a5ff-270fcb9c581a','empresa_4r') on conflict do nothing;

-- Anuncios ficticios del tablón
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('b92ba5f2-f61d-5a7f-a36e-231c007a03bc','988ca351-8bf7-5dc5-aaee-34e0ed80d0e9','ofrezco','producto','alimentacion','Almendra ecológica en cáscara','Almendra Guara de secano, cultivada con cubierta vegetal y pastoreo de ovejas. Seca, limpia y en sacos de 25 kg. Se puede visitar la finca antes de cerrar el trato.','velez-blanco','A convenir','4.000 kg',array['ecologico','regenerativo']::text[], now() - interval '24 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listing_contacts (listing_id, phone, whatsapp) values ('b92ba5f2-f61d-5a7f-a36e-231c007a03bc', '600000001', true) on conflict (listing_id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('904813b8-118c-5515-ab31-4263b26ae5df','440a62c1-95f6-57f3-a31a-db774e2967aa','busco','servicio','trabajos-agricolas','Busco poda de almendros en enero','Tengo 6 ha de almendros jóvenes en Orce. Busco a alguien con experiencia en poda de formación para dos semanas de enero.','orce',null,null,array[]::text[], now() - interval '1 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('b2c0f6fc-25b3-5ee8-a662-33536c542904','ab83ec03-b26a-57e8-a19d-215d6d78ab65','ofrezco','producto','alimentacion','Aceite de oliva virgen extra, cosecha temprana','Picual y lechín de olivos centenarios. Garrafas de 5 L y botellas de 750 ml. Recogida en la almazara o envío por la comarca.','maria','9 €/L','Garrafas de 5 L',array['ecologico']::text[], now() - interval '50 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('feb89872-4fa5-529b-a5bd-070b8904c525','33efa073-ab10-5fcb-a265-db4e22c3ca3a','ofrezco','servicio','trabajos-agricolas','Tractor con desbrozadora para cubiertas','Desbrozo cubiertas vegetales en almendro y olivar sin voltear la tierra. Zona de Baza, Caniles y Zújar.','baza','Por hora, a convenir',null,array[]::text[], now() - interval '75 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listing_contacts (listing_id, phone, whatsapp) values ('feb89872-4fa5-529b-a5bd-070b8904c525', '600000002', false) on conflict (listing_id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('3f21f345-ea4a-59a5-a1b2-08cc9948efde','20cca063-75a6-5c35-ae31-ad7754bd079e','busco','producto','plantas-semillas','Semilla de esparceta y veza para cubierta','Necesito unos 200 kg de mezcla de leguminosas para sembrar cubierta en otoño. Mejor si es semilla local.','huescar',null,'200 kg',array['variedad-local']::text[], now() - interval '100 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('63bd9ac0-1238-5977-ab24-bf1f86431b15','8813ae43-1e7a-53a6-abb0-29c8a0d6b916','ofrezco','producto','alimentacion','Lavanda y romero secos a granel','Flor de lavanda y hoja de romero secadas a la sombra. Ideal para infusiones, cosmética natural o saquitos.','galera','18 €/kg','50 kg',array['ecologico']::text[], now() - interval '125 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('30c02df0-ec8a-59ee-aab8-404f72f8fd18','d1818edf-699b-50f0-ab08-eb8f5b03a70a','ofrezco','producto','ganado','Corderos segureños criados en pastoreo','Corderos de raza segureña, pastoreo extensivo en la Sierra de la Sagra. Disponibles para enero.','puebla-de-don-fadrique',null,'20 cabezas',array['regenerativo']::text[], now() - interval '54 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listing_contacts (listing_id, phone, whatsapp) values ('30c02df0-ec8a-59ee-aab8-404f72f8fd18', '600000003', true) on conflict (listing_id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('3a687113-7d65-5853-aa46-b550ce177c60','4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','busco','empleo','trabajo-finca','Buscamos persona para la campaña de almendra','Contrato de septiembre a noviembre para recolección y mantenimiento. Se valora carné de tractor.','cullar',null,null,array[]::text[], now() - interval '151 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('6d4c6a09-3cce-514e-ab34-531eb2b77f42','4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','ofrezco','servicio','formacion','Taller de compost y biofertilizantes','Taller práctico de un día: compost en montón, té de compost y bocashi. Plazas limitadas.','velez-rubio','Gratis para socios',null,array[]::text[], now() - interval '32 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('b0fe7016-e3e6-5312-abb9-14880a046901','fe76d9c6-b85e-5120-a4fc-2a0544290c81','ofrezco','producto','plantas-semillas','Plantones de encina y coscoja de vivero','Planta forestal autóctona en alveolo, de semilla recogida en la comarca. Para setos y restauración.','caravaca-de-la-cruz','1,20 €/ud','3.000 plantones',array['variedad-local']::text[], now() - interval '177 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('9fcd5f62-4565-500c-aac1-418d6e2177ee','02a895df-d7fa-5f88-afb9-50783871d7fd','busco','producto','maquinaria-aperos','Busco subsolador de segunda mano','Para descompactar sin voltear. Que esté en buen estado. Zona Los Vélez o alrededores.','chirivel',null,null,array[]::text[], now() - interval '202 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('6990d1ec-7f84-5282-a564-3b8e47688264','84a352cc-9d2c-597e-acaf-a5b3573a62c8','ofrezco','servicio','turismo','Estancias en cortijo entre almendros','Casa rural de 4 habitaciones en finca regenerativa. Rutas a pie, observación de aves y visita a la finca.','benamaurel','Desde 80 €/noche',null,array[]::text[], now() - interval '83 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('ea912ff6-6f06-5f14-a405-e43e5858f2f4','779041cf-5fea-5d6b-a5ff-270fcb9c581a','ofrezco','producto','alimentacion','Vino tinto monastrell de secano','Vino de viñas viejas en vaso, vendimia a mano. Cajas de 6 botellas.','bullas','60 €/caja',null,array['ecologico']::text[], now() - interval '228 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('c6dbf720-638c-5ce6-a95c-4cd9beba785a','440a62c1-95f6-57f3-a31a-db774e2967aa','busco','servicio','asesoramiento','Asesoramiento para pasar a ecológico','Tengo 12 ha de cereal y quiero empezar la conversión. Busco alguien que me guíe con el papeleo y el plan de rotaciones.','castillejar',null,null,array[]::text[], now() - interval '253 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('d73e742c-3ec6-54cd-aeb6-1fbfdb216d81','d1818edf-699b-50f0-ab08-eb8f5b03a70a','ofrezco','producto','insumos','Estiércol de oveja compostado','Estiércol compostado durante un año. Lo cargo con pala en el remolque.','maria','A convenir','30 toneladas',array[]::text[], now() - interval '110 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('dc962c35-c1d4-5157-a993-d2e4cb7596e5','20cca063-75a6-5c35-ae31-ad7754bd079e','ofrezco','producto','artesania','Cestas de esparto hechas a mano','Cestas, serones y capazos de esparto tradicional. Se hacen por encargo.','seron','Desde 25 €',null,array[]::text[], now() - interval '279 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('4a40184a-9891-5726-af4f-c43f565c4723','988ca351-8bf7-5dc5-aaee-34e0ed80d0e9','busco','servicio','transporte','Transporte de 3 palés a Murcia','Necesito llevar 3 palés de almendra a Murcia capital a mediados de diciembre.','velez-rubio',null,null,array[]::text[], now() - interval '16 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('149fe548-0869-58ab-a319-315af62ea678','ab83ec03-b26a-57e8-a19d-215d6d78ab65','ofrezco','empleo','transformacion','Puesto en almazara: campaña de invierno','Buscamos dos personas para la campaña de aceituna, de diciembre a febrero.','maria',null,null,array[]::text[], now() - interval '137 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('f0f088c7-c79c-5f10-afe6-ec8f794b845f','02a895df-d7fa-5f88-afb9-50783871d7fd','busco','producto','alimentacion','Pistacho para tienda local','Tienda de productos de la comarca busca pistacho tostado de productor cercano.','guadix',null,'100 kg al mes',array[]::text[], now() - interval '306 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('684cf11c-1156-5f08-a749-38e023cf2e51','33efa073-ab10-5fcb-a265-db4e22c3ca3a','ofrezco','servicio','construccion-oficios','Construcción de balsas y aljibes','Restauro aljibes antiguos y hago pequeñas balsas para recoger agua de lluvia.','cehegin',null,null,array[]::text[], now() - interval '331 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('34044a22-a2ff-557d-a695-1e8b0ed958f2','8813ae43-1e7a-53a6-abb0-29c8a0d6b916','ofrezco','producto','alimentacion','Miel de romero de colmenas trashumantes','Miel cruda sin pasteurizar. Botes de 500 g y 1 kg.','moratalla','8 €/kg',null,array['ecologico']::text[], now() - interval '164 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('e7d16f40-894b-572f-a0b3-aee7b616a685','20cca063-75a6-5c35-ae31-ad7754bd079e','busco','producto','ganado','Busco rebaño para pastar en mi finca','Ofrezco pasto en 20 ha de almendro a cambio de pastoreo controlado durante el invierno.','zujar',null,null,array['regenerativo']::text[], now() - interval '69 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('f758aed3-4aff-56bb-ae47-1f16c02e2188','4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','ofrezco','servicio','formacion','Curso de poda de olivo (2 días)','Curso teórico-práctico con prácticas en finca. Incluye comida.','caniles','40 €',null,array[]::text[], now() - interval '358 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('e74fca93-862d-58c9-a20c-c8319fd6b575','02a895df-d7fa-5f88-afb9-50783871d7fd','ofrezco','otros',null,'Préstamo de libros sobre agricultura regenerativa','Tengo una pequeña biblioteca y la presto entre vecinos. Pídeme el listado.','gor',null,null,array[]::text[], now() - interval '383 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('b75a29e0-cc28-5ca6-ab44-56cc93b0ccf5','440a62c1-95f6-57f3-a31a-db774e2967aa','busco','empleo','otros-empleo','Busco trabajo de pastor o ayudante','Tengo experiencia con ovino y cabras. Disponible desde enero en cualquier comarca.','olula-del-rio',null,null,array[]::text[], now() - interval '48 hours', now() + interval '60 days') on conflict (id) do nothing;
insert into listings (id,author_id,type,category_id,subcategory_id,title,description,municipality_id,price_text,quantity_text,practices,created_at,expires_at) values ('82abb1cd-2a71-585a-a0f0-cd63c5357b0c','4d0d0bf3-7e5b-590c-a4dc-20ace8904d34','ofrezco','producto','alimentacion','Harina de trigo antiguo molida a piedra','Trigo de variedad local (rubial) molido en molino de piedra. Sacos de 5 y 25 kg.','huescar','2,50 €/kg',null,array['ecologico','variedad-local']::text[], now() - interval '97 hours', now() + interval '60 days') on conflict (id) do nothing;

-- Fase 2: un anuncio a punto de caducar y un par de denuncias para enseñar el panel
update listings set expires_at = now() + interval '3 days' where id = '4a40184a-9891-5726-af4f-c43f565c4723';
insert into reports (listing_id, reporter_id, reason, comment) values ('e74fca93-862d-58c9-a20c-c8319fd6b575', '33efa073-ab10-5fcb-a265-db4e22c3ca3a', 'spam', 'Parece publicidad de una librería.') on conflict (listing_id, reporter_id) do nothing;
insert into reports (listing_id, reporter_id, reason, comment) values ('e74fca93-862d-58c9-a20c-c8319fd6b575', '440a62c1-95f6-57f3-a31a-db774e2967aa', 'otro', null) on conflict (listing_id, reporter_id) do nothing;

-- Los datos de ejemplo no cuentan como actividad del equipo.
delete from activity_log where actor_id is null;

commit;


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
    insert into machines (name, description, municipality_id, available, position) values ('Volteadora de compost 1', 'Para voltear y airear las pilas de compost.', (select id from municipalities where id = null), true, 0);
    insert into machines (name, description, municipality_id, available, position) values ('Volteadora de compost 2', 'Para voltear y airear las pilas de compost.', (select id from municipalities where id = null), true, 1);
    insert into machines (name, description, municipality_id, available, position) values ('Sembradora', 'Para sembrar cubiertas vegetales y cereal.', (select id from municipalities where id = null), true, 2);
    insert into machines (name, description, municipality_id, available, position) values ('Esparcidora', 'Para esparcir compost y estiércol por la finca.', (select id from municipalities where id = null), true, 3);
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

-- =====================================================================
-- Alvelapp · Calendario del banco de maquinaria y dos tipos de asesoramiento
-- Las reservas de máquinas llevan fecha de inicio y de fin. Todo el mundo
-- puede ver qué días está ocupada cada máquina (sin saber quién la tiene)
-- y no se pueden pedir días que ya están pedidos o reservados.
-- Necesita la 0007. Se puede ejecutar más de una vez.
-- =====================================================================

alter table service_requests add column if not exists start_date date;
alter table service_requests add column if not exists end_date date;
alter table service_requests drop constraint if exists service_requests_dates_check;
alter table service_requests add constraint service_requests_dates_check
  check ((start_date is null and end_date is null)
    or (start_date is not null and end_date is not null and end_date >= start_date and end_date - start_date <= 60));
create index if not exists service_requests_machine_idx on service_requests (machine_id, start_date)
  where machine_id is not null and start_date is not null;

-- Asesoramiento: dos tipos (zonas naturales o agricultura regenerativa).
alter table service_requests add column if not exists topic text;
alter table service_requests drop constraint if exists service_requests_topic_check;
alter table service_requests add constraint service_requests_topic_check
  check (topic is null or topic in ('zonas_naturales', 'agricultura_regenerativa'));

-- Días ocupados de cada máquina: «nueva» = pedida (pendiente de confirmar),
-- «en_marcha» = reservada. Las resueltas (devueltas o no concedidas) dejan libres los días.
create or replace function public.machine_busy(from_date date, to_date date)
returns table (machine_id bigint, start_date date, end_date date, status text)
language sql stable security definer set search_path = public as $$
  select r.machine_id, r.start_date, r.end_date, r.status
  from service_requests r
  where r.service = 'maquinaria'
    and r.machine_id is not null
    and r.start_date is not null
    and r.status in ('nueva', 'en_marcha')
    and r.end_date >= from_date
    and r.start_date <= to_date
$$;
revoke all on function public.machine_busy(date, date) from public;
grant execute on function public.machine_busy(date, date) to anon, authenticated;

-- No se pueden pedir días pasados ni días que otra persona ya ha pedido.
create or replace function public.guard_machine_booking() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.service <> 'maquinaria' or new.machine_id is null or new.start_date is null then
    return new;
  end if;
  if auth.uid() is not null and not is_staff() then
    if new.start_date < current_date then
      raise exception 'No se pueden reservar días pasados';
    end if;
    if not coalesce((select available from machines where id = new.machine_id), false) then
      raise exception 'Esa máquina no está disponible ahora';
    end if;
  end if;
  if exists (
    select 1 from service_requests r
    where r.machine_id = new.machine_id
      and r.id is distinct from new.id
      and r.status in ('nueva', 'en_marcha')
      and r.start_date is not null
      and r.start_date <= new.end_date
      and r.end_date >= new.start_date
  ) then
    raise exception 'Esas fechas ya están pedidas para esa máquina';
  end if;
  return new;
end $$;
drop trigger if exists guard_machine_booking on service_requests;
create trigger guard_machine_booking before insert on service_requests
  for each row execute function public.guard_machine_booking();

-- El equipo no puede cambiar las fechas que pidió la persona (igual que el resto de lo que escribió).
create or replace function public.protect_service_request() returns trigger
language plpgsql as $$
begin
  if new.profile_id is distinct from old.profile_id or new.service is distinct from old.service
     or new.message is distinct from old.message or new.dates_text is distinct from old.dates_text
     or new.place is distinct from old.place or new.phone is distinct from old.phone
     or new.machine_id is distinct from old.machine_id or new.municipality_id is distinct from old.municipality_id
     or new.start_date is distinct from old.start_date or new.end_date is distinct from old.end_date
     or new.topic is distinct from old.topic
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

-- Las máquinas del banco: 2 volteadoras de compost, 1 sembradora y 2 tractores.
-- Sustituyen a las de ejemplo (solo si todavía no se han puesto).
do $$
begin
  if not exists (select 1 from machines where name in ('Volteadora de compost 1', 'Tractor 1')) then
    delete from machines where name like 'Ejemplo:%';
    insert into machines (name, description, available, position) values
      ('Volteadora de compost 1', 'Para voltear y airear las pilas de compost.', true, 0),
      ('Volteadora de compost 2', 'Para voltear y airear las pilas de compost.', true, 1),
      ('Sembradora', 'Para sembrar cubiertas vegetales y cereal.', true, 2),
      ('Tractor 1', 'Tractor para mover los aperos del banco.', true, 3),
      ('Tractor 2', 'Tractor para mover los aperos del banco.', true, 4);
    delete from activity_log where actor_id is null and table_name = 'machines';
  end if;
end $$;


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

-- =====================================================================
-- Alvelapp · Cambios en Servicios (15-12-2026, pedidos por Miguel)
-- 1. La convocatoria de prueba pasa a llamarse «Abierta convocatoria Fondo
--    Semilla» y se quita la otra de ejemplo del Fondo Semilla (ya cerrada),
--    para que no salgan dos iguales.
-- 2. Banco de maquinaria: fuera los dos tractores y entra la esparcidora.
--    Las reservas que tuvieran los tractores se quedan sin máquina (no se borran).
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- Los avisos no se pueden cambiar una vez publicados (protect_announcement): se suelta un momento.
alter table announcements disable trigger protect_announcement;
update announcements
   set title = 'Abierta convocatoria Fondo Semilla',
       body = 'Convocatoria de prueba. Ayudas de hasta 3.000 € para poner en marcha pequeños proyectos regenerativos en fincas y pueblos del territorio: setos, compost, charcas, formación…'
 where title = 'Ejemplo: abierta la convocatoria de ayudas para setos y biodiversidad';
alter table announcements enable trigger protect_announcement;

delete from announcements
 where title = 'Ejemplo: Fondo Semilla para pequeños proyectos regenerativos'
   and exists (select 1 from announcements where title = 'Abierta convocatoria Fondo Semilla');

delete from machines where name in ('Tractor 1', 'Tractor 2');

insert into machines (name, description, available, position)
select 'Esparcidora', 'Para esparcir compost y estiércol por la finca.', true, 3
 where not exists (select 1 from machines where name = 'Esparcidora');

-- Los cambios de datos de ejemplo no cuentan como actividad del equipo.
delete from activity_log where actor_id is null and table_name in ('machines', 'announcements');
