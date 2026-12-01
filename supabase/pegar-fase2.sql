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
