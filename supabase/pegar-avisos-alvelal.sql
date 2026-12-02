-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene los tipos de aviso de AlVelAl (0004). Para el proyecto que ya tiene los ajustes y avisos.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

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
