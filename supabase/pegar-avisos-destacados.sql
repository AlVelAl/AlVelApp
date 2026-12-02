-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene los avisos destacados del inicio (0005). Para el proyecto que ya tiene la 0004.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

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
