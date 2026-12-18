-- =====================================================================
-- Prueba de permisos: comprueba que la base de datos protege los datos
-- aunque alguien se salte la app. Se puede pegar en el editor SQL de
-- Supabase: lo hace todo dentro de una transacción y lo deshace al final.
-- Resultado esperado: una lista de "OK" y ningún "FALLO".
-- =====================================================================
begin;

-- Tres personas de prueba: una normal, una del equipo y una admin.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'prueba-usuaria@alvelapp.invalid', '{"public_name":"Usuaria Prueba","municipality_id":"baza"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'prueba-otra@alvelapp.invalid', '{"public_name":"Otra Prueba","municipality_id":"orce"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'prueba-equipo@alvelapp.invalid', '{"public_name":"Equipo Prueba"}'),
  ('00000000-0000-0000-0000-0000000000d4', 'prueba-admin@alvelapp.invalid', '{"public_name":"Admin Prueba"}'),
  ('00000000-0000-0000-0000-0000000000e5', 'prueba-bloqueada@alvelapp.invalid', '{"public_name":"Bloqueada Prueba"}'),
  ('00000000-0000-0000-0000-0000000000f6', 'prueba-f@alvelapp.invalid', '{"public_name":"Vecina F"}'),
  ('00000000-0000-0000-0000-0000000000a7', 'prueba-g@alvelapp.invalid', '{"public_name":"Vecino G"}');
-- Desde la 0012 solo los socios tienen cuenta: las personas de prueba son socias particulares verificadas.
update profiles set member_status = 'verificado', socio_tipo = 'particular' where id::text like '00000000-0000-0000-0000-%';
update profiles set role = 'equipo' where id = '00000000-0000-0000-0000-0000000000c3';
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000d4';
insert into listings (id, author_id, type, category_id, title, description, municipality_id)
values ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000b2', 'ofrezco', 'producto', 'Anuncio de la otra', 'Descripción de prueba', 'orce'),
       ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000b2', 'ofrezco', 'producto', 'Otro anuncio de la otra', 'Con teléfono', 'orce'),
       ('00000000-0000-0000-0000-00000000cccc', '00000000-0000-0000-0000-0000000000e5', 'ofrezco', 'producto', 'Anuncio de la bloqueada', 'No debería verse', 'baza');
insert into listing_contacts (listing_id, phone) values ('00000000-0000-0000-0000-00000000bbbb', '600 000 000');
-- Fase 2: una cuenta bloqueada y límite de mensajes conocido
update profiles set blocked_at = now(), blocked_reason = 'Prueba' where id = '00000000-0000-0000-0000-0000000000e5';
update app_settings set max_messages_per_day = 10, reports_to_hide = 3 where id = 1;

create temp table resultados (prueba text, ok boolean);
grant all on resultados to anon, authenticated;

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  if uid is null then execute 'set local role anon'; else execute 'set local role authenticated'; end if;
end $$;

-- 1. Sin cuenta se puede leer el tablón
select pg_temp.como(null);
insert into resultados select 'Sin cuenta: puede leer el tablón', (select count(*) > 0 from listings);
-- 2. Sin cuenta no se puede publicar
do $$ begin
  insert into listings (author_id, type, category_id, title, description, municipality_id)
  values ('00000000-0000-0000-0000-0000000000a1', 'ofrezco', 'producto', 'Intruso', 'No debería entrar', 'baza');
  insert into resultados values ('Sin cuenta: NO puede publicar', false);
exception when others then insert into resultados values ('Sin cuenta: NO puede publicar', true); end $$;
-- 3. Sin cuenta no ve correos
insert into resultados select 'Sin cuenta: NO ve correos', (select count(*) = 0 from profiles_private);

-- Como usuaria normal
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
do $$ begin
  insert into listings (author_id, type, category_id, title, description, municipality_id)
  values ('00000000-0000-0000-0000-0000000000a1', 'busco', 'servicio', 'Busco poda', 'Anuncio propio de prueba', 'baza');
  insert into resultados values ('Usuaria: puede publicar a su nombre', true);
exception when others then insert into resultados values ('Usuaria: puede publicar a su nombre', false); end $$;
do $$ begin
  insert into listings (author_id, type, category_id, title, description, municipality_id)
  values ('00000000-0000-0000-0000-0000000000b2', 'busco', 'servicio', 'Suplantación', 'A nombre de otra persona', 'baza');
  insert into resultados values ('Usuaria: NO puede publicar a nombre de otra', false);
exception when others then insert into resultados values ('Usuaria: NO puede publicar a nombre de otra', true); end $$;
update listings set title = 'Cambiado por intrusa' where id = '00000000-0000-0000-0000-00000000aaaa';
insert into resultados select 'Usuaria: NO puede cambiar anuncios ajenos',
  (select title from listings where id = '00000000-0000-0000-0000-00000000aaaa') = 'Anuncio de la otra';
insert into resultados select 'Usuaria: solo ve su propio correo',
  (select count(*) = 1 and bool_and(id = '00000000-0000-0000-0000-0000000000a1') from profiles_private);
do $$ begin
  update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into resultados values ('Usuaria: NO puede hacerse admin', false);
exception when others then insert into resultados values ('Usuaria: NO puede hacerse admin', true); end $$;
do $$ begin
  update profiles set member_status = 'no_socio' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into resultados values ('Usuaria: NO puede cambiarse el estado de socia', false);
exception when others then insert into resultados values ('Usuaria: NO puede cambiarse el estado de socia', true); end $$;
do $$ begin
  update profiles set socio_tipo = 'empresa' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into resultados values ('Usuaria: NO puede cambiarse el tipo de socio', false);
exception when others then insert into resultados values ('Usuaria: NO puede cambiarse el tipo de socio', true); end $$;
update profiles set public_name = 'Hackeada' where id = '00000000-0000-0000-0000-0000000000b2';
insert into resultados select 'Usuaria: NO puede cambiar el perfil de otra',
  (select public_name from profiles where id = '00000000-0000-0000-0000-0000000000b2') = 'Otra Prueba';
insert into resultados select 'Usuaria: NO ve el registro de actividad', (select count(*) = 0 from activity_log);
update app_settings set donate_url = 'https://estafa.example' where id = 1;
insert into resultados select 'Usuaria: NO puede cambiar los enlaces', coalesce((select donate_url from app_settings where id = 1), '') <> 'https://estafa.example';

-- Como equipo
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
insert into resultados select 'Equipo: ve los correos para gestionar socios', (select count(*) >= 3 from profiles_private);
do $$ begin
  update profiles set member_status = 'verificado' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into resultados values ('Equipo: puede verificar socios', true);
exception when others then insert into resultados values ('Equipo: puede verificar socios', false); end $$;
do $$ begin
  update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000c3';
  insert into resultados values ('Equipo: NO puede darse rol de admin', false);
exception when others then insert into resultados values ('Equipo: NO puede darse rol de admin', true); end $$;
update listings set status = 'oculto' where id = '00000000-0000-0000-0000-00000000aaaa';
insert into resultados select 'Equipo: puede ocultar anuncios', (select status = 'oculto' from listings where id = '00000000-0000-0000-0000-00000000aaaa');
insert into resultados select 'Equipo: ve el registro de actividad', (select count(*) > 0 from activity_log);

-- Sin cuenta, el anuncio oculto ya no se ve
reset role; select pg_temp.como(null);
insert into resultados select 'Sin cuenta: NO ve anuncios ocultos', (select count(*) = 0 from listings where id = '00000000-0000-0000-0000-00000000aaaa');

-- ===== Fase 2: teléfono, contacto, denuncias y bloqueos =====
reset role; select pg_temp.como(null);
-- Desde la 0012 el teléfono que el anunciante decide enseñar se ve también sin cuenta.
insert into resultados select 'Sin cuenta: ve el teléfono que enseña el anunciante', (select count(*) >= 1 from listing_contacts);
insert into resultados select 'Sin cuenta: NO ve anuncios de cuentas bloqueadas', (select count(*) = 0 from listings where id = '00000000-0000-0000-0000-00000000cccc');
do $$ begin
  insert into contact_log (listing_id, sender_id) values ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000a1');
  insert into resultados values ('Sin cuenta: NO puede enviar mensajes', false);
exception when others then insert into resultados values ('Sin cuenta: NO puede enviar mensajes', true); end $$;

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into resultados select 'Con cuenta: ve el teléfono de un anuncio', (select count(*) = 1 from listing_contacts where listing_id = '00000000-0000-0000-0000-00000000bbbb');
do $$ begin
  insert into contact_log (listing_id, sender_id) select id, '00000000-0000-0000-0000-0000000000a1' from listings where author_id = '00000000-0000-0000-0000-0000000000a1' limit 1;
  insert into resultados values ('Usuaria: NO puede escribirse a sí misma', false);
exception when others then insert into resultados values ('Usuaria: NO puede escribirse a sí misma', true); end $$;
do $$ declare n int := 0; begin
  for i in 1..15 loop
    begin
      insert into contact_log (listing_id, sender_id) values ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000a1');
      n := n + 1;
    exception when others then null; end;
  end loop;
  insert into resultados values ('Usuaria: máximo 10 mensajes al día', n = 10);
end $$;
do $$ begin
  insert into listing_contacts (listing_id, phone) values ('00000000-0000-0000-0000-00000000aaaa', '611 111 111');
  insert into resultados values ('Usuaria: NO puede poner teléfono en anuncio ajeno', false);
exception when others then insert into resultados values ('Usuaria: NO puede poner teléfono en anuncio ajeno', true); end $$;
insert into reports (listing_id, reporter_id, reason) values ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000a1', 'spam');
do $$ begin
  insert into reports (listing_id, reporter_id, reason) values ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000a1', 'spam');
  insert into resultados values ('Usuaria: NO puede denunciar dos veces el mismo anuncio', false);
exception when others then insert into resultados values ('Usuaria: NO puede denunciar dos veces el mismo anuncio', true); end $$;

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000f6');
insert into reports (listing_id, reporter_id, reason) values ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000f6', 'fraude');
insert into resultados select 'Usuaria: NO ve denuncias de otras personas', (select count(*) = 1 from reports);
insert into resultados select 'Con 2 denuncias el anuncio sigue visible', (select count(*) = 1 from listings where id = '00000000-0000-0000-0000-00000000bbbb');
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
insert into reports (listing_id, reporter_id, reason) values ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000a7', 'otro');
insert into resultados select 'Con 3 denuncias el anuncio se oculta', (select count(*) = 0 from listings where id = '00000000-0000-0000-0000-00000000bbbb');

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
do $$ begin
  update listings set status = 'activo' where id = '00000000-0000-0000-0000-00000000bbbb';
  insert into resultados values ('Autora: NO puede volver a mostrar un anuncio ocultado', false);
exception when others then insert into resultados values ('Autora: NO puede volver a mostrar un anuncio ocultado', true); end $$;
do $$ begin
  update listings set status = 'pausado' where id = '00000000-0000-0000-0000-00000000aaaa';
  insert into resultados values ('Autora: NO puede pausar para saltarse el ocultado', false);
exception when others then insert into resultados values ('Autora: NO puede pausar para saltarse el ocultado', true); end $$;

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000e5');
do $$ begin
  insert into listings (author_id, type, category_id, title, description, municipality_id)
  values ('00000000-0000-0000-0000-0000000000e5', 'ofrezco', 'producto', 'Bloqueada publica', 'No debería entrar', 'baza');
  insert into resultados values ('Bloqueada: NO puede publicar', false);
exception when others then insert into resultados values ('Bloqueada: NO puede publicar', true); end $$;
do $$ begin
  insert into contact_log (listing_id, sender_id) values ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000e5');
  insert into resultados values ('Bloqueada: NO puede enviar mensajes', false);
exception when others then insert into resultados values ('Bloqueada: NO puede enviar mensajes', true); end $$;
do $$ begin
  update profiles set blocked_at = null where id = '00000000-0000-0000-0000-0000000000e5';
  insert into resultados values ('Bloqueada: NO puede desbloquearse', false);
exception when others then insert into resultados values ('Bloqueada: NO puede desbloquearse', true); end $$;

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
insert into resultados select 'Equipo: ve todas las denuncias', (select count(*) = 3 from reports where listing_id = '00000000-0000-0000-0000-00000000bbbb');
update reports set status = 'descartada' where listing_id = '00000000-0000-0000-0000-00000000bbbb';
update listings set status = 'activo', hidden_reason = null where id = '00000000-0000-0000-0000-00000000bbbb';
insert into resultados select 'Equipo: puede descartar denuncias y volver a mostrar', (select status = 'activo' from listings where id = '00000000-0000-0000-0000-00000000bbbb');
update profiles set blocked_at = null where id = '00000000-0000-0000-0000-0000000000e5';
insert into resultados select 'Equipo: puede desbloquear cuentas', (select blocked_at is null from profiles where id = '00000000-0000-0000-0000-0000000000e5');

-- ===== Ajustes y avisos =====
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into user_settings (profile_id, listings_mode, listing_categories) values ('00000000-0000-0000-0000-0000000000a1', 'elegidos', '{producto}');
do $$ begin
  insert into user_settings (profile_id, listings_mode) values ('00000000-0000-0000-0000-0000000000a7', 'todos');
  insert into resultados values ('Usuaria: NO puede cambiar los ajustes de otra', false);
exception when others then insert into resultados values ('Usuaria: NO puede cambiar los ajustes de otra', true); end $$;
do $$ begin
  insert into notifications (profile_id, kind, title) values ('00000000-0000-0000-0000-0000000000f6', 'alvelal', 'Aviso falso');
  insert into resultados values ('Usuaria: NO puede crear avisos a otras', false);
exception when others then insert into resultados values ('Usuaria: NO puede crear avisos a otras', true); end $$;
do $$ begin
  insert into announcements (title, created_by) values ('Aviso falso de AlVelAl', '00000000-0000-0000-0000-0000000000a1');
  insert into resultados values ('Usuaria: NO puede publicar avisos de AlVelAl', false);
exception when others then insert into resultados values ('Usuaria: NO puede publicar avisos de AlVelAl', true); end $$;
do $$ begin
  perform settings_for('00000000-0000-0000-0000-0000000000f6');
  insert into resultados values ('Usuaria: NO puede leer ajustes ajenos (teléfono)', false);
exception when others then insert into resultados values ('Usuaria: NO puede leer ajustes ajenos (teléfono)', true); end $$;
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000f6');
insert into user_settings (profile_id, listings_mode, listing_types) values ('00000000-0000-0000-0000-0000000000f6', 'todos', '{busco}');

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
insert into listings (author_id, type, category_id, title, description, municipality_id)
values ('00000000-0000-0000-0000-0000000000b2', 'ofrezco', 'producto', 'Aceite nuevo', 'Para probar los avisos', 'orce');
insert into listings (author_id, type, category_id, title, description, municipality_id)
values ('00000000-0000-0000-0000-0000000000b2', 'busco', 'servicio', 'Busco tractorista', 'Para probar los avisos', 'orce');
insert into resultados select 'Autora: no recibe aviso de su propio anuncio', (select count(*) = 0 from notifications where kind = 'anuncio');

reset role;
insert into resultados select 'Avisos: quien eligió Producto recibe solo el de Producto',
  (select count(*) = 1 and bool_and(data->>'title' = 'Aceite nuevo') from notifications where profile_id = '00000000-0000-0000-0000-0000000000a1' and kind = 'anuncio');
insert into resultados select 'Avisos: quien eligió todo pero solo «Busco» recibe solo ese',
  (select count(*) = 1 and bool_and(data->>'title' = 'Busco tractorista') from notifications where profile_id = '00000000-0000-0000-0000-0000000000f6' and kind = 'anuncio');
insert into resultados select 'Avisos: quien no pidió nada no recibe anuncios',
  (select count(*) = 0 from notifications where profile_id = '00000000-0000-0000-0000-0000000000a7' and kind = 'anuncio');
insert into resultados select 'Avisos: la autora recibe aviso de los mensajes',
  (select count(*) >= 1 from notifications where profile_id = '00000000-0000-0000-0000-0000000000b2' and kind = 'contacto');

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
insert into announcements (title, body, created_by) values ('Jornada de poda', 'Este sábado en Vélez-Blanco', '00000000-0000-0000-0000-0000000000c3');
reset role;
insert into resultados select 'Equipo: su aviso de AlVelAl llega a todo el mundo',
  (select count(distinct profile_id) = (select count(*) from profiles) from notifications where kind = 'alvelal');

reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into resultados select 'Usuaria: solo ve sus propios avisos',
  (select count(*) > 0 and bool_and(profile_id = '00000000-0000-0000-0000-0000000000a1') from notifications);
update notifications set read_at = now() where profile_id = '00000000-0000-0000-0000-0000000000a1';
insert into resultados select 'Usuaria: puede marcar sus avisos como leídos', (select bool_and(read_at is not null) from notifications);
do $$ begin
  update notifications set title = 'Cambiado' where profile_id = '00000000-0000-0000-0000-0000000000a1';
  insert into resultados values ('Usuaria: NO puede cambiar el texto de un aviso', false);
exception when others then insert into resultados values ('Usuaria: NO puede cambiar el texto de un aviso', true); end $$;

-- Como admin
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
do $$ begin
  update profiles set role = 'equipo' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into resultados values ('Admin: puede dar roles', true);
exception when others then insert into resultados values ('Admin: puede dar roles', false); end $$;
update app_settings set home_text_es = 'Texto de prueba' where id = 1;
insert into resultados select 'Admin: puede cambiar la configuración', (select home_text_es = 'Texto de prueba' from app_settings where id = 1);

reset role;
select case when ok then 'OK' else 'FALLO' end as resultado, prueba from resultados;
rollback;
