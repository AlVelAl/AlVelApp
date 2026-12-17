"""Escenas de las tres zonas del Mapa del territorio, versión 2 (Miguel, 17-12).
Mismo tamaño que las de ahora (200 x 56 px, la app las pinta a x2 y pixeladas) y mismo estilo que el paisaje del
inicio de AlVelApp: cielo en degradado con tramado, cirros, sierras lejanas con bruma, la sierra caliza con laderas
verdes, hileras de árboles en perspectiva. Bucle sin saltos de 64 fotogramas a 100 ms.
  natural    sierra caliza con pinar, cañón de cárcavas, ribera con chopos y agua que brilla, matorral, cabra montés, pájaros
  combinada  mosaico de almendros, olivar, viña y cereal que ondea con el viento, cortijo, pastor con ovejas, tractor
  economica  pueblo encalado con iglesia y castillo, almazara-cooperativa con humo y placas, furgoneta y camión, gente
Uso: python3 zonas_escenas_v2.py <carpeta de salida>"""
import os, sys, math, random
import numpy as np
from PIL import Image
sys.path.insert(0, os.environ.get('ARTLIB', os.path.dirname(os.path.abspath(__file__))))
from common import BAYER4, hex2rgb, ramp, value_noise_1d, value_noise_2d
from landscape import SKY, FAR, MID, ROCK, SLOPE, SOIL, TREE, TRUNK, ENCINA, HILL, DEHESA, FIELD_FAR

W, H = 200, 56
NF, MS = 64, 100
C = lambda h: np.array(hex2rgb(h), dtype=float)

# ---------------------------------------------------------------- utilidades
def lienzo(): return np.zeros((H, W, 3))
def px(img, x, y, col):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < W and 0 <= y < H: img[y, x] = C(col) if isinstance(col, str) else col
def rect(img, x0, y0, w, h, col):
    for y in range(int(y0), int(y0 + h)):
        for x in range(int(x0), int(x0 + w)): px(img, x, y, col)
def oscurece(img, x, y, f):
    if 0 <= x < W and 0 <= y < H: img[y, x] = img[y, x] * f

def cielo(img, hz, seed):
    ys, xs = np.mgrid[0:H, 0:W]
    for y in range(H):
        for x in range(W):
            img[y, x] = ramp(SKY[1:], min(1, (y / hz) ** 1.15), (x, y))
    cir = value_noise_2d(W, H, 22, seed, 3); band = value_noise_1d(H, 5, seed + 1, 2)[:, None]
    wisp = np.clip(cir * .55 + band * .5 - .78, 0, 1) * 4 * np.clip((hz * .85 - ys) / (hz * .35), 0, 1)
    lv = np.clip(np.floor(wisp * 3 + BAYER4[ys % 4, xs % 4] * .6) / 3, 0, .66)
    img[:] = img * (1 - lv[..., None] * .6) + np.array([246, 250, 253]) * (lv[..., None] * .6)

def nube(img, cx, cy, w, seed):
    """cúmulo pequeño en pixel art (como las nubes del inicio)"""
    r = random.Random(seed)
    bolas = [(cx + r.uniform(-w / 2, w / 2), cy + r.uniform(-1, 1), r.uniform(2.2, 3.8)) for _ in range(5)]
    for y in range(int(cy - 6), int(cy + 4)):
        for x in range(int(cx - w / 2 - 5), int(cx + w / 2 + 6)):
            if not (0 <= x < W and 0 <= y < H): continue
            inside = any((x - bx) ** 2 + ((y - by) * 1.5) ** 2 < br * br for bx, by, br in bolas)
            if inside and y <= cy + 1:
                sh = y > cy - 1
                img[y, x] = np.array([214, 226, 238]) if sh else np.array([250, 252, 254])

def sierra(img, base, amp, scale, seed, pal, hz_fill, t0=.85, t1=.5):
    prof = base - value_noise_1d(W, scale, seed, 4) * amp
    for x in range(W):
        for y in range(int(prof[x]), hz_fill):
            if 0 <= y < H:
                tt = (y - prof[x]) / max(1, hz_fill - prof[x])
                img[y, x] = ramp(pal, t0 - tt * t1, (x, y))
    return prof

def montana_caliza(img, x0, x1, peak, top, foot, seed):
    """la sierra caliza del inicio: roca clara arriba, laderas verdes con pinar, sombra a un lado"""
    n = value_noise_1d(W, 9, seed, 3); n2 = value_noise_2d(W, H, 6, seed + 3, 3)
    prof = np.full(W, np.inf)
    for x in range(max(0, x0), min(W, x1)):
        if x < peak: h = (x - x0) / max(1, peak - x0)
        else: h = 1 - (x - peak) / max(1, x1 - peak)
        h = max(0, h) ** 1.25
        prof[x] = foot - (foot - top) * h - n[x] * 3 * h
    for x in range(max(0, x0), min(W, x1)):
        if not np.isfinite(prof[x]): continue
        for y in range(int(prof[x]), foot):
            if not (0 <= y < H): continue
            depth = (y - prof[x]) / max(1, foot - prof[x])
            lado = 1 if x < peak else 0
            if depth < .16 + n2[y, x] * .16:
                img[y, x] = ramp(ROCK, .95 - depth * 1.4 - (0 if lado else .35), (x, y))
            else:
                img[y, x] = ramp(SLOPE, .85 - depth * .4 - (0 if lado else .3) + (n2[y, x] - .5) * .5, (x, y))
                if n2[y, x] > .55 and ((x * 73856093) ^ (y * 19349663)) % 6 == 0: img[y, x] = C(ENCINA[2])           # pinar salpicado
    return prof

def arbol(img, cx, cy, r, pal=TREE, sombra=True):
    for yy in range(int(cy - r * 1.6), int(cy + 1)):
        for xx in range(int(cx - r - 1), int(cx + r + 2)):
            if not (0 <= xx < W and 0 <= yy < H): continue
            ccy = cy - r * .9
            dx, dy = (xx + .5 - cx) / r, (yy + .5 - ccy) / (r * .85)
            if dx * dx + dy * dy < 1:
                img[yy, xx] = ramp(pal, .55 - dx * .35 - dy * .45, (xx, yy))
    if r >= 1.8: px(img, cx, cy, TRUNK)
    if sombra:
        for xx in range(int(cx), int(cx + r + 2)): oscurece(img, xx, int(cy) + 1, .8)

def chopo(img, cx, cy, h, t=0):
    """álamo de ribera: alto y estrecho, verde amarillento; algunas hojas brillan con el viento"""
    pal = ["#5c7a2c", "#73923a", "#8eab48", "#aac45c", "#c6d878"]
    for yy in range(int(cy - h), int(cy)):
        f = (yy - (cy - h)) / h
        wd = 1.2 + 1.6 * math.sin(math.pi * min(1, f * 1.2))
        for xx in range(int(cx - wd), int(cx + wd) + 1):
            if 0 <= xx < W and 0 <= yy < H:
                img[yy, xx] = ramp(pal, .6 - (xx - cx) / (wd + .1) * .35, (xx, yy))
                if (xx * 13 + yy * 7 + t) % 23 == 0: img[yy, xx] = C("#e4ec9c")
    px(img, cx, cy, TRUNK)

def oveja(img, x, y, f, mira=1):
    rect(img, x, y - 2, 3, 2, "#f2eee2"); px(img, x + 1, y - 3, "#f8f6ee")
    cab = x + 3 if mira > 0 else x - 1
    px(img, cab, y - 2 + (1 if f else 0), "#3a3430")
    px(img, x, y, "#4a4038"); px(img, x + 2, y, "#4a4038")

def persona(img, x, y, ropa="#c44a3a", pelo="#3a2a20", paso=0, sombrero=None):
    px(img, x, y - 4, "#e8b890"); px(img, x, y - 5, sombrero or pelo)
    if sombrero: px(img, x - 1, y - 5, sombrero); px(img, x + 1, y - 5, sombrero)
    px(img, x, y - 3, ropa); px(img, x, y - 2, ropa)
    px(img, x - (1 if paso else 0), y - 1, "#3c4a6a"); px(img, x + (1 if paso else 0), y - 1, "#3c4a6a")
    px(img, x - (1 if paso else 0), y, "#2a2a2a"); px(img, x + (1 if paso else 0), y, "#2a2a2a")

def pajaros(img, f, y0, seed, n=5):
    """bandada en uve que cruza el cielo una vez por bucle"""
    t = f / NF
    x0 = -20 + t * (W + 40)
    for k in range(n):
        dx = -abs(k - n // 2) * 4; dy = abs(k - n // 2) * 2
        bx, by = x0 + dx + k * .5, y0 + dy + math.sin((f + k) * .8) * .5
        ala = (f + k) % 4 < 2
        px(img, bx, by, "#2c3440"); px(img, bx - 1, by - (1 if ala else 0), "#2c3440"); px(img, bx + 1, by - (1 if ala else 0), "#2c3440")

def humo(img, x, y, f, n=6):
    for k in range(n):
        t = ((f / NF * 4) + k / n) % 1
        yy = y - t * 14; xx = x + math.sin(t * 6 + k) * 1.5 + t * 6
        a = 1 - t
        col = np.array([236, 236, 232]) * a + img[int(max(0, min(H - 1, yy))), int(max(0, min(W - 1, xx)))] * (1 - a)
        for (ox, oy) in ((0, 0), (1, 0), (0, -1)) if t > .3 else ((0, 0),):
            px(img, xx + ox, yy + oy, col)

def guarda(frames, path):
    ims = [Image.fromarray(np.clip(f, 0, 255).astype('uint8'), 'RGB') for f in frames]
    pal = ims[0].quantize(colors=255, method=Image.MEDIANCUT)
    q = [im.quantize(palette=pal, dither=Image.NONE) for im in ims]
    q[0].save(path, save_all=True, append_images=q[1:], duration=MS, loop=0, optimize=False, disposal=1)
    strip = Image.new('RGB', (W * len(ims), H))
    for k, im in enumerate(ims): strip.paste(im, (k * W, 0))
    strip.save(path.replace('.gif', '_tira.png'))

# ---------------------------------------------------------------- NATURAL
def natural():
    hz = 30
    base = lienzo(); cielo(base, hz + 4, 11)
    for (cx, cy, w, s) in ((28, 9, 16, 1), (150, 6, 22, 2), (96, 13, 10, 3)): nube(base, cx, cy, w, s)
    sierra(base, hz + 1, 9, W / 4, 21, FAR, hz + 4)
    sierra(base, hz + 3, 6, W / 6, 22, MID, hz + 6)
    prof = montana_caliza(base, -10, 112, 82, 7, hz + 8, 5)
    # cárcavas: badlands ocres a la derecha con surcos verticales
    BAD = ["#9c5a34", "#b46c3e", "#c8844e", "#d89c64", "#e6b47e"]
    tops = hz + 6 - value_noise_1d(W, 5, 31, 3) * 9 - np.array([max(0, 6 - abs(x - 160) * .15) for x in range(W)])
    for x in range(118, W):
        for y in range(int(tops[x]), hz + 12):
            if 0 <= y < H:
                stri = (math.sin(x * 1.3 + math.sin(y * .5) * 2.2) + 1) / 2
                img_t = .9 - (y - tops[x]) / 16 - (.4 if stri < .25 else 0) - (.15 if (x // 9) % 2 else 0)
                base[y, x] = ramp(BAD, img_t, (x, y))
                if (y - int(tops[x])) % 5 == 2 and stri > .6: base[y, x] = C(BAD[4])          # estratos
    # llanura de ribera y laderas bajas
    n2 = value_noise_2d(W, H, 10, 41, 3)
    for x in range(W):
        for y in range(hz + 8, H):
            if base[y, x].sum() == 0 or y >= hz + 10 + (0 if x > 112 else -2):
                base[y, x] = ramp(HILL, .75 - (y - hz) / 50 + (n2[y, x] - .5) * .4, (x, y))
    # río serpenteante
    rio = []
    for x in range(W):
        yc = 44 + math.sin(x / 23) * 2.2 + math.sin(x / 7) * .6
        rio.append(yc)
    agua = np.zeros((H, W), bool)
    for x in range(W):
        for y in range(int(rio[x] - 1.4), int(rio[x] + 1.6)):
            if 0 <= y < H: agua[y, x] = True; base[y, x] = ramp(["#3f6fa8", "#5a8cc2", "#7eaad6", "#a4c6e6"], .5 + (y - rio[x]) * -.15, (x, y))
            if 0 <= y + 2 < H and not agua[min(H - 1, y + 2), x]: base[min(H - 1, y + 2), x] *= .85
    # encinas y pinos en la falda
    r = random.Random(3)
    for _ in range(90):
        x = r.uniform(0, W); y = r.uniform(hz + 9, 41)
        if any(agua[int(min(H - 1, y + k)), int(min(W - 1, x))] for k in range(3)): continue
        arbol(base, x, y, r.uniform(1.4, 2.6), ENCINA if r.random() < .6 else TREE)
    # matorral delante: esparto, romero en flor, piedras
    for _ in range(260):
        x = r.uniform(0, W); y = r.uniform(47, H)
        if agua[int(min(H - 1, y)), int(min(W - 1, x))]: continue
        c = r.random()
        if c < .45: px(base, x, y, r.choice(["#8a9a48", "#a4ae5a", "#6e8038"])); px(base, x, y - 1, "#b8bc6c")
        elif c < .6: px(base, x, y, "#8c78b8"); px(base, x + 1, y, "#6e8a48")
        elif c < .7: px(base, x, y, "#c8c0ac"); px(base, x + 1, y, "#a49c88")
    for _ in range(10):
        arbol(base, r.uniform(0, W), r.uniform(50, H), r.uniform(2.2, 3.2), ENCINA)
    # roca saliente para la cabra
    for x in range(36, 46):
        for y in range(25, 28 + (1 if 38 < x < 44 else 0)):
            base[y, x] = ramp(ROCK, .85 - (y - 25) * .25 - (x - 36) * .02, (x, y))
    frames = []
    for f in range(NF):
        img = base.copy()
        for k, x in enumerate((60, 66, 71, 90, 97, 150, 158, 165, 172)):            # chopos de la ribera
            chopo(img, x, rio[x] - 1, 11 + (k % 3) * 2, t=f // 4)
        for x in range(W):                                                          # brillos que corren por el agua
            for y in range(int(rio[x] - 1), int(rio[x] + 1)):
                if 0 <= y < H and agua[y, x] and ((x + f * 2 + y * 5) % 37 == 0 or (x - f + y * 11) % 53 == 0):
                    img[y, x] = C("#e8f2fa")
        # cabra montés en la roca, que levanta y baja la cabeza
        cx, cy = 40, 25
        for (a, b) in ((0, -1), (1, -1), (2, -1), (3, -1), (0, -2), (1, -2), (2, -2), (3, -2)): px(img, cx + a, cy + b, "#8a6a48")
        px(img, cx, cy, "#5a4430"); px(img, cx + 3, cy, "#5a4430")
        up = (f // 8) % 3 != 0
        hy = cy - (4 if up else 3)
        px(img, cx + 4, hy, "#8a6a48"); px(img, cx + 4, hy + 1, "#8a6a48"); px(img, cx + 5, hy + (0 if up else 1), "#6a5038")
        px(img, cx + 3, hy - 1, "#4a3828"); px(img, cx + 2, hy - 2, "#4a3828"); px(img, cx + 2, hy - 1, "#4a3828")   # cuernos
        pajaros(img, f, 14, 1)
        frames.append(img)
    return frames

# ---------------------------------------------------------------- COMBINADA
def combinada():
    """franjas paralelas al horizonte, como el paisaje del inicio: mosaico lejano, almendros en hileras, camino con tractor,
    y delante dehesa con ovejas, cereal que ondea y viña"""
    hz = 26
    base = lienzo(); cielo(base, hz + 4, 12)
    for (cx, cy, w, s_) in ((40, 8, 18, 5), (120, 11, 14, 6), (176, 6, 12, 7)): nube(base, cx, cy, w, s_)
    sierra(base, hz + 1, 7, W / 4, 23, FAR, hz + 3)
    sierra(base, hz + 2, 4, W / 6, 24, MID, hz + 4)
    montana_caliza(base, 132, 250, 200, 8, hz + 5, 9)
    n2 = value_noise_2d(W, H, 14, 51, 3)
    # mosaico lejano de parcelas
    r = random.Random(4); x = 0
    while x < W:
        w = r.randrange(8, 22); pal = r.choice([FIELD_FAR, SOIL, DEHESA, ["#c8b060", "#d8c070", "#e4d088"]])
        for xx in range(x, min(W, x + w)):
            for y in range(hz + 4, hz + 9): base[y, xx] = ramp(pal, .55 + (n2[y, xx] - .5) * .3, (xx, y))
        x += w
    for xx in range(W): px(base, xx, hz + 6, base[hz + 6, xx] * .92)
    # almendral en hileras (con perspectiva), sobre tierra clara
    for xx in range(W):
        for y in range(hz + 9, 42): base[y, xx] = ramp(SOIL, .62 + (n2[y, xx] - .5) * .4 - (y - hz) / 70, (xx, y))
    rows = [hz + 10.5, hz + 12.5, hz + 15, hz + 18, hz + 21.5, 41]
    for k, y in enumerate(rows):
        d = (y - hz) / (H - hz); sp = 5 + d * 13
        for i in range(-2, int(W / sp) + 3):
            xx = i * sp + (k % 2) * sp / 2
            arbol(base, xx + r.uniform(-.6, .6), y, .7 + d * 2.3, TREE if (i + k) % 9 else ["#5c7a2c", "#73923a", "#8eab48", "#aac45c", "#c6d878"])
    # cortijo blanco entre los almendros, a la derecha
    cx, cy = 150, hz + 12
    rect(base, cx, cy - 4, 11, 4, "#f4f0e6"); rect(base, cx - 1, cy - 5, 13, 1, "#b8503c"); rect(base, cx, cy - 6, 11, 1, "#cc644c")
    rect(base, cx + 11, cy - 3, 5, 3, "#e8e2d4"); rect(base, cx + 11, cy - 4, 5, 1, "#b8503c")
    px(base, cx + 3, cy - 2, "#5a4030"); px(base, cx + 3, cy - 1, "#5a4030"); px(base, cx + 6, cy - 3, "#3a5070"); px(base, cx + 9, cy - 3, "#3a5070")
    arbol(base, cx - 3, cy, 2.6, ENCINA)
    # camino de tierra
    for xx in range(W):
        for y in (42, 43): base[y, xx] = ramp(["#c8b088", "#d8c09a", "#e6d0aa"], .5 + (y - 42) * .3, (xx, y))
    # delante: dehesa (izquierda), cereal (centro), viña (derecha)
    for xx in range(W):
        for y in range(44, H):
            lim1 = 70 + n2[y, xx] * 6 - (y - 44) * .4; lim2 = 140 + n2[y, (xx + 50) % W] * 6 + (y - 44) * .5
            if xx < lim1: base[y, xx] = ramp(DEHESA, .7 + (n2[y, xx] - .5) * .5 - (y - 44) / 30, (xx, y))
            elif xx >= lim2:
                base[y, xx] = ramp(SOIL, .5 + (n2[y, xx] - .5) * .3, (xx, y))
                if (y - 44) % 3 == 1: base[y, xx] = ramp(["#4e6a2c", "#5e7c36", "#7a9644", "#94ae54"], .5 + ((xx + y) % 4) * .12, (xx, y))
    for (ex, ey, er) in ((8, 50, 3.2), (30, 47, 2.6), (58, 52, 3.4)): arbol(base, ex, ey, er, ENCINA)
    frames = []
    for f in range(NF):
        img = base.copy()
        # cereal dorado con olas de viento que lo cruzan
        for xx in range(60, 152):
            for y in range(44, H):
                lim1 = 70 + n2[y, xx] * 6 - (y - 44) * .4; lim2 = 140 + n2[y, (xx + 50) % W] * 6 + (y - 44) * .5
                if not (lim1 <= xx < lim2): continue
                ola = math.sin(xx * .16 - y * .5 - f / NF * 2 * math.pi * 3)
                t = .5 + ola * .22 + (n2[y, xx] - .5) * .25
                img[y, xx] = ramp(["#a8823a", "#c09a48", "#d6b25c", "#e8cc78", "#f4e2a0"], t, (xx, y))
                if ola > .75 and (xx * 7 + y * 3) % 5 == 0: img[y, xx] = C("#faefc4")
                if (xx + y * 3) % 17 == 0: img[y, xx] = img[y, xx] * .85
        # tractor por el camino, con remolque y polvo (cruza una vez por bucle)
        tx = int(-18 + (f / NF) * (W + 36)); ty = 43
        rect(img, tx, ty - 3, 5, 2, "#c83c30"); rect(img, tx + 1, ty - 6, 3, 3, "#c83c30"); rect(img, tx + 2, ty - 5, 2, 2, "#a8cce8")
        px(img, tx, ty - 1, "#222222"); px(img, tx + 1, ty - 1, "#222222"); px(img, tx + 4, ty - 1, "#222222"); px(img, tx + 5, ty - 2, "#e8e0a0")
        rect(img, tx - 7, ty - 4, 6, 3, "#a07850"); rect(img, tx - 6, ty - 5, 4, 1, "#d8b060")
        px(img, tx - 6, ty - 1, "#222222"); px(img, tx - 3, ty - 1, "#222222"); px(img, tx - 1, ty - 2, "#555555")
        for k in range(5):
            xx = tx - 9 - k * 2; yy = ty - 2 - ((k + f) % 3 == 0)
            if 0 <= xx < W: img[int(yy), xx] = np.array([226, 210, 176]) * (1 - k * .12) + img[int(yy), xx] * (k * .12)
        # rebaño en la dehesa, pastando, con el pastor y su perro
        for k in range(10):
            ox = 12 + (k % 5) * 8 + (k // 5) * 4 + round(math.sin(f / NF * 2 * math.pi + k * 1.7) * 1.4)
            oy = 49 + (k // 5) * 4 + (k % 2)
            oveja(img, ox, oy, (f // 5 + k) % 4 == 0, 1 if k % 3 else -1)
        persona(img, 60, 53, ropa="#7a6a44", paso=(f // 10) % 2, sombrero="#8a6a40")
        for yy in range(45, 53): px(img, 62, yy, "#6a4a2a")
        dx = round(math.sin(f / NF * 4 * math.pi) * 4)
        rect(img, 50 + dx, 54, 3, 1, "#2a2420"); px(img, 52 + dx, 53, "#2a2420"); px(img, 50 + dx, 53 if f % 8 < 4 else 54, "#2a2420")
        pajaros(img, (f + 20) % NF, 13, 2, n=3)
        frames.append(img)
    return frames

# ---------------------------------------------------------------- ECONÓMICA
def economica():
    hz = 30
    base = lienzo(); cielo(base, hz + 4, 13)
    for (cx, cy, w, s) in ((60, 7, 16, 8), (170, 10, 18, 9)): nube(base, cx, cy, w, s)
    sierra(base, hz, 8, W / 4, 25, FAR, hz + 3)
    sierra(base, hz + 2, 5, W / 6, 26, MID, hz + 5)
    # cerro del pueblo
    hill = hz + 10 - np.array([max(0, 14 - abs(x - 52) * .32) for x in range(W)])
    n2 = value_noise_2d(W, H, 10, 61, 3)
    for x in range(W):
        for y in range(int(hill[x]), H):
            base[y, x] = ramp(HILL if x < 110 else SOIL, .7 - (y - hill[x]) / 40 + (n2[y, x] - .5) * .3, (x, y))
    # castillo en lo alto
    rect(base, 44, hill[50] - 8, 14, 7, "#c8b48c"); rect(base, 44, hill[50] - 9, 14, 1, "#b09c74")
    for k in range(44, 58, 3): px(base, k, hill[50] - 10, "#c8b48c")
    rect(base, 55, hill[50] - 13, 4, 11, "#bca880"); px(base, 56, hill[50] - 9, "#4a3a2a")
    # casas encaladas escalonadas por la ladera
    r = random.Random(8)
    casas = []
    for row in range(5):
        y = hill[52] - 2 + row * 4
        for k in range(10 + row * 2):
            x = 14 + k * 7 + r.randrange(-1, 2) + (row % 2) * 3
            if abs(x - 52) > 30 + row * 6 or x > 105: continue
            casas.append((x, y + abs(x - 52) * .12 * (1 if row < 2 else .4), r.randrange(5, 8), r.randrange(3, 5)))
    casas.sort(key=lambda c: c[1])
    for (x, y, w, h) in casas:
        rect(base, x, y - h, w, h, "#f6f2ea"); rect(base, x + w - 1, y - h, 1, h, "#d8d2c6")
        rect(base, x - 1, y - h - 1, w + 1, 1, "#b8503c"); rect(base, x, y - h - 2, w - 1, 1, "#cc644c")
        px(base, x + 1, y - 2, "#3a5070"); px(base, x + w - 3, y - 2, "#5a4030" if r.random() < .5 else "#3a5070")
    # iglesia con torre y cúpula
    ix, iy = 64, hill[64] + 6
    rect(base, ix, iy - 9, 12, 9, "#f0e6d0"); rect(base, ix - 1, iy - 10, 14, 1, "#b8503c")
    rect(base, ix + 12, iy - 18, 5, 18, "#e8dcc0"); rect(base, ix + 12, iy - 19, 5, 1, "#b8503c")
    px(base, ix + 14, iy - 21, "#b8503c"); px(base, ix + 14, iy - 22, "#6a5a4a"); px(base, ix + 13, iy - 15, "#4a3a2a"); px(base, ix + 15, iy - 15, "#4a3a2a")
    px(base, ix + 14, iy - 12, "#f8f4d8")                                                       # reloj
    rect(base, ix + 4, iy - 4, 3, 4, "#6a4a30")
    # polígono: almazara-cooperativa con silos y placas, y otra nave
    nx, ny = 122, hz + 18
    rect(base, nx, ny - 12, 44, 12, "#c4c8cc"); rect(base, nx, ny - 12, 44, 1, "#9ca0a8")
    for k in range(nx + 2, nx + 42, 3): rect(base, k, ny - 11, 1, 11, "#b4b8be")
    for k in range(nx + 1, nx + 43, 4): rect(base, k, ny - 14, 3, 2, "#34507c"); px(base, k, ny - 14, "#5a7aac")   # placas
    rect(base, nx, ny - 13, 44, 1, "#8c9096")
    rect(base, nx + 4, ny - 9, 26, 3, "#3c7a44"); rect(base, nx + 6, ny - 8, 22, 1, "#e8f0e0")              # rótulo verde
    rect(base, nx + 32, ny - 8, 8, 8, "#3a3a40"); rect(base, nx + 33, ny - 7, 6, 7, "#5a4a3a")              # muelle
    for k in range(3):                                                                                     # cajas dentro
        rect(base, nx + 34 + k * 2, ny - 2 - (k % 2) * 2, 2, 2, "#c8a060")
    for sx in (nx + 47, nx + 53):                                                                          # silos
        rect(base, sx, ny - 16, 5, 16, "#dcdee2"); rect(base, sx + 4, ny - 16, 1, 16, "#b8bcc2")
        rect(base, sx + 1, ny - 18, 3, 2, "#dcdee2"); px(base, sx + 2, ny - 19, "#b8bcc2")
    rect(base, nx + 60, ny - 9, 16, 9, "#e8e0cc"); rect(base, nx + 60, ny - 10, 16, 1, "#a0583c")           # tienda de productos
    rect(base, nx + 62, ny - 6, 5, 6, "#5a4030"); rect(base, nx + 69, ny - 7, 5, 3, "#6a90b8")
    for k in range(16): px(base, nx + 60 + k, ny - 8, "#c84a3a" if k % 2 else "#f4f0e6")                    # toldo
    rect(base, nx - 2, ny - 22, 2, 10, "#a0a4aa"); px(base, nx - 2, ny - 22, "#8c9096")                     # chimenea
    # carretera delante
    for x in range(W):
        for y in range(48, 53): base[y, x] = ramp(["#5a5c60", "#6a6c70", "#7a7c80"], .5 + (y - 50) * -.1, (x, y))
        if x % 8 < 4: px(base, x, 50, "#e8e4d8")
        px(base, x, 47, "#a49c88"); px(base, x, 53, "#a49c88")
    for x in range(W):
        for y in range(54, H): base[y, x] = ramp(SOIL, .5 + (n2[y, x] - .5) * .4, (x, y))
    for k in range(0, W, 11): arbol(base, k + 3, 47, 1.8, TREE)
    frames = []
    for f in range(NF):
        img = base.copy()
        humo(img, nx - 1, ny - 23, f)
        # bandera del ayuntamiento ondeando
        for k in range(4): px(img, 47 + k, hill[50] - 12 + (1 if (k + f // 3) % 4 < 2 else 0) * (k > 0), "#3c8a44" if k < 2 else "#f4f4f4")
        for yy in range(int(hill[50] - 13), int(hill[50] - 7)): px(img, 46, yy, "#5a5a5a")
        # furgoneta verde a la derecha (hacia la tienda) y camión a la izquierda; cruzan una vez por bucle
        vx = int(-14 + (f / NF) * (W + 28)); vy = 49
        rect(img, vx, vy - 4, 9, 4, "#4ca05c"); rect(img, vx + 6, vy - 4, 3, 2, "#a8cce8"); rect(img, vx + 1, vy - 3, 4, 1, "#f4f4f0")
        px(img, vx + 1, vy, "#222222"); px(img, vx + 7, vy, "#222222")
        cx_ = int(W + 14 - ((f + 26) % NF / NF) * (W + 40)); cy_ = 52
        rect(img, cx_ + 4, cy_ - 6, 12, 6, "#f0eee8"); rect(img, cx_ + 4, cy_ - 4, 12, 1, "#c84a3a")
        rect(img, cx_, cy_ - 5, 4, 5, "#3c78c8"); rect(img, cx_, cy_ - 5, 2, 2, "#a8cce8")
        for k in (1, 6, 13): px(img, cx_ + k, cy_, "#222222")
        # trabajador que lleva cajas del muelle a la puerta
        t = (f / NF) * 2; ida = t % 2 < 1; p = (t % 1)
        wx = int(nx + 31 - p * 10) if ida else int(nx + 21 + p * 10)
        persona(img, wx, ny, ropa="#3c7a44", paso=(f // 3) % 2)
        if ida: rect(img, wx - 1, ny - 4, 2, 2, "#c8a060")
        # gente en la tienda
        persona(img, nx + 72, ny, ropa="#c44a3a", paso=0); persona(img, nx + 75, ny, ropa="#4a6ab0", paso=(f // 10) % 2, pelo="#8a6a40")
        pajaros(img, (f + 40) % NF, 10, 3, n=3)
        frames.append(img)
    return frames

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'zonas_v2'
    os.makedirs(out, exist_ok=True)
    for n, fn in (('natural', natural), ('combinada', combinada), ('economica', economica)):
        fr = fn(); guarda(fr, f'{out}/{n}.gif')
        Image.fromarray(np.clip(fr[0], 0, 255).astype('uint8')).resize((W * 4, H * 4), Image.NEAREST).save(f'/tmp/z_{n}.png')
        print(n, len(fr))
