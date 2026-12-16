"""Molino eólico (aerogenerador) para los Llanos de La Calahorra.
Una baldosa (20×20 fino, 80 px de ancho), torre blanca troncocónica, góndola y rotor de 3 palas girando
en el plano de la pantalla. 3 palas → el ciclo se repite cada 120°: 12 fotogramas a 80 ms."""
import os, json, math, random
from PIL import Image
import vida as Vd
from vida import Sub, frames
from pueblos import V, M, subdividir
import baldosas_leyenda  # noqa: materiales
TOPZ = 1; N = 20; NF = 12
M.update({'torreB': ('#fbfbf8', '#e6e8ea', '#c4c8cc'), 'palaB': ('#ffffff', '#eef0f2', '#d0d4d8'),
          'gondola': ('#f4f6f8', '#dadee2', '#b4bac0'), 'balizaR': ('#ff6c5c', '#e04c40', '#b03830')})

def suelo(seed):
    v = V(); r = random.Random(seed)
    for x in range(N // 2):
        for y in range(N // 2):
            for z in (-2, -1): v.p(x, y, z, 'tierra' if (x + z) % 4 else 'tierraD')
            v.p(x, y, 0, r.choice(('estepa', 'estepa', 'estepaD', 'tierra')))
    return Sub(subdividir(v.v, 2))

def molino(f, seed=1, H=52):
    d = suelo(seed)
    cx, cy = 9, 9
    d.box(cx - 2, cy - 2, TOPZ + 1, 4, 4, 1, 'bloque')                       # zapata
    for k in range(H):                                                       # fuste
        rad = 1.6 if k < H * .45 else 1.1
        for i in range(-2, 2):
            for j in range(-2, 2):
                if (i + .5) ** 2 + (j + .5) ** 2 <= rad * rad + .3: d.p(cx + i, cy + j, TOPZ + 2 + k, 'torreB')
    zt = TOPZ + 2 + H
    d.box(cx - 3, cy - 1, zt, 5, 2, 2, 'gondola')                            # góndola, orientada al viento (eje x-y)
    hub = (cx + 1, cy + 1, zt + 1)                                           # buje hacia el espectador
    d.p(*hub, 'gondola')
    if (f // 3) % 2 == 0: d.p(cx - 3, cy - 1, zt + 2, 'balizaR')              # baliza nocturna parpadeando
    # palas en el plano vertical que contiene u=(1,-1,0): en pantalla 1 paso u = 4 px horizontales, 1 paso z = 2 px
    fase = (f + (.5 if Vd.ENTRE else 0)) / NF * (2 * math.pi / 3)
    L = 44                                                                   # radio en "medios píxeles"
    for b in range(3):
        a = fase + b * 2 * math.pi / 3
        for t in range(2, L + 1):
            s = t / 2
            du = s * math.cos(a) / 2; dz = s * math.sin(a)
            u = round(du); z = round(dz)
            d.p(hub[0] + u, hub[1] - u, hub[2] + z, 'palaB')
            if t < L * .45:                                                  # pala más ancha cerca de la raíz
                n = (-math.sin(a) / 2, math.cos(a))
                d.p(hub[0] + round(du + n[0]), hub[1] - round(du + n[0]), hub[2] + round(dz + n[1]), 'palaB')
    return dict(d)

if __name__ == '__main__':
    out = '/home/claude/sp/v2/molinos'; os.makedirs(out, exist_ok=True)
    meta = {}
    for var, seed, H in (('molino_eolico_1', 1, 52), ('molino_eolico_2', 2, 48)):
        fr = []
        for f in range(NF):
            Vd.ENTRE = False; fr.append(molino(f, seed, H))
        imgs = frames(fr); w, h = imgs[0].size
        tira = Image.new('RGBA', (w * NF, h), (0, 0, 0, 0))
        for k, im in enumerate(imgs): tira.paste(im, (k * w, 0))
        tira.save(f'{out}/{var}_tira.png'); tira.resize((tira.width * 2, h * 2), Image.NEAREST).save(f'{out}/{var}_tira_x2.png')
        bg = []
        for im in imgs:
            b = Image.new('RGBA', (w * 3, h * 3), (158, 208, 232, 255)); b.alpha_composite(im.resize((w * 3, h * 3), Image.NEAREST)); bg.append(b.convert('P', palette=Image.ADAPTIVE))
        bg[0].save(f'{out}/{var}_vista.gif', save_all=True, append_images=bg[1:], duration=80, loop=0)
        meta[var] = {'archivo': f'molinos/{var}_tira.png', 'archivo_x2': f'molinos/{var}_tira_x2.png', 'frame_w': w, 'frame_h': h,
                     'frames': NF, 'ms_por_frame': 80, 'huella': '1 baldosa', 'ancla': 'centro del borde inferior (vértice inferior de la baldosa)'}
        print(var, w, h)
    cel = json.load(open('/tmp/molinos_celdas.json'))
    cel['sprites'] = meta
    cel['reparto'] = ['molino_eolico_1' if k % 2 == 0 else 'molino_eolico_2' for k in range(len(cel['celdas']))]
    cel['desfase_fotogramas'] = [(k * 5) % NF for k in range(len(cel['celdas']))]
    json.dump(cel, open(f'{out}/molinos.json', 'w'), indent=1, ensure_ascii=False)
