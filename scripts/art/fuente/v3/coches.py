"""Coches del mapa: 2 modelos (turismo y todoterreno) en varios colores, en las 4 direcciones de la rejilla
y con 2 fotogramas de ruedas. Escala: la de las baldosas finas (un carril de carretera ≈ 5 unidades)."""
import os, json
from PIL import Image
import vida as Vd
from vida import Sub, draw, frames
from pueblos import M

M.update({
 'cocheV':('#7cbc5c','#5c9c44','#447c34'),'cocheB':('#f4f4f0','#d8d8d4','#b0b0ac'),'cocheY':('#f8d048','#e0b030','#b88c20'),
 'cocheG':('#9ca4b0','#7c8490','#5c6470'),'lunaC':('#a8d4f0','#84b4d8','#6090b8'),'faro':('#fff4b0','#f0dc80','#c8b060'),
 'piloto':('#f05848','#d03c38','#a02c2c'),'neum':('#3c3c44','#2c2c34','#202028'),'llanta':('#c8ccd4','#a8acb8','#888c98'),
 'baca':('#5c5c64','#48484e','#36363c'),
})
COLORES = {'rojo': 'cocheR', 'azul': 'cocheAz', 'blanco': 'cocheB', 'verde': 'cocheV', 'amarillo': 'cocheY', 'gris': 'cocheG'}

def ruedas(d, xs, w, f):
    for x in xs:
        for y in (0, w - 1):
            d.box(x, y, 0, 2, 1, 2, 'neum')
            d.p(x + (f % 2), y, 1 - (f % 2), 'llanta')          # la llanta gira

def turismo(color, f=0):
    d = Sub(); L, W = 9, 4
    ruedas(d, (1, 6), W, f)
    d.box(0, 0, 1, L, W, 2, color)                               # carrocería
    d.box(2, 0, 3, 5, W, 1, 'lunaC')                              # ventanillas
    d.box(3, 1, 3, 3, W - 2, 1, color)                            # montante central
    d.box(2, 0, 4, 5, W, 1, color)                                # techo
    d.p(L - 1, 0, 2, 'faro'); d.p(L - 1, W - 1, 2, 'faro')
    d.p(0, 0, 2, 'piloto'); d.p(0, W - 1, 2, 'piloto')
    return dict(d)

def todoterreno(color, f=0):
    d = Sub(); L, W = 9, 4
    ruedas(d, (1, 6), W, f)
    d.box(0, 0, 1, L, W, 3, color)
    d.box(1, 0, 4, 6, W, 1, 'lunaC'); d.box(3, 1, 4, 2, W - 2, 1, color)
    d.box(1, 0, 5, 6, W, 1, color)
    d.box(2, 0, 6, 4, 1, 1, 'llanta'); d.box(2, W - 1, 6, 4, 1, 1, 'llanta')     # barras de techo
    d.box(-1, 1, 2, 1, 2, 2, 'neum')                                         # rueda de repuesto detrás
    d.p(L - 1, 0, 3, 'faro'); d.p(L - 1, W - 1, 3, 'faro')
    d.p(0, 0, 3, 'piloto'); d.p(0, W - 1, 3, 'piloto')
    return dict(d)

def orienta(vox, dirn):
    """modelo mirando a +x -> dirn: SE(+x), SO(+y), NO(-x), NE(-y)"""
    if dirn in ('NO', 'NE'):
        mx = max(x for x, _, _ in vox); vox = {(mx - x, y, z): m for (x, y, z), m in vox.items()}
    if dirn in ('SO', 'NE'):
        vox = {(y, x, z): m for (x, y, z), m in vox.items()}
    return vox

if __name__ == '__main__':
    from sheet import sheet
    out = sys_out = os.environ.get('OUT', '/home/claude/sp/v2') + '/coches'
    os.makedirs(out, exist_ok=True)
    meta = {}; items = []
    for modelo, fn in (('turismo', turismo), ('todoterreno', todoterreno)):
        for cn, cm in COLORES.items():
            if modelo == 'todoterreno' and cn in ('amarillo',): continue
            for dirn in ('SE', 'SO', 'NO', 'NE'):
                fr = frames([orienta(fn(cm, f), dirn) for f in range(2)])
                w, h = fr[0].size; n = f'{modelo}_{cn}_{dirn}'
                tira = Image.new('RGBA', (w * 2, h), (0, 0, 0, 0))
                for k, im in enumerate(fr): tira.paste(im, (k * w, 0))
                tira.save(f'{out}/{n}_tira.png'); fr[0].save(f'{out}/{n}.png')
                meta[n] = {'archivo': f'coches/{n}_tira.png', 'frame_w': w, 'frame_h': h, 'frames': 2, 'ms_por_frame': 120,
                           'modelo': modelo, 'color': cn, 'direccion': dirn}
                if dirn in ('SE', 'NO'): items.append((f'{modelo} {cn} {dirn}', fr[0]))
    json.dump({'nota': 'Direcciones de la rejilla: SE=+x (i+), SO=+y (j+), NO=-x, NE=-y. 2 fotogramas de ruedas; ancla: centro de la base.',
               'coches': meta}, open(f'{out}/coches.json', 'w'), indent=1, ensure_ascii=False)
    sheet(items, f'{out}/../laminas/coches.png', cell=40, cols=6, scale=4, title='Coches: turismo y todoterreno',
          bg=(158, 208, 232), txt=(30, 50, 80))
    print(len(meta))
