-- Convierte una cuenta en ADMIN. Primero regístrate en la app con tu correo.
-- Cambia el correo de abajo por el tuyo y pulsa Run en el editor SQL de Supabase.
update profiles set role = 'admin'
where id = (select id from auth.users where email = 'TU-CORREO@ejemplo.org');

-- Comprueba que ha funcionado (debe salir tu nombre con role = admin):
select p.public_name, p.role from profiles p join auth.users u on u.id = p.id
where u.email = 'TU-CORREO@ejemplo.org';
