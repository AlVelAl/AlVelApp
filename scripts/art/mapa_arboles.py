"""Árboles y casas cueva del mapa isométrico (mapa_iso.py), dibujados píxel a píxel.

Luz de arriba a la izquierda, como en la referencia. Cada dibujo devuelve una imagen RGBA
con el pie (la base del tronco o de la fachada) abajo en el centro.

- encina(variante): copa ancha de varios lóbulos, verde oliva oscuro, tronco corto y grueso.
- pino(variante): 0 = pino piñonero (copa en sombrilla sobre tronco alto),
                  1 = pino negral (cónico, en pisos).
- cueva(variante): casa cueva encalada excavada en un montículo de tierra, con chimenea.
"""
import math

from PIL import Image


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def hsh(*v):
    x = 0x345678
    for a in v:
        x = (x ^ (int(a) & 0xFFFFFFFF)) * 1000003 & 0xFFFFFFFF
    x ^= x >> 15
    x = (x * 0x2C1B3C6D) & 0xFFFFFFFF
    x ^= x >> 12
    return (x & 0xFFFF) / 65535.0


def mul(c, k, add=0):
    return tuple(max(0, min(255, int(v * k + add))) for v in c)


class Pix:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.px = self.im.load()

    def put(self, x, y, c):
        x, y = int(math.floor(x)), int(math.floor(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = tuple(c) + (255,)

    def get(self, x, y):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return (0, 0, 0, 0)

    def crop(self):
        bb = self.im.getbbox()
        if not bb:
            return self.im
        # recorta dejando el pie en el centro de abajo
        cx = self.w // 2
        half = max(cx - bb[0], bb[2] - cx)
        return self.im.crop((cx - half, bb[1], cx + half, self.h))


def _tronco(p, x0, y0, y1, ancho, seed, col=("#4A2C1C", "#6A4028", "#8A5A38")):
    """Tronco de y0 (abajo) a y1 (arriba), algo torcido, con corteza."""
    d, m, l = [rgb(c) for c in col]
    for y in range(int(y1), int(y0) + 1):
        f = (y0 - y) / max(1, y0 - y1)
        x = x0 + math.sin(f * 2.2 + seed) * ancho * 0.35
        w_ = max(1, int(round(ancho * (1.15 - 0.35 * f))))
        for i in range(w_):
            c = l if i == 0 else d if i == w_ - 1 else m
            if hsh(i, y, seed) < 0.12:
                c = mul(c, 0.85)
            p.put(x - w_ / 2 + i, y, c)
    # raíces y sombra al pie
    for i in range(-ancho, ancho + 1):
        p.put(x0 + i, y0, d if abs(i) > ancho // 2 else m)


def _copa(p, lobes, pal, seed, plano=1.0):
    """Copa hecha de lóbulos (cx, cy, r): luz arriba a la izquierda en cada lóbulo y en el conjunto,
    sombra entre lóbulos y textura de hojas."""
    dark, mid, light, hi = [rgb(c) for c in pal]
    deep = mul(dark, 0.72)
    ys = [cy for _, cy, _ in lobes]
    top, bot = min(cy - r for cx, cy, r in lobes), max(cy + r for cx, cy, r in lobes)
    # los lóbulos de delante (más abajo) tapan a los de atrás
    order = sorted(range(len(lobes)), key=lambda i: lobes[i][1])
    owner = {}
    for i in order:
        cx, cy, r = lobes[i]
        for y in range(int(cy - r * plano) - 1, int(cy + r * plano) + 2):
            for x in range(int(cx - r) - 1, int(cx + r) + 2):
                dx, dy = x + 0.5 - cx, (y + 0.5 - cy) / plano
                # borde con algo de ruido para que no sea un círculo perfecto
                rr = r * (0.92 + 0.16 * hsh(x // 2, y // 2, seed, i))
                if dx * dx + dy * dy <= rr * rr:
                    owner[(x, y)] = (i, dx / r, dy / r, math.hypot(dx, dy) / rr)
    for (x, y), (i, nx, ny, dist) in owner.items():
        g = (y - top) / max(1, bot - top)            # abajo, más oscuro
        t = (-nx * 0.62 - ny * 0.78) - g * 0.55 + (hsh(x, y, seed, 7) - 0.5) * 0.45
        # racimos de hojas: manchitas de 2 píxeles
        if hsh(x // 2, y, seed, 9) < 0.18:
            t += 0.25
        if t > 0.72:
            c = hi
        elif t > 0.22:
            c = light
        elif t > -0.35:
            c = mid
        elif t > -0.85:
            c = dark
        else:
            c = deep
        # sombra en el borde de un lóbulo que está detrás de otro
        below = owner.get((x, y + 1))
        if below and below[0] != i and lobes[below[0]][1] > lobes[i][1]:
            c = deep
        # silueta: borde oscuro abajo y a la derecha
        if dist > 0.88 and (ny > -0.1 or nx > 0.35):
            c = deep if ny > 0.3 else dark
        p.put(x, y, c)


ENCINA = [("#22401E", "#34582A", "#4E7436", "#78984A"), ("#203C22", "#30542E", "#486E3A", "#6E924E")]
PINO_P = ("#1E3A1E", "#2C5228", "#40703A", "#62904C")
PINO_N = ("#1A3622", "#264A2C", "#36643A", "#56844A")


def encina(variante=0, scale=1.0, seed=0):
    s = scale
    W, H = int(40 * s) + 6, int(40 * s) + 6
    p = Pix(W, H)
    cx, foot = W / 2, H - 2
    pal = ENCINA[variante % 2]
    if variante % 2 == 0:
        # encina ancha y achaparrada, típica de la dehesa
        tr_h = 6 * s
        cy = foot - tr_h - 7 * s
        lobes = [(cx - 7 * s, cy + 1 * s, 6 * s), (cx + 7 * s, cy + 1.5 * s, 6 * s), (cx, cy - 3 * s, 7.5 * s),
                 (cx - 3 * s, cy + 3 * s, 6 * s), (cx + 3.5 * s, cy + 3.5 * s, 5.5 * s)]
        ancho = 3 * s
    else:
        # encina más alta y redonda
        tr_h = 5 * s
        cy = foot - tr_h - 9 * s
        lobes = [(cx - 4 * s, cy + 2 * s, 6 * s), (cx + 4.5 * s, cy + 2 * s, 5.5 * s), (cx, cy - 4 * s, 6.5 * s),
                 (cx - 1 * s, cy + 4.5 * s, 5.5 * s)]
        ancho = 2.6 * s
    j = lambda k: (hsh(seed, k) - 0.5) * 2 * s
    lobes = [(x + j(i), y + j(i + 9), r * (0.9 + 0.2 * hsh(seed, i, 3))) for i, (x, y, r) in enumerate(lobes)]
    _tronco(p, cx, foot, cy + 2 * s, max(2, int(ancho)), seed)
    # ramas que asoman bajo la copa
    for k in (-1, 1):
        for t in range(int(4 * s)):
            p.put(cx + k * (1 + t * 0.8), cy + 4 * s - t * 0.5, rgb("#5A3622"))
    _copa(p, lobes, pal, seed)
    return p.crop()


def pino(variante=0, scale=1.0, seed=0):
    s = scale
    if variante % 2 == 0:
        # pino piñonero: tronco alto y rojizo, copa en sombrilla
        W, H = int(40 * s) + 6, int(44 * s) + 6
        p = Pix(W, H)
        cx, foot = W / 2, H - 2
        top = foot - 22 * s
        _tronco(p, cx, foot, top, max(2, int(2.2 * s)), seed, ("#4A2418", "#7A3E26", "#A05A36"))
        # horquilla de ramas
        for k in (-1, 1):
            for t in range(int(6 * s)):
                p.put(cx + k * t * 0.9, top - t * 0.55, rgb("#6A3420"))
                p.put(cx + k * t * 0.9, top - t * 0.55 + 1, rgb("#4A2418"))
        cy = top - 5 * s
        lobes = [(cx - 9 * s, cy + 1 * s, 6 * s), (cx + 9 * s, cy + 1 * s, 6 * s), (cx - 3 * s, cy - 1.5 * s, 7 * s),
                 (cx + 4 * s, cy - 1 * s, 7 * s), (cx, cy + 1.5 * s, 6.5 * s)]
        j = lambda k: (hsh(seed, k) - 0.5) * 1.6 * s
        lobes = [(x + j(i), y + j(i + 5) * 0.5, r) for i, (x, y, r) in enumerate(lobes)]
        _copa(p, lobes, PINO_P, seed, plano=0.55)
        return p.crop()
    # pino negral: cónico, en pisos de ramas
    W, H = int(30 * s) + 6, int(52 * s) + 6
    p = Pix(W, H)
    cx, foot = W / 2, H - 2
    _tronco(p, cx, foot, foot - 10 * s, max(2, int(1.8 * s)), seed)
    dark, mid, light, hi = [rgb(c) for c in PINO_N]
    deep = mul(dark, 0.72)
    pisos = 5
    base = foot - 6 * s
    alto = 40 * s
    for k in range(pisos):
        f0 = k / pisos
        yb = base - alto * f0 * 0.82          # base del piso
        yt = yb - alto * 0.34                 # punta del piso
        hw = (1 - f0 * 0.8) * 12 * s          # medio ancho
        for y in range(int(yt), int(yb) + 1):
            g = max(0.0, (y - yt) / max(1, yb - yt))
            half = hw * g ** 0.9
            # borde de abajo dentado (ramas)
            for x in range(int(cx - half) - 1, int(cx + half) + 2):
                dx = x + 0.5 - cx
                if abs(dx) > half:
                    continue
                if g > 0.9 and hsh(x, k, seed) < 0.4:
                    continue
                t = -dx / max(1, half) * 0.8 - g * 0.6 + (hsh(x, y, seed, k) - 0.5) * 0.5 + 0.15
                if hsh(x // 2, y, seed) < 0.15:
                    t += 0.25
                c = hi if t > 0.6 else light if t > 0.1 else mid if t > -0.45 else dark
                if g > 0.93 or dx > half * 0.86:
                    c = deep if dx > 0 else dark
                p.put(x, y, c)
    return p.crop()


ALMENDRO = [("#3E6424", "#5A8A30", "#7EAE40", "#A8CC5C"), ("#426A28", "#609232", "#86B446", "#B0D266")]
OLIVO = [("#3C5038", "#56704E", "#7A9068", "#A4B48C"), ("#384A36", "#526A4C", "#748A64", "#9CAE88")]


def almendro(variante=0, scale=1.0, seed=0):
    """Almendro sin flor: tronco gris que se abre en ramas, copa clara y aireada."""
    s = scale
    W, H = int(30 * s) + 6, int(30 * s) + 6
    p = Pix(W, H)
    cx, foot = W / 2, H - 2
    cy = foot - 15 * s
    gris = ("#4A403A", "#6A5E54", "#8A7E70")
    _tronco(p, cx, foot, foot - 6 * s, max(2, int(1.8 * s)), seed, gris)
    # ramas en V desde la cruz
    for k, ang in ((-1, 0.9), (1, 0.8), (0, 0.0)):
        for t in range(int(8 * s)):
            p.put(cx + k * t * ang * 0.8, foot - 6 * s - t, rgb(gris[1]))
    if variante % 2 == 0:
        lobes = [(cx - 5 * s, cy, 5 * s), (cx + 5 * s, cy + 0.5 * s, 4.8 * s), (cx, cy - 4 * s, 5.2 * s)]
    else:
        lobes = [(cx - 6 * s, cy + 1 * s, 4.2 * s), (cx + 6 * s, cy, 4.4 * s), (cx - 1 * s, cy - 3.5 * s, 4.6 * s),
                 (cx + 2 * s, cy + 2 * s, 4 * s)]
    j = lambda k: (hsh(seed, k) - 0.5) * 1.6 * s
    lobes = [(x + j(i), y + j(i + 4), r) for i, (x, y, r) in enumerate(lobes)]
    _copa(p, lobes, ALMENDRO[variante % 2], seed)
    # huecos en la copa: se ven ramas
    for k in range(int(6 * s)):
        x, y = cx + (hsh(seed, k, 1) - 0.5) * 14 * s, cy + (hsh(seed, k, 2) - 0.5) * 8 * s
        if p.get(x, y)[3]:
            p.put(x, y, rgb(gris[0]))
    return p.crop()


def olivo(variante=0, scale=1.0, seed=0):
    """Olivo: tronco grueso y retorcido, copa baja y ancha de verde plateado."""
    s = scale
    W, H = int(30 * s) + 6, int(26 * s) + 6
    p = Pix(W, H)
    cx, foot = W / 2, H - 2
    cy = foot - 11 * s
    tr = ("#3A3028", "#5E5244", "#80705E")
    # tronco doble y retorcido
    for k in (-1, 1) if variante % 2 == 0 else (0,):
        for y in range(int(foot - 7 * s), int(foot) + 1):
            f = (foot - y) / (7 * s)
            x = cx + k * (1 + f * 2.5 * s) + math.sin(f * 4 + seed + k) * s
            w_ = max(2, int(2.4 * s * (1.2 - 0.4 * f)))
            for i in range(w_):
                c = rgb(tr[2]) if i == 0 else rgb(tr[0]) if i == w_ - 1 else rgb(tr[1])
                if hsh(i, y, seed) < 0.2:
                    c = rgb(tr[0])
                p.put(x - w_ / 2 + i, y, c)
    if variante % 2 == 0:
        lobes = [(cx - 6 * s, cy + 1 * s, 5 * s), (cx + 6 * s, cy + 1 * s, 5 * s), (cx, cy - 2.5 * s, 6 * s)]
    else:
        lobes = [(cx - 4 * s, cy, 5.5 * s), (cx + 4.5 * s, cy + 0.5 * s, 5.2 * s), (cx + 0.5 * s, cy - 3 * s, 5 * s)]
    j = lambda k: (hsh(seed, k) - 0.5) * 1.4 * s
    lobes = [(x + j(i), y + j(i + 4) * 0.5, r) for i, (x, y, r) in enumerate(lobes)]
    _copa(p, lobes, OLIVO[variante % 2], seed, plano=0.8)
    return p.crop()


def cueva(variante=0, scale=1.0, seed=0):
    """Casa cueva: montículo de launa (arcilla) con la fachada encalada, puerta, ventana y chimenea."""
    s = scale
    W, H = int(34 * s) + 6, int(26 * s) + 6
    p = Pix(W, H)
    cx, foot = W / 2, H - 2
    tierra = [rgb("#B8865A"), rgb("#A47248"), rgb("#8C5E3A"), rgb("#C89C6E")]
    # montículo: media elipse con estratos, luz a la izquierda
    mw, mh = 16 * s, 15 * s
    for y in range(int(foot - mh), int(foot) + 1):
        for x in range(int(cx - mw), int(cx + mw) + 1):
            dx, dy = (x + 0.5 - cx) / mw, (foot - y) / mh
            rr = 1 - dx * dx * (0.85 + 0.3 * hsh(x // 3, seed))
            if rr <= 0 or dy > math.sqrt(max(0, rr)):
                continue
            band = int((y + int(hsh(x // 6, seed) * 3)) / max(2, 2 * s)) % 3
            c = tierra[band if band < 2 else 0]
            if dx < -0.35:
                c = mul(c, 1.1)
            elif dx > 0.4:
                c = mul(c, 0.8)
            if hsh(x, y, seed) < 0.04:
                c = tierra[2]
            if dy > math.sqrt(max(0, rr)) - 0.08:          # borde de arriba con matas
                c = tierra[3] if hsh(x, seed) > 0.5 else rgb("#7A9A44")
            p.put(x, y, c)
    # fachada encalada (de frente, con el remate redondeado)
    fw, fh = 11 * s, 11 * s
    fx0 = cx - fw / 2 + (variante % 3 - 1) * 2 * s
    cal, cal2 = rgb("#FFFBF2"), rgb("#E2D8C8")
    for y in range(int(foot - fh), int(foot) + 1):
        for x in range(int(fx0), int(fx0 + fw) + 1):
            u = (x - fx0) / fw
            arc = foot - fh + (1 - math.sqrt(max(0, 1 - (2 * u - 1) ** 2))) * 3 * s
            if y < arc:
                continue
            c = cal if u < 0.86 else cal2
            if y > foot - 1.5 * s:
                c = rgb("#C8B89C")                         # zócalo
            p.put(x, y, c)
    puerta = [rgb("#3C6E9C"), rgb("#2E7A5A"), rgb("#6A4028")][variante % 3]
    dx0 = fx0 + fw * 0.52
    for y in range(int(foot - 7 * s), int(foot)):
        for x in range(int(dx0), int(dx0 + 3 * s)):
            p.put(x, y, puerta if (x - int(dx0)) % 2 == 0 else mul(puerta, 0.85))
    p.put(dx0 + 3 * s - 1, foot - 3.5 * s, rgb("#E8C048"))
    for x in range(int(dx0 - 1), int(dx0 + 3 * s) + 1):
        p.put(x, foot - 7 * s - 1, rgb("#C8B89C"))             # dintel
    wx = fx0 + fw * 0.18
    for y in range(int(foot - 7 * s), int(foot - 4.5 * s)):
        for x in range(int(wx), int(wx + 2.2 * s)):
            p.put(x, y, rgb("#2C2430"))
    for x in range(int(wx - 1), int(wx + 2.2 * s) + 1):
        p.put(x, foot - 4.5 * s, rgb("#E8E0D0"))
        if variante == 1 and hsh(x, seed) < 0.7:
            p.put(x, foot - 4.5 * s - 1, rgb("#E04838") if x % 2 else rgb("#4E9A30"))
    # chimenea encalada que sale del montículo
    chx, chy = cx + (4 if variante % 2 else -6) * s, foot - mh + 2 * s
    for y in range(int(chy - 6 * s), int(chy) + 1):
        for x in range(int(chx), int(chx + 3 * s)):
            p.put(x, y, cal if x < chx + 2 * s else cal2)
    for x in range(int(chx - 1), int(chx + 3 * s) + 1):
        p.put(x, chy - 6 * s, rgb("#8A4428"))
    p.put(chx + 1, chy - 5 * s, rgb("#3A2A30"))
    return p.crop()
