-- =====================================================================
-- Prueba de permisos de la Fase 3 (solicitudes, convocatorias, proyectos
-- y Empresas 4R). Se puede pegar en el editor SQL de Supabase: lo hace
-- todo dentro de una transacción y lo deshace al final.
-- Resultado esperado: una lista de "OK" y ningún "FALLO".
-- =====================================================================
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000003a1', 'f3-usuaria@alvelapp.invalid', '{"public_name":"Usuaria F3","municipality_id":"baza"}'),
  ('00000000-0000-0000-0000-0000000003b2', 'f3-otra@alvelapp.invalid', '{"public_name":"Otra F3"}'),
  ('00000000-0000-0000-0000-0000000003c3', 'f3-equipo@alvelapp.invalid', '{"public_name":"Equipo F3"}'),
  ('00000000-0000-0000-0000-0000000003e5', 'f3-bloqueada@alvelapp.invalid', '{"public_name":"Bloqueada F3"}');
update profiles set role = 'equipo' where id = '00000000-0000-0000-0000-0000000003c3';
update profiles set blocked_at = now() where id = '00000000-0000-0000-0000-0000000003e5';
insert into projects (id, title, summary, published) values
  (900001, 'Proyecto visible', 'Un proyecto publicado de prueba', true),
  (900002, 'Proyecto oculto', 'Un proyecto oculto de prueba', false);
insert into companies (id, name, summary, status) values
  (900001, 'Empresa publicada', 'Una empresa publicada de prueba', 'publicada'),
  (900002, 'Empresa pendiente', 'Una empresa pendiente de prueba', 'pendiente');
insert into machines (id, name) values (900001, 'Máquina de prueba');
alter table announcements disable trigger notify_announcement;
insert into announcements (id, title, kind, closes_at) values
  (900001, 'Convocatoria que cierra pronto', 'convocatoria', current_date + 3),
  (900002, 'Convocatoria que cierra tarde', 'convocatoria', current_date + 40);
alter table announcements enable trigger notify_announcement;

create temp table resultados (prueba text, ok boolean);
grant all on resultados to anon, authenticated;

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  if uid is null then execute 'set local role anon'; else execute 'set local role authenticated'; end if;
end $$;

-- ---------- Sin cuenta ----------
select pg_temp.como(null);
insert into resultados select 'Sin cuenta: ve proyectos publicados y no los ocultos',
  (select count(*) filter (where id = 900001) = 1 and count(*) filter (where id = 900002) = 0 from projects);
insert into resultados select 'Sin cuenta: ve empresas publicadas y no las pendientes',
  (select count(*) filter (where id = 900001) = 1 and count(*) filter (where id = 900002) = 0 from companies);
insert into resultados select 'Sin cuenta: ve la maquinaria', (select count(*) > 0 from machines);
do $$ begin
  insert into service_requests (profile_id, service, message) values ('00000000-0000-0000-0000-0000000003a1', 'asesoramiento', 'Intento sin cuenta');
  insert into resultados values ('Sin cuenta: NO puede pedir servicios', false);
exception when others then insert into resultados values ('Sin cuenta: NO puede pedir servicios', true); end $$;

-- ---------- Usuaria ----------
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000003a1');
insert into service_requests (id, profile_id, service, message, machine_id) values
  (900001, '00000000-0000-0000-0000-0000000003a1', 'maquinaria', 'Necesito la sembradora en marzo', 900001);
insert into resultados select 'Usuaria: puede pedir un servicio', (select count(*) = 1 from service_requests where id = 900001);
do $$ begin
  insert into service_requests (profile_id, service, message, status) values ('00000000-0000-0000-0000-0000000003a1', 'ciar', 'Ya resuelta por mí', 'resuelta');
  insert into resultados values ('Usuaria: NO puede crear una solicitud ya resuelta', false);
exception when others then insert into resultados values ('Usuaria: NO puede crear una solicitud ya resuelta', true); end $$;
do $$ begin
  insert into service_requests (profile_id, service, message) values ('00000000-0000-0000-0000-0000000003b2', 'ciar', 'A nombre de otra persona');
  insert into resultados values ('Usuaria: NO puede pedir a nombre de otra', false);
exception when others then insert into resultados values ('Usuaria: NO puede pedir a nombre de otra', true); end $$;
update service_requests set status = 'resuelta', reply = 'Me lo respondo yo' where id = 900001;
insert into resultados select 'Usuaria: NO puede cambiar el estado de su solicitud',
  (select status = 'nueva' and reply is null from service_requests where id = 900001);
do $$ begin
  for i in 1..5 loop
    insert into service_requests (profile_id, service, message) values ('00000000-0000-0000-0000-0000000003a1', 'asesoramiento', 'Solicitud número ' || i);
  end loop;
  insert into resultados values ('Usuaria: límite de 5 solicitudes al día', false);
exception when others then insert into resultados values ('Usuaria: límite de 5 solicitudes al día', sqlerrm like '%límite%'); end $$;
do $$ begin
  insert into projects (title, summary) values ('Proyecto intruso', 'No debería poder crearlo');
  insert into resultados values ('Usuaria: NO puede crear proyectos', false);
exception when others then insert into resultados values ('Usuaria: NO puede crear proyectos', true); end $$;
do $$ begin
  insert into machines (name) values ('Máquina intrusa');
  insert into resultados values ('Usuaria: NO puede añadir máquinas', false);
exception when others then insert into resultados values ('Usuaria: NO puede añadir máquinas', true); end $$;
do $$ begin
  insert into storage.objects (bucket_id, name) values ('alvelal-fotos', 'proyectos/intrusa.webp');
  insert into resultados values ('Usuaria: NO puede subir fotos de proyectos', false);
exception when others then insert into resultados values ('Usuaria: NO puede subir fotos de proyectos', true); end $$;

-- Pide su ficha de empresa: queda pendiente y sin sellos aunque intente ponérselos.
insert into companies (id, name, summary, status, certifications, requested_by, profile_id) values
  (900003, 'Mi empresa', 'Una empresa que pide aparecer', 'pendiente', array['eco_regenerativa'], '00000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-0000000003a1');
insert into resultados select 'Usuaria: puede pedir su ficha, sin sellos', (select status = 'pendiente' and certifications = '{}' from companies where id = 900003);
do $$ begin
  insert into companies (name, summary, status, requested_by, profile_id) values ('Me publico sola', 'Intento publicar directamente', 'publicada', '00000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-0000000003a1');
  insert into resultados values ('Usuaria: NO puede publicarse sola', false);
exception when others then insert into resultados values ('Usuaria: NO puede publicarse sola', true); end $$;
do $$ begin
  insert into companies (name, summary, requested_by, profile_id) values ('Para otra cuenta', 'A nombre de otra cuenta', '00000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-0000000003b2');
  insert into resultados values ('Usuaria: NO puede pedir ficha para otra cuenta', false);
exception when others then insert into resultados values ('Usuaria: NO puede pedir ficha para otra cuenta', true); end $$;
update companies set status = 'publicada' where id = 900003;
insert into resultados select 'Usuaria: NO puede aprobar su propia ficha', (select status = 'pendiente' from companies where id = 900003);

-- «Avísame»
insert into call_reminders (profile_id, announcement_id) values ('00000000-0000-0000-0000-0000000003a1', 900001), ('00000000-0000-0000-0000-0000000003a1', 900002);
insert into resultados select 'Usuaria: puede seguir convocatorias', (select count(*) = 2 from call_reminders);
do $$ begin
  perform notify_call_reminders(5);
  insert into resultados values ('Usuaria: NO puede lanzar los recordatorios', false);
exception when others then insert into resultados values ('Usuaria: NO puede lanzar los recordatorios', true); end $$;
insert into user_settings (profile_id, notify_alvelal, notify_calls, email_avisos) values ('00000000-0000-0000-0000-0000000003a1', false, true, true);

-- ---------- Otra persona ----------
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000003b2');
insert into resultados select 'Otra: NO ve solicitudes ajenas', (select count(*) = 0 from service_requests);
insert into resultados select 'Otra: NO ve peticiones de empresa ajenas', (select count(*) = 0 from companies where id = 900003);
insert into resultados select 'Otra: NO ve recordatorios ajenos', (select count(*) = 0 from call_reminders);
insert into user_settings (profile_id, notify_alvelal, notify_calls) values ('00000000-0000-0000-0000-0000000003b2', false, false);

-- ---------- Bloqueada ----------
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000003e5');
do $$ begin
  insert into service_requests (profile_id, service, message) values ('00000000-0000-0000-0000-0000000003e5', 'asesoramiento', 'Cuenta bloqueada');
  insert into resultados values ('Bloqueada: NO puede pedir servicios', false);
exception when others then insert into resultados values ('Bloqueada: NO puede pedir servicios', true); end $$;

-- ---------- Equipo ----------
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000003c3');
insert into resultados select 'Equipo: ve las solicitudes de todos', (select count(*) >= 1 from service_requests where id = 900001);
update service_requests set status = 'en_marcha', reply = 'Te llamamos el lunes' where id = 900001;
reset role;
insert into resultados select 'Equipo: responde y queda quién y cuándo',
  (select status = 'en_marcha' and replied_by = '00000000-0000-0000-0000-0000000003c3' and replied_at is not null from service_requests where id = 900001);
insert into resultados select 'Avisos: la usuaria recibe la respuesta de su solicitud',
  (select count(*) = 1 from notifications where profile_id = '00000000-0000-0000-0000-0000000003a1' and kind = 'solicitud' and data->>'reply' = 'Te llamamos el lunes');
select pg_temp.como('00000000-0000-0000-0000-0000000003c3');
do $$ begin
  update service_requests set message = 'Cambiado por el equipo' where id = 900001;
  insert into resultados values ('Equipo: NO puede cambiar lo que escribió la persona', false);
exception when others then insert into resultados values ('Equipo: NO puede cambiar lo que escribió la persona', true); end $$;
insert into projects (title, summary, retornos) values ('Proyecto del equipo', 'Creado desde el panel', array['natural']);
insert into resultados select 'Equipo: puede crear proyectos', (select count(*) = 1 from projects where title = 'Proyecto del equipo');
do $$ begin
  insert into projects (title, summary, retornos) values ('Retorno raro', 'Con un retorno que no existe', array['otro']);
  insert into resultados values ('Proyectos: solo los 4 retornos', false);
exception when others then insert into resultados values ('Proyectos: solo los 4 retornos', true); end $$;
insert into storage.objects (bucket_id, name) values ('alvelal-fotos', 'proyectos/buena.webp');
insert into resultados select 'Equipo: puede subir fotos de proyectos', true;
update companies set status = 'publicada', certifications = array['eco_regenerativa'] where id = 900003;
reset role;
insert into resultados select 'Equipo: publica la ficha con su sello', (select status = 'publicada' and certifications = array['eco_regenerativa'] from companies where id = 900003);
insert into resultados select 'Avisos: la empresa recibe que se ha publicado',
  (select count(*) = 1 from notifications where profile_id = '00000000-0000-0000-0000-0000000003a1' and kind = 'empresa');

-- Convocatoria nueva: llega a quien pidió «Avísame de las nuevas» aunque no quiera avisos de AlVelAl.
select pg_temp.como('00000000-0000-0000-0000-0000000003c3');
insert into announcements (title, kind, created_by) values ('Convocatoria nueva de prueba', 'convocatoria', '00000000-0000-0000-0000-0000000003c3');
insert into announcements (title, kind, created_by) values ('Aviso general de prueba', 'aviso', '00000000-0000-0000-0000-0000000003c3');
reset role;
insert into resultados select 'Avisos: convocatoria nueva llega a quien pidió las nuevas',
  (select count(*) = 1 from notifications where profile_id = '00000000-0000-0000-0000-0000000003a1' and title = 'Convocatoria nueva de prueba');
insert into resultados select 'Avisos: un aviso general NO le llega (lo desactivó)',
  (select count(*) = 0 from notifications where profile_id = '00000000-0000-0000-0000-0000000003a1' and title = 'Aviso general de prueba');
insert into resultados select 'Avisos: la convocatoria NO llega a quien no quiere ninguno',
  (select count(*) = 0 from notifications where profile_id = '00000000-0000-0000-0000-0000000003b2' and title = 'Convocatoria nueva de prueba');

-- Recordatorios de cierre (los lanza la tarea diaria con la clave de servicio).
select notify_call_reminders(5);
insert into resultados select 'Avísame: aviso de la que cierra en 3 días',
  (select count(*) = 1 from notifications where profile_id = '00000000-0000-0000-0000-0000000003a1' and kind = 'convocatoria' and data->>'title' = 'Convocatoria que cierra pronto');
insert into resultados select 'Avísame: todavía no de la que cierra en 40 días',
  (select count(*) = 0 from notifications where kind = 'convocatoria' and data->>'title' = 'Convocatoria que cierra tarde');
select notify_call_reminders(5);
insert into resultados select 'Avísame: no se repite el aviso',
  (select count(*) = 1 from notifications where kind = 'convocatoria' and data->>'title' = 'Convocatoria que cierra pronto');
insert into resultados select 'Correo: las respuestas y recordatorios salen por correo a quien lo pidió',
  (select count(*) filter (where kind = 'solicitud') = 1 and count(*) filter (where kind = 'convocatoria') = 1
   from claim_email_notifications(90) where email = 'f3-usuaria@alvelapp.invalid');

-- La usuaria retira solicitudes nuevas, pero no las que ya están en marcha.
select pg_temp.como('00000000-0000-0000-0000-0000000003a1');
delete from service_requests where id = 900001;
insert into resultados select 'Usuaria: NO puede borrar una solicitud en marcha', (select count(*) = 1 from service_requests where id = 900001);

-- ---------- Calendario del banco de maquinaria (0008) ----------
reset role;
insert into machines (id, name, available) values (900002, 'Máquina en reparación', false);
select pg_temp.como('00000000-0000-0000-0000-0000000003b2');
insert into service_requests (id, profile_id, service, message, machine_id, start_date, end_date) values
  (900010, '00000000-0000-0000-0000-0000000003b2', 'maquinaria', 'Reserva de prueba del calendario', 900001, current_date + 10, current_date + 12);
insert into resultados select 'Calendario: se puede reservar días libres', (select count(*) = 1 from service_requests where id = 900010);
do $$ begin
  insert into service_requests (profile_id, service, message, machine_id, start_date, end_date)
  values ('00000000-0000-0000-0000-0000000003b2', 'maquinaria', 'Se solapa con la otra', 900001, current_date + 12, current_date + 14);
  insert into resultados values ('Calendario: NO se pueden pedir días ya pedidos', false);
exception when others then insert into resultados values ('Calendario: NO se pueden pedir días ya pedidos', sqlerrm like '%ya están pedidas%'); end $$;
insert into service_requests (profile_id, service, message, machine_id, start_date, end_date)
  values ('00000000-0000-0000-0000-0000000003b2', 'maquinaria', 'Justo al día siguiente', 900001, current_date + 13, current_date + 13);
insert into resultados select 'Calendario: se puede pedir el día siguiente a otra reserva', true;
do $$ begin
  insert into service_requests (profile_id, service, message, machine_id, start_date, end_date)
  values ('00000000-0000-0000-0000-0000000003b2', 'maquinaria', 'Un día que ya pasó', 900001, current_date - 2, current_date - 1);
  insert into resultados values ('Calendario: NO se pueden pedir días pasados', false);
exception when others then insert into resultados values ('Calendario: NO se pueden pedir días pasados', true); end $$;
do $$ begin
  insert into service_requests (profile_id, service, message, machine_id, start_date, end_date)
  values ('00000000-0000-0000-0000-0000000003b2', 'maquinaria', 'Máquina en reparación', 900002, current_date + 20, current_date + 21);
  insert into resultados values ('Calendario: NO se puede pedir una máquina no disponible', false);
exception when others then insert into resultados values ('Calendario: NO se puede pedir una máquina no disponible', true); end $$;
reset role; select pg_temp.como(null);
insert into resultados select 'Calendario: sin cuenta se ven los días ocupados (sin quién)',
  (select count(*) = 2 from machine_busy(current_date, current_date + 30) where machine_id = 900001);
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000003c3');
update service_requests set status = 'resuelta' where id = 900010;
reset role; select pg_temp.como(null);
insert into resultados select 'Calendario: una reserva resuelta deja libres los días',
  (select count(*) = 1 from machine_busy(current_date, current_date + 30) where machine_id = 900001);

reset role;
select case when ok then 'OK' else 'FALLO' end as resultado, prueba from resultados;
rollback;
