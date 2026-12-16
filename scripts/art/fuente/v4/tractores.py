"""Baldosas animadas con tractores, con más variedad: cinco colores de tractor y tres escenas
- olivar: tractor con atomizador pasando por la calle entre olivos, con la nube de tratamiento
- almendral: tractor con remolque de almendra pasando entre almendros
- barbecho: tractor arando y dejando surcos (la versión de siempre, ahora en colores)
El tractor va y vuelve por la calle de delante de la baldosa (gira en la cabecera), así no se sale de su casilla.
16 fotogramas (8 + intermedios), formato igual que baldosas/animadas."""
import os, json, random
from PIL import Image
import baldosas as B
import vida as Vd
from vida import Sub, frames, tractor
from pueblos import M
from baldosas_animadas import base_fina, espejo, pegar, TOPZ

M.update({'tractorN': ('#f08c28', '#d07018', '#a85810'), 'tractorY': ('#f4cc30', '#d8ac20', '#b08818'),
          'tractorAz': ('#3c78c8', '#2c60a8', '#204a84'), 'niebla': ('#eef4f4', '#dce6e6', '#c0cccc'),
          'deposito': ('#f4f4f0', '#dcdcd8', '#b4b4b0')})
COLORES = {'rojo': 'tractorR', 'verde': 'tractorV', 'azul': 'tractorAz', 'naranja': 'tractorN', 'amarillo': 'tractorY'}
NF = 8

def posicion(f):
    """va de x=2 a x=13 y vuelve (gira en la cabecera)"""
    h = NF // 2; k = f if f < h else NF - f
    x = 2 + round(11 * (k + (.5 if Vd.ENTRE else 0) * (1 if f < h else -1)) / h)
    return max(2, min(13, x)), f < h

def pon_tractor(d, col, f, y, apero):
    x, ida = posicion(f)
    t = Sub(tractor(col, f, polvo=(apero == 'arado'), arado=(apero == 'arado')))
    if apero == 'atomizador':                                       # depósito redondo detrás y abanico de niebla
        t.box(-4, 1, 1, 3, 3, 3, 'deposito'); t.p(-4, 2, 4, 'metal')
        ff = 2 * f + (1 if Vd.ENTRE else 0); rr = random.Random(ff)
        for _ in range(7):
            t.p(-5 - rr.randrange(3), rr.randrange(-2, 7), 1 + rr.randrange(4), 'niebla')
    elif apero == 'remolque':                                       # remolque con almendra
        t.box(-7, 0, 1, 6, 5, 1, col); t.box(-7, 0, 2, 6, 5, 2, 'madera'); t.box(-6, 1, 3, 4, 3, 1, 'almendra')
        t.p(-1, 2, 1, 'metal'); t.box(-5, -1, 0, 2, 1, 2, 'neum'); t.box(-5, 5, 0, 2, 1, 2, 'neum')
    if not ida: t = espejo(t, 3)
    for (a, b, c), m in t.items(): d[(x + a, y + b, TOPZ + 1 + c)] = m

def escena(kind, col, f):
    if kind == 'olivar':
        d = base_fina(B.ARBOLES['olivo_%d' % (1 + hash(col) % 3)]())
        pon_tractor(d, col, f, 14, 'atomizador')
    elif kind == 'almendral':
        d = base_fina(B.ARBOLES['almendro_con_fruto_%d' % (1 + hash(col) % 2)]())
        pon_tractor(d, col, f, 14, 'remolque')
    else:                                                           # barbecho: los surcos crecen detrás del tractor
        v = B.V() if hasattr(B, 'V') else None
        from pueblos import V
        v = V(); r = B.losa(v, lambda x, y, r: 'tierra', 5, 'tierra')
        d = base_fina(v)
        x, ida = posicion(f)
        for i in range(20):
            for j in range(20):
                arado = j < 12 or (j >= 13 and ((ida and i < x) or (not ida)))
                if arado and j % 2 == 0: d.p(i, j, TOPZ, 'surco')
        pon_tractor(d, col, f, 13, 'arado')
    return dict(d)

if __name__ == '__main__':
    out = '/home/claude/sp/v4/baldosas_tractor'; os.makedirs(out, exist_ok=True)
    meta = {}; lam = []
    for kind in ('olivar', 'almendral', 'barbecho'):
        for cn, col in COLORES.items():
            fr = []
            for f in range(NF):
                Vd.ENTRE = False; fr.append(escena(kind, col, f)); Vd.ENTRE = True; fr.append(escena(kind, col, f))
            Vd.ENTRE = False
            imgs = frames(fr); w, h = imgs[0].size; n = f'{kind}_tractor_{cn}'
            tira = Image.new('RGBA', (w * len(imgs), h), (0, 0, 0, 0))
            for k, im in enumerate(imgs): tira.paste(im, (k * w, 0))
            tira.save(f'{out}/{n}_tira.png')
            bg = []
            for im in imgs:
                b = Image.new('RGBA', (w * 3, h * 3), (158, 208, 232, 255)); b.alpha_composite(im.resize((w * 3, h * 3), Image.NEAREST)); bg.append(b.convert('P', palette=Image.ADAPTIVE))
            bg[0].save(f'{out}/{n}_vista.gif', save_all=True, append_images=bg[1:], duration=130, loop=0)
            meta[n] = {'archivo': f'baldosas_tractor/{n}_tira.png', 'frame_w': w, 'frame_h': h, 'frames': len(imgs), 'ms_por_frame': 130,
                       'escena': kind, 'color': cn, 'sustituye_a': {'olivar': 'olivo (casilla de olivar)', 'almendral': 'almendro con fruto',
                                                                    'barbecho': 'barbecho_tractor'}[kind],
                       'ancla': 'la baldosa queda pegada al borde inferior del fotograma; 80 px de ancho (x1)'}
            lam.append(imgs[3]); print(n, w, h, flush=True)
    json.dump(meta, open(f'{out}/baldosas_tractor.json', 'w'), indent=1, ensure_ascii=False)
    W_ = max(i.width for i in lam) + 4; H_ = max(i.height for i in lam) + 4
    c = Image.new('RGBA', (W_ * 5, H_ * 3), (158, 208, 232, 255))
    for k, im in enumerate(lam): c.alpha_composite(im, ((k % 5) * W_ + 2, (k // 5) * H_ + H_ - im.height - 2))
    c.resize((c.width * 2, c.height * 2), Image.NEAREST).save('/home/claude/sp/v4/laminas/baldosas_tractor.png')
