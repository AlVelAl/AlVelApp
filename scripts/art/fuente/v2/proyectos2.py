"""Hitos especiales de AlVelAl (los que solo hay uno y no son fincas) como baldosas animadas grandes:
huella de 2×2 baldosas (40×40 fino, 160 px de ancho en x1), con el edificio o la escena ocupando casi toda la
parcela, y movimiento (personas, máquinas, humo, agua…). 8 estados con fotograma intermedio = 16 fotogramas."""
import os, json, random, math
from PIL import Image
import baldosas as B
import vida as Vd
from vida import Sub, persona2, GENTE, frames, tractor, oveja
from pueblos import V, M, subdividir
from baldosas_animadas import pegar, espejo, TOPZ
import baldosas_leyenda  # noqa: materiales (humo, hojaVid, mesa...)

M.update({'panel': ('#3c5488', '#2c4070', '#203058'), 'peladora': ('#d8dce4', '#b4b8c4', '#8c909c'),
          'bigbag': ('#f4f0e4', '#d8d4c8', '#b0aca0'), 'nota': ('#3c3448', '#2c2638', '#201c28'),
          'luzA': ('#fff07c', '#f0d050', '#c8a830'), 'luzR': ('#ff7c7c', '#e05050', '#b03838'), 'luzV': ('#8cf08c', '#5cc85c', '#3ca03c'),
          'lonaB': ('#fbfaf6', '#ecebe4', '#c8c6bc'), 'lonaR': ('#e86c5c', '#c85444', '#a04034'),
          'pergamino': ('#f8ecc8', '#e8d4a8', '#c4ac84'), 'vapor': ('#f4f8fc', '#dce4ec', '#bcc8d4'),
          'carretilla': ('#f8c838', '#e0a828', '#b8881c'), 'pizarraE': ('#4c5868', '#3c4656', '#2c3442')})
N = 40; NF = 8

def suelo(top, seed):
    v = V(); r = random.Random(seed)
    for x in range(N // 2):
        for y in range(N // 2):
            for z in (-2, -1): v.p(x, y, z, 'tierra' if (x + z) % 4 else 'tierraD')
            v.p(x, y, 0, r.choice(top))
    return Sub(subdividir(v.v, 2))

def P(d, cfg, x, y, f, mir=False, z=TOPZ + 1):
    s = Sub(); persona2(s, 0, 0, 0, f, **cfg); s = dict(s)
    if mir: s = espejo(s, 1)
    for (a, b, c), m in s.items(): d[(x + a, y + b, z + c)] = m

def ida_vuelta(f, a, b):
    """posición entera que va de a a b y vuelve en NF estados"""
    h = NF // 2; k = f if f < h else NF - f
    return round(a + (b - a) * k / h), f < h

def humo(d, x, y, z, f, n=4):
    ff = 2 * f + (1 if Vd.ENTRE else 0)
    for k in range(n):
        zz = z + ((ff + k * 4) // 2) % 8; d.p(x + ((ff // 3 + k) % 2), y + (k % 2), zz, 'humo')

def tejado_dos_aguas(d, x, y, z, w, dp, mat, matD, eje='y'):
    """cubierta a dos aguas con la cumbrera a lo largo de eje"""
    if eje == 'y':
        for k in range(w // 2 + 1):
            for i in range(k, w - k):
                for j in range(-1, dp + 1): d.p(x + i, y + j, z + k, mat if (i + j) % 2 else matD)
    else:
        for k in range(dp // 2 + 1):
            for j in range(k, dp - k):
                for i in range(-1, w + 1): d.p(x + i, y + j, z + k, mat if (i + j) % 2 else matD)

def arbol(d, x, y, hoja=('almV', 'almV2'), h=6, rad=3, fruto=None, seed=0):
    r = random.Random(seed)
    for z in range(TOPZ + 1, TOPZ + h): d.p(x, y, z, 'tronco')
    for i in range(-rad, rad + 1):
        for j in range(-rad, rad + 1):
            for k in range(3):
                if i * i + j * j + (k - 1) ** 2 * 2 <= rad * rad and r.random() < .9:
                    m = r.choice(hoja)
                    if fruto and r.random() < .12: m = fruto
                    d.p(x + i, y + j, TOPZ + h + k, m)

# ---------------------------------------------------------------- escenas
def almendrehesa(f):
    """Almendrehesa (Zújar): nave abierta con almendra dentro, partidora con cinta, remolque, operario, almendros al lado"""
    d = suelo(('estepa', 'estepaD', 'tierra'), 11)
    X, Y, W, Dp, H = 1, 1, 24, 20, 11
    for i in range(W):
        for j in range(Dp):
            if i in (0, W - 1) or j in (0, Dp - 1):
                for k in range(H): d.p(X + i, Y + j, TOPZ + 1 + k, 'bloque' if (k + i) % 5 else 'bloqueD')
    for i in range(3, W - 3):                                       # portón abierto en la cara delantera (+y)
        for k in range(H - 2): d.pop((X + i, Y + Dp - 1, TOPZ + 1 + k), None)
    tejado_dos_aguas(d, X, Y, TOPZ + 1 + H, W, Dp, 'chapa', 'chapaD')
    for i in range(3, W - 3):                                       # el tejado no tapa la vista del interior: alero corto
        d.pop((X + i, Y + Dp, TOPZ + 1 + H), None)
    rr = random.Random(2)
    for i in range(3, W - 3):                                       # montón de almendra dentro
        for j in range(5, Dp - 1):
            hh = max(0, int(6 - abs(i - W / 2) * .45 - abs(j - 13) * .4 + rr.random()))
            for k in range(hh): d.p(X + i, Y + j, TOPZ + 1 + k, 'almendra' if (i + j + k) % 3 else 'tierra')
    for (bx, by) in ((X + 1, Y + Dp + 1), (X + 4, Y + Dp + 1), (X + 1, Y + Dp + 4)):      # big bags
        d.box(bx, by, TOPZ + 1, 2, 2, 3, 'bigbag'); d.p(bx, by, TOPZ + 4, 'almendra')
    # partidora con tolva y cinta transportadora hacia la nave
    d.box(28, 6, TOPZ + 1, 7, 6, 7, 'peladora'); d.box(28, 6, TOPZ + 8, 7, 6, 1, 'metal')
    d.box(29, 7, TOPZ + 9, 5, 4, 3, 'chapa')
    for i in range(X + W, 28):
        d.p(i, 8, TOPZ + 5, 'metal'); d.p(i, 9, TOPZ + 5, 'pizarraN')
        if (i - f - (1 if Vd.ENTRE else 0)) % 3 == 0: d.p(i, 9, TOPZ + 6, 'almendra')      # almendra avanzando por la cinta
    for k in range(3): d.p(31, 12, TOPZ + 1 + k, 'metal')
    if (f + (1 if Vd.ENTRE else 0)) % 2: d.p(35, 8, TOPZ + 6, 'polvo'); d.p(35, 9, TOPZ + 7, 'polvo')
    # tractor con remolque cargado
    t = Sub(tractor('tractorV', f, polvo=False))
    for (a, b, c), m in t.items(): d[(31 + a, 29 + b, TOPZ + 1 + c)] = m
    d.box(20, 29, TOPZ + 2, 10, 7, 2, 'tractorR'); d.box(21, 30, TOPZ + 4, 8, 5, 1, 'almendra'); d.box(22, 31, TOPZ + 5, 6, 3, 1, 'almendra')
    for (a, b) in ((21, 29), (21, 35), (27, 29), (27, 35)): d.box(a, b, TOPZ + 1, 2, 1, 2, 'neum')
    humo(d, 32, 31, TOPZ + 8, f)
    # operario con un saco, del remolque a la nave
    x, ida = ida_vuelta(f, 22, 10)
    cfg = dict(piel='pielM', pelo='peloN', sombrero='gorra', arriba='tractorV', abajo='vaqueroO', extra=(('gorra', 'tela2'),))
    P(d, cfg, x, 25, f, mir=ida)
    if ida: d.box(x - 1, 25, TOPZ + 5, 2, 2, 2, 'bigbag')
    # almendros al lado (hay sitio a la derecha)
    arbol(d, 36, 17, ('almV', 'almV2'), 7, 3, 'almendra', 1); arbol(d, 36, 25, ('almV', 'almV2'), 7, 3, 'almendra', 2); arbol(d, 8, 36, ('almV', 'almV2'), 7, 3, 'almendra', 3)
    return dict(d)

def habitat(f):
    """Hábitat: almazara de la cooperativa, tolva recibiendo aceituna, depósitos, chimenea humeando, olivos"""
    d = suelo(('tierra', 'tierraD', 'estepa'), 12)
    X, Y, W, Dp, H = 1, 1, 23, 20, 11
    d.box(X, Y, TOPZ + 1, W, Dp, H, 'cal2')
    for j in range(2, Dp, 4):
        for k in (5, 6): d.p(X + W - 1, Y + j, TOPZ + 1 + k, 'win')
    for i in range(9, 14):
        for k in range(7): d.p(X + i, Y + Dp - 1, TOPZ + 1 + k, 'door')
    tejado_dos_aguas(d, X, Y, TOPZ + 1 + H, W, Dp, 'teja', 'tejaD')
    d.box(X + 1, Y + 1, TOPZ + 1, 3, 3, 28, 'ladr')
    for k in range(0, 28, 4): d.box(X + 1, Y + 1, TOPZ + 1 + k, 3, 3, 1, 'ladrD')
    humo(d, X + 1, Y + 1, TOPZ + 29, f)
    # depósitos de aceite
    for (cx, cy) in ((28, 4), (34, 4), (34, 10)):
        for k in range(12):
            for i in range(-2, 2):
                for j in range(-2, 2):
                    if (i + .5) ** 2 + (j + .5) ** 2 < 4.5: d.p(cx + i, cy + j, TOPZ + 1 + k, 'metal' if k % 4 else 'peladora')
    # tolva y tractor descargando aceituna
    d.box(26, 15, TOPZ + 1, 5, 5, 4, 'metal'); d.box(25, 14, TOPZ + 5, 7, 7, 1, 'chapa')
    t = Sub(tractor('tractorR', f, polvo=False))
    for (a, b, c), m in t.items(): d[(36 + a - 3, 21 + b, TOPZ + 1 + c)] = m
    d.box(30, 21, TOPZ + 3, 6, 5, 3, 'tractorV'); d.box(31, 22, TOPZ + 6, 4, 3, 1, 'aceituna')
    ff = 2 * f + (1 if Vd.ENTRE else 0)
    for k in range(4):                                                   # aceituna cayendo a la tolva
        z = TOPZ + 7 - ((ff + k * 2) % 6); d.p(29 - (k % 2), 17 + (k % 3), z, 'aceituna')
    humo(d, 34, 23, TOPZ + 8, f, 2)
    for (ox, oy) in ((6, 32), (15, 35), (36, 34)): arbol(d, ox, oy, ('olivoV', 'olivoV'), 4, 3, 'aceituna', ox)
    x, ida = ida_vuelta(f, 12, 24)
    P(d, dict(piel='piel', pelo='peloC', sombrero='boina', arriba='blancoE', arriba2='telaM', abajo='vaqueroO'), x, 25, f, mir=not ida)
    d.box(16, 27, TOPZ + 1, 3, 2, 2, 'espuerta'); d.p(16, 27, TOPZ + 3, 'aceituna'); d.p(17, 28, TOPZ + 3, 'aceituna')
    return dict(d)

def procesamiento(f):
    """Centro de procesamiento: nave moderna con placas solares, muelle de carga, carretilla elevadora y furgoneta"""
    d = suelo(('grava', 'grava', 'camino'), 13)
    X, Y, W, Dp, H = 1, 1, 27, 23, 11
    d.box(X, Y, TOPZ + 1, W, Dp, H, 'naveG'); d.box(X, Y, TOPZ + 1 + H, W, Dp, 1, 'colmenaT')
    for i in range(1, W - 1, 3):
        for j in range(1, Dp - 1):
            if j % 4 != 0: d.p(X + i, Y + j, TOPZ + 2 + H, 'panel'); d.p(X + i + 1, Y + j, TOPZ + 2 + H, 'panel')
    for j in range(4, 14):                                              # muelle abierto (+x)
        for k in range(7): d.p(X + W - 1, Y + j, TOPZ + 1 + k, 'espuerta')
    d.box(X + W, Y + 4, TOPZ + 1, 2, 10, 2, 'bloque')
    d.box(X + 4, Y + Dp - 1, TOPZ + 7, 12, 1, 3, 'cartelE'); d.p(X + 7, Y + Dp - 1, TOPZ + 8, 'blancoE'); d.p(X + 11, Y + Dp - 1, TOPZ + 8, 'blancoE')
    # carretilla elevadora con palé
    x, ida = ida_vuelta(f, 32, 37)
    d.box(x, 8, TOPZ + 1, 4, 3, 3, 'carretilla'); d.box(x, 8, TOPZ + 4, 3, 3, 2, 'cristal'); d.box(x, 8, TOPZ + 6, 3, 3, 1, 'carretilla')
    for (a, b) in ((x, 8), (x, 10), (x + 3, 8), (x + 3, 10)): d.p(a, b, TOPZ + 1, 'neum')
    mx = x - 1
    for k in range(7): d.p(mx, 8, TOPZ + 1 + k, 'metal'); d.p(mx, 10, TOPZ + 1 + k, 'metal')
    d.box(mx - 3, 8, TOPZ + 2, 3, 3, 1, 'madera'); d.box(mx - 3, 8, TOPZ + 3, 3, 3, 2, 'caja')
    # furgoneta y pilas de cajas
    d.box(29, 28, TOPZ + 2, 9, 5, 5, 'furgo'); d.box(37, 28, TOPZ + 4, 1, 5, 2, 'cristal'); d.box(29, 28, TOPZ + 6, 9, 5, 1, 'cartelE')
    for (a, b) in ((30, 28), (30, 32), (35, 28), (35, 32)): d.p(a, b, TOPZ + 1, 'neum')
    for (a, b, h) in ((31, 18, 3), (31, 21, 2), (35, 18, 4), (4, 28, 3), (7, 28, 2)): d.box(a, b, TOPZ + 1, 2, 2, h, 'caja')
    x2, ida2 = ida_vuelta((f + 3) % NF, 8, 24)
    P(d, dict(piel='piel', pelo='peloR', sombrero='gorra', arriba='cartelE', abajo='vaqueroO', extra=(('gorra', 'tela4'),)), x2, 30, f, mir=not ida2)
    return dict(d)

def centro_interpretacion(f):
    """Centro de interpretación (Chirivel): edificio blanco cúbico con fachada de pizarra, jardín de aromáticas,
    bandera, guía y visitantes"""
    d = suelo(('hierba', 'hierba2', 'estepa'), 14)
    X, Y, W, Dp, H = 2, 2, 26, 21, 14
    d.box(X, Y, TOPZ + 1, W, Dp, H, 'cal'); d.box(X - 1, Y - 1, TOPZ + 1 + H, W + 2, Dp + 2, 1, 'pizarraE')
    for i in range(W):                                                  # fachada de pizarra con gran ventanal (+y)
        for k in range(H): d.p(X + i, Y + Dp - 1, TOPZ + 1 + k, 'pizarraE')
    for i in range(3, W - 3):
        for k in range(2, 8): d.p(X + i, Y + Dp - 1, TOPZ + 1 + k, 'cristal')
    for i in (11, 12, 13, 14):
        for k in range(7): d.p(X + i, Y + Dp - 1, TOPZ + 1 + k, 'madera')
    d.box(X + 6, Y + Dp - 1, TOPZ + 11, 14, 1, 2, 'tractorV')
    for j in range(3, Dp - 3, 3):
        for k in (5, 6, 7, 8): d.p(X + W - 1, Y + j, TOPZ + 1 + k, 'cristal')
    # bancales de aromáticas delante
    for i in range(3, 26, 4):
        for j in range(28, 39, 3):
            d.p(i, j, TOPZ + 1, 'lavanda'); d.p(i + 1, j, TOPZ + 1, 'lavanda'); d.p(i, j, TOPZ + 2, 'lavandaF') if (i + j) % 2 else None
    # mástil con bandera ondeando
    for k in range(18): d.p(34, 26, TOPZ + 1 + k, 'metal')
    ond = (f + (1 if Vd.ENTRE else 0)) % 4
    for i in range(5):
        dz = [0, 1, 0, -1][(i + ond) % 4] if i > 0 else 0
        for k in (0, 1): d.p(34 + 1 + i, 26, TOPZ + 16 + k + dz, 'tractorV' if k else 'blancoE')
    # guía y visitantes paseando
    x, ida = ida_vuelta(f, 24, 32)
    P(d, GENTE['mujer_rodete_rayas'], x, 28, f, mir=not ida)
    for k, nm in enumerate(('chico_gorra_turista', 'abuela_rodete_bolso', 'nino_gorra')):
        P(d, GENTE[nm], x - 3 - 3 * k if ida else x + 3 + 3 * k, 31 - k, f + k, mir=not ida)
    return dict(d)

def banco_maquinaria(f):
    """Banco de maquinaria compartida: nave abierta con dos tractores dentro y uno saliendo con el apero"""
    d = suelo(('tierra', 'tierraD', 'camino'), 15)
    X, Y, W, Dp, H = 1, 1, 22, 28, 11
    for i in range(W):
        for j in range(Dp):
            if i == 0 or j in (0, Dp - 1):
                for k in range(H): d.p(X + i, Y + j, TOPZ + 1 + k, 'bloque')
    tejado_dos_aguas(d, X, Y, TOPZ + 1 + H, W, Dp, 'chapaR', 'chapaRD', eje='x')
    for i in range(W):                                                    # pilares en la cara abierta
        pass
    for j in (0, 9, 18, Dp - 1):
        for k in range(H): d.p(X + W - 1, Y + j, TOPZ + 1 + k, 'metal')
    for (ty, col) in ((3, 'tractorR'), (12, 'tractorV'), (21, 'tractorR')):
        t = tractor(col, 0, polvo=False)
        for (a, b, c), m in t.items(): d[(X + 12 + a, Y + ty + b, TOPZ + 1 + c)] = m
    # tractor que sale y vuelve con un apero
    x, ida = ida_vuelta(f, 26, 33)
    t = tractor('tractorAz' if 'tractorAz' in M else 'cocheAz', f, polvo=ida)
    if not ida: t = espejo(t, 3)
    for (a, b, c), m in t.items(): d[(x + a, 32 + b, TOPZ + 1 + c)] = m
    ax = x - 4 if ida else x + 7
    d.box(ax, 32, TOPZ + 1, 3, 6, 1, 'metal'); d.p(ax + 1, 33, TOPZ, 'metal')
    P(d, dict(piel='pielO', pelo='peloN', peinado='rizado', arriba='telaN', abajo='vaqueroO'), 28, 18, f)
    d.box(31, 18, TOPZ + 1, 2, 2, 1, 'metal')
    for (a, b) in ((30, 4), (34, 4), (30, 9)): d.box(a, b, TOPZ + 1, 3, 3, 2, 'metal'); d.p(a + 1, b + 1, TOPZ + 3, 'tractorR')      # caja de herramientas
    return dict(d)

def festival(f, tipo='regeneracion'):
    """Festival Re-generación: escenario con telón y focos que cambian de color, público moviéndose"""
    d = suelo(('hierba', 'hierba2', 'estepa'), 16)
    d.box(3, 3, TOPZ + 1, 24, 12, 3, 'madera')
    for i in range(24):
        for k in range(12): d.p(3 + i, 3, TOPZ + 4 + k, ['tractorV', 'cartelE', 'lonaR', 'telaT'][(i // 6) % 4] if k > 1 else 'pizarraN')
    for k in range(17):
        d.p(3, 3, TOPZ + 1 + k, 'metal'); d.p(26, 3, TOPZ + 1 + k, 'metal')
    for i in range(3, 27): d.p(i, 3, TOPZ + 18, 'metal')
    luces = ['luzA', 'luzR', 'luzV']
    for k, i in enumerate((6, 11, 16, 21, 25)):
        d.p(i, 4, TOPZ + 17, luces[(f + k + (1 if Vd.ENTRE else 0)) % 3])
    P(d, GENTE['joven_rizado'], 10, 8, f, z=TOPZ + 4)                    # músicos en el escenario
    P(d, GENTE['chica_largo_vestido'], 15, 8, f + 1, z=TOPZ + 4)
    P(d, GENTE['hombre_barba_chaleco'], 20, 8, f + 2, z=TOPZ + 4)
    rr = random.Random(3)
    nombres = [n for n in GENTE if not n.startswith('nin')]
    for k in range(18):
        x, y = 4 + (k % 7) * 3 + rr.randrange(2), 19 + (k // 7) * 5 + rr.randrange(2)
        salta = 1 if (f + k) % 2 == 0 and not Vd.ENTRE else 0
        P(d, GENTE[nombres[k % len(nombres)]], x, y, 0, z=TOPZ + 1 + salta)
    # puesto de comida y banderines
    d.box(30, 22, TOPZ + 1, 8, 7, 6, 'furgo'); d.box(30, 22, TOPZ + 7, 8, 7, 1, 'lonaR'); d.box(30, 28, TOPZ + 3, 8, 1, 2, 'cristal')
    for (a, b) in ((31, 6), (35, 6), (31, 12)): d.box(a, b, TOPZ + 1, 3, 3, 4, 'furgo'); d.box(a, b, TOPZ + 5, 3, 3, 1, 'lonaR')
    for i in range(28, 40, 2): d.p(i, 18, TOPZ + 10 - (i % 4 == 0), ['luzA', 'lonaR', 'luzV'][i % 3])
    return dict(d)

def paisajes_sonoros(f):
    """Paisajes sonoros de la resiliencia: escenario de madera entre almendros, altavoces, público en pacas, notas al aire"""
    d = suelo(('hierba2', 'estepa', 'estepaD'), 17)
    for (x, y) in ((4, 4), (14, 4), (4, 14), (34, 6), (34, 16)): arbol(d, x, y, ('almV', 'almV2'), 5, 3, None, x * y)
    d.box(16, 4, TOPZ + 1, 18, 12, 2, 'madera')
    for (sx, sy) in ((16, 4), (32, 4)): d.box(sx, sy, TOPZ + 3, 2, 2, 7, 'pizarraN'); d.p(sx, sy + 1, TOPZ + 8, 'metal')
    P(d, GENTE['hombre_barba_chaleco'], 21, 9, 0, z=TOPZ + 3); d.box(23, 10, TOPZ + 5, 2, 1, 1, 'madera')
    P(d, GENTE['chica_pelirroja_falda'], 27, 9, f, z=TOPZ + 3)                  # guitarra
    for (x, y) in ((14, 22), (19, 22), (24, 22), (29, 22), (14, 28), (19, 28), (24, 28), (29, 28)):
        d.box(x, y, TOPZ + 1, 3, 2, 2, 'heno')
        P(d, GENTE[['abuela_panuelo_cesta', 'joven_coleta_mochila', 'mujer_rizado_mochila', 'abuelo_boina_baston', 'chica_pelirroja_falda', 'nino_rizado'][(x + y) % 6]], x, y, 0, z=TOPZ + 3)
    ff = 2 * f + (1 if Vd.ENTRE else 0)
    for k in range(4):                                                     # notas que suben
        z = TOPZ + 10 + ((ff + k * 4) % 12); x = 21 + k * 2 + ((ff + k) // 3) % 2
        d.p(x, 8, z, 'nota'); d.p(x + 1, 8, z + 1, 'nota')
    return dict(d)

def cursos(f):
    """Cursos y talleres: carpa abierta con mesas, formadora con pizarra, participantes; uno cava una calicata"""
    d = suelo(('hierba', 'hierba2', 'tierra'), 18)
    X, Y, W, Dp = 2, 2, 28, 22
    for (a, b) in ((X, Y), (X + W - 1, Y), (X, Y + Dp - 1), (X + W - 1, Y + Dp - 1)):
        for k in range(9): d.p(a, b, TOPZ + 1 + k, 'metal')
    for k in range(5):
        for i in range(k, W - k):
            for j in range(k, Dp - k): d.p(X + i, Y + j, TOPZ + 10 + k, 'lonaB' if (i + k) % 6 else 'lonaR')
    for (tx, ty) in ((X + 6, Y + 6), (X + 6, Y + 13), (X + 15, Y + 6), (X + 15, Y + 13)):
        d.box(tx, ty, TOPZ + 3, 4, 2, 1, 'mesa'); d.p(tx, ty, TOPZ + 1, 'madera'); d.p(tx, ty, TOPZ + 2, 'madera'); d.p(tx + 3, ty + 1, TOPZ + 1, 'madera'); d.p(tx + 3, ty + 1, TOPZ + 2, 'madera')
        d.p(tx + 1, ty, TOPZ + 4, ['surco', 'almendra', 'hojaVid', 'papel'][(tx + ty) % 4])
    d.box(X + 1, Y + 2, TOPZ + 3, 1, 5, 4, 'pizarraV')
    P(d, GENTE['tecnico_gorro'], X + 3, Y + 4, f)
    for k, (px, py) in enumerate(((X + 10, Y + 8), (X + 10, Y + 15), (X + 19, Y + 8), (X + 19, Y + 15))):
        cfg = GENTE[['agricultora_gorra', 'hombre_calvo_carpeta', 'joven_rizado', 'mujer_moño_rayas' if 'mujer_moño_rayas' in GENTE else 'mujer_rodete_rayas'][k]]
        P(d, cfg, px, py, 0, z=TOPZ + 1 + (1 if (f + k) % 4 == 0 and not Vd.ENTRE else 0))
    # calicata fuera de la carpa
    for i in range(31, 35):
        for j in range(29, 33):
            for z in (TOPZ, TOPZ - 1, TOPZ - 2): d.pop((i, j, z), None)
    from baldosas_leyenda import azada
    P(d, GENTE['agricultor_paja_botijo'], 35, 29, f); azada(d, 35, 29, TOPZ + 1, f, mir=True)
    return dict(d)

def alianza_educacion(f):
    """Alianza de educación regenerativa: escuela rural con campana, huerto escolar y niños jugando"""
    d = suelo(('hierba', 'hierba2', 'estepa'), 19)
    X, Y, W, Dp, H = 2, 2, 24, 16, 10
    d.box(X, Y, TOPZ + 1, W, Dp, H, 'cal'); tejado_dos_aguas(d, X, Y, TOPZ + 1 + H, W, Dp, 'teja', 'tejaD', eje='x')
    for i in range(2, W - 2, 4):
        for k in (3, 4, 5): d.p(X + i, Y + Dp - 1, TOPZ + 1 + k, 'cristal'); d.p(X + i + 1, Y + Dp - 1, TOPZ + 1 + k, 'cristal')
    for k in range(6): d.p(X + 11, Y + Dp - 1, TOPZ + 1 + k, 'door'); d.p(X + 12, Y + Dp - 1, TOPZ + 1 + k, 'door')
    d.box(X + 11, Y + 7, TOPZ + 1 + H + 8, 3, 2, 4, 'cal'); d.p(X + 12, Y + 8, TOPZ + 1 + H + 9, 'metal')    # espadaña con campana
    for i in range(28, 39):                                              # huerto escolar
        for j in range(3, 22):
            d.p(i, j, TOPZ, 'tierraH' if 'tierraH' in M else 'surco')
            if j % 3 == 0 and i % 2 == 0: d.p(i, j, TOPZ + 1, 'hojaVid'); d.p(i, j, TOPZ + 2, 'fruta' if i % 4 else 'tractorV')
    d.box(27, 3, TOPZ + 1, 1, 19, 1, 'madera')
    P(d, GENTE['mujer_rodete_rayas'], 30, 24, f)
    kids = ['nino_gorra', 'nina_coletas', 'nino_rizado', 'nina_rubia_mochila']
    for k, nm in enumerate(kids):
        if k < 2:
            x, ida = ida_vuelta((f + 2 * k) % NF, 4 + k * 6, 18 + k * 4)
            P(d, GENTE[nm], x, 26 + k * 6, f, mir=not ida)
        else:
            P(d, GENTE[nm], 31 + (k - 2) * 4, 28, 0, z=TOPZ + 1 + (1 if (f + k) % 2 == 0 and not Vd.ENTRE else 0))
    # regadera con agua
    ff = 2 * f + (1 if Vd.ENTRE else 0)
    d.box(35, 24, TOPZ + 3, 2, 1, 2, 'colmenaT')
    for k in range(3): d.p(37, 23 - k % 2, TOPZ + 3 - ((ff + k) % 3), 'aguaB')
    return dict(d)

def manifiesto(f):
    """Manifiesto: tablón con el manifiesto en pergamino, gente haciendo cola y una persona firmando"""
    d = suelo(('hierba', 'hierba2', 'tierra'), 20)
    for i in range(3, 37):                                               # plaza empedrada
        for j in range(3, 37): d.p(i, j, TOPZ, 'canto' if (i + j) % 3 else 'grava')
    for k in range(18): d.p(5, 5, TOPZ + 1 + k, 'madera'); d.p(30, 5, TOPZ + 1 + k, 'madera')
    d.box(6, 5, TOPZ + 3, 24, 1, 15, 'pergamino')
    for k in range(5, 16, 3):
        for i in range(9, 27):
            if (i * 3 + k) % 7 > 1: d.p(i, 6, TOPZ + k, 'pizarraE')
    for i in range(6, 30): d.p(i, 6, TOPZ + 18, 'tractorV')                # cinta verde
    for (a, b) in ((34, 8), (34, 30), (4, 34)): arbol(d, a, b, ('almV', 'almV2'), 6, 3, None, a + b)
    d.box(14, 11, TOPZ + 3, 8, 4, 1, 'mesa'); d.p(14, 11, TOPZ + 1, 'madera'); d.p(14, 11, TOPZ + 2, 'madera'); d.p(21, 14, TOPZ + 1, 'madera'); d.p(21, 14, TOPZ + 2, 'madera')
    d.p(17, 12, TOPZ + 4, 'papel'); d.p(18, 12, TOPZ + 4, 'papel'); d.p(17, 13, TOPZ + 4, 'papel')
    P(d, GENTE['abuelo_boina_baston'], 17, 16, 0, mir=False)
    mano = (f + (1 if Vd.ENTRE else 0)) % 3
    d.p(17 + mano, 14, TOPZ + 5, 'piel')                                   # mano firmando
    cola = ['agricultora_gorra', 'joven_coleta_mochila', 'hombre_barba_chaleco', 'mujer_rizado_mochila', 'chico_gorra_turista']
    for k, nm in enumerate(cola):
        P(d, GENTE[nm], 17 + (k % 2), 20 + k * 3, 0, z=TOPZ + 1)
    x, ida = ida_vuelta(f, 33, 21)                                          # alguien llega a la cola
    P(d, GENTE['senora_canosa_perro'] if False else GENTE['abuela_panuelo_cesta'], x, 34, f, mir=ida)
    return dict(d)

def esencias_del_paisaje(f):
    """Esencias del Paisaje (Chirivel): destilería con alambique de cobre humeante, leña, campos de lavanda y romero,
    operario llevando un haz de lavanda"""
    d = suelo(('estepa', 'estepaD', 'tierra'), 21)
    X, Y, W, Dp, H = 1, 1, 18, 15, 10
    d.box(X, Y, TOPZ + 1, W, Dp, H, 'cal'); tejado_dos_aguas(d, X, Y, TOPZ + 1 + H, W, Dp, 'teja', 'tejaD')
    for k in range(5): d.p(X + 6, Y + Dp - 1, TOPZ + 1 + k, 'door'); d.p(X + 7, Y + Dp - 1, TOPZ + 1 + k, 'door')
    # porche con el alambique
    for (a, b) in ((20, 2), (20, 15), (33, 2), (33, 15)):
        for k in range(10): d.p(a, b, TOPZ + 1 + k, 'madera')
    d.box(19, 1, TOPZ + 11, 16, 16, 1, 'teja')
    for k in range(7):
        rad = 4 if k < 5 else 3 - (k - 5)
        for i in range(-rad, rad + 1):
            for j in range(-rad, rad + 1):
                if i * i + j * j <= rad * rad: d.p(25 + i, 8 + j, TOPZ + 1 + k, 'cobre')
    d.box(23, 6, TOPZ + 1, 5, 5, 1, 'ladr')
    for k in range(5): d.p(29 + k, 8, TOPZ + 7 - k // 2, 'cobre')                      # cuello del alambique
    d.box(32, 6, TOPZ + 1, 4, 5, 5, 'cobre')                                          # condensador
    ff = 2 * f + (1 if Vd.ENTRE else 0)
    for k in range(3): d.p(25 + (k % 2), 8, TOPZ + 9 + ((ff + 2 * k) % 6), 'vapor')
    d.box(22, 13, TOPZ + 1, 6, 2, 2, 'tronco')                                        # leña
    # campos de lavanda y romero delante
    for i in range(3, 38):
        for j in (21, 24, 27, 30, 33, 36, 39):
            if i % 2 == 0:
                if j < 30: d.p(i, j, TOPZ + 1, 'lavanda'); d.p(i, j, TOPZ + 2, 'lavandaF') if (i + j) % 3 else None
                else: d.p(i, j, TOPZ + 1, 'romero')
    x, ida = ida_vuelta(f, 34, 22)
    P(d, GENTE['agricultora_gorra'], x, 18, f, mir=ida)
    if ida: d.box(x - 2, 18, TOPZ + 4, 2, 2, 1, 'lavanda'); d.p(x - 2, 18, TOPZ + 5, 'lavandaF')
    return dict(d)

ESCENAS = {
 'almendrehesa_zujar': (almendrehesa, 220), 'habitat_almazara': (habitat, 220), 'centro_de_procesamiento': (procesamiento, 220),
 'centro_interpretacion_chirivel': (centro_interpretacion, 220), 'banco_de_maquinaria': (banco_maquinaria, 220),
 'festival_regeneracion': (festival, 200), 'paisajes_sonoros': (paisajes_sonoros, 220), 'cursos_y_talleres': (cursos, 240),
 'alianza_educacion': (alianza_educacion, 220), 'manifiesto': (manifiesto, 240), 'esencias_del_paisaje_chirivel': (esencias_del_paisaje, 220),
}

if __name__ == '__main__':
    from sheet import sheet
    out = os.environ.get('OUT', '/home/claude/sp/v2') + '/hitos_especiales'; os.makedirs(out, exist_ok=True)
    meta = {}; lam = []
    import sys
    sel = sys.argv[1:] or list(ESCENAS)
    for n in sel:
        fn, ms = ESCENAS[n]
        fr = []
        for f in range(NF):
            Vd.ENTRE = False; fr.append(fn(f))
            Vd.ENTRE = True; fr.append(fn(f))
        Vd.ENTRE = False
        imgs = frames(fr); w, h = imgs[0].size; ms2 = ms // 2
        tira = Image.new('RGBA', (w * len(imgs), h), (0, 0, 0, 0))
        for k, im in enumerate(imgs): tira.paste(im, (k * w, 0))
        tira.save(f'{out}/{n}_tira.png')
        bg = []
        for im in imgs:
            b = Image.new('RGBA', (w * 2, h * 2), (158, 208, 232, 255)); b.alpha_composite(im.resize((w * 2, h * 2), Image.NEAREST)); bg.append(b.convert('P', palette=Image.ADAPTIVE))
        bg[0].save(f'{out}/{n}_vista.gif', save_all=True, append_images=bg[1:], duration=ms2, loop=0)
        meta[n] = {'archivo': f'hitos_especiales/{n}_tira.png', 'frame_w': w, 'frame_h': h, 'frames': len(imgs), 'ms_por_frame': ms2,
                   'huella': '2x2 baldosas', 'ancla': 'pegada al borde inferior; 160 px de ancho = 2×2 baldosas'}
        lam.append((n.replace('_', ' '), imgs[0])); print(n, w, h, flush=True)
    jp = f'{out}/hitos_especiales.json'
    old = json.load(open(jp)) if os.path.exists(jp) else {}
    old.update(meta); json.dump(old, open(jp, 'w'), indent=1, ensure_ascii=False)
    if len(sel) == len(ESCENAS):
        sheet(lam, f'{out}/../laminas/hitos_especiales.png', cell=max(max(i.size) for _, i in lam), cols=4, scale=2,
              title='Hitos especiales: baldosas animadas grandes (2×2)', bg=(158, 208, 232), txt=(30, 50, 80))
