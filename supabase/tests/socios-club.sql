-- =====================================================================
-- Prueba de permisos de socios, Club AlVelAl y ferias (migración 0012).
-- Comprueba la tabla de permisos en la base de datos, aunque alguien se salte la app.
-- Se puede pegar en el editor SQL de Supabase: lo hace todo dentro de una
-- transacción y lo deshace al final.
-- Resultado esperado: una lista de "OK" y ningún "FALLO".
-- =====================================================================
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000012a1', 's-colaborador@alvelapp.invalid', '{"public_name":"Colaboradora","socio_tipo":"colaborador"}'),
  ('00000000-0000-0000-0000-0000000012a2', 's-particular@alvelapp.invalid', '{"public_name":"Particular","socio_tipo":"particular"}'),
  ('00000000-0000-0000-0000-0000000012a3', 's-empresa@alvelapp.invalid', '{"public_name":"Empresa","socio_tipo":"empresa"}'),
  ('00000000-0000-0000-0000-0000000012a4', 's-club@alvelapp.invalid', '{"public_name":"Empresa del Club","socio_tipo":"empresa"}'),
  ('00000000-0000-0000-0000-0000000012a5', 's-pendiente@alvelapp.invalid', '{"public_name":"Pendiente","socio_tipo":"particular"}'),
  ('00000000-0000-0000-0000-0000000012a6', 's-admin@alvelapp.invalid', '{"public_name":"AlVelAdmin","socio_tipo":"colaborador"}'),
  ('00000000-0000-0000-0000-0000000012a7', 's-equipo@alvelapp.invalid', '{"public_name":"Equipo","socio_tipo":"colaborador"}'),
  ('00000000-0000-0000-0000-0000000012a8', 's-sintipo@alvelapp.invalid', '{"public_name":"Sin tipo"}');

create temp table resultados (prueba text, ok boolean);
grant all on resultados to anon, authenticated;
insert into resultados select 'Alta: entra como pendiente con el tipo que eligió',
  (select member_status = 'pendiente' and socio_tipo = 'particular' from profiles where id = '00000000-0000-0000-0000-0000000012a5');
insert into resultados select 'Alta: sin tipo elegido queda como colaborador (nunca sin tipo)',
  (select socio_tipo = 'colaborador' from profiles where id = '00000000-0000-0000-0000-0000000012a8');
insert into resultados select 'Alta: el equipo recibe un aviso de cada alta',
  (select count(*) >= 1 from notifications n join profiles p on p.id = n.profile_id
   where p.role in ('equipo', 'admin') and n.kind = 'socio' and n.data->>'name' = 'Pendiente')
   or not exists (select 1 from profiles where role in ('equipo', 'admin') and id::text not like '00000000-0000-0000-0000-00000000%');

update profiles set member_status = 'verificado'
 where id in ('00000000-0000-0000-0000-0000000012a1', '00000000-0000-0000-0000-0000000012a2',
              '00000000-0000-0000-0000-0000000012a3', '00000000-0000-0000-0000-0000000012a4', '00000000-0000-0000-0000-0000000012a7');
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000012a6';  -- admin, aunque su cuenta siga pendiente
update profiles set role = 'equipo' where id = '00000000-0000-0000-0000-0000000012a7';
insert into resultados select 'Verificar: se pone el número de socio',
  (select socio_numero is not null from profiles where id = '00000000-0000-0000-0000-0000000012a1');

-- Empresa del Club (con su ficha publicada) y otra persona con anuncio (para contactar y denunciar)
insert into companies (id, name, summary, status, profile_id, club_since) values
  (912001, 'Club Prueba', 'Una empresa del Club de prueba', 'publicada', '00000000-0000-0000-0000-0000000012a4', now());
insert into listings (id, author_id, type, category_id, title, description, municipality_id) values
  ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000012a2', 'ofrezco', (select id from categories limit 1),
   'Anuncio de prueba', 'Un anuncio de prueba para contactar', (select id from municipalities limit 1));
insert into machines (id, name) values (912001, 'Máquina de prueba socios');
alter table announcements disable trigger notify_announcement;
insert into announcements (id, title, kind, closes_at, destinatarios, requisitos) values
  (912001, 'Para particulares', 'convocatoria', current_date + 10, 'particulares', '{}'),
  (912002, 'Para empresas', 'convocatoria', current_date + 10, 'empresas', '{}'),
  (912003, 'Para ambos', 'convocatoria', current_date + 10, 'ambos', '{}'),
  (912004, 'Cerrada', 'convocatoria', current_date - 1, 'ambos', '{}');
alter table announcements enable trigger notify_announcement;
insert into fairs (id, name, destinatarios, requisitos, apply_from, apply_until, starts_on, ends_on) values
  (912001, 'Feria abierta eco', 'ambos', array['solo_eco_regenerativa'], current_date - 5, current_date + 5, current_date + 30, current_date + 32),
  (912002, 'Feria próxima', 'ambos', '{}', current_date + 10, current_date + 20, current_date + 40, current_date + 41),
  (912003, 'Feria abierta empresas', 'empresas', array['solo_turismo'], current_date - 5, current_date + 5, current_date + 30, current_date + 32),
  (912004, 'Feria pasada', 'ambos', '{}', current_date - 60, current_date - 40, current_date - 20, current_date - 18);
insert into resultados select 'Ferias: el estado sale de las fechas',
  (select array_agg(fair_state(f) order by id) = array['abierta', 'proximamente', 'abierta', 'pasada'] from fairs f where id between 912001 and 912004);

create or replace function pg_temp.como(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  if uid is null then execute 'set local role anon'; else execute 'set local role authenticated'; end if;
end $$;

-- Intenta un insert y apunta si ha salido como se esperaba.
create or replace function pg_temp.prueba(nombre text, debe_poder boolean, sql text) returns void language plpgsql as $$
begin
  begin
    execute sql;
    insert into resultados values (nombre, debe_poder);
  exception when others then
    insert into resultados values (nombre || ' [' || sqlerrm || ']', not debe_poder);
  end;
end $$;
grant execute on function pg_temp.prueba(text, boolean, text) to anon, authenticated;

-- Atajo: anuncio nuevo de una persona
create or replace function pg_temp.anuncio(uid text) returns text language sql as $$
  select format($f$insert into listings (author_id, type, category_id, title, description, municipality_id)
    values (%L, 'busco', (select id from categories limit 1), 'Busco algo de prueba', 'Descripción del anuncio de prueba', (select id from municipalities limit 1))$f$, uid)
$$;
grant execute on function pg_temp.anuncio(text) to anon, authenticated;

-- ===================== Visitante (sin cuenta) =====================
select pg_temp.como(null);
select pg_temp.prueba('Visitante: NO puede publicar anuncios', false, pg_temp.anuncio('00000000-0000-0000-0000-0000000012a1'));
select pg_temp.prueba('Visitante: NO puede pedir servicios directamente (va por el servidor)', false,
  $$insert into service_requests (service, message, guest_name, guest_email) values ('certificacion', 'Quiero certificarme sin cuenta', 'Ana', 'ana@x.invalid')$$);
select pg_temp.prueba('Visitante: NO puede registrar contactos directamente (va por el servidor)', false,
  $$insert into contact_log (listing_id, sender_email) values ('00000000-0000-0000-0000-00000000aa01', 'ana@x.invalid')$$);
insert into resultados select 'Visitante: ve las ferias', (select count(*) >= 4 from fairs where id between 912001 and 912004);
insert into resultados select 'Visitante: ve las exclusiones del Club', (select count(*) >= 6 from club_exclusions);

-- ===================== Pendiente =====================
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000012a5');
select pg_temp.prueba('Pendiente: NO puede publicar anuncios', false, pg_temp.anuncio('00000000-0000-0000-0000-0000000012a5'));
select pg_temp.prueba('Pendiente: NO puede pedir asesoramiento', false,
  $$insert into service_requests (profile_id, service, message, topic) values ('00000000-0000-0000-0000-0000000012a5', 'asesoramiento', 'Quiero asesoramiento', 'zonas_naturales')$$);
select pg_temp.prueba('Pendiente: SÍ puede pedir la certificación', true,
  $$insert into service_requests (profile_id, service, message) values ('00000000-0000-0000-0000-0000000012a5', 'certificacion', 'Quiero la certificación')$$);
select pg_temp.prueba('Pendiente: NO puede denunciar', false,
  $$insert into reports (listing_id, reporter_id, reason) values ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000012a5', 'spam')$$);

-- ===================== Colaborador =====================
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000012a1');
select pg_temp.prueba('Colaborador: puede publicar anuncios', true, pg_temp.anuncio('00000000-0000-0000-0000-0000000012a1'));
select pg_temp.prueba('Colaborador: puede pedir asesoramiento', true,
  $$insert into service_requests (profile_id, service, message, topic) values ('00000000-0000-0000-0000-0000000012a1', 'asesoramiento', 'Quiero asesoramiento', 'zonas_naturales')$$);
select pg_temp.prueba('Colaborador: NO puede reservar maquinaria', false,
  $$insert into service_requests (profile_id, service, message, machine_id, start_date, end_date) values ('00000000-0000-0000-0000-0000000012a1', 'maquinaria', 'Quiero la máquina', 912001, current_date + 3, current_date + 4)$$);
select pg_temp.prueba('Colaborador: NO puede solicitar convocatorias (ni las de ambos)', false,
  $$insert into service_requests (profile_id, service, message, announcement_id) values ('00000000-0000-0000-0000-0000000012a1', 'convocatoria', '', 912003)$$);
select pg_temp.prueba('Colaborador: NO puede solicitar ferias', false,
  $$insert into service_requests (profile_id, service, message, fair_id) values ('00000000-0000-0000-0000-0000000012a1', 'feria', '', 912002)$$);
select pg_temp.prueba('Colaborador: puede denunciar', true,
  $$insert into reports (listing_id, reporter_id, reason) values ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000012a1', 'spam')$$);
select pg_temp.prueba('Colaborador: puede contactar con un anuncio', true,
  $$insert into contact_log (listing_id, sender_id) values ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000012a1')$$);
select pg_temp.prueba('Colaborador: NO puede pedir entrar en el Club', false,
  $$insert into club_applications (profile_id, trade_name, category, contact_name, email, declares_no_excluded, accepts_rules) values ('00000000-0000-0000-0000-0000000012a1', 'Lo mío', 'otros', 'Yo', 'yo@x.invalid', true, true)$$);
select pg_temp.prueba('Colaborador: NO puede ponerse tipo empresa él solo', false,
  $$update profiles set socio_tipo = 'empresa' where id = '00000000-0000-0000-0000-0000000012a1'$$);
select pg_temp.prueba('Colaborador: puede pedir subir a particular pagando la diferencia (20 €)', true,
  $$insert into member_upgrades (profile_id, from_tipo, to_tipo, diferencia) values ('00000000-0000-0000-0000-0000000012a1', 'colaborador', 'particular', 20)$$);
reset role;
delete from member_upgrades where profile_id = '00000000-0000-0000-0000-0000000012a1';
select pg_temp.como('00000000-0000-0000-0000-0000000012a1');
select pg_temp.prueba('Colaborador: NO puede pedir el cambio con una diferencia falsa', false,
  $$insert into member_upgrades (profile_id, from_tipo, to_tipo, diferencia) values ('00000000-0000-0000-0000-0000000012a1', 'colaborador', 'empresa', 1)$$);
select pg_temp.prueba('Colaborador: NO puede pedir el cambio como si fuera de otro tipo', false,
  $$insert into member_upgrades (profile_id, from_tipo, to_tipo, diferencia) values ('00000000-0000-0000-0000-0000000012a1', 'particular', 'empresa', 60)$$);

-- ===================== Particular =====================
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000012a2');
select pg_temp.prueba('Particular: puede reservar maquinaria', true,
  $$insert into service_requests (profile_id, service, message, machine_id, start_date, end_date) values ('00000000-0000-0000-0000-0000000012a2', 'maquinaria', 'Quiero la máquina', 912001, current_date + 3, current_date + 4)$$);
select pg_temp.prueba('Particular: puede solicitar una convocatoria para particulares', true,
  $$insert into service_requests (profile_id, service, message, announcement_id, declared) values ('00000000-0000-0000-0000-0000000012a2', 'convocatoria', '', 912001, '{}')$$);
select pg_temp.prueba('Particular: NO puede solicitarla dos veces', false,
  $$insert into service_requests (profile_id, service, message, announcement_id) values ('00000000-0000-0000-0000-0000000012a2', 'convocatoria', '', 912001)$$);
select pg_temp.prueba('Particular: NO puede solicitar una convocatoria solo para empresas', false,
  $$insert into service_requests (profile_id, service, message, announcement_id) values ('00000000-0000-0000-0000-0000000012a2', 'convocatoria', '', 912002)$$);
select pg_temp.prueba('Particular: NO puede solicitar una convocatoria cerrada', false,
  $$insert into service_requests (profile_id, service, message, announcement_id) values ('00000000-0000-0000-0000-0000000012a2', 'convocatoria', '', 912004)$$);
select pg_temp.prueba('Particular: NO puede solicitar una feria «solo certificadas ecorregenerativas» sin serlo', false,
  $$insert into service_requests (profile_id, service, message, fair_id) values ('00000000-0000-0000-0000-0000000012a2', 'feria', '', 912001)$$);
select pg_temp.prueba('Particular: NO puede solicitar una feria que aún no está abierta', false,
  $$insert into service_requests (profile_id, service, message, fair_id) values ('00000000-0000-0000-0000-0000000012a2', 'feria', '', 912002)$$);
select pg_temp.prueba('Particular: NO puede solicitar una feria solo para empresas', false,
  $$insert into service_requests (profile_id, service, message, fair_id) values ('00000000-0000-0000-0000-0000000012a2', 'feria', '', 912003)$$);
reset role;
insert into profile_badges (profile_id, badge) values ('00000000-0000-0000-0000-0000000012a2', 'eco_regenerativa');
select pg_temp.como('00000000-0000-0000-0000-0000000012a2');
select pg_temp.prueba('Particular con la certificación ecorregenerativa: SÍ puede solicitar esa feria', true,
  $$insert into service_requests (profile_id, service, message, fair_id, declared) values ('00000000-0000-0000-0000-0000000012a2', 'feria', '', 912001, array['solo_eco_regenerativa'])$$);
select pg_temp.prueba('Particular: NO puede pedir entrar en el Club', false,
  $$insert into club_applications (profile_id, trade_name, category, contact_name, email, declares_no_excluded, accepts_rules) values ('00000000-0000-0000-0000-0000000012a2', 'Lo mío', 'otros', 'Yo', 'yo@x.invalid', true, true)$$);

-- ===================== Empresa (no del Club) =====================
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000012a3');
select pg_temp.prueba('Empresa: puede solicitar una convocatoria solo para empresas', true,
  $$insert into service_requests (profile_id, service, message, announcement_id) values ('00000000-0000-0000-0000-0000000012a3', 'convocatoria', '', 912002)$$);
select pg_temp.prueba('Empresa: NO puede solicitar una convocatoria solo para particulares', false,
  $$insert into service_requests (profile_id, service, message, announcement_id) values ('00000000-0000-0000-0000-0000000012a3', 'convocatoria', '', 912001)$$);
select pg_temp.prueba('Empresa: puede solicitar una feria solo para empresas', true,
  $$insert into service_requests (profile_id, service, message, fair_id, declared) values ('00000000-0000-0000-0000-0000000012a3', 'feria', '', 912003, array['solo_turismo'])$$);
select pg_temp.prueba('Empresa: NO puede pedir entrar en el Club con una actividad excluida', false,
  $$insert into club_applications (profile_id, trade_name, category, contact_name, email, declares_no_excluded, accepts_rules) values ('00000000-0000-0000-0000-0000000012a3', 'Gasolinera', 'excl:1', 'Yo', 'yo@x.invalid', true, true)$$);
select pg_temp.prueba('Empresa: NO puede pedir entrar sin la declaración de exclusiones', false,
  $$insert into club_applications (profile_id, trade_name, category, contact_name, email, declares_no_excluded, accepts_rules) values ('00000000-0000-0000-0000-0000000012a3', 'Mi tienda', 'otros', 'Yo', 'yo@x.invalid', false, true)$$);
select pg_temp.prueba('Empresa: puede pedir entrar en el Club', true,
  $$insert into club_applications (profile_id, trade_name, category, contact_name, email, declares_no_excluded, accepts_rules) values ('00000000-0000-0000-0000-0000000012a3', 'Mi tienda', 'otros', 'Yo', 'yo@x.invalid', true, true)$$);
select pg_temp.prueba('Empresa: NO puede aprobarse la solicitud a sí misma', true,
  $$update club_applications set status = 'aprobada' where profile_id = '00000000-0000-0000-0000-0000000012a3'$$);
insert into resultados select 'Empresa: su solicitud sigue pendiente', (select status = 'pendiente' from club_applications where profile_id = '00000000-0000-0000-0000-0000000012a3');
select pg_temp.prueba('Empresa sin ser del Club: NO puede crear descuentos', false,
  $$insert into club_discounts (company_id, title, kind) values (912001, 'Descuento ajeno', 'porcentaje')$$);
reset role;
insert into resultados select 'Club: al equipo le llega la solicitud nueva',
  (select count(*) >= 1 from notifications where profile_id = '00000000-0000-0000-0000-0000000012a7' and kind = 'club' and data->>'what' = 'solicitud');

-- ===================== Empresa del Club =====================
select pg_temp.como('00000000-0000-0000-0000-0000000012a4');
select pg_temp.prueba('Club: puede crear un descuento', true,
  $$insert into club_discounts (id, company_id, title, kind, value, status) values (912001, 912001, '10 % en tienda', 'porcentaje', '10 %', 'publicado')$$);
insert into resultados select 'Club: el descuento nuevo queda pendiente de revisar (aunque diga publicado)', (select status = 'pendiente' from club_discounts where id = 912001);
update club_discounts set status = 'publicado' where id = 912001;
insert into resultados select 'Club: NO puede publicarse el descuento ella sola', (select status = 'pendiente' from club_discounts where id = 912001);
update companies set description = 'Nuestra tienda de prueba', certifications = array['eco_regenerativa'] where id = 912001;
insert into resultados select 'Club: edita su ficha, pero no se pone sellos', (select description = 'Nuestra tienda de prueba' and certifications = '{}' from companies where id = 912001);
reset role;
-- ---------- Equipo: publica el descuento ----------
select pg_temp.como('00000000-0000-0000-0000-0000000012a7');
update club_discounts set status = 'publicado' where id = 912001;
reset role;
insert into resultados select 'Equipo: publica el descuento', (select status = 'publicado' from club_discounts where id = 912001);
insert into resultados select 'Club: le llega el aviso de que se ha publicado',
  (select count(*) = 1 from notifications where profile_id = '00000000-0000-0000-0000-0000000012a4' and kind = 'club' and data->>'status' = 'publicado');
select pg_temp.como(null);
insert into resultados select 'Visitante: ve el descuento publicado', (select count(*) = 1 from club_discounts where id = 912001);
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000012a4');
update club_discounts set paused = true where id = 912001;
insert into resultados select 'Club: pausar no necesita revisión', (select status = 'publicado' and paused from club_discounts where id = 912001);
update club_discounts set paused = false, value = '15 %' where id = 912001;
insert into resultados select 'Club: al cambiar el descuento vuelve a revisión', (select status = 'pendiente' from club_discounts where id = 912001);
reset role; select pg_temp.como(null);
insert into resultados select 'Visitante: NO ve el descuento pendiente', (select count(*) = 0 from club_discounts where id = 912001);
reset role; select pg_temp.como('00000000-0000-0000-0000-0000000012a3');
select pg_temp.prueba('Otra empresa: NO puede tocar descuentos ajenos', true,
  $$update club_discounts set title = 'Hackeado' where id = 912001$$);
reset role;
insert into resultados select 'Otra empresa: el descuento ajeno no ha cambiado', (select title = '10 % en tienda' from club_discounts where id = 912001);

-- ===================== Admin (con la cuenta pendiente y tipo colaborador) =====================
select pg_temp.como('00000000-0000-0000-0000-0000000012a6');
select pg_temp.prueba('Admin: puede publicar anuncios aunque su cuenta esté pendiente', true, pg_temp.anuncio('00000000-0000-0000-0000-0000000012a6'));
select pg_temp.prueba('Admin: puede reservar maquinaria', true,
  $$insert into service_requests (profile_id, service, message, machine_id, start_date, end_date) values ('00000000-0000-0000-0000-0000000012a6', 'maquinaria', 'Prueba del admin', 912001, current_date + 10, current_date + 11)$$);
select pg_temp.prueba('Admin: puede solicitar cualquier convocatoria', true,
  $$insert into service_requests (profile_id, service, message, announcement_id) values ('00000000-0000-0000-0000-0000000012a6', 'convocatoria', '', 912002)$$);
select pg_temp.prueba('Admin: puede solicitar la feria eco sin certificación', true,
  $$insert into service_requests (profile_id, service, message, fair_id) values ('00000000-0000-0000-0000-0000000012a6', 'feria', '', 912001)$$);

-- ===================== Sin cuenta, por el servidor de la app (clave de servicio) =====================
reset role;
select set_config('request.jwt.claim.sub', '', true);
insert into service_requests (service, message, guest_name, guest_email, guest_ip) values
  ('certificacion', 'Solicitud sin cuenta 1', 'Ana', 'ana@x.invalid', '1.1.1.1'),
  ('ciar', 'Solicitud sin cuenta 2', 'Ana', 'ana@x.invalid', '1.1.1.1'),
  ('certificacion', 'Solicitud sin cuenta 3', 'Ana', 'ANA@x.invalid', '1.1.1.1');
select pg_temp.prueba('Sin cuenta: límite de solicitudes al día por correo', false,
  $$insert into service_requests (service, message, guest_name, guest_email, guest_ip) values ('ciar', 'Solicitud sin cuenta 4', 'Ana', 'ana@x.invalid', '3.3.3.3')$$);
select pg_temp.prueba('Sin cuenta: límite de solicitudes al día por IP', false,
  $$insert into service_requests (service, message, guest_name, guest_email, guest_ip) values ('ciar', 'Solicitud sin cuenta 5', 'Otra', 'otra@x.invalid', '1.1.1.1')$$);
select pg_temp.prueba('Sin cuenta: NO se puede pedir asesoramiento', false,
  $$insert into service_requests (service, message, guest_name, guest_email) values ('asesoramiento', 'Asesoramiento sin cuenta', 'Luis', 'luis@x.invalid')$$);
select pg_temp.prueba('Sin cuenta: contactar con un anuncio', true,
  $$insert into contact_log (listing_id, sender_email, sender_ip) values ('00000000-0000-0000-0000-00000000aa01', 'luis@x.invalid', '9.9.9.9')$$);
select pg_temp.prueba('Sin cuenta: NO puede escribir a su propio anuncio (mismo correo)', false,
  $$insert into contact_log (listing_id, sender_email) values ('00000000-0000-0000-0000-00000000aa01', 's-particular@alvelapp.invalid')$$);
update app_settings set max_messages_per_day = 2 where id = 1;
select pg_temp.prueba('Sin cuenta: segundo mensaje del día', true,
  $$insert into contact_log (listing_id, sender_email, sender_ip) values ('00000000-0000-0000-0000-00000000aa01', 'luis@x.invalid', '9.9.9.9')$$);
select pg_temp.prueba('Sin cuenta: límite de mensajes al día por correo', false,
  $$insert into contact_log (listing_id, sender_email, sender_ip) values ('00000000-0000-0000-0000-00000000aa01', 'luis@x.invalid', '7.7.7.7')$$);
select pg_temp.prueba('Sin cuenta: límite de mensajes al día por IP', false,
  $$insert into contact_log (listing_id, sender_email, sender_ip) values ('00000000-0000-0000-0000-00000000aa01', 'otro@x.invalid', '9.9.9.9')$$);
update profiles set blocked_at = now() where id = '00000000-0000-0000-0000-0000000012a3';
select pg_temp.prueba('Sin cuenta: el correo de una cuenta bloqueada no puede escribir', false,
  $$insert into contact_log (listing_id, sender_email) values ('00000000-0000-0000-0000-00000000aa01', 's-empresa@alvelapp.invalid')$$);

-- ---------- Resultado ----------
reset role;
select case when ok then 'OK' else 'FALLO' end as resultado, prueba from resultados order by ok, prueba;
rollback;
