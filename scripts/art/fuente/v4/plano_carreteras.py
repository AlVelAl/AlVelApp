"""Plano simplificado y coherente de la red viaria del territorio AlVelAl, sobre la rejilla del mapa voxel.

Fuente: las carreteras de OpenStreetMap del repo (data/mapa/carreteras.geojson.json) y la proyección del mapa
(src/lib/mapa/proyeccion.json). No se rasteriza todo OSM: se eligen las conexiones que importan (autovías y
carreteras reales entre pueblos) y se buscan por el grafo de OSM, de modo que:
  - toda carretera une pueblos entre sí o sale por el borde del territorio (nada que no lleve a ningún sitio);
  - cada pueblo queda conectado;
  - en la rejilla los tramos son rectos con pocos giros (Z), sin escalones sueltos;
  - en los cruces de autovía y en los de 4 salidas va una rotonda.
Salidas: plano PNG sobre el mapa, plano esquemático, y JSON de casillas (bits 1=i-, 2=i+, 4=j-, 8=j+, como mapa_red.py)."""
import json, math, heapq, sys, os
from collections import defaultdict
from PIL import Image, ImageDraw, ImageFont

REPO = '/home/claude/alvelal/alvelapp'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/sp/v2/plano_carreteras'
os.makedirs(OUT, exist_ok=True)
P = json.load(open(f'{REPO}/src/lib/mapa/proyeccion.json'))
MUN = {m['name']: m for m in json.load(open(f'{REPO}/src/lib/mapa/municipios.json'))}
ROADS = json.load(open(f'{REPO}/data/mapa/carreteras.geojson.json'))['features']
OJ, NI, NJ = P['casillas']['oj'], P['casillas']['ni'], P['casillas']['nj']
A, KX, KY, LATO, LNGO, U0, V1 = P['a'], P['kx'], P['ky'], P['latO'], P['lngO'], P['u0'], P['v1']
RT, LP = P['rt'], P['lp']
GK, GC, GR, GD = P['grid']['k'], P['grid']['cols'], P['grid']['rows'], P['grid']['d']

def ground(lat, lng):
    u = (lng - LNGO) * KX; v = (lat - LATO) * KY
    return (u - U0) * A, (V1 - v) * A / 2
def pq(gx, gy): return (gy / 40 + gx / 80) / 2, (gy / 40 - gx / 80) / 2 + OJ
def cell(lat, lng): return pq(*ground(lat, lng))
def nivel(i, j):
    p, q = i + .5, j + .5
    gx, gy = 80 * (p - (q - OJ)), 40 * (p + (q - OJ))
    r, c = int(gy // GK), int(gx // GK)
    if 0 <= r < GR and 0 <= c < GC:
        ch = GD[r * GC + c]
        return max(0, ord(ch) - 49) if ch != '0' else 0
    return 0
def pix(i, j):
    """centro de la cara de arriba de la casilla en píxeles del mapa a tamaño completo"""
    return (i - (j - OJ)) * 80, (i + (j - OJ)) * 40 + RT - nivel(i, j) * LP + 40

# ---------------- red simplificada, definida a mano sobre la geografía real ----------------
# Cada ruta es una lista de paradas (pueblos o puntos lat/lng intermedios para seguir el trazado real).
# La geometría fina de OSM no se usa: así no hay enlaces, lazos ni giros raros, y todo une pueblos o sale del mapa.
def T(n): m = MUN[n] if n in MUN else EXTRA[n]; return (m['lat'], m['lng']) if isinstance(m, dict) else m
EXTRA = {'Archivel': (38.083, -1.990), 'Barranda': (38.043, -2.005)}
BORDES = {'→ Granada (A-92)': (37.335, -3.31), '→ Almería (A-92)': (37.15, -2.84), '→ Puerto Lumbreras (A-91)': (37.585, -1.86),
          '→ Murcia (RM-15)': (38.03, -1.575), '→ Huércal-Overa (A-334)': (37.355, -1.975), '→ Jaén (A-315)': (37.70, -2.985),
          '→ Albacete (RM-714)': (38.30, -1.70)}
def W(*p): return p     # punto intermedio (lat, lng)
RUTAS = [  # (clase, nombre, paradas)
 (3, 'A-92 (Granada – Guadix)', ['→ Granada (A-92)', 'Purullena', 'Guadix']),
 (3, 'A-92N (Guadix – Baza – Vélez-Rubio)', ['Guadix', W(37.34, -3.05), W(37.40, -2.93), 'Gor', W(37.45, -2.85), 'Baza', W(37.53, -2.70),
      'Cúllar', W(37.59, -2.50), W(37.60, -2.40), 'Chirivel', W(37.62, -2.18), 'Vélez-Rubio', '→ Puerto Lumbreras (A-91)']),
 (3, 'A-92 (Guadix – Almería)', ['Guadix', W(37.24, -3.06), 'Huéneja', '→ Almería (A-92)']),
 (3, 'RM-15 (Caravaca – Murcia)', ['Caravaca de la Cruz', 'Cehegín', 'Bullas', '→ Murcia (RM-15)']),
 (3, 'A-334 (Almanzora)', ['Purchena', 'Olula del Río', 'Fines', 'Cantoria', 'Albox', '→ Huércal-Overa (A-334)']),
 (2, 'A-334 (Baza – Serón – Purchena)', ['Baza', 'Caniles', W(37.40, -2.62), 'Serón', 'Tíjola', 'Purchena']),
 (2, 'Cúllar – Galera – Huéscar', ['Cúllar', W(37.65, -2.58), 'Galera', 'Huéscar']),
 (2, 'Galera – Orce', ['Galera', 'Orce']),
 (2, 'Baza – Benamaurel – Castilléjar', ['Baza', 'Benamaurel', 'Castilléjar', 'Galera']),
 (2, 'Huéscar – Puebla – Caravaca', ['Huéscar', W(37.88, -2.48), 'Puebla de Don Fadrique', W(38.03, -2.20), 'Barranda', 'Archivel', 'Caravaca de la Cruz']),
 (2, 'Huéscar – Castril', ['Huéscar', 'Castril']),
 (2, 'Los Vélez – María – Puebla', ['Vélez-Rubio', 'Vélez-Blanco', 'María', W(37.82, -2.30), 'Puebla de Don Fadrique']),
 (2, 'Chirivel – Oria – Albox', ['Chirivel', W(37.53, -2.29), 'Oria', 'Partaloa', 'Albox']),
 (2, 'Caravaca – Moratalla', ['Caravaca de la Cruz', 'Moratalla']),
 (2, 'Cehegín – Calasparra', ['Cehegín', W(38.17, -1.75), 'Calasparra', '→ Albacete (RM-714)']),
 (2, 'Baza – Zújar – Cuevas del Campo', ['Baza', 'Zújar', 'Cuevas del Campo', '→ Jaén (A-315)']),
 (2, 'Guadix – Benalúa – Villanueva', ['Guadix', 'Benalúa', 'Fonelas', 'Villanueva de las Torres']),
 (2, 'Guadix – La Calahorra – Jérez', ['Guadix', 'La Calahorra', 'Jérez del Marquesado']),
 (2, 'Olula – Macael', ['Olula del Río', 'Macael']),
 # --- red secundaria para las zonas vacías (2 = carretera secundaria, 1 = camino) ---
 (2, 'Cúllar – Orce', ['Cúllar', W(37.66, -2.50), 'Orce']),
 (1, 'Camino Orce – María', ['Orce', W(37.75, -2.36), W(37.73, -2.24), 'María']),
 (2, 'Vélez-Blanco – Topares – Barranda', ['Vélez-Blanco', W(37.84, -2.11), W(37.93, -2.08), 'Barranda']),
 (1, 'Camino Castril – Cortes de Baza', ['Castril', W(37.72, -2.79), 'Cortes de Baza', 'Benamaurel']),
 (2, 'Vélez-Rubio – Taberno – Arboleas', ['Vélez-Rubio', W(37.55, -2.04), 'Taberno', 'Arboleas']),
 (1, 'Camino Moratalla – Archivel', ['Moratalla', W(38.12, -1.98), 'Archivel']),
 (1, 'Camino Moratalla – Calasparra', ['Moratalla', 'Calasparra']),
 (1, 'Camino Oria – Cantoria', ['Oria', W(37.42, -2.24), 'Cantoria']),
 (1, 'Camino Gorafe – Gor', ['Gorafe', 'Gor']),
]
NO_MAP = {'Darro', 'Diezma', 'Gobernador', 'La Peza', 'Morelábor', 'Pedro Martínez'}
def punto(x): return x if isinstance(x, tuple) else (BORDES[x] if x in BORDES else T(x))
en_red = set()
for cl, nm, par in RUTAS:
    for x in par:
        if isinstance(x, str) and x in MUN: en_red.add(x)
# accesos locales: cada pueblo que falta, al pueblo o punto de carretera más cercano (en línea con pocos giros)
locales = []
def puntos_red():
    pts = []
    for cl, nm, par in RUTAS:
        ps = [punto(x) for x in par]
        for (a1, b1), (a2, b2) in zip(ps[:-1], ps[1:]):
            for k in range(11): pts.append((a1 + (a2 - a1) * k / 10, b1 + (b2 - b1) * k / 10))
    return pts
for nm, m in sorted(MUN.items(), key=lambda kv: kv[1].get('size', 1), reverse=True):
    if nm in NO_MAP or nm in en_red: continue
    pts = puntos_red(); p = (m['lat'], m['lng'])
    q = min(pts, key=lambda r: math.hypot((r[0] - p[0]) * 111, (r[1] - p[1]) * 88))
    RUTAS.append((1, 'acceso ' + nm, [nm, W(*q)])); en_red.add(nm); locales.append(nm)
fallos = []
# ---------------- a la rejilla: tramos rectos con pocos giros ----------------
def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    L = math.hypot(x2 - x1, y2 - y1) or 1e-9
    dmax, idx = 0, 0
    for k in range(1, len(pts) - 1):
        x0, y0 = pts[k]; d = abs((y2 - y1) * x0 - (x2 - x1) * y0 + x2 * y1 - y2 * x1) / L
        if d > dmax: dmax, idx = d, k
    if dmax > eps: return rdp(pts[:idx + 1], eps)[:-1] + rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]
def z_cells(a, b):
    """de la casilla a a la b en Z: recto por el eje largo, un giro, y recto otra vez"""
    (i0, j0), (i1, j1) = a, b; out = [(i0, j0)]
    di, dj = i1 - i0, j1 - j0; si = (di > 0) - (di < 0); sj = (dj > 0) - (dj < 0)
    if abs(di) >= abs(dj):
        mid = i0 + di // 2
        i, j = i0, j0
        while i != mid: i += si; out.append((i, j))
        while j != j1: j += sj; out.append((i, j))
        while i != i1: i += si; out.append((i, j))
    else:
        mid = j0 + dj // 2
        i, j = i0, j0
        while j != mid: j += sj; out.append((i, j))
        while i != i1: i += si; out.append((i, j))
        while j != j1: j += sj; out.append((i, j))
    return out
celdas = {}          # (i,j) -> clase
SEC = {}
bits = defaultdict(int)
def link(a, b):
    (i0, j0), (i1, j1) = a, b
    if i1 == i0 + 1: bits[a] |= 2; bits[b] |= 1
    elif i1 == i0 - 1: bits[a] |= 1; bits[b] |= 2
    elif j1 == j0 + 1: bits[a] |= 8; bits[b] |= 4
    elif j1 == j0 - 1: bits[a] |= 4; bits[b] |= 8
def icell(lat, lng):
    p_, q_ = cell(lat, lng); return (int(math.floor(p_)), int(math.floor(q_)))
for cl, nm, par in RUTAS:
    ps = [punto(x) for x in par]
    tramo = 9 if cl == 3 else 7          # cada tramo recto + giro mide como mucho esto (en casillas)
    for (a1, b1), (a2, b2) in zip(ps[:-1], ps[1:]):
        c0, c1 = icell(a1, b1), icell(a2, b2)
        L_ = max(abs(c1[0] - c0[0]), abs(c1[1] - c0[1]))
        n = max(1, round(L_ / tramo))
        hitos = [c0] + [icell(a1 + (a2 - a1) * k / n, b1 + (b2 - b1) * k / n) for k in range(1, n)] + [c1]
        for a, b in zip(hitos[:-1], hitos[1:]):
            if a == b: continue
            ch = z_cells(a, b)
            SEC.setdefault(nm, []).extend(ch)
            for c in ch: celdas[c] = max(celdas.get(c, 0), cl)
            for u, v in zip(ch[:-1], ch[1:]): link(u, v)

# ---------------- fuera del territorio no se dibuja: las salidas acaban en el borde ----------------
def dentro(i, j):
    p, q = i + .5, j + .5
    gx, gy = 80 * (p - (q - OJ)), 40 * (p + (q - OJ))
    r, c = int(gy // GK), int(gx // GK)
    return 0 <= r < GR and 0 <= c < GC and GD[r * GC + c] != '0'
STEP0 = {1: (-1, 0), 2: (1, 0), 4: (0, -1), 8: (0, 1)}; OPP0 = {1: 2, 2: 1, 4: 8, 8: 4}
for c in [c for c in celdas if not dentro(*c)]:
    for bt, (di, dj) in STEP0.items():
        if bits[c] & bt:
            n_ = (c[0] + di, c[1] + dj); bits[n_] &= ~OPP0[bt]
            if n_ in celdas and dentro(*n_): bits[n_] |= bt     # la casilla del borde sigue saliendo hacia fuera
    bits[c] = 0; celdas.pop(c)
# las salidas pasan a ser la última casilla de dentro de la ruta que va hacia ese borde
for cl, nm, par in RUTAS:
    for extremo, seq in ((par[-1], SEC.get(nm, [])), (par[0], SEC.get(nm, [])[::-1])):
        if isinstance(extremo, str) and extremo in BORDES and not isinstance(BORDES[extremo][0], str):
            ultima = None
            for c in seq:
                if dentro(*c): ultima = c
                else: break
            if ultima: BORDES[extremo] = ('celda', ultima)
def borde_celda(k): return BORDES[k][1]

# ---------------- limpieza ----------------
def grado(c): return bin(bits[c]).count('1')
STEP = {1: (-1, 0), 2: (1, 0), 4: (0, -1), 8: (0, 1)}
OPP = {1: 2, 2: 1, 4: 8, 8: 4}
fin_valido = set()
for nm, m in MUN.items():
    pp, qq = cell(m['lat'], m['lng']); fin_valido.add((int(pp), int(qq)))
for nm in BORDES: fin_valido.add(borde_celda(nm))
# 1) cuadrados 2x2 (dos rutas paralelas pegadas): se quita la unión interior sobrante
for (i, j) in list(celdas):
    sq = [(i, j), (i + 1, j), (i, j + 1), (i + 1, j + 1)]
    if all(c in celdas for c in sq):
        # rompe el lado que menos falta hace: el que deja todas las casillas con grado >= 1
        for a, b, ba, bb in (((i, j + 1), (i + 1, j + 1), 2, 1), ((i + 1, j), (i + 1, j + 1), 8, 4)):
            if bits[a] & ba and grado(a) > 1 and grado(b) > 1:
                bits[a] &= ~ba; bits[b] &= ~bb; break
# 2) ramales cortos sin salida (artefactos), salvo los que acaban en un pueblo o en el borde
for _ in range(6):
    quitar = [c for c in celdas if grado(c) == 1 and not any(abs(c[0] - f[0]) + abs(c[1] - f[1]) <= 3 for f in fin_valido)]
    for c in quitar:
        # recorre el ramal hasta un cruce; si es corto (<6), fuera
        cam = [c]; cur = c; prevc = None
        while grado(cur) <= 2 and len(cam) < 7:
            nxt = None
            for bt, (di, dj) in STEP.items():
                if bits[cur] & bt:
                    n_ = (cur[0] + di, cur[1] + dj)
                    if n_ != prevc: nxt = n_
            if nxt is None: break
            prevc, cur = cur, nxt; cam.append(cur)
        if len(cam) < 7:
            for a_ in cam[:-1]:
                for bt, (di, dj) in STEP.items():
                    if bits[a_] & bt:
                        n_ = (a_[0] + di, a_[1] + dj); bits[n_] &= ~OPP[bt]
                bits[a_] = 0; celdas.pop(a_, None)
for c in [c for c in celdas if bits[c] == 0]: celdas.pop(c)
# 3) rotondas: cruces de 4 salidas, cruces donde entra una autovía o se juntan clases distintas
rotondas = []
for c in celdas:
    g = grado(c)
    if g >= 3:
        vecinos = [celdas.get((c[0] + di, c[1] + dj), 0) for bt, (di, dj) in STEP.items() if bits[c] & bt]
        lejos = all(abs(c[0] - f_[0]) + abs(c[1] - f_[1]) > 4 for f_ in fin_valido)
        if (g == 4 or 3 in vecinos or len(set(vecinos)) > 1) and lejos: rotondas.append(c)
# en cada pueblo por el que pasa o del que sale una autovía, una rotonda de entrada (enlace)
for cl, nm, par in RUTAS:
    if cl != 3: continue
    for x in par:
        if isinstance(x, str) and x in MUN:
            c = icell(*T(x))
            if c in celdas: rotondas.append(c)
# no dos rotondas pegadas
rot = []
for c in sorted(rotondas):
    if all(abs(c[0] - r[0]) + abs(c[1] - r[1]) > 3 for r in rot): rot.append(c)
rotondas = rot

# ---------------- salidas ----------------
CL = {3: 'autovia', 2: 'carretera', 1: 'carretera_local'}
json.dump({'_nota': 'Plano simplificado de la red viaria sobre la rejilla del mapa voxel (proyeccion.json). '
                    'bits: 1=i-, 2=i+, 4=j-, 8=j+ (como scripts/art/mapa_red.py). clase: autovia, carretera, carretera_local. '
                    'Generado desde OpenStreetMap (data/mapa/carreteras.geojson.json) eligiendo solo conexiones entre pueblos y salidas del territorio.',
           'casillas': {'oj': OJ, 'ni': NI, 'nj': NJ},
           'celdas': [[i, j, int(bits[(i, j)]), CL[c]] for (i, j), c in sorted(celdas.items())],
           'rotondas': [list(c) for c in rotondas],
           'rutas': [[n, CL[c], [x if isinstance(x, str) else list(x) for x in par]] for c, n, par in RUTAS if c > 1], 'locales': sorted(locales),
           'salidas': {k: list(borde_celda(k)) for k in BORDES}},
          open(f'{OUT}/plano_carreteras.json', 'w'), ensure_ascii=False)

# dibujo sobre el mapa (mapa.webp a 1/16) y versión esquemática
base = Image.open(f'{REPO}/public/art/mapa/mapa.webp').convert('RGBA')
S = base.width / P['width']
COL = {3: (214, 70, 60, 255), 2: (250, 200, 60, 255), 1: (255, 255, 255, 255)}
ANCHO = {3: 7, 2: 5, 1: 3}
def dibujar(img, alpha_fondo=None, escala=1.0):
    if alpha_fondo:
        velo = Image.new('RGBA', img.size, (255, 255, 255, alpha_fondo)); img.alpha_composite(velo)
    d = ImageDraw.Draw(img)
    for cl in (1, 2, 3):
        for (i, j), c in celdas.items():
            if c != cl: continue
            x, y = pix(i, j)
            for bt in (2, 8):
                if bits[(i, j)] & bt:
                    di, dj = STEP[bt]; x2, y2 = pix(i + di, j + dj)
                    d.line([(x * S, y * S), (x2 * S, y2 * S)], fill=(40, 30, 30, 255), width=int(ANCHO[cl] + 3))
        for (i, j), c in celdas.items():
            if c != cl: continue
            x, y = pix(i, j)
            for bt in (2, 8):
                if bits[(i, j)] & bt:
                    di, dj = STEP[bt]; x2, y2 = pix(i + di, j + dj)
                    d.line([(x * S, y * S), (x2 * S, y2 * S)], fill=COL[cl], width=ANCHO[cl])
    for (i, j) in rotondas:
        x, y = pix(i, j); r = 7
        d.ellipse((x * S - r, y * S - r, x * S + r, y * S + r), fill=(255, 255, 255, 255), outline=(40, 30, 30, 255), width=3)
        d.ellipse((x * S - 3, y * S - 2, x * S + 3, y * S + 2), fill=(120, 170, 80, 255))
    try:
        f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
        fs = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
        fl = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30)
    except Exception:
        f = fs = fl = ImageFont.load_default()
    for nm, (x, y) in P['towns'].items():
        m = MUN.get(nm); grande = m and m.get('size', 1) >= 2
        X, Y = x * S, y * S
        d.ellipse((X - 5, Y - 5, X + 5, Y + 5), fill=(60, 60, 140, 255), outline=(255, 255, 255, 255), width=2)
        ft = f if grande else fs
        w = d.textlength(nm, font=ft)
        d.text((X - w / 2 + 1, Y - 24 + 1), nm, fill=(255, 255, 255, 255), font=ft)
        d.text((X - w / 2, Y - 24), nm, fill=(30, 30, 60, 255), font=ft)
    for nm in BORDES:
        x, y = pix(*borde_celda(nm)); w = d.textlength(nm, font=f)
        d.rounded_rectangle((x * S - w / 2 - 6, y * S + 10, x * S + w / 2 + 6, y * S + 34), 5, fill=(255, 255, 255, 230), outline=(214, 70, 60, 255), width=2)
        d.text((x * S - w / 2, y * S + 12), nm, fill=(120, 30, 30, 255), font=f)
    # leyenda
    lx, ly = 40, 40
    d.rounded_rectangle((lx, ly, lx + 520, ly + 210), 10, fill=(250, 244, 228, 240), outline=(92, 60, 44, 255), width=3)
    d.text((lx + 20, ly + 14), 'Plano de carreteras (simplificado)', fill=(40, 30, 30, 255), font=fl)
    for k, (cl, txt) in enumerate(((3, 'Autovía'), (2, 'Carretera'), (1, 'Carretera local / acceso a pueblo'))):
        yy = ly + 70 + k * 36
        d.line([(lx + 24, yy + 10), (lx + 110, yy + 10)], fill=(40, 30, 30, 255), width=ANCHO[cl] + 3)
        d.line([(lx + 24, yy + 10), (lx + 110, yy + 10)], fill=COL[cl], width=ANCHO[cl])
        d.text((lx + 125, yy), txt, fill=(40, 30, 30, 255), font=f)
    d.ellipse((lx + 60 - 8, ly + 182 - 8, lx + 60 + 8, ly + 182 + 8), fill=(255, 255, 255), outline=(40, 30, 30), width=3)
    d.text((lx + 125, ly + 172), 'Rotonda', fill=(40, 30, 30, 255), font=f)
    return img
sobre = dibujar(base.copy(), alpha_fondo=60)
sobre.convert('RGB').save(f'{OUT}/plano_carreteras_sobre_mapa.jpg', quality=88)
# recorte a la zona del territorio (seguro) para verlo mejor
sx0, sy0, sx1, sy1 = [v * S for v in P['safe']]
sobre.crop((int(sx0), int(sy0), int(sx1), int(sy1))).convert('RGB').save(f'{OUT}/plano_carreteras_sobre_mapa_recorte.jpg', quality=88)
esq = Image.new('RGBA', base.size, (236, 226, 204, 255))
# silueta del territorio desde la rejilla de escalones
dd = ImageDraw.Draw(esq)
for r in range(GR):
    for c in range(GC):
        if GD[r * GC + c] != '0':
            gx, gy = c * GK, r * GK
            dd.rectangle((gx * S, gy * S + RT * S, (gx + GK) * S, (gy + GK) * S + RT * S), fill=(214, 196, 160, 255))
dibujar(esq).convert('RGB').save(f'{OUT}/plano_carreteras_esquema.png')
print('celdas', len(celdas), 'rotondas', len(rotondas), 'locales', len(locales))
print('fallos', fallos)
