-- Datos de ejemplo de Alvelapp (FICTICIOS). Generado por scripts/generate-seed.ts: no editar a mano.
begin;

-- Municipios (lista provisional, pendiente de revisar)
insert into municipalities (id,name,comarca,province) values ('baza','Baza','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('benamaurel','Benamaurel','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('caniles','Caniles','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('castillejar','Castilléjar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('castril','Castril','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cortes-de-baza','Cortes de Baza','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cuevas-del-campo','Cuevas del Campo','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cullar','Cúllar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('freila','Freila','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('galera','Galera','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('huescar','Huéscar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('orce','Orce','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('puebla-de-don-fadrique','Puebla de Don Fadrique','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('zujar','Zújar','Altiplano de Granada','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('albunan','Albuñán','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('aldeire','Aldeire','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('alicun-de-ortega','Alicún de Ortega','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('alquife','Alquife','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('beas-de-guadix','Beas de Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('benalua','Benalúa','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cogollos-de-guadix','Cogollos de Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cortes-y-graena','Cortes y Graena','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('darro','Darro','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('dehesas-de-guadix','Dehesas de Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('diezma','Diezma','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('dolar','Dólar','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('ferreira','Ferreira','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('fonelas','Fonelas','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('gobernador','Gobernador','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('gor','Gor','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('gorafe','Gorafe','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('guadix','Guadix','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('huelago','Huélago','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('hueneja','Huéneja','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('jerez-del-marquesado','Jérez del Marquesado','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('la-calahorra','La Calahorra','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('la-peza','La Peza','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lanteira','Lanteira','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lugros','Lugros','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('marchal','Marchal','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('morelabor','Morelábor','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('pedro-martinez','Pedro Martínez','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('policar','Polícar','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('purullena','Purullena','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('valle-del-zalabi','Valle del Zalabí','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('villanueva-de-las-torres','Villanueva de las Torres','Guadix','Granada') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('chirivel','Chirivel','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('maria','María','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('velez-blanco','Vélez-Blanco','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('velez-rubio','Vélez-Rubio','Los Vélez','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('albanchez','Albánchez','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('albox','Albox','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('alcontar','Alcóntar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('arboleas','Arboleas','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('armuna-de-almanzora','Armuña de Almanzora','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('bacares','Bacares','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('bayarque','Bayarque','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cantoria','Cantoria','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('chercos','Chercos','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cobdar','Cóbdar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('fines','Fines','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('laroya','Laroya','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lijar','Líjar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('lucar','Lúcar','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('macael','Macael','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('olula-del-rio','Olula del Río','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('oria','Oria','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('partaloa','Partaloa','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('purchena','Purchena','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('seron','Serón','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('sierro','Sierro','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('somontin','Somontín','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('sufli','Suflí','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('taberno','Taberno','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('tijola','Tíjola','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('urracal','Urrácal','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('zurgena','Zurgena','Alto Almanzora','Almería') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('bullas','Bullas','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('calasparra','Calasparra','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('caravaca-de-la-cruz','Caravaca de la Cruz','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('cehegin','Cehegín','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;
insert into municipalities (id,name,comarca,province) values ('moratalla','Moratalla','Noroeste de Murcia','Murcia') on conflict (id) do update set name=excluded.name, comarca=excluded.comarca, province=excluded.province;

-- Categorías y subcategorías del tablón
insert into categories (id,slug,name_es,name_en,position) values ('producto','producto','Producto','Product',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('alimentacion','producto','alimentacion','Alimentación','Food',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('plantas-semillas','producto','plantas-semillas','Plantas y semillas','Plants and seeds',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('ganado','producto','ganado','Ganado','Livestock',2) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('maquinaria-aperos','producto','maquinaria-aperos','Maquinaria y aperos','Machinery and tools',3) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('insumos','producto','insumos','Insumos','Farm inputs',4) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('artesania','producto','artesania','Artesanía','Crafts',5) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('otros-producto','producto','otros-producto','Otros','Other',6) on conflict (id) do nothing;
insert into categories (id,slug,name_es,name_en,position) values ('servicio','servicio','Servicio','Service',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('trabajos-agricolas','servicio','trabajos-agricolas','Trabajos agrícolas','Farm work',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('asesoramiento','servicio','asesoramiento','Asesoramiento','Advice',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('formacion','servicio','formacion','Formación','Training',2) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('turismo','servicio','turismo','Turismo','Tourism',3) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('transporte','servicio','transporte','Transporte','Transport',4) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('construccion-oficios','servicio','construccion-oficios','Construcción y oficios','Building and trades',5) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('otros-servicio','servicio','otros-servicio','Otros','Other',6) on conflict (id) do nothing;
insert into categories (id,slug,name_es,name_en,position) values ('empleo','empleo','Empleo','Jobs',2) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('trabajo-finca','empleo','trabajo-finca','Trabajo en finca','Farm jobs',0) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('transformacion','empleo','transformacion','Transformación y almacén','Processing and warehouse',1) on conflict (id) do nothing;
insert into subcategories (id,category_id,slug,name_es,name_en,position) values ('otros-empleo','empleo','otros-empleo','Otros','Other',2) on conflict (id) do nothing;
insert into categories (id,slug,name_es,name_en,position) values ('otros','otros','Otros','Other',3) on conflict (id) do nothing;

-- Configuración inicial (editable desde el panel)
insert into app_settings (id,join_url,donate_url,member_portal_url,home_text_es,home_text_en) values (1,'https://www.alvelal.es','https://www.alvelal.es','https://alvelal.landscape.computer','Personas, fincas y empresas regenerando el altiplano.','People, farms and businesses regenerating the highlands.') on conflict (id) do nothing;

-- Personas y entidades ficticias (no pueden iniciar sesión: no tienen contraseña)

-- Anuncios ficticios del tablón

-- Los datos de ejemplo no cuentan como actividad del equipo.
delete from activity_log where actor_id is null;

commit;
