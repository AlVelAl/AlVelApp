-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene los avisos por correo (0006). Para el proyecto que ya tiene la 0005.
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
