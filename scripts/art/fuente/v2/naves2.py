"""Naves, almacén con silos, aprisco y almazara corrientes (no los de proyectos especiales), un poco más pequeños:
~70 % de las medidas de elementos.py, sobre una parcela más pequeña. Mismo estilo (render S=2)."""
import os, math, json
from PIL import Image
import elementos as E
import pueblos as P
from pueblos import V, suelo, D, cornisa

def nave_agricola():
    P.N = 6; v = V(); suelo(v, 50, calles=lambda x, y: y >= 5)
    x, y, z = 3, 3, 3
    E._nave_base(v, x, y, z, 10, 11, 6, 'bloque', 'chapa', 'chapaD')
    for i in range(3, 7):
        for k in range(5): v.p(x + i, y + 10, z + k, 'chapaD' if i % 2 else 'chapa')
    v.fbox(x + 11, y + 2, z, 3, 3, 3, 'paja'); v.fbox(x + 11, y + 2, z + 3, 3, 3, 1, 'paja')
    P.N = 22; return v

def nave_ganadera():
    P.N = 6; v = V(); suelo(v, 51)
    x, y, z = 2, 2, 3
    v.fbox(x, y, z, 7, 14, 4, 'cal')
    for j in range(1, 14, 3): v.p(x + 6, y + j, z + 2, 'hueco')
    for k in range(4):
        for i in range(-1, 8 - k * 2):
            if i < k * 2 - 1: continue
            for j in range(-1, 15): v.p(x + i, y + j, z + 4 + k, 'teja2' if j % 2 else 'teja2D')
        if 8 - k * 4 <= 0: break
    for k in range(3): v.p(x + 3, y + 13, z + k, 'door')
    for j in range(0, 14):
        if j % 2 == 0: v.p(x + 12, y + j, z, 'madera')
        v.p(x + 12, y + j, z + 1, 'madera')
    for i in range(7, 13): v.p(x + i, y + 13, z + 1, 'madera'); v.p(x + i, y, z + 1, 'madera')
    P.N = 22; return v

def almacen_silo():
    P.N = 6; v = V(); suelo(v, 52)
    x, y, z = 2, 3, 3
    E._nave_base(v, x, y, z, 9, 10, 6, 'bloque', 'chapaR', 'chapaRD')
    for k in range(4):
        for j in (4, 5): v.p(x + 8, y + j, z + k, 'chapaD')
    for sx, sy in ((12, 3), (12, 8)):
        for k in range(11):
            r = 1.9 if k < 9 else 1.9 - (k - 8) * .7
            for i in range(-2, 3):
                for j in range(-2, 3):
                    if math.hypot(i, j) <= r: v.p(x + sx + i, y + sy + j, z + k, 'silo' if k % 4 else 'bloqueD')
    P.N = 22; return v

def almazara():
    P.N = 6; v = V(); suelo(v, 53)
    x, y, z = 3, 3, 3
    v.fbox(x, y, z, 9, 11, 6, 'cal2'); cornisa(v, x, y, z + 5, 9, 11)
    for j in range(2, 11, 3): v.p(x + 8, y + j, z + 3, 'win'); v.p(x + 8, y + j, z + 4, 'win')
    for k in range(5):
        for i in range(k - 1, 10 - k):
            if i < k - 1: continue
            for j in range(11): v.p(x + i, y + j, z + 6 + k, 'teja' if j % 2 else 'tejaD')
            if k > 0 and k - 1 < i < 9 - k: v.p(x + i, y + 10, z + 6 + k - 1, 'cal2')
        if 9 - 2 * k <= 0: break
    for k in range(4): v.p(x + 4, y + 10, z + k, 'door'); v.p(x + 5, y + 10, z + k, 'door')
    v.fbox(x + 10, y + 1, z, 2, 2, 16, 'ladr'); v.fbox(x + 9, y + 0, z + 15, 4, 4, 1, 'ladrD')
    for k in range(0, 16, 4): v.fbox(x + 10, y + 1, z + k, 2, 2, 1, 'ladrD')
    P.N = 22; return v

NAVES = {'nave_agricola': nave_agricola, 'nave_ganadera': nave_ganadera, 'almacen_con_silos': almacen_silo, 'almazara': almazara}

if __name__ == '__main__':
    from sheet import sheet
    out = os.environ.get('OUT', '/home/claude/sp/v2') + '/naves'
    for s in ('x1', 'x2'): os.makedirs(f'{out}/{s}', exist_ok=True)
    items = []; meta = {}
    for n, fn in NAVES.items():
        im = fn().render(S=2)
        old = Image.open(f'/home/claude/sp/AlVelAl_sprites/elementos/naves/x1/{n}.png')
        im.save(f'{out}/x1/{n}.png'); im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(f'{out}/x2/{n}.png')
        meta[n] = {'archivo': f'naves/x1/{n}.png', 'w': im.width, 'h': im.height, 'antes': list(old.size)}
        items += [(n + ' (antes)', old), (n + ' (nuevo)', im)]
    json.dump(meta, open(f'{out}/naves.json', 'w'), indent=1, ensure_ascii=False)
    sheet(items, f'{out}/../laminas/naves_antes_despues.png', cell=max(max(i.size) for _, i in items), cols=4, scale=1,
          title='Naves corrientes: antes / ahora', bg=(158, 208, 232), txt=(30, 50, 80))
    print(meta)
