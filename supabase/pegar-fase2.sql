-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene los cambios de la Fase 2 (0002) y los datos de ejemplo nuevos. Para el proyecto que ya tiene la Fase 1.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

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

-- Anuncios ficticios del tablón

-- Los datos de ejemplo no cuentan como actividad del equipo.
delete from activity_log where actor_id is null;

commit;
