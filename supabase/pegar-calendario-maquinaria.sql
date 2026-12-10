-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene el calendario del banco de maquinaria (0008) y las máquinas del banco. Para el proyecto que ya tiene la Fase 3.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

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
