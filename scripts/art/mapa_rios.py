"""Ríos con agua todo el año y embalses, de OpenStreetMap (mapa-datos/rios-osm.txt).

En el Altiplano casi todos los cauces son ramblas secas (el Almanzora incluido):
solo se dibujan con agua los ríos que OpenStreetMap no marca como intermitentes.
"""
import os

_F = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mapa-datos", "rios-osm.txt")


def _pts(s):
    return [tuple(map(float, p.split())) for p in s.split(",") if p.strip()]


_emb, _rios = open(_F, encoding="utf-8").read().split("\n#\n")
RIVERS = [_pts(r) for r in _rios.strip().split(";") if r.strip()]
RESERVOIR_POLYS = {e.split(":", 1)[0]: _pts(e.split(":", 1)[1]) for e in _emb.strip().split(";") if ":" in e}

# Embalses que en OpenStreetMap no vienen como un polígono sencillo: (lat, lng, radio en km).
# Si el embalse ya está en los datos del relieve, se usa esa mancha; si no, se llena el valle.
EMBALSES = [
    (37.57, -2.87, 7.0),    # Negratín
    (37.852, -2.637, 3.0),  # San Clemente
    (37.807, -2.769, 2.0),  # El Portillo
    (37.297, -3.261, 3.0),  # Francisco Abellán
    (38.20, -1.63, 2.0),    # Alfonso XIII
    (38.239, -1.746, 0.6),  # Moratalla
    (38.192, -2.067, 0.5),  # La Risca
]
