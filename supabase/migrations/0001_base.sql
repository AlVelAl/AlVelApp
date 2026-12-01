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
