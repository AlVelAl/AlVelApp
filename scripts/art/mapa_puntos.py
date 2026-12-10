"""Puntos de ejemplo del mapa, colocados donde están en el mapa «AlVelAl 2026».

Las fincas salen de las posiciones de sus iconos (mapa_prep.py); el resto de
la leyenda (festivales, coloquios, maquinaria...) se coloca a mano abajo.
Los nombres de las fincas son FICTICIOS: es una demo.

Salida: src/lib/mapa/demo-puntos.json y supabase/seed-mapa.sql
Uso: python3 mapa_puntos.py
"""
import json, math, os, random
import numpy as np
from mapa_prep import REFS, georef

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
random.seed(2026)
M = georef(); inv = np.linalg.inv(M[:2]); C = M[2]
MUNIS = json.load(open(os.path.join(ROOT, "src/lib/mapa/municipios.json")))
ICONS = json.load(open(os.path.join(HERE, "mapa-datos/puntos-mapa-resumen.json")))["puntos"]


def geo(x, y):  # coordenadas medidas sobre el JPG a escala 2000 px
    ln, la = (np.array([x * 1.24, y * 1.24]) - C) @ inv
    return round(float(la), 4), round(float(ln), 4)


def nearest(la, ln):
    return min(MUNIS, key=lambda m: (m["lat"] - la) ** 2 + ((m["lng"] - ln) * 0.8) ** 2)


# Elementos de la leyenda colocados a mano (x, y en el JPG a 2000 px)
SPECIAL = [
    ("certificacion", 1340, 318), ("paisajes_sonoros", 1200, 338),
    ("coloquios", 1190, 372), ("coloquios", 820, 565), ("coloquios", 1052, 795), ("coloquios", 875, 1080), ("coloquios", 405, 1220),
    ("cursos", 1290, 368),
    ("finca_educacion", 1078, 408), ("finca_educacion", 1197, 440), ("finca_educacion", 297, 1090), ("finca_educacion", 928, 946),
    ("finca_turistica", 1048, 358), ("finca_turistica", 1145, 355), ("finca_turistica", 1280, 455), ("finca_turistica", 767, 680),
    ("finca_turistica", 757, 765), ("finca_turistica", 507, 910), ("finca_turistica", 1070, 730), ("finca_turistica", 320, 1105),
    ("finca_turistica", 400, 1043), ("finca_turistica", 882, 1133), ("finca_turistica", 993, 1150), ("finca_turistica", 945, 975),
    ("finca_bodega", 1305, 520), ("finca_bodega", 1128, 897), ("finca_bodega", 488, 1150), ("finca_bodega", 1056, 886),
    ("finca_apicola", 1308, 537), ("finca_apicola", 870, 872), ("finca_apicola", 957, 995), ("finca_apicola", 1040, 778),
    ("restauracion", 760, 605), ("restauracion", 1015, 630), ("restauracion", 875, 855), ("restauracion", 935, 790),
    ("restauracion", 960, 845), ("restauracion", 1050, 940), ("restauracion", 615, 975), ("restauracion", 990, 575),
    ("almendrehesa", 558, 925), ("habitat", 588, 925), ("procesamiento", 760, 703),
    ("alvelal8000", 1100, 790), ("estraperlo", 733, 880), ("estraperlo", 920, 965),
    ("orgullo_rural", 748, 748), ("orgullo_rural", 778, 1082), ("regeneracion", 963, 647),
    ("cortijos_film", 970, 585), ("cortijos_film", 862, 775), ("cortijos_film", 895, 915),
    ("centro_interpretacion", 943, 870), ("maquinaria", 635, 1015), ("alianza_educacion", 740, 830),
    ("manifiesto", 363, 1048),
    ("socio", 797, 765), ("socio", 963, 870), ("socio", 510, 928), ("socio", 875, 1040), ("socio", 1215, 430),
]

FINCA_NAMES = [
    "Cortijo Los Almendros", "Finca La Hoya", "Cortijo del Llano", "Finca El Romeral", "Cortijo La Solana", "Finca Las Encinas",
    "Cortijo El Pinar", "Finca La Fuente", "Cortijo Las Cañadas", "Finca El Collado", "Cortijo Los Majuelos", "Finca La Umbría",
    "Cortijo El Aljibe", "Finca Los Tomillares", "Cortijo La Vega", "Finca El Saliente", "Cortijo Las Viñas", "Finca La Rambla",
    "Cortijo El Royo", "Finca Las Lomas", "Cortijo La Noguera", "Finca El Espartal", "Cortijo Los Olivos", "Finca La Cañada Real",
    "Cortijo El Moral", "Finca Las Pozas", "Cortijo La Balsa", "Finca El Cerrillo", "Cortijo Los Cerezos", "Finca La Atalaya",
]
SUMMARY = {
    "finca": "Finca de secano que cultiva con cubiertas vegetales, compost y setos.",
    "finca_ganadera": "Finca que combina cultivo con pastoreo de ovejas para abonar el suelo y cuidar la cubierta.",
    "finca_apicola": "Finca con colmenas entre los almendros y setos con flor para las abejas.",
    "finca_turistica": "Finca regenerativa con alojamiento rural y visitas guiadas.",
    "finca_educacion": "Finca que recibe a colegios y grupos para aprender sobre el suelo vivo.",
    "finca_bodega": "Viñas viejas de secano trabajadas sin herbicidas y bodega propia.",
    "empresa": "Empresa socia que trabaja con productos del territorio.",
    "socio": "Persona socia de AlVelAl que apoya la regeneración del territorio.",
}
TITLES = {
    "certificacion": "Certificación regenerativa", "paisajes_sonoros": "Paisajes sonoros de la resiliencia",
    "coloquios": "Coloquio", "cursos": "Cursos, talleres y asesoramientos", "restauracion": "Restauración en zona natural",
    "almendrehesa": "Almendrehesa", "habitat": "Habitat", "procesamiento": "Centro de procesamiento",
    "alvelal8000": "AlVelAl 8000", "estraperlo": "Rutas del Estraperlo", "orgullo_rural": "Festival del Orgullo Rural",
    "regeneracion": "Festival Re-generación", "cortijos_film": "Cortijos Film Festival",
    "centro_interpretacion": "Centro de interpretación de la agricultura regenerativa", "maquinaria": "Banco de maquinaria compartida",
    "alianza_educacion": "Alianza educación regenerativa", "manifiesto": "Manifiesto territorio regenerativo",
}

pts = []
used = []


def far(la, ln, d=0.006):
    return all((la - a) ** 2 + ((ln - b) * 0.8) ** 2 > d * d for a, b in used)


for kind, x, y in SPECIAL:
    la, ln = geo(x, y)
    m = nearest(la, ln)
    if kind in SUMMARY:
        title = f"{random.choice(FINCA_NAMES)} (ejemplo)" if kind != "socio" else "Socio o socia sin finca (ejemplo)"
        summary = SUMMARY[kind]
    else:
        title = f"{TITLES[kind]} · {m['name']}"
        summary = None  # usa el texto del tipo
    pts.append(dict(kind=kind, title=title, summary=summary, lat=la, lng=ln, municipality_id=m["id"]))
    used.append((la, ln))

for src, kind in (("finca", "finca"), ("ganadera", "finca_ganadera"), ("empresa", "empresa")):
    lst = ICONS[src]
    if src == "empresa":
        lst = lst[::2]  # la mitad: muchos puntos rojos son el detalle dentro de otros iconos
    for la, ln in lst:
        if not far(la, ln):
            continue
        m = nearest(la, ln)
        if kind == "empresa":
            title = f"Empresa asociada en {m['name']} (ejemplo)"
        else:
            title = f"{random.choice(FINCA_NAMES)} (ejemplo)"
        pts.append(dict(kind=kind, title=title, summary=SUMMARY[kind], lat=la, lng=ln, municipality_id=m["id"]))
        used.append((la, ln))

json.dump(pts, open(os.path.join(ROOT, "src/lib/mapa/demo-puntos.json"), "w"), ensure_ascii=False, separators=(",", ":"))


def q(s):
    return "null" if s is None else "'" + s.replace("'", "''") + "'"


rows = ",\n".join(f"  ({q(p['kind'])}, {q(p['title'])}, {q(p['summary'])}, {p['lat']}, {p['lng']}, {q(p['municipality_id'])})" for p in pts)
sql = f"""-- Puntos de ejemplo del mapa (generado con scripts/art/mapa_puntos.py). Solo si la tabla está vacía.
do $$ begin
  if not exists (select 1 from map_points) then
    insert into map_points (kind, title, summary, lat, lng, municipality_id) values
{rows};
  end if;
end $$;
"""
NOTICIAS = """
-- Noticias de ejemplo con lugar en el mapa (sin mandar avisos a nadie)
do $$ begin
  update announcements set map_kind = 'evento', lat = 37.70, lng = -2.115
    where title = 'Ejemplo: jornada de poda de almendros en Vélez-Blanco' and map_kind is null;
  if not exists (select 1 from announcements where title = 'Ejemplo: plantamos 2.000 encinas y coscojas en la Sierra de Baza') then
    alter table announcements disable trigger notify_announcement;
    insert into announcements (title, body, kind, featured, map_kind, lat, lng, created_at) values
      ('Ejemplo: plantamos 2.000 encinas y coscojas en la Sierra de Baza',
       'Aviso de prueba. Voluntariado, colegios y fincas socias plantaron especies autóctonas en una ladera quemada. Gracias a todas las personas que vinieron.',
       'aviso', false, 'plantacion', 37.40, -2.83, now() - interval '9 days'),
      ('Ejemplo: nuevos setos vivos en fincas de Huéscar',
       'Aviso de prueba. Cuatro fincas socias han plantado 3 km de setos con romero, lavanda, retama y almendro.',
       'aviso', false, 'plantacion', 37.84, -2.50, now() - interval '14 days');
    alter table announcements enable trigger notify_announcement;
  end if;
end $$;
"""
open(os.path.join(ROOT, "supabase/seed-mapa.sql"), "w").write(sql + NOTICIAS)
from collections import Counter
print(len(pts), Counter(p["kind"] for p in pts))
