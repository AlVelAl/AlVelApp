-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene los ajustes y avisos (0003). Para el proyecto que ya tiene la Fase 2.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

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
