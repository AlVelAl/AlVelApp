"""Barrio de casas cueva en baldosas, versión 2: menos casas por baldosa y más grandes (una fachada por cara,
del tamaño de las casas cueva sueltas), colores de tierra. Encajan entre sí: meseta a z=H2 en las celdas de
atrás, llano a z=1 (como el resto de baldosas) delante; el escarpe está siempre en la misma línea (x=12 / y=12).
Fino 20×20, 80 px de ancho en x1, ancla abajo."""
import os, json, random
from PIL import Image
import baldosas as B   # noqa
import vida            # noqa
import pueblos         # noqa (materiales de fachada)
from pueblos import V, M

M.update({'cuevaB': ('#d08c64', '#b4744e', '#8e5a3c'), 'cuevaT': ('#e09870', '#c8845e', '#a86c4c'),
          'cuevaT2': ('#d8a468', '#c08c58', '#a07448'), 'cuevaD': ('#c07a54', '#a4643f', '#824e32')})
N = 20; H2 = 13; X0 = 12          # meseta para x<X0 (o y<X0), llano delante
PUERTAS = ['door', 'doorV', 'doorA']

def suelo_llano(v, x, y, r):
    for z in range(-4, 1): v.p(x, y, z, 'tierra' if (z + x) % 3 else 'tierraD')
    v.p(x, y, 1, r.choice(['tierra', 'tierra', 'tierraD', 'surco', 'estepa']))
def columna_meseta(v, x, y, r):
    for z in range(-4, 1): v.p(x, y, z, 'tierra' if (z + x) % 3 else 'tierraD')
    for z in range(1, H2): v.p(x, y, z, ['cuevaB', 'cuevaB', 'cuevaD'][(z // 3) % 3])
    v.p(x, y, H2, r.choice(['cuevaT', 'cuevaT', 'cuevaT2', 'tierra']))
    if r.random() < .01: v.p(x, y, H2 + 1, r.choice(['esparto2', 'tomillo']))

def fachada(v, eje, c, k, w, r, puerta=None):
    """fachada encalada en la cara visible de la columna c (eje 'x': cara +x de x=c; 'y': cara +y de y=c),
    de y=k a k+w-1 (o x=...)"""
    P = (lambda a, z: (c, a, z)) if eje == 'x' else (lambda a, z: (a, c, z))
    for i in range(w):
        alto = H2 - 1 if 0 < i < w - 1 else H2 - 2
        for z in range(2, alto + 1): v.p(*P(k + i, z), 'cal')
        v.p(*P(k + i, alto + 1), 'corn')
        v.p(*P(k + i, 1), 'zoc')
    mid = k + w // 2 - 1; pu = puerta or r.choice(PUERTAS)
    for a in (mid, mid + 1):
        for z in range(2, 8): v.p(*P(a, z), pu)
        v.p(*P(a, 8), 'corn')                                   # dintel
    for a in (k + 2, k + w - 3):
        if a not in (mid, mid + 1):
            for z in (6, 7, 8): v.p(*P(a, z), 'win')
            v.p(*P(a, 5), 'corn')
    # chimenea encalada encima, algo por detrás
    cx, cy = ((c - 3, mid) if eje == 'x' else (mid, c - 3))
    for z in range(H2 + 1, H2 + 6):
        for a in (0, 1):
            for b in (0, 1): v.p(cx + a, cy + b, z, 'cal')
    for a in (0, 1):
        for b in (0, 1): v.p(cx + a, cy + b, H2 + 6, 'corn')
    # maceta junto a la puerta y poyete encalado
    q = (c + 1, mid - 1) if eje == 'x' else (mid - 1, c + 1)
    v.p(q[0], q[1], 2, 'maceta'); v.p(q[0], q[1], 3, 'flor')

def pieza(tipo, seed, lado='SE'):
    r = random.Random(seed); v = V()
    for x in range(N):
        for y in range(N):
            if tipo == 'llano': baja = True
            elif tipo == 'meseta': baja = False
            elif tipo == 'recto': baja = x >= X0
            elif tipo == 'exterior': baja = x >= X0 or y >= X0
            else: baja = x >= X0 and y >= X0           # interior
            (suelo_llano if baja else columna_meseta)(v, x, y, r)
    if tipo == 'recto':
        w = 12; k = r.choice([3, 4, 5])
        fachada(v, 'x', X0 - 1, k, w, r)
    elif tipo == 'exterior':
        fachada(v, 'x', X0 - 1, 1, 10, r); fachada(v, 'y', X0 - 1, 1, 10, r)
    elif tipo == 'interior':
        fachada(v, 'x', X0 - 1, X0, 8, r)
    elif tipo == 'meseta':
        x, y = r.randrange(6, 13), r.randrange(6, 13)
        for z in range(H2 + 1, H2 + 5):
            for a in (0, 1):
                for b in (0, 1): v.p(x + a, y + b, z, 'cal')
        for a in (0, 1):
            for b in (0, 1): v.p(x + a, y + b, H2 + 5, 'corn')
    elif tipo == 'llano' and seed % 2:
        for x in range(5, 11):
            for y in range(5, 11):
                if (x - 7.5) ** 2 + (y - 7.5) ** 2 < 8: v.p(x, y, 1, 'canto' if (x + y) % 2 else 'grava')
    # explanada de tierra delante de las fachadas
    if tipo in ('recto', 'exterior', 'interior'):
        for x in range(N):
            for y in range(N):
                if (x, y, H2) in v.v: continue
                cerca = (tipo != 'interior' and X0 <= x <= X0 + 1) or (tipo == 'exterior' and X0 <= y <= X0 + 1) \
                        or (tipo == 'interior' and ((x >= X0 and X0 <= y <= X0 + 1) or (y >= X0 and X0 <= x <= X0 + 1)))
                if cerca and r.random() < .85: v.p(x, y, 1, 'camino' if r.random() > .25 else 'caminoD')
    if lado == 'SO': v.v = {(y, x, z): m for (x, y, z), m in v.v.items()}
    return v

PIEZAS = {
 'cuevas_recto_bajo_SE_1': lambda: pieza('recto', 3), 'cuevas_recto_bajo_SE_2': lambda: pieza('recto', 8),
 'cuevas_recto_bajo_SO_1': lambda: pieza('recto', 5, 'SO'), 'cuevas_recto_bajo_SO_2': lambda: pieza('recto', 12, 'SO'),
 'cuevas_exterior_bajo_SE-SO': lambda: pieza('exterior', 7), 'cuevas_interior_bajo_SE-SO': lambda: pieza('interior', 9),
 'cuevas_meseta_chimeneas_1': lambda: pieza('meseta', 21), 'cuevas_meseta_chimeneas_2': lambda: pieza('meseta', 22),
 'cuevas_meseta': lambda: pieza('meseta', 0) if False else _meseta_lisa(), 'cuevas_llano': lambda: pieza('llano', 2),
 'cuevas_llano_era': lambda: pieza('llano', 3),
}
def _meseta_lisa():
    r = random.Random(1); v = V()
    for x in range(N):
        for y in range(N): columna_meseta(v, x, y, r)
    return v

def montar(get, R, C, path):
    ims = {(i, j): get(i, j) for i in range(R) for j in range(C)}
    Hm = max(im.height for im in ims.values())
    cv = Image.new('RGBA', ((R + C) * 40 + 40, (R + C) * 20 + Hm + 40), (158, 208, 232, 255)); ox = C * 40
    for s in range(R + C - 1):
        for i in range(R):
            j = s - i
            if not 0 <= j < C: continue
            im = ims[(i, j)]; x = ox + (i - j) * 40; y = (i + j) * 20 + Hm
            cv.alpha_composite(im, (x, y + 40 - im.height))
    cv.resize((cv.width * 2, cv.height * 2), Image.NEAREST).save(path)

if __name__ == '__main__':
    from sheet import sheet
    out = os.environ.get('OUT', '/home/claude/sp/v2') + '/casas_cueva'
    os.makedirs(out + '/x1', exist_ok=True); os.makedirs(out + '/x2', exist_ok=True)
    meta = {}; cache = {}
    for n, fn in PIEZAS.items():
        im = fn().render(S=1); cache[n] = im
        im.save(f'{out}/x1/{n}.png'); im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(f'{out}/x2/{n}.png')
        meta[n] = {'archivo': f'casas_cueva/x1/{n}.png', 'w': im.width, 'h': im.height}
    json.dump({'nota': 'Meseta a z=13 (fino), llano a z=1. Escarpe en x=12 (lado bajo SE) o y=12 (lado bajo SO). '
                       'Regla: celda de meseta con vecina SE llano -> recto_bajo_SE; con vecina SO llano -> recto_bajo_SO; '
                       'ambas -> exterior; solo la diagonal -> interior; detrás de una fachada -> meseta_chimeneas; resto de meseta -> cuevas_meseta.',
               'piezas': meta}, open(f'{out}/casas_cueva.json', 'w'), indent=1, ensure_ascii=False)
    sheet([(n.replace('cuevas_', ''), im) for n, im in cache.items()], f'{out}/../laminas/casas_cueva_piezas.png',
          cell=90, cols=6, scale=2, title='Casas cueva en baldosas (más grandes, menos por baldosa)', bg=(158, 208, 232), txt=(30, 50, 80))
    # ejemplo de barrio
    R2, C2 = 6, 6
    Pm = {(i, j) for i in range(R2) for j in range(C2) if i <= 2 or j <= 1 or (i <= 3 and j <= 3)}
    es = lambda i, j: (i, j) in Pm or not (0 <= i < R2 and 0 <= j < C2)
    def get(i, j):
        if (i, j) not in Pm: return cache['cuevas_llano_era'] if (i * 3 + j) % 7 == 0 else cache['cuevas_llano']
        se, so, dg = es(i + 1, j), es(i, j + 1), es(i + 1, j + 1)
        if not se and not so: return cache['cuevas_exterior_bajo_SE-SO']
        if not se: return cache['cuevas_recto_bajo_SE_%d' % (1 + j % 2)]
        if not so: return cache['cuevas_recto_bajo_SO_%d' % (1 + i % 2)]
        if not dg: return cache['cuevas_interior_bajo_SE-SO']
        if not es(i + 2, j) or not es(i, j + 2): return cache['cuevas_meseta_chimeneas_%d' % (1 + (i + j) % 2)]
        return cache['cuevas_meseta']
    montar(get, R2, C2, f'{out}/../laminas/casas_cueva_barrio_ejemplo.png')
    print(len(meta))
