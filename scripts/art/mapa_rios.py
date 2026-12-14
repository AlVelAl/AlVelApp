"""Ríos con agua todo el año y embalses, de OpenStreetMap (mapa-datos/rios-osm.txt).

En el Altiplano casi todos los cauces son ramblas secas (el Almanzora incluido):
solo se dibujan con agua los ríos que OpenStreetMap no marca como intermitentes.
"""
import math
import os

_F = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mapa-datos", "rios-osm.txt")


def _pts(s):
    return [tuple(map(float, p.split())) for p in s.split(",") if p.strip()]


_emb, _rios = open(_F, encoding="utf-8").read().split("\n#\n")
RIVERS_TODOS = [_pts(r) for r in _rios.strip().split(";") if r.strip()]
RESERVOIR_POLYS = {e.split(":", 1)[0]: _pts(e.split(":", 1)[1]) for e in _emb.strip().split(";") if ":" in e}
# Miguel (12-12-2026): sobran muchos lagos y ríos. Solo los embalses grandes...
RESERVOIR_POLYS.pop("Embalse de la Novia o de la Vieja", None)

# ...y solo los ríos grandes: los tramos se juntan por sus extremos y se quedan los sistemas de 35 km o más
RIO_MIN_KM = 35


def _km(r):
    return sum(math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 88) for a, b in zip(r, r[1:]))


def _grandes(rios):
    n = len(rios)
    par = list(range(n))

    def f(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a

    def cerca(p, q):
        return abs(p[0] - q[0]) < 0.004 and abs(p[1] - q[1]) < 0.004
    for a in range(n):
        for b in range(a + 1, n):
            if any(cerca(p, q) for p in (rios[a][0], rios[a][-1]) for q in (rios[b][0], rios[b][-1])):
                par[f(a)] = f(b)
    tot = {}
    for a in range(n):
        tot[f(a)] = tot.get(f(a), 0) + _km(rios[a])
    return [r for a, r in enumerate(rios) if tot[f(a)] >= RIO_MIN_KM]


RIVERS = _grandes(RIVERS_TODOS)

# Embalses que en OpenStreetMap no vienen como un polígono sencillo: (lat, lng, radio en km).
# Si el embalse ya está en los datos del relieve, se usa esa mancha; si no, se llena el valle.
EMBALSES = [
    (37.57, -2.87, 7.0),    # Negratín
    (37.852, -2.637, 3.0),  # San Clemente
    (37.807, -2.769, 2.0),  # El Portillo
    (37.297, -3.261, 3.0),  # Francisco Abellán
    (38.20, -1.63, 2.0),    # Alfonso XIII
]
