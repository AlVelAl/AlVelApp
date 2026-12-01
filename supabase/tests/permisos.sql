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
  ('00000000-0000-0000-0000-0000000000d4', 'prueba-admin@alvelapp.invalid', '{"public_name":"Admin Prueba"}');
update profiles set role = 'equipo' where id = '00000000-0000-0000-0000-0000000000c3';
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000d4';
insert into listings (id, author_id, type, category_id, title, description, municipality_id)
values ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000b2', 'ofrezco', 'producto', 'Anuncio de la otra', 'Descripción de prueba', 'orce');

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
  update profiles set member_status = 'verificado' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into resultados values ('Usuaria: NO puede marcarse como socia', false);
exception when others then insert into resultados values ('Usuaria: NO puede marcarse como socia', true); end $$;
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
