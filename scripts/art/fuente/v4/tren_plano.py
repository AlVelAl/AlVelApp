"""Trazados de ferrocarril para el Mapa del territorio, sobre la misma rejilla que plano_carreteras.json:
- línea en servicio Linares-Baeza – Almería (tramo Guadix – La Calahorra – Huéneja), con la estación de Guadix;
- Vía Verde del antiguo ferrocarril Guadix–Almendricos (Baza – Valle del Almanzora);
- Vía Verde del Noroeste (antiguo ferrocarril Murcia – Caravaca), tramo Caravaca – Cehegín – Bullas.
Simplificado como el plano de carreteras: tramos rectos con un giro (Z), paralelo a la carretera sin pisarla,
y cruces con carreteras en ángulo recto (paso a nivel o paso de vía verde)."""
import json, math, sys, os
from collections import defaultdict
from PIL import Image, ImageDraw, ImageFont
FNT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 11)
src = open('/home/claude/sp/plano_carreteras.py').read().split('\n')
g = {}; exec('\n'.join(src[:47]), g)
OUT = '/home/claude/sp/v4/plano_tren'; os.makedirs(OUT, exist_ok=True)
d = json.load(open('/home/claude/sp/v2/plano_carreteras/plano_carreteras.json'))
ROAD = {(c[0], c[1]): c[3] for c in d['celdas']}
MOL = {tuple(c) for c in json.load(open('/home/claude/sp/v2/molinos/molinos.json'))['celdas']}
OJ, GK, GC, GR, GD = g['OJ'], g['GK'], g['GC'], g['GR'], g['GD']
def dentro(i, j):
    p, q = i + .5, j + .5; gx, gy = 80 * (p - (q - OJ)), 40 * (p + (q - OJ)); r, c = int(gy // GK), int(gx // GK)
    return 0 <= r < GR and 0 <= c < GC and GD[r * GC + c] != '0'
def z_cells(a, b):
    (i0, j0), (i1, j1) = a, b; out = [(i0, j0)]
    di, dj = i1 - i0, j1 - j0; si = (di > 0) - (di < 0); sj = (dj > 0) - (dj < 0)
    i, j = i0, j0
    if abs(di) >= abs(dj):
        mid = i0 + di // 2
        while i != mid: i += si; out.append((i, j))
        while j != j1: j += sj; out.append((i, j))
        while i != i1: i += si; out.append((i, j))
    else:
        mid = j0 + dj // 2
        while j != mid: j += sj; out.append((i, j))
        while i != i1: i += si; out.append((i, j))
        while j != j1: j += sj; out.append((i, j))
    return out

# Paradas en casillas [i, j]. Las estaciones se marcan con 'E:' y nombre.
LINEAS = {
 'ferrocarril': {'nombre': 'Línea Linares-Baeza – Almería (en servicio)', 'clase': 'via_tren', 'tramo': 8,
     'paradas': [('borde', (420, 792)), (None, (446, 792)), ('E:Estación de Guadix', (466, 790)), (None, (486, 782)),
                 ('E:Estación de La Calahorra-Ferreira', (515, 778)), (None, (535, 779)),
                 ('E:Estación de Huéneja-Dólar', (552, 781)), ('borde', (590, 770))]},
 'via_verde_almanzora': {'nombre': 'Vía Verde del antiguo ferrocarril Guadix–Almendricos (Baza – Valle del Almanzora)', 'clase': 'via_verde', 'tramo': 7,
     'paradas': [('E:Antigua estación de Baza', (505, 654)), (None, (520, 658)), ('E:Antigua estación de Caniles', (533, 658)),
                 (None, (555, 650)), (None, (585, 640)), ('E:Antigua estación de Serón', (612, 634)), (None, (625, 618)),
                 (None, (640, 600)), ('E:Antigua estación de Purchena', (650, 596)), (None, (662, 580)),
                 (None, (672, 568)), ('E:Antigua estación de Cantoria', (690, 553)), (None, (705, 538)),
                 ('E:Antigua estación de Zurgena', (728, 517)), ('borde', (760, 500))]},
 'via_verde_noroeste': {'nombre': 'Vía Verde del Noroeste (antiguo ferrocarril Murcia – Caravaca)', 'clase': 'via_verde', 'tramo': 7,
     'paradas': [('E:Antigua estación de Caravaca de la Cruz', (538, 232)), (None, (548, 224)), ('E:Antigua estación de Cehegín', (558, 220)),
                 (None, (575, 212)), (None, (590, 206)), ('E:Antigua estación de Bullas', (603, 203)), ('borde', (630, 196))]},
}
RBITS = {(c[0], c[1]): c[2] for c in d['celdas']}
ROT = {tuple(c) for c in d['rotondas']}
import heapq
DIRS = [(-1, 0), (1, 0), (0, -1), (0, 1)]
def cerca_carretera(c):
    return any((c[0] + a, c[1] + b) in ROAD for a, b in DIRS)
def camino(a, b, clase):
    """A* por casillas con estado (casilla, dirección): giro caro, pisar carretera solo cruzándola en recto y en perpendicular"""
    pad = 25
    i0, i1 = min(a[0], b[0]) - pad, max(a[0], b[0]) + pad; j0, j1 = min(a[1], b[1]) - pad, max(a[1], b[1]) + pad
    h = lambda c: abs(c[0] - b[0]) + abs(c[1] - b[1])
    st = (a, -1); best = {st: 0}; prev = {}
    pq = [(h(a), 0, a, -1)]
    while pq:
        f, gc, c, dr = heapq.heappop(pq)
        if c == b: break
        if gc > best.get((c, dr), 1e9): continue
        for k, (di, dj) in enumerate(DIRS):
            n = (c[0] + di, c[1] + dj)
            if not (i0 <= n[0] <= i1 and j0 <= n[1] <= j1): continue
            if n != b and not dentro(*n): continue
            if n in MOL or n in ROT: continue
            cost = 1.0
            if dr >= 0 and k != dr: cost += 9
            if c in ROAD and c != a and dr >= 0 and k != dr: continue          # en un cruce no se gira
            if n in ROAD:
                rb = RBITS[n]; perp = 12 if di else 3
                if rb != perp: continue                                         # solo cruces limpios, en recto
                if ROAD[n] == 'autovia': cost += 40 if clase == 'via_verde' else 25
                else: cost += 6
            elif cerca_carretera(n): cost += 0.6                                # no ir pegado a la carretera
            ng = gc + cost
            if ng < best.get((n, k), 1e9):
                best[(n, k)] = ng; prev[(n, k)] = (c, dr); heapq.heappush(pq, (ng + h(n), ng, n, k))
    fin = min((kk for kk in best if kk[0] == b), key=lambda kk: best[kk])
    out = [fin[0]]; cur = fin
    while cur in prev: cur = prev[cur]; out.append(cur[0])
    return out[::-1]
res = {}; estaciones = {}
for k, L in LINEAS.items():
    pts = [c for _, c in L['paradas']]
    # los extremos de borde: la última casilla de dentro en esa dirección
    seq = []
    for a, b in zip(pts[:-1], pts[1:]):
        aa = a if dentro(*a) else None; bb = b
        if aa is None:                                                      # empezar desde el borde: avanzar hasta dentro
            t = 0
            while not dentro(round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t)): t += .01
            aa = (round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t))
        if not dentro(*bb):
            t = 1
            while not dentro(round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t)): t -= .01
            bb = (round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t))
        ch = camino(aa, bb, L['clase'])
        seq.extend(ch if not seq else ch[1:])
    res[k] = seq
    estaciones[k] = [(n[2:], c) for n, c in L['paradas'] if n and n.startswith('E:')]
    ov = [(c, ROAD[c]) for c in seq if c in ROAD]
    giros = sum(1 for x, y, z in zip(seq, seq[1:], seq[2:]) if (y[0] - x[0], y[1] - x[1]) != (z[0] - y[0], z[1] - y[1]))
    print(k, len(seq), 'cruces', ov, 'giros', giros, 'en estaciones', [c in seq for _, c in estaciones[k]])
json.dump(res, open('/tmp/tren_seq.json', 'w'))

# ---------------- salida: JSON con la misma convención de bits que plano_carreteras.json, y planos de comprobación
STEP = {(-1, 0): 1, (1, 0): 2, (0, -1): 4, (0, 1): 8}
salida = {'nota': 'Misma rejilla que plano_carreteras.json. bits 1=i-, 2=i+, 4=j-, 8=j+. clase: via_tren o via_verde. '
                  'cruce: tipo de cruce con la red de carreteras en esa casilla (paso_a_nivel, paso_via_verde, viaducto_sobre_autovia). '
                  'Los extremos de la línea en servicio salen del territorio por el borde (como las carreteras).',
          'lineas': {}}
for k, seq in res.items():
    bits = defaultdict(int)
    for a, b in zip(seq[:-1], seq[1:]):
        bits[a] |= STEP[(b[0] - a[0], b[1] - a[1])]; bits[b] |= STEP[(a[0] - b[0], a[1] - b[1])]
    clase = LINEAS[k]['clase']
    if k == 'ferrocarril':                              # los dos extremos siguen hacia fuera del territorio
        for c, nxt in ((seq[0], seq[1]), (seq[-1], seq[-2])):
            di, dj = c[0] - nxt[0], c[1] - nxt[1]; bits[c] |= STEP[(di, dj)]
    celdas = []
    for c in seq:
        cr = None
        if c in ROAD:
            cr = 'viaducto_sobre_autovia' if ROAD[c] == 'autovia' else ('paso_a_nivel' if clase == 'via_tren' else 'paso_via_verde')
        celdas.append([c[0], c[1], bits[c], clase] + ([cr, ROAD[c]] if cr else []))
    salida['lineas'][k] = {'nombre': LINEAS[k]['nombre'], 'clase': clase, 'celdas': celdas,
                           'estaciones': [{'nombre': n, 'celda': list(c)} for n, c in estaciones[k]]}
json.dump(salida, open(f'{OUT}/plano_tren.json', 'w'), indent=1, ensure_ascii=False)

base = Image.open(f"{g['REPO']}/public/art/mapa/mapa.webp").convert('RGBA'); S = base.width / g['P']['width']
dr = ImageDraw.Draw(base)
def pix(i, j): x, y = g['pix'](i, j); return (x * S, y * S)
for (i, j), cl in ROAD.items():
    x, y = pix(i, j); col = {'autovia': (214, 70, 60), 'carretera': (250, 200, 60), 'carretera_local': (255, 255, 255)}[cl]
    dr.rectangle((x - 2, y - 1, x + 2, y + 1), fill=col)
for k, L in salida['lineas'].items():
    col = (40, 40, 48) if L['clase'] == 'via_tren' else (40, 150, 70)
    for c in L['celdas']:
        x, y = pix(c[0], c[1]); dr.rectangle((x - 2, y - 2, x + 2, y + 2), fill=col)
        if L['clase'] == 'via_tren': dr.point((x, y), fill=(230, 230, 230))
    for e in L['estaciones']:
        x, y = pix(*e['celda']); dr.ellipse((x - 5, y - 5, x + 5, y + 5), outline=(20, 20, 20), width=2, fill=(255, 255, 255))
        dr.text((x + 7, y - 7), e['nombre'].replace('Antigua estación de ', 'Ant. est. '), fill=(20, 20, 20), font=FNT, stroke_width=2, stroke_fill=(255, 255, 255))
xs = []; ys = []
for L in salida['lineas'].values():
    for c in L['celdas']: x, y = pix(c[0], c[1]); xs.append(x); ys.append(y)
crop = base.crop((int(min(xs)) - 150, int(min(ys)) - 120, int(max(xs)) + 150, int(max(ys)) + 120)).convert('RGB')
crop.save(f'{OUT}/plano_tren_sobre_mapa.jpg', quality=88)
for k, L in salida['lineas'].items():
    xs = [pix(c[0], c[1])[0] for c in L['celdas']]; ys = [pix(c[0], c[1])[1] for c in L['celdas']]
    cr = base.crop((int(min(xs)) - 120, int(min(ys)) - 90, int(max(xs)) + 120, int(max(ys)) + 90))
    cr.resize((cr.width * 2, cr.height * 2), Image.NEAREST).convert('RGB').save(f'{OUT}/detalle_{k}.jpg', quality=88)
print('ok')
