-- =====================================================================
-- Alvelapp · Banco de maquinaria (16-12-2026, pedido por Miguel)
-- La lista de máquinas pasa a ser exactamente esta:
--   Esparcidor de estiércol con sónar de gran capacidad
--   Pala autocargable – Rejón
--   Pala autocargable – Disco esparcidor
--   Trituradora
--   Desbrozadora 2100
--   Desbrozadora 2300
-- Las demás se quitan (sus reservas se quedan sin máquina; no se borran).
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

delete from machines where name not in (
  'Esparcidor de estiércol con sónar de gran capacidad',
  'Pala autocargable – Rejón',
  'Pala autocargable – Disco esparcidor',
  'Trituradora',
  'Desbrozadora 2100',
  'Desbrozadora 2300');

insert into machines (name, description, available, position)
select 'Esparcidor de estiércol con sónar de gran capacidad', 'Esparce estiércol y compost; el sónar ajusta la dosis. Gran capacidad.', true, 0
 where not exists (select 1 from machines where name = 'Esparcidor de estiércol con sónar de gran capacidad');
update machines set position = 0 where name = 'Esparcidor de estiércol con sónar de gran capacidad';

insert into machines (name, description, available, position)
select 'Pala autocargable – Rejón', 'Pala que se carga sola, con rejón para mover pacas y fardos.', true, 1
 where not exists (select 1 from machines where name = 'Pala autocargable – Rejón');
update machines set position = 1 where name = 'Pala autocargable – Rejón';

insert into machines (name, description, available, position)
select 'Pala autocargable – Disco esparcidor', 'Pala que se carga sola, con disco para esparcir compost y enmiendas.', true, 2
 where not exists (select 1 from machines where name = 'Pala autocargable – Disco esparcidor');
update machines set position = 2 where name = 'Pala autocargable – Disco esparcidor';

insert into machines (name, description, available, position)
select 'Trituradora', 'Tritura restos de poda y de cubierta vegetal para devolverlos al suelo.', true, 3
 where not exists (select 1 from machines where name = 'Trituradora');
update machines set position = 3 where name = 'Trituradora';

insert into machines (name, description, available, position)
select 'Desbrozadora 2100', 'Desbrozadora de 2,10 m de ancho para cubiertas y lindes.', true, 4
 where not exists (select 1 from machines where name = 'Desbrozadora 2100');
update machines set position = 4 where name = 'Desbrozadora 2100';

insert into machines (name, description, available, position)
select 'Desbrozadora 2300', 'Desbrozadora de 2,30 m de ancho para cubiertas y lindes.', true, 5
 where not exists (select 1 from machines where name = 'Desbrozadora 2300');
update machines set position = 5 where name = 'Desbrozadora 2300';

-- Los cambios de datos de ejemplo no cuentan como actividad del equipo.
delete from activity_log where actor_id is null and table_name = 'machines';
