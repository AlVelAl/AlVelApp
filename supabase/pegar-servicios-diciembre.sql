-- =====================================================================
-- ARCHIVO PARA PEGAR EN SUPABASE (SQL Editor > New query > Run).
-- Contiene los cambios de Servicios del 15-12 (0010): convocatoria Fondo Semilla y esparcidora en vez de tractores. Para el proyecto que ya tiene la 0009.
-- Se puede ejecutar más de una vez sin romper nada.
-- Generado por scripts/generate-seed.ts: no editar a mano.
-- =====================================================================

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
