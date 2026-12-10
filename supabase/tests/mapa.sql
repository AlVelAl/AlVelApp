-- =====================================================================
-- Prueba de permisos del mapa (Fase 4). Se puede pegar en el editor SQL
-- de Supabase: lo hace todo dentro de una transacción y lo deshace al final.
-- Resultado esperado: una lista de "OK" y ningún "FALLO".
-- =====================================================================
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000004a1', 'f4-usuaria@alvelapp.invalid', '{"public_name":"Usuaria F4","municipality_id":"baza"}'),
  ('00000000-0000-0000-0000-0000000004b2', 'f4-otra@alvelapp.invalid', '{"public_name":"Otra F4"}'),
  ('00000000-0000-0000-0000-0000000004c3', 'f4-equipo@alvelapp.invalid', '{"public_name":"Equipo F4"}');
update profiles set role = 'equipo' where id = '00000000-0000-0000-0000-0000000004c3';
insert into map_points (id, kind, title, lat, lng, published) values
  (900001, 'finca', 'Punto visible', 37.5, -2.7, true),
  (900002, 'finca', 'Punto oculto', 37.5, -2.7, false);

create temp table resultados (prueba text, ok boolean);
grant all on resultados to anon, authenticated;

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  if uid is null then execute 'set local role anon'; else execute 'set local role authenticated'; end if;
end $$;

-- ---------- Sin cuenta ----------
select pg_temp.como(null);
insert into resultados select 'Sin cuenta: ve los puntos publicados y no los ocultos',
  (select count(*) filter (where id = 900001) = 1 and count(*) filter (where id = 900002) = 0 from map_points);
insert into resultados select 'Sin cuenta: ve los cuatro objetivos', (select count(*) = 4 from map_goals);

-- ---------- Usuaria ----------
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000004a1');
do $$ begin
  insert into map_points (kind, title, lat, lng) values ('finca', 'Mi finca', 37.5, -2.7);
  insert into resultados values ('Usuaria: NO puede añadir puntos', false);
exception when others then insert into resultados values ('Usuaria: NO puede añadir puntos', true); end $$;
update map_goals set current = 99999 where retorno = 'natural';
insert into resultados select 'Usuaria: NO puede cambiar objetivos', (select current <> 99999 from map_goals where retorno = 'natural');
update profiles set avatar = 'pastora', show_on_map = true where id = '00000000-0000-0000-0000-0000000004a1';
insert into resultados select 'Usuaria: puede elegir su avatar y salir en el mapa',
  (select avatar = 'pastora' and show_on_map from profiles where id = '00000000-0000-0000-0000-0000000004a1');
update profiles set avatar = 'agricultor' where id = '00000000-0000-0000-0000-0000000004b2';
insert into resultados select 'Usuaria: NO puede cambiar el avatar de otra',
  (select avatar is null from profiles where id = '00000000-0000-0000-0000-0000000004b2');
do $$ begin
  update profiles set avatar = 'dragon' where id = '00000000-0000-0000-0000-0000000004a1';
  insert into resultados values ('Avatar: solo los de la lista', false);
exception when others then insert into resultados values ('Avatar: solo los de la lista', true); end $$;

-- ---------- Equipo ----------
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000004c3');
insert into map_points (id, kind, title, lat, lng) values (900003, 'coloquios', 'Coloquio de prueba', 37.8, -2.5);
insert into resultados select 'Equipo: puede añadir puntos', (select count(*) = 1 from map_points where id = 900003);
insert into resultados select 'Equipo: ve los puntos ocultos', (select count(*) = 1 from map_points where id = 900002);
update map_goals set current = 7000 where retorno = 'natural';
insert into resultados select 'Equipo: puede cambiar objetivos', (select current = 7000 from map_goals where retorno = 'natural');
do $$ begin
  insert into map_points (kind, title, lat, lng) values ('dragones', 'Tipo raro', 37.8, -2.5);
  insert into resultados values ('Puntos: solo tipos de la leyenda', false);
exception when others then insert into resultados values ('Puntos: solo tipos de la leyenda', true); end $$;
do $$ begin
  insert into map_points (kind, title, lat, lng) values ('finca', 'En Madrid', 40.4, -3.7);
  insert into resultados values ('Puntos: solo en la zona del territorio', false);
exception when others then insert into resultados values ('Puntos: solo en la zona del territorio', true); end $$;
insert into announcements (id, title, kind, map_kind, lat, lng, created_by) values (900001, 'Plantación de prueba', 'aviso', 'plantacion', 37.4, -2.8, '00000000-0000-0000-0000-0000000004c3');
insert into resultados select 'Equipo: puede publicar una noticia con lugar en el mapa', (select map_kind = 'plantacion' from announcements where id = 900001);
delete from map_points where id = 900003;
insert into resultados select 'Equipo: puede borrar puntos', (select count(*) = 0 from map_points where id = 900003);

reset role;
select case when ok then 'OK' else 'FALLO' end as resultado, prueba from resultados;
rollback;
