"""Camiones para el tráfico del mapa (misma escala, direcciones y formato que coches.py):
caja cerrada, cisterna, ganado y volquete, cada uno con dos colores de cabina. 4 direcciones, 2 fotogramas de ruedas."""
import os, json
from PIL import Image
from vida import Sub, frames
from pueblos import M
import coches as CO

M.update({'cabR': ('#d84a3c', '#b8392e', '#902c24'), 'cabA': ('#3c78c8', '#2c60a8', '#204a84'),
          'cabB': ('#f4f4f0', '#dcdcd8', '#b4b4b0'), 'cabV': ('#4c9c48', '#3c803a', '#2e642c'),
          'cajaB': ('#f0eee8', '#dad8d0', '#b6b4ac'), 'cisterna': ('#d8dce4', '#b4b8c4', '#8c909c'),
          'tablaG': ('#a07850', '#86603e', '#6a4a2e'), 'lanaO': ('#f8f4ea', '#e8e2d4', '#c8c2b4'),
          'volquete': ('#f0b030', '#d09020', '#a87018'), 'grava2': ('#c4b8a4', '#a89c88', '#887c6a'),
          'chasis': ('#3c3c44', '#2c2c34', '#202028')})

def ruedas(d, xs, W, f):
    for x in xs:
        for y in (0, W - 1):
            d.box(x, y, 0, 2, 1, 2, 'neum'); d.p(x + (f % 2), y, 1 - (f % 2), 'llanta')

def cabina(d, x0, W, col):
    """cabina en la parte delantera (+x): 4 de largo, parabrisas y faros"""
    d.box(x0, 0, 1, 4, W, 5, col)
    d.box(x0 + 3, 0, 4, 1, W, 1, 'lunaC'); d.box(x0 + 1, 0, 4, 2, 1, 1, 'lunaC'); d.box(x0 + 1, W - 1, 4, 2, 1, 1, 'lunaC')
    d.box(x0, 0, 6, 4, W, 1, col)
    d.p(x0 + 3, 0, 2, 'faro'); d.p(x0 + 3, W - 1, 2, 'faro'); d.box(x0 + 3, 1, 1, 1, W - 2, 1, 'chasis')

def camion(tipo, col, f=0):
    d = Sub(); W = 5; L = 15
    ruedas(d, (1, 4, 11), W, f)
    d.box(0, 0, 1, L, W, 1, 'chasis')
    cabina(d, L - 4, W, col)
    if tipo == 'caja':
        d.box(0, 0, 2, L - 5, W, 6, 'cajaB'); d.box(1, 0, 4, L - 7, 1, 2, col); d.box(1, W - 1, 4, L - 7, 1, 2, col)   # franja de color
    elif tipo == 'cisterna':
        for i in range(0, L - 5):
            for j in range(W):
                for k in range(2, 7):
                    if (j - 2) ** 2 + (k - 4.2) ** 2 <= 6.5: d.p(i, j, k, 'cisterna')
        for i in (2, 6): d.p(i, 2, 7, 'chasis')
    elif tipo == 'ganado':
        for i in range(0, L - 5):
            for j in range(W):
                for k in range(2, 8):
                    if j in (0, W - 1) or i == 0: d.p(i, j, k, 'tablaG' if (k % 2 == 0 or k == 7) else 'chasis')
        for i in range(1, L - 6, 2):                                       # ovejas asomando
            d.p(i, 1, 6, 'lanaO'); d.p(i + 1, 3, 6, 'lanaO')
    elif tipo == 'volquete':
        d.box(0, 0, 2, L - 5, W, 1, 'volquete')
        for i in range(L - 5):
            for k in range(3, 6): d.p(i, 0, k, 'volquete'); d.p(i, W - 1, k, 'volquete')
        for j in range(W):
            for k in range(3, 6): d.p(0, j, k, 'volquete'); d.p(L - 6, j, k, 'volquete')
        for i in range(1, L - 6):
            for j in range(1, W - 1):
                d.p(i, j, 3, 'grava2'); d.p(i, j, 4, 'grava2')
                if 2 < i < L - 8: d.p(i, j, 5, 'grava2')
    d.p(0, 0, 2, 'piloto'); d.p(0, W - 1, 2, 'piloto')
    return dict(d)

MODELOS = {'caja': ('cabR', 'cabA'), 'cisterna': ('cabB', 'cabR'), 'ganado': ('cabV', 'cabA'), 'volquete': ('cabB', 'cabV')}
NOMCOL = {'cabR': 'rojo', 'cabA': 'azul', 'cabB': 'blanco', 'cabV': 'verde'}

if __name__ == '__main__':
    out = '/home/claude/sp/v4/camiones'; os.makedirs(out, exist_ok=True)
    meta = {}; lam = []
    for tipo, cols in MODELOS.items():
        for col in cols:
            for dirn in ('SE', 'SO', 'NO', 'NE'):
                fr = frames([CO.orienta(camion(tipo, col, f), dirn) for f in range(2)])
                w, h = fr[0].size; n = f'camion_{tipo}_{NOMCOL[col]}_{dirn}'
                tira = Image.new('RGBA', (w * 2, h), (0, 0, 0, 0))
                for k, im in enumerate(fr): tira.paste(im, (k * w, 0))
                tira.save(f'{out}/{n}_tira.png')
                meta[n] = {'archivo': f'camiones/{n}_tira.png', 'frame_w': w, 'frame_h': h, 'frames': 2, 'ms_por_frame': 120,
                           'modelo': tipo, 'color_cabina': NOMCOL[col], 'direccion': dirn}
                if dirn == 'SE': lam.append(fr[0])
    json.dump({'nota': 'Direcciones como en coches.json: SE=+x (i+), SO=+y (j+), NO=-x, NE=-y. Ancla: centro de la base. '
                       'Los camiones solo van por autovía y carretera (nunca por carretera local ni camino).', 'camiones': meta},
              open(f'{out}/camiones.json', 'w'), indent=1, ensure_ascii=False)
    W_ = max(i.width for i in lam) + 6; H_ = max(i.height for i in lam) + 6
    c = Image.new('RGBA', (W_ * 4, H_ * 2), (158, 208, 232, 255))
    for k, im in enumerate(lam): c.alpha_composite(im, ((k % 4) * W_ + 3, (k // 4) * H_ + H_ - im.height - 3))
    c.resize((c.width * 5, c.height * 5), Image.NEAREST).save('/home/claude/sp/v4/laminas/camiones.png')
    print(len(meta))
