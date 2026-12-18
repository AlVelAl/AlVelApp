-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene los socios (tipos y permisos), el Club AlVelAl, la Asistencia a ferias y el contacto sin cuenta (0012). Para el proyecto que ya tiene la 0011 (maquinaria).
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

-- =====================================================================
-- Alvelapp · Socios, Club AlVelAl y Asistencia a ferias (18-12-2026, pedido por Miguel)
--  1. Solo los socios tienen cuenta: tipo de socio (colaborador 20 €, particular 40 €,
--     empresa 100 €), número de socio, «válido hasta» y «Tu sitio en el mapa».
--  2. Qué puede hacer cada tipo, aquí en la base de datos (función socio_puede):
--     publicar anuncios, banco de maquinaria, asesoramiento, convocatorias, ferias,
--     denunciar y crear descuentos del Club. AlVelAdmin (rol admin) lo puede todo.
--  3. Contacto con anuncios y solicitudes de certificación y CIAR SIN cuenta,
--     con límite de envíos al día por correo y por IP.
--  4. Empresas 4R pasa a ser el Club AlVelAl (fuera el sello 4R): miembros,
--     solicitudes de entrada, descuentos (los revisa el equipo) y exclusiones.
--  5. Convocatorias y ferias: a quién va dirigida y requisitos adicionales.
--  6. Datos de ejemplo nuevos (convocatorias y ferias) y fuera los anuncios de ejemplo.
-- Necesita la 0011. Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- =====================================================================
-- 1. Perfil: tipo de socio
-- =====================================================================
alter table profiles add column if not exists socio_tipo text;
-- Las cuentas que ya existían: las entidades pasan a socio empresa y las personas a particular.
-- Su estado de socio no cambia (si no estaban verificadas, el equipo lo hará).
update profiles set socio_tipo = case when kind = 'entidad' then 'empresa' else 'particular' end where socio_tipo is null;
alter table profiles alter column socio_tipo set default 'colaborador';
alter table profiles alter column socio_tipo set not null;
alter table profiles drop constraint if exists profiles_socio_tipo_check;
alter table profiles add constraint profiles_socio_tipo_check check (socio_tipo in ('colaborador', 'particular', 'empresa'));

-- Hasta cuándo vale la cuota. De momento solo se guarda: no caduca nada solo.
alter table profiles add column if not exists socio_hasta date;
-- Número de socio: se pone solo al verificar la cuenta.
create sequence if not exists socio_numero_seq start 1001;
alter table profiles add column if not exists socio_numero bigint;
create unique index if not exists profiles_socio_numero_idx on profiles (socio_numero) where socio_numero is not null;
update profiles set socio_numero = nextval('socio_numero_seq') where member_status = 'verificado' and socio_numero is null;

-- «Tu sitio en el mapa»: tipo de finca (particulares) o de casilla de empresa. El avatar
-- de los colaboradores ya existía (columna avatar). Todavía no se pinta en el mapa.
alter table profiles add column if not exists mapa_sitio text;
alter table profiles drop constraint if exists profiles_mapa_sitio_check;
alter table profiles add constraint profiles_mapa_sitio_check check (mapa_sitio is null or mapa_sitio in (
  'cereal', 'olivar', 'almendral', 'ganadera', 'mixta', 'tienda', 'nave', 'alojamiento', 'obrador'));

create or replace function public.assign_socio_numero() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.member_status = 'verificado' and new.socio_numero is null then
    new.socio_numero := nextval('socio_numero_seq');
  end if;
  return new;
end $$;
drop trigger if exists assign_socio_numero on profiles;
create trigger assign_socio_numero before insert or update on profiles
  for each row execute function public.assign_socio_numero();

-- Crear una cuenta es hacerse socio: entra como «pendiente» con el tipo que eligió.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  muni text := meta->>'municipality_id';
  tipo text := meta->>'socio_tipo';
begin
  if muni is not null and not exists (select 1 from municipalities where id = muni) then
    muni := null;
  end if;
  if tipo is null or tipo not in ('colaborador', 'particular', 'empresa') then
    tipo := case when meta->>'kind' = 'entidad' then 'empresa' else 'colaborador' end;
  end if;
  insert into profiles (id, public_name, kind, municipality_id, socio_tipo, member_status)
  values (
    new.id,
    coalesce(nullif(trim(meta->>'public_name'), ''), split_part(new.email, '@', 1)),
    case when tipo = 'empresa' or meta->>'kind' = 'entidad' then 'entidad'::profile_kind else 'persona'::profile_kind end,
    muni,
    tipo,
    'pendiente'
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

-- Nadie puede subirse de rol, marcarse como socio ni cambiarse el tipo de socio a sí mismo.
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
  if auth.uid() is not null and not is_staff() and (new.socio_tipo is distinct from old.socio_tipo
     or new.socio_hasta is distinct from old.socio_hasta or new.socio_numero is distinct from old.socio_numero) then
    raise exception 'Solo el equipo puede cambiar el tipo de socio';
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
     or new.blocked_at is distinct from old.blocked_at or new.socio_tipo is distinct from old.socio_tipo
     or new.socio_hasta is distinct from old.socio_hasta then
    insert into activity_log (actor_id, action, table_name, row_id, details)
    values (auth.uid(), 'update', 'profiles', new.id::text,
      jsonb_build_object('role', new.role, 'member_status', new.member_status, 'socio_tipo', new.socio_tipo,
        'socio_hasta', new.socio_hasta, 'public_name', new.public_name,
        'bloqueada', new.blocked_at is not null, 'motivo', new.blocked_reason));
  end if;
  return new;
end $$;

-- Club AlVelAl: fecha de entrada en el Club (la usan las funciones de permisos de abajo).
alter table companies add column if not exists club_since timestamptz;

-- =====================================================================
-- 2. Qué puede hacer cada tipo de socio (lo mismo que src/lib/permisos.ts)
-- =====================================================================

-- Nivel de una persona: 'visitante' si no tiene cuenta, si no está verificada o si está
-- bloqueada; si no, su tipo de socio. Un socio pendiente tiene los permisos de un visitante.
create or replace function public.socio_nivel(uid uuid default auth.uid()) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case when member_status = 'verificado' and blocked_at is null then socio_tipo end
       from profiles where id = uid),
    'visitante')
$$;

-- Tipos de socio a los que va dirigida una convocatoria o feria (nunca colaboradores).
create or replace function public.tipos_destinatarios(d text) returns text[]
language sql immutable as $$
  select case d when 'particulares' then array['particular']
                when 'empresas' then array['empresa']
                else array['particular', 'empresa'] end
$$;

-- ¿Tiene la certificación ecorregenerativa? (distintivo de la persona o de su empresa)
create or replace function public.tiene_eco(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profile_badges where profile_id = uid and badge = 'eco_regenerativa')
      or exists (select 1 from companies where profile_id = uid and status = 'publicada'
                 and 'eco_regenerativa' = any(certifications))
$$;

-- ¿Es empresa miembro del Club AlVelAl?
create or replace function public.es_miembro_club(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from companies where profile_id = uid and status = 'publicada' and club_since is not null)
$$;

-- La tabla de permisos. accion: publicar_anuncio, denunciar_anuncio, maquinaria, asesoramiento,
-- convocatoria, feria, usar_descuento, solicitar_club, publicar_descuentos, contactar_anuncio,
-- certificacion, ciar.
create or replace function public.socio_puede(accion text, destinatarios text default null, requisitos text[] default null)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare n text := socio_nivel();
begin
  if is_admin() then return true; end if;
  if accion in ('contactar_anuncio', 'certificacion', 'ciar') then return not is_blocked(); end if;
  if n = 'visitante' then return false; end if;
  case accion
    when 'publicar_anuncio', 'denunciar_anuncio', 'asesoramiento', 'usar_descuento' then return true;
    when 'maquinaria' then return n in ('particular', 'empresa');
    when 'convocatoria', 'feria' then
      if not (n = any(tipos_destinatarios(destinatarios))) then return false; end if;
      if 'solo_eco_regenerativa' = any(coalesce(requisitos, '{}')) and not tiene_eco() then return false; end if;
      return true;
    when 'solicitar_club' then return n = 'empresa';
    when 'publicar_descuentos' then return n = 'empresa' and es_miembro_club();
    else return false;
  end case;
end $$;

-- Tablón: solo publican los socios verificados; solo denuncian los socios.
drop policy if exists "publicar anuncio" on listings;
create policy "publicar anuncio" on listings for insert to authenticated
  with check (author_id = auth.uid() and status = 'activo' and not is_blocked() and socio_puede('publicar_anuncio'));
drop policy if exists "denunciar" on reports;
create policy "denunciar" on reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'pendiente' and not is_blocked() and socio_puede('denunciar_anuncio'));

-- El teléfono que el anunciante decide enseñar se ve también sin cuenta.
drop policy if exists "ver telefono con cuenta" on listing_contacts;
drop policy if exists "ver telefono" on listing_contacts;
create policy "ver telefono" on listing_contacts for select to anon, authenticated
  using (exists (select 1 from listings l where l.id = listing_id));

-- =====================================================================
-- 3a. Contacto con un anuncio sin cuenta
-- =====================================================================
alter table contact_log alter column sender_id drop not null;
alter table contact_log add column if not exists sender_email text;
alter table contact_log add column if not exists sender_ip text;
alter table contact_log drop constraint if exists contact_log_sender_check;
alter table contact_log add constraint contact_log_sender_check check (sender_id is not null or sender_email is not null);
create index if not exists contact_log_email_idx on contact_log (lower(sender_email), created_at desc) where sender_email is not null;
create index if not exists contact_log_ip_idx on contact_log (sender_ip, created_at desc) where sender_ip is not null;

-- Comprobaciones: anuncio disponible, no escribir a tu propio anuncio, cuentas bloqueadas y
-- límite de mensajes al día (por cuenta; sin cuenta, por correo y por IP).
create or replace function public.check_contact() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l listings;
  author_email text;
  lim int := coalesce(setting_int('max_messages_per_day'), 10);
begin
  select * into l from listings where id = new.listing_id;
  if l.id is null or l.status <> 'activo' or l.expires_at <= now() then
    raise exception 'Este anuncio ya no está disponible';
  end if;
  select email into author_email from profiles_private where id = l.author_id;
  if l.author_id = new.sender_id or (new.sender_email is not null and lower(new.sender_email) = lower(author_email)) then
    raise exception 'No puedes contactar con tu propio anuncio';
  end if;
  if new.sender_id is not null then
    if (select count(*) from contact_log where sender_id = new.sender_id and created_at > now() - interval '1 day') >= lim then
      raise exception 'Has llegado al límite de mensajes por hoy';
    end if;
  else
    -- Sin cuenta: si ese correo es de una cuenta bloqueada, tampoco puede.
    if exists (select 1 from profiles_private pp join profiles p on p.id = pp.id
               where lower(pp.email) = lower(new.sender_email) and p.blocked_at is not null) then
      raise exception 'Esta cuenta está bloqueada';
    end if;
    if (select count(*) from contact_log
        where created_at > now() - interval '1 day'
          and (lower(sender_email) = lower(new.sender_email) or (new.sender_ip is not null and sender_ip = new.sender_ip))) >= lim then
      raise exception 'Has llegado al límite de mensajes por hoy';
    end if;
  end if;
  return new;
end $$;

-- Con cuenta, cada persona registra su propio contacto. Sin cuenta, lo registra el servidor
-- de la app (con la clave de servicio) después de la verificación anti-robots.
drop policy if exists "registrar mi contacto" on contact_log;
create policy "registrar mi contacto" on contact_log for insert to authenticated
  with check (sender_id = auth.uid() and sender_email is null and not is_blocked());

-- =====================================================================
-- 3b. Solicitudes sin cuenta (certificación y CIAR) y solicitudes de plaza
--     (convocatorias y ferias)
-- =====================================================================
alter table service_requests alter column profile_id drop not null;
alter table service_requests add column if not exists guest_name text check (char_length(guest_name) between 2 and 80);
alter table service_requests add column if not exists guest_email text check (guest_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');
alter table service_requests add column if not exists guest_ip text;
alter table service_requests add column if not exists announcement_id bigint references announcements(id) on delete cascade;
alter table service_requests add column if not exists fair_id bigint;
alter table service_requests add column if not exists declared text[] not null default '{}';

alter table service_requests drop constraint if exists service_requests_service_check;
alter table service_requests add constraint service_requests_service_check
  check (service in ('asesoramiento', 'maquinaria', 'certificacion', 'ciar', 'convocatoria', 'feria'));
alter table service_requests drop constraint if exists service_requests_status_check;
alter table service_requests add constraint service_requests_status_check
  check (status in ('nueva', 'en_marcha', 'resuelta', 'aceptada', 'rechazada'));
-- En las solicitudes de plaza el mensaje es opcional.
alter table service_requests drop constraint if exists service_requests_message_check;
alter table service_requests add constraint service_requests_message_check
  check (char_length(message) <= 1000 and (service in ('convocatoria', 'feria') or char_length(message) >= 10));
-- Sin cuenta solo se pueden pedir la certificación y el CIAR, con nombre y correo.
alter table service_requests drop constraint if exists service_requests_guest_check;
alter table service_requests add constraint service_requests_guest_check
  check (profile_id is not null or (service in ('certificacion', 'ciar') and guest_name is not null and guest_email is not null));
create index if not exists service_requests_guest_idx on service_requests (lower(guest_email), created_at desc) where profile_id is null;
-- Una sola solicitud por persona en cada convocatoria y en cada feria.
create unique index if not exists service_requests_call_once on service_requests (profile_id, announcement_id) where announcement_id is not null;
create unique index if not exists service_requests_fair_once on service_requests (profile_id, fair_id) where fair_id is not null;

-- Límite de solicitudes al día: 5 por cuenta; sin cuenta, 3 por correo o por IP.
create or replace function public.limit_daily_requests() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.profile_id is null then
    if (select count(*) from service_requests
        where profile_id is null and created_at > now() - interval '1 day'
          and (lower(guest_email) = lower(new.guest_email) or (new.guest_ip is not null and guest_ip = new.guest_ip))) >= 3 then
      raise exception 'Has llegado al límite de solicitudes por hoy';
    end if;
    if exists (select 1 from profiles_private pp join profiles p on p.id = pp.id
               where lower(pp.email) = lower(new.guest_email) and p.blocked_at is not null) then
      raise exception 'Esta cuenta está bloqueada';
    end if;
  elsif auth.uid() is not null and not is_staff() and (
    select count(*) from service_requests
    where profile_id = new.profile_id and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Has llegado al límite de solicitudes por hoy';
  end if;
  return new;
end $$;

-- El equipo solo cambia el estado y la respuesta; lo que escribió la persona no se toca.
create or replace function public.protect_service_request() returns trigger
language plpgsql as $$
begin
  if new.profile_id is distinct from old.profile_id or new.service is distinct from old.service
     or new.message is distinct from old.message or new.dates_text is distinct from old.dates_text
     or new.place is distinct from old.place or new.phone is distinct from old.phone
     or new.machine_id is distinct from old.machine_id or new.municipality_id is distinct from old.municipality_id
     or new.start_date is distinct from old.start_date or new.end_date is distinct from old.end_date
     or new.topic is distinct from old.topic
     or new.guest_name is distinct from old.guest_name or new.guest_email is distinct from old.guest_email
     or new.announcement_id is distinct from old.announcement_id or new.fair_id is distinct from old.fair_id
     or new.declared is distinct from old.declared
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

-- Aviso a la persona cuando el equipo cambia el estado o responde (las de sin cuenta, por correo).
create or replace function public.notify_service_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.profile_id is not null and (new.status is distinct from old.status or new.reply is distinct from old.reply) then
    insert into notifications (profile_id, kind, data, url)
    values (new.profile_id, 'solicitud',
      jsonb_build_object('service', new.service, 'status', new.status, 'reply', new.reply),
      '/mi-espacio#solicitudes');
  end if;
  return new;
end $$;

-- =====================================================================
-- 5. Convocatorias y ferias: a quién va dirigida y requisitos
-- =====================================================================
alter table announcements add column if not exists destinatarios text;
alter table announcements drop constraint if exists announcements_destinatarios_check;
alter table announcements add constraint announcements_destinatarios_check
  check (destinatarios is null or destinatarios in ('particulares', 'empresas', 'ambos'));
alter table announcements add column if not exists requisitos text[] not null default '{}';
alter table announcements drop constraint if exists announcements_requisitos_check;
alter table announcements add constraint announcements_requisitos_check check (requisitos <@ array[
  'solo_vegetal', 'solo_animal', 'solo_aromaticas', 'solo_turismo', 'solo_eco_regenerativa', 'solo_ecologico']::text[]);
alter table announcements add column if not exists image_url text;
alter table announcements drop constraint if exists announcements_image_url_check;
alter table announcements add constraint announcements_image_url_check check (image_url is null or image_url ~ '^(https?://|/)');
-- Datos de ejemplo: para poder borrarlos de una vez cuando estén los reales.
alter table announcements add column if not exists es_ejemplo boolean not null default false;

create table if not exists fairs (
  id bigserial primary key,
  name text not null check (char_length(name) between 3 and 120),
  place text check (char_length(place) <= 160),
  starts_on date,
  ends_on date,
  apply_from date,
  apply_until date,
  description text check (char_length(description) <= 3000),
  offer text check (char_length(offer) <= 1000),
  seats int check (seats is null or seats between 1 and 10000),
  url text check (url is null or url ~ '^https?://'),
  destinatarios text not null default 'ambos' check (destinatarios in ('particulares', 'empresas', 'ambos')),
  requisitos text[] not null default '{}' check (requisitos <@ array[
    'solo_vegetal', 'solo_animal', 'solo_aromaticas', 'solo_turismo', 'solo_eco_regenerativa', 'solo_ecologico']::text[]),
  -- Estado puesto a mano por el equipo; si está vacío, sale de las fechas.
  state_override text check (state_override is null or state_override in ('abierta', 'proximamente', 'pasada')),
  published boolean not null default true,
  es_ejemplo boolean not null default false,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on),
  check (apply_until is null or apply_from is null or apply_until >= apply_from)
);
do $$ begin
  alter table service_requests add constraint service_requests_fair_fk foreign key (fair_id) references fairs(id) on delete cascade;
exception when duplicate_object then null; end $$;

-- Estado de una feria: el puesto a mano o, si no, por sus fechas.
-- Pasada cuando ya se ha celebrado; abierta mientras dura el plazo; si no, próximamente.
create or replace function public.fair_state(f fairs) returns text
language sql stable as $$
  select coalesce(f.state_override,
    case
      when coalesce(f.ends_on, f.starts_on) < current_date then 'pasada'
      when f.apply_from is not null and f.apply_until is not null
           and current_date between f.apply_from and f.apply_until then 'abierta'
      when f.apply_from is null and f.apply_until is not null and current_date <= f.apply_until then 'abierta'
      else 'proximamente'
    end)
$$;

alter table fairs enable row level security;
drop policy if exists "leer ferias" on fairs;
create policy "leer ferias" on fairs for select using (published or is_staff());
drop policy if exists "equipo ferias" on fairs;
create policy "equipo ferias" on fairs for all to authenticated using (is_staff()) with check (is_staff());

-- Pedir un servicio o solicitar plaza: cada uno según su tipo de socio.
drop policy if exists "pedir servicio" on service_requests;
create policy "pedir servicio" on service_requests for insert to authenticated
  with check (
    profile_id = auth.uid() and status = 'nueva' and reply is null and replied_by is null and not is_blocked()
    and guest_email is null
    and case service
      when 'maquinaria' then socio_puede('maquinaria')
      when 'asesoramiento' then socio_puede('asesoramiento')
      when 'certificacion' then socio_puede('certificacion')
      when 'ciar' then socio_puede('ciar')
      when 'convocatoria' then fair_id is null and exists (
        select 1 from announcements a
        where a.id = announcement_id and a.kind = 'convocatoria'
          and (a.closes_at is null or a.closes_at >= current_date)
          and a.destinatarios is not null
          and socio_puede('convocatoria', a.destinatarios, a.requisitos))
      when 'feria' then announcement_id is null and exists (
        select 1 from fairs f
        where f.id = fair_id and f.published and fair_state(f) = 'abierta'
          and socio_puede('feria', f.destinatarios, f.requisitos))
      else false
    end);

-- =====================================================================
-- 4. Club AlVelAl (antes Empresas 4R)
-- =====================================================================
-- Fuera el sello 4R: de los distintivos de las personas y de las certificaciones de las empresas.
delete from profile_badges where badge = 'empresa_4r';
alter table profile_badges drop constraint if exists profile_badges_no_4r;
alter table profile_badges add constraint profile_badges_no_4r check (badge <> 'empresa_4r');
update companies set certifications = array_remove(certifications, 'empresa_4r') where 'empresa_4r' = any(certifications);
alter table companies drop constraint if exists companies_certifications_check;
alter table companies add constraint companies_certifications_check
  check (certifications <@ array['eco_regenerativa', 'ecologico', 'socio']::text[]);
alter table companies drop constraint if exists companies_product_types_check;
alter table companies add constraint companies_product_types_check check (product_types <@ array[
  'aceite', 'almendra', 'vino', 'cereales', 'huerta', 'ganaderia', 'miel', 'aromaticas',
  'elaborados', 'turismo', 'alojamiento', 'restauracion', 'servicios', 'otros']::text[]);

-- Miembros del Club = empresas publicadas con fecha de entrada en el Club (columna club_since, arriba).
alter table companies add column if not exists social_urls text[] not null default '{}';
alter table companies drop constraint if exists companies_social_urls_check;
alter table companies add constraint companies_social_urls_check check (cardinality(social_urls) <= 4);
-- Migración: las empresas que ya estaban publicadas en Empresas 4R pasan a ser miembros del Club.
update companies set club_since = created_at where status = 'publicada' and club_since is null;

-- Las fichas ya no se piden con el formulario de antes: ahora se pide entrar en el Club
-- (club_applications). La empresa miembro puede editar su propia ficha.
drop policy if exists "pedir ficha de empresa" on companies;
drop policy if exists "equipo crea empresas" on companies;
create policy "equipo crea empresas" on companies for insert to authenticated with check (is_staff());
drop policy if exists "editar mi ficha del club" on companies;
create policy "editar mi ficha del club" on companies for update to authenticated
  using (profile_id = auth.uid() and status = 'publicada' and not is_blocked())
  with check (profile_id = auth.uid() and status = 'publicada' and not is_blocked());

-- Quien edita su ficha no puede ponerse sellos, publicarse ni cambiar de dueño: eso es del equipo.
create or replace function public.guard_company() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    if tg_op = 'INSERT' then
      new.certifications := '{}';
      new.status := 'pendiente';
      new.club_since := null;
    else
      new.certifications := old.certifications;
      new.status := old.status;
      new.club_since := old.club_since;
      new.profile_id := old.profile_id;
      new.requested_by := old.requested_by;
      new.review_note := old.review_note;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.notify_company_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.requested_by is not null and new.status is distinct from old.status and new.status in ('publicada', 'rechazada') then
    insert into notifications (profile_id, kind, data, url)
    values (new.requested_by, 'empresa',
      jsonb_build_object('name', new.name, 'status', new.status, 'note', new.review_note),
      case when new.status = 'publicada' then '/club/' || new.id else '/mi-espacio' end);
  end if;
  return new;
end $$;

-- Las fotos y el logo de la ficha del Club: el equipo, o la propia empresa en su carpeta club/<su id>/.
drop policy if exists "club sube sus fotos" on storage.objects;
create policy "club sube sus fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'alvelal-fotos' and (storage.foldername(name))[1] = 'club'
    and (storage.foldername(name))[2] = auth.uid()::text and es_miembro_club());
drop policy if exists "club borra sus fotos" on storage.objects;
create policy "club borra sus fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'alvelal-fotos' and (storage.foldername(name))[1] = 'club'
    and (storage.foldername(name))[2] = auth.uid()::text);

-- Exclusiones: actividades que no pueden formar parte del Club (lista editable por el equipo).
create table if not exists club_exclusions (
  id bigserial primary key,
  label text not null unique check (char_length(label) between 3 and 160),
  position int not null default 0,
  created_at timestamptz not null default now()
);
alter table club_exclusions enable row level security;
drop policy if exists "leer exclusiones" on club_exclusions;
create policy "leer exclusiones" on club_exclusions for select using (true);
drop policy if exists "equipo exclusiones" on club_exclusions;
create policy "equipo exclusiones" on club_exclusions for all to authenticated using (is_staff()) with check (is_staff());
-- Lista provisional (se puede cambiar desde el panel: Club AlVelAl › Exclusiones).
insert into club_exclusions (label, position) values
  ('Gasolineras y estaciones de servicio', 0),
  ('Estancos y venta de tabaco o vapeo', 1),
  ('Casas de apuestas, salones de juego y loterías privadas', 2),
  ('Armerías', 3),
  ('Venta de fitosanitarios o fertilizantes químicos de síntesis como actividad principal', 4),
  ('Grandes cadenas y franquicias que no sean del territorio', 5)
on conflict (label) do nothing;

-- Solicitudes para entrar en el Club (formulario provisional: maqueta).
create table if not exists club_applications (
  id bigserial primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  trade_name text not null check (char_length(trade_name) between 2 and 90),
  legal_name text check (char_length(legal_name) <= 120),
  cif text check (char_length(cif) <= 20),
  -- Categoría de empresa (las del Club). Nunca una actividad excluida.
  category text not null check (char_length(category) <= 40 and category not like 'excl:%'),
  municipality_id text references municipalities(id) on delete set null,
  address text check (char_length(address) <= 200),
  web_url text check (web_url is null or web_url ~ '^https?://'),
  social text check (char_length(social) <= 300),
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  phone text check (phone is null or phone ~ '^[0-9 +]{9,15}$'),
  email text not null check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  benefit_kinds text[] not null default '{}' check (benefit_kinds <@ array[
    'porcentaje', 'dos_por_uno', 'regalo', 'precio_socio', 'envio_gratis', 'experiencia', 'otra']::text[]),
  first_benefit text check (char_length(first_benefit) <= 600),
  eco text not null default 'no' check (eco in ('si', 'no', 'en_proceso')),
  declares_no_excluded boolean not null check (declares_no_excluded),
  accepts_rules boolean not null check (accepts_rules),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  review_note text check (char_length(review_note) <= 300),
  company_id bigint references companies(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists club_applications_one_pending on club_applications (profile_id) where status = 'pendiente';
alter table club_applications enable row level security;
drop policy if exists "ver solicitudes club" on club_applications;
create policy "ver solicitudes club" on club_applications for select to authenticated
  using (profile_id = auth.uid() or is_staff());
drop policy if exists "pedir entrar en el club" on club_applications;
create policy "pedir entrar en el club" on club_applications for insert to authenticated
  with check (profile_id = auth.uid() and status = 'pendiente' and review_note is null and company_id is null
    and not is_blocked() and socio_puede('solicitar_club'));
drop policy if exists "equipo revisa solicitudes club" on club_applications;
create policy "equipo revisa solicitudes club" on club_applications for update to authenticated
  using (is_staff()) with check (is_staff());
drop policy if exists "retirar solicitud club" on club_applications;
create policy "retirar solicitud club" on club_applications for delete to authenticated
  using ((profile_id = auth.uid() and status in ('pendiente', 'rechazada')) or is_staff());

-- Descuentos del Club. Cada descuento nuevo o modificado lo revisa el equipo antes de publicarse.
create table if not exists club_discounts (
  id bigserial primary key,
  company_id bigint not null references companies(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 90),
  kind text not null check (kind in ('porcentaje', 'dos_por_uno', 'regalo', 'precio_socio', 'envio_gratis', 'experiencia', 'otra')),
  value text check (char_length(value) <= 30),
  conditions text check (char_length(conditions) <= 600),
  valid_from date,
  valid_until date,
  redeem text check (char_length(redeem) <= 200),
  status text not null default 'pendiente' check (status in ('pendiente', 'publicado', 'rechazado')),
  paused boolean not null default false,
  review_note text check (char_length(review_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_until is null or valid_from is null or valid_until >= valid_from)
);
create index if not exists club_discounts_company_idx on club_discounts (company_id);
alter table club_discounts enable row level security;

-- ¿Es suyo este descuento? (de su empresa del Club)
create or replace function public.es_mi_empresa(cid bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from companies where id = cid and profile_id = auth.uid() and status = 'publicada' and club_since is not null)
$$;

drop policy if exists "leer descuentos" on club_discounts;
create policy "leer descuentos" on club_discounts for select
  using ((status = 'publicado' and not paused and (valid_until is null or valid_until >= current_date)
          and exists (select 1 from companies c where c.id = company_id and c.status = 'publicada'))
         or es_mi_empresa(company_id) or is_staff());
drop policy if exists "crear mis descuentos" on club_discounts;
create policy "crear mis descuentos" on club_discounts for insert to authenticated
  with check (is_staff() or (es_mi_empresa(company_id) and socio_puede('publicar_descuentos') and not is_blocked()));
drop policy if exists "editar mis descuentos" on club_discounts;
create policy "editar mis descuentos" on club_discounts for update to authenticated
  using (is_staff() or (es_mi_empresa(company_id) and not is_blocked()))
  with check (is_staff() or (es_mi_empresa(company_id) and socio_puede('publicar_descuentos') and not is_blocked()));
drop policy if exists "retirar mis descuentos" on club_discounts;
create policy "retirar mis descuentos" on club_discounts for delete to authenticated
  using (is_staff() or es_mi_empresa(company_id));

-- La empresa no puede publicarse sola un descuento: lo nuevo o cambiado vuelve a «pendiente».
-- Pausar y reanudar no necesita revisión.
create or replace function public.guard_discount() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    if tg_op = 'INSERT' then
      new.status := 'pendiente';
      new.review_note := null;
    else
      new.company_id := old.company_id;
      if new.title is distinct from old.title or new.kind is distinct from old.kind or new.value is distinct from old.value
         or new.conditions is distinct from old.conditions or new.valid_from is distinct from old.valid_from
         or new.valid_until is distinct from old.valid_until or new.redeem is distinct from old.redeem then
        new.status := 'pendiente';
        new.review_note := null;
      else
        new.status := old.status;
        new.review_note := old.review_note;
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_discount on club_discounts;
create trigger guard_discount before insert or update on club_discounts
  for each row execute function public.guard_discount();

-- Peticiones de cambio de tipo de socio («pagas la diferencia»). El cobro sigue fuera de la app.
create table if not exists member_upgrades (
  id bigserial primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  from_tipo text not null check (from_tipo in ('colaborador', 'particular', 'empresa')),
  to_tipo text not null check (to_tipo in ('colaborador', 'particular', 'empresa')),
  diferencia int not null check (diferencia > 0),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists member_upgrades_one_pending on member_upgrades (profile_id) where status = 'pendiente';
alter table member_upgrades enable row level security;
drop policy if exists "ver cambios de tipo" on member_upgrades;
create policy "ver cambios de tipo" on member_upgrades for select to authenticated using (profile_id = auth.uid() or is_staff());
drop policy if exists "pedir cambio de tipo" on member_upgrades;
create policy "pedir cambio de tipo" on member_upgrades for insert to authenticated
  with check (profile_id = auth.uid() and status = 'pendiente' and not is_blocked()
    and from_tipo = socio_nivel()  -- tiene que ser socio verificado de ese tipo
    and diferencia = (case to_tipo when 'colaborador' then 20 when 'particular' then 40 else 100 end)
                   - (case from_tipo when 'colaborador' then 20 when 'particular' then 40 else 100 end));
drop policy if exists "equipo cambios de tipo" on member_upgrades;
create policy "equipo cambios de tipo" on member_upgrades for update to authenticated using (is_staff()) with check (is_staff());
drop policy if exists "retirar cambio de tipo" on member_upgrades;
create policy "retirar cambio de tipo" on member_upgrades for delete to authenticated
  using ((profile_id = auth.uid() and status = 'pendiente') or is_staff());

-- ---------- Avisos del Club en la campanita ----------
alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('anuncio', 'alvelal', 'caducidad', 'contacto', 'socio', 'solicitud', 'convocatoria', 'empresa', 'club'));

-- Al equipo: cada solicitud nueva (servicios, plazas, Club, descuentos, cambios de tipo y altas).
create or replace function public.notify_staff(k text, d jsonb, link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (profile_id, kind, data, url)
  select id, k, d || jsonb_build_object('staff', true), link from profiles where role in ('equipo', 'admin')
$$;
revoke all on function public.notify_staff(text, jsonb, text) from public, anon, authenticated;

create or replace function public.notify_staff_new() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text;
begin
  if tg_table_name = 'service_requests' then
    who := coalesce(new.guest_name, (select public_name from profiles where id = new.profile_id));
    perform notify_staff('solicitud', jsonb_build_object('service', new.service, 'status', 'nueva', 'name', who,
      'guest', new.profile_id is null), '/admin/solicitudes');
  elsif tg_table_name = 'club_applications' then
    perform notify_staff('club', jsonb_build_object('what', 'solicitud', 'status', 'nueva', 'name', new.trade_name), '/admin/club');
  elsif tg_table_name = 'club_discounts' then
    if new.status = 'pendiente' and (tg_op = 'INSERT' or old.status is distinct from 'pendiente') then
      perform notify_staff('club', jsonb_build_object('what', 'descuento', 'status', 'nueva', 'name', new.title), '/admin/club#descuentos');
    end if;
  elsif tg_table_name = 'member_upgrades' then
    perform notify_staff('club', jsonb_build_object('what', 'cambio_socio', 'status', 'nueva',
      'name', (select public_name from profiles where id = new.profile_id)), '/admin?estado=cambios');
  elsif tg_table_name = 'profiles' then
    perform notify_staff('socio', jsonb_build_object('status', 'nueva', 'name', new.public_name, 'tipo', new.socio_tipo), '/admin?estado=pendiente');
  end if;
  return new;
end $$;
drop trigger if exists notify_staff_new on service_requests;
create trigger notify_staff_new after insert on service_requests for each row execute function public.notify_staff_new();
drop trigger if exists notify_staff_new on club_applications;
create trigger notify_staff_new after insert on club_applications for each row execute function public.notify_staff_new();
drop trigger if exists notify_staff_new on club_discounts;
create trigger notify_staff_new after insert or update on club_discounts for each row execute function public.notify_staff_new();
drop trigger if exists notify_staff_new on member_upgrades;
create trigger notify_staff_new after insert on member_upgrades for each row execute function public.notify_staff_new();
drop trigger if exists notify_staff_new on profiles;
create trigger notify_staff_new after insert on profiles for each row execute function public.notify_staff_new();

-- A la empresa o a la persona: cuando el equipo revisa su solicitud, su descuento o su cambio de tipo.
create or replace function public.notify_club_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if tg_table_name = 'club_applications' and new.status in ('aprobada', 'rechazada') then
      insert into notifications (profile_id, kind, data, url) values (new.profile_id, 'club',
        jsonb_build_object('what', 'solicitud', 'status', new.status, 'name', new.trade_name, 'note', new.review_note), '/mi-espacio#club');
    elsif tg_table_name = 'club_discounts' and new.status in ('publicado', 'rechazado') then
      insert into notifications (profile_id, kind, data, url)
      select c.profile_id, 'club', jsonb_build_object('what', 'descuento', 'status', new.status, 'name', new.title, 'note', new.review_note), '/mi-espacio#club'
      from companies c where c.id = new.company_id and c.profile_id is not null;
    elsif tg_table_name = 'member_upgrades' and new.status in ('aprobada', 'rechazada') then
      insert into notifications (profile_id, kind, data, url) values (new.profile_id, 'club',
        jsonb_build_object('what', 'cambio_socio', 'status', new.status, 'name', new.to_tipo), '/mi-espacio');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists notify_club_review on club_applications;
create trigger notify_club_review after update on club_applications for each row execute function public.notify_club_review();
drop trigger if exists notify_club_review on club_discounts;
create trigger notify_club_review after update on club_discounts for each row execute function public.notify_club_review();
drop trigger if exists notify_club_review on member_upgrades;
create trigger notify_club_review after update on member_upgrades for each row execute function public.notify_club_review();

-- Los avisos del Club también pueden llegar por correo (a quien lo tenga activado).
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
      and n.kind in ('anuncio', 'alvelal', 'socio', 'solicitud', 'convocatoria', 'empresa', 'club')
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

-- Registro de actividad del equipo en las tablas nuevas.
do $$
declare t text;
begin
  foreach t in array array['fairs', 'club_exclusions', 'club_applications', 'club_discounts', 'member_upgrades'] loop
    execute format('drop trigger if exists log_%1$s on %1$s', t);
    execute format('create trigger log_%1$s after insert or update or delete on %1$s
      for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- ---------- Permisos de acceso de la app ----------
grant select on fairs, club_exclusions, club_discounts, companies to anon;
grant select, insert, update, delete on fairs, club_exclusions, club_applications, club_discounts, member_upgrades to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on function public.socio_nivel(uuid), public.socio_puede(text, text, text[]), public.tiene_eco(uuid),
  public.es_miembro_club(uuid), public.es_mi_empresa(bigint), public.tipos_destinatarios(text), public.fair_state(fairs)
  to anon, authenticated;

-- =====================================================================
-- 6. Datos de ejemplo
-- =====================================================================
-- Fuera los anuncios de ejemplo del tablón: las cuentas ficticias del seed (sus anuncios se van con ellas).
delete from auth.users where email like '%@ejemplo.alvelapp.invalid';

-- Convocatorias de ejemplo: sustituyen a las de antes. Marcadas con es_ejemplo para borrarlas
-- cuando estén las reales:  delete from announcements where es_ejemplo;
alter table announcements disable trigger notify_announcement;
delete from announcements where kind = 'convocatoria'
  and (es_ejemplo or title like 'Ejemplo:%' or title = 'Abierta convocatoria Fondo Semilla');
insert into announcements (title, body, kind, closes_at, destinatarios, requisitos, url, featured, es_ejemplo)
select v.title, v.body, 'convocatoria', current_date + v.dias, v.dest, v.req, '/servicios/convocatorias', false, true
from (values
  ('Fondo Semilla',
   'Convocatoria de ejemplo. Una ayuda pequeña para poner en marcha una práctica regenerativa en tu finca: setos, cubiertas vegetales, charcas o compost.',
   45, 'particulares', '{}'::text[]),
  ('Programa de comercialización conjunta',
   'Convocatoria de ejemplo. Apoyo para lanzar productos con la marca del territorio y llegar a nuevos canales de venta.',
   60, 'empresas', '{}'::text[]),
  ('Formación en manejo regenerativo',
   'Convocatoria de ejemplo. Plazas en un curso práctico de suelo vivo, pastoreo y agua, con visitas a fincas.',
   30, 'ambos', '{}'::text[])
) as v(title, body, dias, dest, req)
where not exists (select 1 from announcements a where a.title = v.title and a.es_ejemplo);
alter table announcements enable trigger notify_announcement;

-- Ferias de ejemplo (borrar cuando estén las reales:  delete from fairs where es_ejemplo;).
-- BIOFACH 2027 y Fruit Attraction 2026 son reales (fechas de sus webs oficiales).
insert into fairs (name, place, starts_on, ends_on, apply_from, apply_until, description, offer, seats, url, destinatarios, requisitos, es_ejemplo)
select * from (values
  ('BIOFACH 2027', 'Núremberg (Alemania)', date '2027-02-16', date '2027-02-19', date '2026-12-01', date '2027-01-20',
   'Feria de ejemplo. La feria mundial de alimentación ecológica: cuatro días con compradores de todo el mundo.',
   'Un espacio en el estand compartido de AlVelAl, con transporte de muestras.', 6, 'https://www.biofach.de',
   'ambos', array['solo_ecologico']::text[], true),
  ('Fruit Attraction 2026', 'IFEMA Madrid', date '2026-10-06', date '2026-10-08', date '2026-07-01', date '2026-09-01',
   'Feria de ejemplo. La gran feria de frutas y hortalizas en Madrid.',
   'Plazas en el pabellón compartido del territorio.', 8, 'https://www.ifema.es/fruit-attraction',
   'ambos', array['solo_vegetal']::text[], true),
  ('Feria aromáticas', 'Por confirmar', null::date, null::date, null::date, null::date,
   'Feria de ejemplo. Encuentro de plantas aromáticas y aceites esenciales.',
   'Espacio en el estand compartido.', null::int, null::text,
   'ambos', array['solo_aromaticas', 'solo_eco_regenerativa']::text[], true),
  ('Feria turismo', 'Por confirmar', null::date, null::date, null::date, null::date,
   'Feria de ejemplo. Feria de turismo rural y de naturaleza.',
   'Mostrador compartido para alojamientos y experiencias del territorio.', null::int, null::text,
   'empresas', array['solo_turismo']::text[], true)
) as v(name, place, starts_on, ends_on, apply_from, apply_until, description, offer, seats, url, destinatarios, requisitos, es_ejemplo)
where not exists (select 1 from fairs f where f.name = v.name);

-- Los cambios de datos de ejemplo no cuentan como actividad del equipo.
delete from activity_log where actor_id is null and table_name in ('announcements', 'fairs', 'club_exclusions');
