"""Ferrocarril y vías verdes para el Mapa del territorio (mismo estilo y formato que carreteras.py):
- vía de tren (balasto, traviesas y carriles) y vía verde (antigua plataforma del tren, de tierra compactada,
  con barandilla de madera y algún hito kilométrico), por lados NE/SE/SO/NO con máscara NE=1 SE=2 SO=4 NO=8;
- cruces: paso a nivel (carretera y carretera local), paso de vía verde sobre carretera, viaducto del tren sobre la autovía;
- estaciones: la de Guadix (en servicio, con andén) y una antigua estación reconvertida para las vías verdes;
- el tren (automotor diésel de dos coches: cabeza y cola) en las 4 direcciones, y un ciclista para las vías verdes."""
import os, json, math, random, itertools
from PIL import Image
import carreteras as C
from carreteras import N, geo, fondo, matas, carretera_gen, ORD, BIT, nombre_lados, mask
from pueblos import V, M
import vida as Vd
from vida import Sub, frames, persona2, GENTE
import coches as CO

M.update({'balasto': ('#b8b2a8', '#9c968c', '#7c766e'), 'balastoD': ('#a49e94', '#888278', '#6c665e'),
          'traviesa': ('#7c5c44', '#644834', '#4c3626'), 'carril': ('#d4d8e0', '#a4a8b4', '#7c808c'),
          'vverde': ('#f6e4b4', '#e6cc94', '#c4a872'), 'vverdeD': ('#eed8a4', '#dcc086', '#b89c68'),
          'barandilla': ('#a07850', '#86603e', '#6a4a2e'), 'hitoVV': ('#4ca05c', '#3c8448', '#2c6838'),
          'barreraR': ('#e04c3c', '#c03a2e', '#962c22'), 'barreraB': ('#fbfbfb', '#e8e8e8', '#c8c8c8'),
          'trenB': ('#f6f6f4', '#e4e4e2', '#c4c4c2'), 'trenM': ('#7c3c8c', '#643072', '#4c2458'),
          'trenR': ('#e04848', '#c03636', '#982828'), 'trenT': ('#9ca0a8', '#80848c', '#646870'),
          'ventT': ('#3c5878', '#2c4462', '#20344c'), 'andén': ('#d8d0c0', '#c4bcac', '#a49c8c'),
          'ocreE': ('#f0d8a0', '#dcc088', '#b89c68'), 'relojE': ('#ffffff', '#f0f0f0', '#d0d0d0'),
          'bici': ('#2c6cc0', '#2458a0', '#1c4480'), 'casco': ('#f0c030', '#d8a420', '#b08418')})

# ---------------------------------------------------------------- baldosas de vía
def via_tren_gen(lados, seed, suelo='estepa'):
    r = random.Random(seed); v = V(); fondo(v, r, suelo); ocup = set()
    for x in range(N):
        for y in range(N):
            dd, t, lat = geo(x, y, lados)
            if len(lados) == 1 and t <= .01 and math.hypot(x - 9.5, y - 9.5) > 3.5: continue
            if dd >= 5.2: continue
            ocup.add((x, y))
            v.p(x, y, 1, 'balasto' if r.random() > .25 else 'balastoD')
            if dd < 4.2: v.p(x, y, 2, 'balasto' if r.random() > .3 else 'balastoD')
            if dd < 3.6 and int(t + 100) % 3 == 0: v.p(x, y, 2, 'traviesa')               # traviesas
            if abs(abs(lat + .5) - 2.0) < .55: v.p(x, y, 3, 'carril')                     # carriles
    if len(lados) == 1:                                                                    # topera al final de la vía
        l = lados[0]; ex, ey = {'NE': (9, 13), 'SE': (6, 9), 'SO': (9, 6), 'NO': (13, 9)}[l]
        for k in (-2, -1, 0, 1, 2):
            px, py = (ex + k, ey) if l in ('NE', 'SO') else (ex, ey + k)
            v.p(px, py, 3, 'barreraR'); v.p(px, py, 4, 'barreraR' if k % 2 else 'barreraB')
    if len(lados) == 2 and set(lados) in ({'NE', 'SO'}, {'SE', 'NO'}) and r.random() < .3:  # poste de catenaria no, pero sí hito
        for _ in range(20):
            x, y = r.randrange(2, N - 2), r.randrange(2, N - 2)
            if 6 <= geo(x, y, lados)[0] < 7: v.p(x, y, 2, 'cal'); v.p(x, y, 3, 'cal'); v.p(x, y, 4, 'carril'); ocup.add((x, y)); break
    matas(v, r, ocup, suelo, n=8)
    return v

def via_verde_gen(lados, seed, suelo='estepa'):
    r = random.Random(seed); v = V(); fondo(v, r, suelo); ocup = set()
    for x in range(N):
        for y in range(N):
            dd, t, lat = geo(x, y, lados)
            if len(lados) == 1 and t <= .01 and math.hypot(x - 9.5, y - 9.5) > 3.2: continue
            if dd >= 5: continue
            ocup.add((x, y))
            if dd < 3.4: v.p(x, y, 1, 'vverde' if r.random() > .2 else 'vverdeD')
            else: v.p(x, y, 1, r.choice(['grava', 'canto', 'estepaD']))                   # cuneta de la antigua plataforma
            if 3.6 <= abs(lat + .5) < 4.4 and len(lados) <= 2:                             # barandilla de madera a los dos lados
                if int(t + 100) % 3 == 0: v.p(x, y, 2, 'barandilla'); v.p(x, y, 3, 'barandilla')
                elif lat > 0: v.p(x, y, 3, 'barandilla')
    if len(lados) == 2 and set(lados) in ({'NE', 'SO'}, {'SE', 'NO'}) and r.random() < .35:   # hito kilométrico de vía verde
        for _ in range(30):
            x, y = r.randrange(2, N - 2), r.randrange(2, N - 2)
            dd, t, lat = geo(x, y, lados)
            if 5 <= dd < 6 and lat < 0: v.p(x, y, 2, 'hitoVV'); v.p(x, y, 3, 'hitoVV'); v.p(x, y, 4, 'blancoE'); ocup.add((x, y)); break
    matas(v, r, ocup, suelo, n=10)
    return v

# ---------------------------------------------------------------- cruces
def eje_perp(o): return ['SE', 'NO'] if o == 'NE-SO' else ['NE', 'SO']

def paso_a_nivel(o, tipo):
    """la carretera va por o (NE-SO o SE-NO) y el tren la cruza en perpendicular; barreras rojas y blancas levantadas y cruces de San Andrés"""
    v = carretera_gen(o.split('-'), 41 + len(tipo), tipo)
    lv = eje_perp(o)
    for x in range(N):
        for y in range(N):
            dd, t, lat = geo(x, y, lv)
            if dd < 3.6 and int(t + 100) % 3 == 0 and v.v.get((x, y, 1)) not in ('asfalto', 'asfaltoD', 'lineaB', 'asfaltoP', 'asfaltoV'):
                v.p(x, y, 1, 'traviesa')
            if abs(abs(lat + .5) - 2.0) < .55: v.p(x, y, 2 if v.v.get((x, y, 1), '').startswith(('asfalto', 'linea')) else 2, 'carril')
            if 3.6 <= dd < 5 and v.v.get((x, y, 1), '') not in ('asfalto', 'asfaltoD', 'lineaB'): v.p(x, y, 1, 'balasto')
    # barreras levantadas y señales en dos esquinas opuestas
    for (bx, by) in ((3, 3), (16, 16)):
        for k in range(2, 9): v.p(bx, by, k, 'barreraR' if (k // 2) % 2 else 'barreraB')
        v.p(bx, by, 9, 'barreraR')
        v.p(bx + (1 if bx < 9 else -1), by, 7, 'barreraB'); v.p(bx + (1 if bx < 9 else -1), by, 8, 'barreraR')
    return v

def paso_via_verde(o, tipo):
    """la carretera va por o y la vía verde la cruza: paso de cebra ancho y bolardos de madera"""
    v = carretera_gen(o.split('-'), 51 + len(tipo), tipo)
    lv = eje_perp(o)
    for x in range(N):
        for y in range(N):
            dd, t, lat = geo(x, y, lv)
            cur = v.v.get((x, y, 1), '')
            if dd < 3.4:
                if cur.startswith(('asfalto', 'linea')):
                    v.p(x, y, 1, 'lineaB' if int(t + 100) % 2 == 0 else 'asfalto')            # franjas
                else:
                    v.p(x, y, 1, 'vverde')
    for (bx, by) in ((5, 5), (14, 14), (5, 14), (14, 5)):
        v.p(bx, by, 2, 'barandilla'); v.p(bx, by, 3, 'barandilla')
    return v

def viaducto(o):
    """la autovía va por o y el tren pasa por encima en un puente de hormigón"""
    v = carretera_gen(o.split('-'), 61, 'autovia')
    lv = eje_perp(o); Z = 11
    for x in range(N):
        for y in range(N):
            dd, t, lat = geo(x, y, lv)
            if dd < 4.6:
                v.p(x, y, Z, 'bordillo'); v.p(x, y, Z + 1, 'balasto')
                if int(t + 100) % 3 == 0 and dd < 3.6: v.p(x, y, Z + 1, 'traviesa')
                if abs(abs(lat + .5) - 2.0) < .55: v.p(x, y, Z + 2, 'carril')
                if dd >= 4.0: v.p(x, y, Z + 2, 'bionda')
    # pilas en los arcenes y en la mediana
    for x in range(N):
        for y in range(N):
            dd, t, lat = geo(x, y, lv)
            d2, t2, lat2 = geo(x, y, o.split('-'))
            if dd < 3 and (abs(lat2 + .5) < 1 or 10.2 <= d2 < 11.5):
                for z in range(2, Z): v.p(x, y, z, 'bordillo' if z % 3 else 'poste')
    return v

# ---------------------------------------------------------------- estaciones
def estacion_guadix(o):
    """estación en servicio: vía con andén, edificio de viajeros de dos plantas ocre con reloj y marquesina; viajeros esperando"""
    lados = o.split('-')
    v = via_tren_gen(lados, 71, 'prado')
    # andén y edificio al lado «de atrás» de la vía (para que la vía quede delante)
    if o == 'NE-SO':      # vía a lo largo de y; edificio en x pequeños
        for x in range(0, 6):
            for y in range(1, 19): v.p(x, y, 2, 'andén')
        for y in range(1, 19): v.p(5, y, 3, 'lineaA')
        B = lambda i, j, k, m: v.p(i, j, k, m)
        X0, Y0, W, D = 0, 4, 4, 12
        for i in range(W):
            for j in range(D):
                for k in range(3, 13): B(X0 + i, Y0 + j, k, 'ocreE')
        for j in range(D):
            for k in (13,): B(X0 + 0, Y0 + j, k, 'teja'); B(X0 + 1, Y0 + j, k, 'teja'); B(X0 + 2, Y0 + j, k, 'tejaD'); B(X0 + 3, Y0 + j, k, 'tejaD')
        for j in range(1, D - 1, 3):
            for k in (4, 5, 6, 8, 9, 10): B(X0 + W - 1, Y0 + j, k, 'win' if k in (8, 9, 10) else 'door')
        B(X0 + W - 1, Y0 + D // 2, 11, 'relojE')
        for j in range(1, 19):                                                     # marquesina
            B(5, j, 9, 'chapa' if 'chapa' in M else 'carril')
            if j % 6 == 1:
                for k in range(3, 9): B(5, j, k, 'carril')
        pas = [(4, 3), (4, 16)]
    else:                 # vía a lo largo de x; edificio en y pequeños
        for y in range(0, 6):
            for x in range(1, 19): v.p(x, y, 2, 'andén')
        for x in range(1, 19): v.p(x, 5, 3, 'lineaA')
        B = lambda i, j, k, m: v.p(i, j, k, m)
        X0, Y0, W, D = 4, 0, 12, 4
        for i in range(W):
            for j in range(D):
                for k in range(3, 13): B(X0 + i, Y0 + j, k, 'ocreE')
        for i in range(W):
            B(X0 + i, Y0 + 0, 13, 'teja'); B(X0 + i, Y0 + 1, 13, 'teja'); B(X0 + i, Y0 + 2, 13, 'tejaD'); B(X0 + i, Y0 + 3, 13, 'tejaD')
        for i in range(1, W - 1, 3):
            for k in (4, 5, 6, 8, 9, 10): B(X0 + i, Y0 + D - 1, k, 'win' if k in (8, 9, 10) else 'door')
        B(X0 + W // 2, Y0 + D - 1, 11, 'relojE')
        for i in range(1, 19):
            B(i, 5, 9, 'chapa' if 'chapa' in M else 'carril')
            if i % 6 == 1:
                for k in range(3, 9): B(i, 5, k, 'carril')
        pas = [(3, 4), (16, 4)]
    return v, pas

def antigua_estacion(o):
    """antigua estación reconvertida (albergue o centro de la vía verde): edificio de piedra y ladrillo sin vías,
    con la vía verde pasando por delante, cartel verde y bicis aparcadas"""
    lados = o.split('-')
    v = via_verde_gen(lados, 81, 'prado')
    B = v.p
    if o == 'NE-SO':
        X0, Y0, W, D = 0, 4, 5, 12
        rng_ = [(i, j) for i in range(W) for j in range(D)]
    else:
        X0, Y0, W, D = 4, 0, 12, 5
        rng_ = [(i, j) for i in range(W) for j in range(D)]
    for (i, j) in rng_:
        for k in range(2, 11): B(X0 + i, Y0 + j, k, 'ladr' if (k == 2 or k == 10 or i in (0, W - 1) and j in (0, D - 1)) else 'pied')
        B(X0 + i, Y0 + j, 11, 'teja' if ((i if o != 'NE-SO' else j) % 2) else 'tejaD')
    if o == 'NE-SO':
        for j in range(1, D - 1, 3):
            for k in (4, 5, 7, 8): B(X0 + W - 1, Y0 + j, k, 'doorV' if k < 6 else 'win')
        for j in range(2, 10): B(X0 + W, Y0 + j, 9, 'hitoVV')                       # cartel verde «Vía Verde»
        for j in range(3, 9, 2): B(X0 + W, Y0 + j, 10, 'blancoE')
        bicis = [(7, 2), (7, 4)]
    else:
        for i in range(1, W - 1, 3):
            for k in (4, 5, 7, 8): B(X0 + i, Y0 + D - 1, k, 'doorV' if k < 6 else 'win')
        for i in range(2, 10): B(X0 + i, Y0 + D, 9, 'hitoVV')
        for i in range(3, 9, 2): B(X0 + i, Y0 + D, 10, 'blancoE')
        bicis = [(2, 7), (4, 7)]
    for (a, b) in bicis:                                                          # bicis aparcadas
        B(a, b, 2, 'neum'); B(a + (1 if o == 'NE-SO' else 0), b + (0 if o == 'NE-SO' else 1), 2, 'neum'); B(a, b, 3, 'bici')
    return v

# ---------------------------------------------------------------- tren y ciclista
def coche_tren(cabina=True, f=0):
    """un coche del automotor (hacia +x). Si cabina, el morro va delante (+x)"""
    d = Sub(); L, W, H = 26, 5, 7
    for i in range(L):
        for j in range(W):
            for k in range(1, H + 1):
                m = 'trenB'
                if k == 2: m = 'trenM'
                if k == 3 and (i % 4 == 1): m = 'trenR'
                if k in (4, 5) and j in (0, W - 1) and 1 <= i <= L - 4 and i % 4 != 0: m = 'ventT'
                d.p(i, j, k, m)
        for j in range(W): d.p(i, j, H + 1, 'trenT')
    for (a) in (3, L - 5):                                                         # bogies
        for j in (0, W - 1):
            d.box(a, j, 0, 3, 1, 1, 'neum'); d.p(a + (f % 2) + 0, j, 0, 'carril')
    if cabina:                                                                     # morro con parabrisas y faros
        for j in range(W):
            for k in range(1, H + 1): d.p(L, j, k, 'trenM' if k <= 2 else ('ventT' if k in (4, 5, 6) else 'trenB'))
            d.p(L, j, H + 1, 'trenT')
        d.p(L + 1, 0, 2, 'faro'); d.p(L + 1, W - 1, 2, 'faro'); d.box(L + 1, 1, 1, 1, W - 2, 1, 'trenR')
    else:
        d.box(L, 1, 1, 1, W - 2, 6, 'trenT')                                       # fuelle hacia la cabeza (+x)
    return dict(d)

def ciclista(f=0):
    """ciclista con bici bien visible (ruedas de 3, cuadro azul) y casco amarillo, pedaleando"""
    d = Sub()
    for cx in (0, 5):                                                   # ruedas
        for (a, b) in ((0, 1), (1, 0), (1, 2), (2, 1)): d.p(cx + a, 0, b, 'neum')
    for i in range(1, 6): d.p(i, 0, 2, 'bici')                          # cuadro
    d.p(2, 0, 3, 'bici'); d.p(5, 0, 3, 'bici'); d.p(5, 0, 4, 'carril')  # sillín y manillar
    s = Sub(); persona2(s, 0, 0, 0, f, piel='piel', pelo='peloN', arriba='tela2', abajo='telaN', tipo='corto')
    for (x, y, z), m in s.items():
        if z >= 1: d[(x + 2, y, z + 2)] = m
    for (a, b) in ((2, 0), (3, 0), (2, 1), (3, 1)): d.p(a, b, 9, 'casco')
    d.p(3 + (f % 2), 0, 1 + (f % 2), 'telaN')                             # pedal
    return dict(d)

# ---------------------------------------------------------------- salida
if __name__ == '__main__':
    out = '/home/claude/sp/v4'
    meta = {}
    def guarda(grupo, n, v, mt):
        os.makedirs(f'{out}/{grupo}/x1', exist_ok=True); os.makedirs(f'{out}/{grupo}/x2', exist_ok=True)
        im = v.render(S=1); im.save(f'{out}/{grupo}/x1/{n}.png'); im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(f'{out}/{grupo}/x2/{n}.png')
        meta[n] = dict(grupo=grupo, archivo=f'{grupo}/x1/{n}.png', w=im.width, h=im.height, **mt); return im
    lam = []
    for l in [c for k in (1, 2) for c in itertools.combinations(ORD, k)]:
        l = list(l)
        lam.append(guarda('via_tren', f'via_tren_{nombre_lados(l)}', via_tren_gen(l, mask(l) * 13), dict(tipo='via_tren', lados=l, mask=mask(l))))
        guarda('via_verde', f'via_verde_{nombre_lados(l)}', via_verde_gen(l, mask(l) * 17), dict(tipo='via_verde', lados=l, mask=mask(l)))
    for o in ('NE-SO', 'SE-NO'):
        for tipo in ('carretera', 'carretera_local'):
            guarda('cruces', f'paso_a_nivel_{tipo}_{o}', paso_a_nivel(o, tipo), dict(tipo='paso_a_nivel', carretera=tipo, lados_carretera=o.split('-'), lados_via=eje_perp(o), mask=15))
            guarda('cruces', f'paso_via_verde_{tipo}_{o}', paso_via_verde(o, tipo), dict(tipo='paso_via_verde', carretera=tipo, lados_carretera=o.split('-'), lados_via=eje_perp(o), mask=15))
        guarda('cruces', f'viaducto_sobre_autovia_{o}', viaducto(o), dict(tipo='viaducto_sobre_autovia', lados_carretera=o.split('-'), lados_via=eje_perp(o), mask=15))
        # estaciones: la de Guadix con dos viajeros esperando (animada, 8 fotogramas a 220 ms)
        v0, pas = estacion_guadix(o)
        fr = []
        for f in range(8):
            v = V(); v.v = dict(v0.v)
            d = Sub()
            for k, (px, py) in enumerate(pas):
                s = Sub(); persona2(s, 0, 0, 0, 0, **GENTE[['joven_coleta_mochila', 'abuela_rodete_bolso'][k]])
                for (a, b, c), m in s.items(): d[(px + a, py + b, 3 + c + (1 if (f + 3 * k) % 8 == 0 else 0))] = m
            vox = dict(v.v); vox.update(d)
            fr.append(vox)
        os.makedirs(f'{out}/estaciones', exist_ok=True)
        V_ = V(); imgs = []
        for vox in fr:
            V_.v = vox; imgs.append(V_.render(S=1))
        w, h = max(i.width for i in imgs), max(i.height for i in imgs)
        n = f'estacion_guadix_{o}'
        tira = Image.new('RGBA', (w * len(imgs), h), (0, 0, 0, 0))
        for k, im in enumerate(imgs): tira.paste(im, (k * w + (w - im.width), h - im.height))
        tira.save(f'{out}/estaciones/{n}_tira.png'); imgs[0].save(f'{out}/estaciones/{n}.png')
        meta[n] = dict(grupo='estaciones', archivo=f'estaciones/{n}_tira.png', quieta=f'estaciones/{n}.png', frame_w=w, frame_h=h, frames=8,
                       ms_por_frame=220, tipo='estacion_tren', lados=o.split('-'), mask=mask(o.split('-')))
        guarda('estaciones', f'antigua_estacion_{o}', antigua_estacion(o), dict(tipo='antigua_estacion_via_verde', lados=o.split('-'), mask=mask(o.split('-'))))
    # tren y ciclista en las 4 direcciones
    os.makedirs(f'{out}/tren', exist_ok=True)
    for pieza, cab in (('cabeza', True), ('cola', False)):
        for dirn in ('SE', 'SO', 'NO', 'NE'):
            fr = frames([CO.orienta(coche_tren(cab, f), dirn) for f in range(2)])
            w, h = fr[0].size; n = f'tren_{pieza}_{dirn}'
            tira = Image.new('RGBA', (w * 2, h), (0, 0, 0, 0))
            for k, im in enumerate(fr): tira.paste(im, (k * w, 0))
            tira.save(f'{out}/tren/{n}_tira.png')
            meta[n] = dict(grupo='tren', archivo=f'tren/{n}_tira.png', frame_w=w, frame_h=h, frames=2, ms_por_frame=100, pieza=pieza, direccion=dirn)
    for dirn in ('SE', 'SO', 'NO', 'NE'):
        fr = frames([CO.orienta(ciclista(f), dirn) for f in range(2)])
        w, h = fr[0].size; n = f'ciclista_{dirn}'
        tira = Image.new('RGBA', (w * 2, h), (0, 0, 0, 0))
        for k, im in enumerate(fr): tira.paste(im, (k * w, 0))
        tira.save(f'{out}/tren/{n}_tira.png')
        meta[n] = dict(grupo='tren', archivo=f'tren/{n}_tira.png', frame_w=w, frame_h=h, frames=2, ms_por_frame=180, pieza='ciclista', direccion=dirn)
    json.dump({'nota': 'Mismo formato que caminos.json y coches.json. Lados: NE=y0, SE=xmax, SO=ymax, NO=x0; mask NE=1 SE=2 SO=4 NO=8 '
                       '(en la rejilla del mapa: NE=j-, SE=i+, SO=j+, NO=i-). Direcciones: SE=+x (i+), SO=+y (j+), NO=-x, NE=-y. '
                       'El tren son dos coches: cabeza delante y cola detrás, separados lo que mide un coche.', 'piezas': meta},
              open(f'{out}/tren_y_vias_verdes.json', 'w'), indent=1, ensure_ascii=False)
    print(len(meta))
