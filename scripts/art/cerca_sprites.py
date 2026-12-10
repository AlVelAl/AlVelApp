"""Sprites de la vista de cerca del mapa, con el estilo de las hojas de referencia.

Los animales y las personas se recortan de las hojas que mandó Miguel
(scripts/art/referencias/*.png, dibujadas a 8 píxeles de pantalla por píxel).
Lo que no está en las hojas (árboles, casas, cortijo, iglesia, nave, tractor,
coches, plantas de cada cultivo…) se dibuja aquí con la misma paleta.

Salida: public/art/mapa/cerca/atlas.png y src/lib/mapa/cerca-atlas.json
(nombre → [x, y, ancho, alto]; el punto de apoyo es el centro de abajo).

Uso: python3 cerca_sprites.py
"""
import json, math, os
from collections import deque
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, "referencias")
ROOT = os.path.join(HERE, "..", "..")
OUT_PNG = os.path.join(ROOT, "public", "art", "mapa", "cerca", "atlas.png")
OUT_JSON = os.path.join(ROOT, "src", "lib", "mapa", "cerca-atlas.json")

BG = (142, 196, 86)        # verde del fondo de las hojas
SOMBRA = (111, 153, 67)    # sombra bajo cada figura
SHADOW = (24, 34, 12, 70)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgba(h, a=255):
    return (*rgb(h), a)


# ------------------------------------------------------------ recorte de hojas
def label(mask):
    H, W = mask.shape
    lab = np.zeros((H, W), np.int32); n = 0
    for y in range(H):
        for x in range(W):
            if mask[y, x] and not lab[y, x]:
                n += 1; q = deque([(y, x)]); lab[y, x] = n
                while q:
                    cy, cx = q.popleft()
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            yy, xx = cy + dy, cx + dx
                            if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not lab[yy, xx]:
                                lab[yy, xx] = n; q.append((yy, xx))
    return lab, n


SHEETS = {
    "ganado": [["oveja", "cordero", "oveja_negra", "cabra", "cabra_negra", "vaca"],
               ["caballo", "burro", "cerdo", "gallina", "gallo", "mastin"], ["colmenas"]],
    "fauna": [["lince", "cabra_montes", "jabali", "zorro", "conejo"], ["ardilla", "perdiz", "abubilla", "aguila"]],
    "personas": [["agricultora", "agricultor", "pastor", "apicultora"], ["destiladora", "tecnica", "abuelo", "nina"]],
}


def from_sheets():
    out = {}
    for f, rows in SHEETS.items():
        big = np.asarray(Image.open(os.path.join(REF, f + ".png")).convert("RGB"))
        b = big[4 + 4::8, 4::8].astype(int)   # 8 píxeles por píxel, desfase vertical de 4
        bg = (b == BG).all(-1)
        lab, n = label(~bg)
        comps = []
        for i in range(1, n + 1):
            ys, xs = np.nonzero(lab == i)
            if len(ys) > 40:
                comps.append((ys.min(), xs.min(), i))
        comps.sort()
        rws = []
        for c in comps:
            if rws and abs(c[0] - rws[-1][0][0]) < 12:
                rws[-1].append(c)
            else:
                rws.append([c])
        for r, names in zip(rws, rows):
            r.sort(key=lambda c: c[1])
            for c, name in zip(r, names):
                m = lab == c[2]
                ys, xs = np.nonzero(m)
                y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
                s = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
                sub = b[y0:y1, x0:x1]; mm = m[y0:y1, x0:x1]
                s[mm, :3] = sub[mm]; s[mm, 3] = 255
                s[mm & (sub == SOMBRA).all(-1)] = SHADOW
                out[name] = s
    return out


# ------------------------------------------------------------ utilidades de dibujo
class Canvas:
    def __init__(self, w, h):
        self.a = np.zeros((h, w, 4), np.uint8)
        self.w, self.h = w, h

    def px(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.a[y, x] = c if len(c) == 4 else (*c, 255)

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1)):
            for x in range(int(x0), int(x1)):
                self.px(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    self.px(x, y, c)

    def outline(self, c, only_empty=True):
        a = self.a
        solid = a[..., 3] == 255
        ring = np.zeros_like(solid)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            ring |= np.roll(np.roll(solid, dy, 0), dx, 1)
        ring &= ~solid
        a[ring] = (*rgb(c), 255) if isinstance(c, str) else c

    def crop(self):
        al = self.a[..., 3] > 0
        ys, xs = np.nonzero(al)
        return self.a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()


def hashr(*v):
    x = 0
    for k in v:
        x = (x * 1000003 + int(k) * 7919 + 12345) & 0xFFFFFFFF
    x ^= x >> 15; x = (x * 2246822519) & 0xFFFFFFFF; x ^= x >> 13
    return (x & 0xFFFF) / 65535


# ------------------------------------------------------------ árboles
def tree(w, h, lumps, pal, trunk_h, trunk_w=4, fruit=None, fruit_p=0.0, petals=None, seed=1, shadow=True):
    """Copa hecha de «bultos» redondos, cada uno con luz arriba a la izquierda (como la referencia)."""
    c = Canvas(w, h)
    cx = w / 2
    base = h - 2
    if shadow:
        c.ellipse(cx, base, w * 0.36, 2.2, SHADOW)
    # tronco
    T = [rgb("#5A3420"), rgb("#875430"), rgb("#9C6C42"), rgb("#AB7E54")]
    top = base - trunk_h
    for y in range(int(top), int(base) + 1):
        for i in range(trunk_w):
            x = int(cx - trunk_w / 2) + i
            col = T[0] if i == 0 or i == trunk_w - 1 else (T[2] if i == 1 else T[1])
            if y == int(base) and i in (0, trunk_w - 1):
                col = T[1]
            c.px(x, y, col)
    for i in (-1, trunk_w):
        c.px(int(cx - trunk_w / 2) + i, base, T[1])
    # copa: los bultos de arriba primero, los de abajo encima
    D0, D1, M, L1, L0 = [rgb(p) for p in pal]
    for (lx, ly, r) in sorted(lumps, key=lambda l: l[1]):
        for y in range(int(ly - r - 1), int(ly + r + 2)):
            for x in range(int(lx - r - 1), int(lx + r + 2)):
                dx, dy = x + 0.5 - lx, y + 0.5 - ly
                d = math.hypot(dx, dy)
                if d > r:
                    continue
                t = (-dx * 0.55 - dy * 0.85) / r + (hashr(x, y, seed) - 0.5) * 0.25
                if d > r - 1.1 and dy > -r * 0.2:
                    col = D0
                elif t > 0.55:
                    col = L0
                elif t > 0.15:
                    col = L1
                elif t > -0.35:
                    col = M
                else:
                    col = D1
                c.px(x, y, col)
    c.outline(rgba(pal[0]))
    a = c.a
    if fruit or petals:
        for y in range(h):
            for x in range(w):
                if a[y, x, 3] == 255 and tuple(a[y, x, :3]) in (M, L1, D1):
                    hr = hashr(x, y, seed + 9)
                    if fruit and hr < fruit_p:
                        a[y, x, :3] = rgb(fruit)
                    elif petals and hr > 0.93:
                        a[y, x, :3] = rgb(petals)
    return c.crop()


def lumps_round(w, h, top, r0, seed, n=6, spread=1.0):
    cx = w / 2
    ls = [(cx, top + r0, r0)]
    for i in range(n):
        a = (i / n) * math.pi * 2 + hashr(i, seed) * 0.8
        rr = r0 * (0.55 + 0.25 * hashr(i, seed, 2))
        ls.append((cx + math.cos(a) * r0 * 0.75 * spread, top + r0 + math.sin(a) * r0 * 0.55, rr))
    return ls


ENC = ("#14464A", "#206450", "#30845C", "#4CA868", "#88D078")
PINO = ("#123A30", "#1E5040", "#2E6A48", "#448A50", "#6CAE5C")
ALM = ("#22633C", "#3C8136", "#50AC48", "#84D048", "#C4EE6C")
FLOR = ("#A84880", "#D870A0", "#F89CC0", "#FFC4DC", "#FFF0F6")
OLI = ("#2C5038", "#3C6460", "#5C8878", "#84AC90", "#ACCCA8")
CHOPO = ("#1E5C48", "#2E8450", "#50AC48", "#84D048", "#C4EE6C")
MATA = ("#2C4B2A", "#4C7338", "#6E8E44", "#8DA15D", "#B4C078")


def trees():
    t = {}
    for i in range(3):
        t[f"encina{i}"] = tree(34, 36, lumps_round(34, 36, 3, 9 + i, 10 + i, 6), ENC, 10, 4, seed=i + 1)
    # pino carrasco: copa ancha y plana
    for i in range(2):
        w = 34
        ls = [(w / 2 + dx, 9 + abs(dx) * 0.15 + (i * 2), 6.5) for dx in (-9, -3, 3, 9)] + [(w / 2, 6 + i, 7)]
        t[f"pino{i}"] = tree(w, 36, ls, PINO, 16 - i * 3, 3, seed=20 + i)
    # pino de sierra: cónico, por pisos
    for i in range(2):
        w = 22
        ls = [(w / 2, 6 + k * 6, 3 + k * 1.6 + i) for k in range(5)]
        t[f"abeto{i}"] = tree(w, 40, ls, PINO, 6, 3, seed=30 + i)
    for i in range(2):
        t[f"almendro{i}"] = tree(26, 28, lumps_round(26, 28, 3, 7, 40 + i, 5), ALM, 9, 3, seed=40 + i)
        t[f"almendro_flor{i}"] = tree(26, 28, lumps_round(26, 28, 3, 7, 50 + i, 5), FLOR, 9, 3, petals="#FFFFFF", seed=50 + i)
        t[f"olivo{i}"] = tree(26, 26, lumps_round(26, 26, 3, 6.5, 60 + i, 6, 1.25), OLI, 7, 4, fruit="#4C3860", fruit_p=0.05, seed=60 + i)
    t["chopo0"] = tree(14, 40, [(7, 8 + k * 5, 4.5 + (k % 2) * 0.6) for k in range(6)], CHOPO, 6, 2, seed=70)
    t["chopo1"] = tree(14, 34, [(7, 7 + k * 5, 4 + (k % 2) * 0.6) for k in range(5)], CHOPO, 6, 2, seed=71)
    # matas de monte (sin tronco)
    for i in range(3):
        w = 14 + i * 2
        ls = [(w / 2 - 3, 7, 4 + i * 0.5), (w / 2 + 3, 7, 4), (w / 2, 5, 4 + i * 0.4)]
        t[f"mata{i}"] = tree(w, 14, ls, MATA, 0, 0, seed=80 + i)
    return t


# ------------------------------------------------------------ casas
WALL = ("#FFF8EC", "#F0E6D6", "#D8C8B0")
ROOF = ("#A83830", "#D85048", "#F07858", "#FFA878")
OUTL = "#4A2430"


def house(w, wall_h, roof_h, windows, door, chimney=None, wall=WALL, roof=ROOF, flat=False, seed=0):
    H = wall_h + roof_h + 4
    c = Canvas(w + 2, H + 3)
    x0, x1 = 1, w + 1
    # tejado: tejas por filas, con alero
    for y in range(roof_h):
        inset = int((roof_h - 1 - y) * 0.0) + (2 if y == 0 else 1 if y == 1 else 0)
        for x in range(x0 + inset, x1 - inset):
            row = y // 3
            k = (x + (row % 2) * 2) % 4
            if flat:
                col = roof[1] if (x // 3) % 2 else roof[2]
                if y == 0:
                    col = roof[3]
            else:
                col = roof[1]
                if y % 3 == 0:
                    col = roof[2]
                if k == 0:
                    col = roof[0]
                if y == 0 or (y % 3 == 0 and hashr(x, y, seed) > 0.8):
                    col = roof[3]
            c.px(x, y + 1, rgb(col))
    yw = roof_h + 1
    # sombra del alero
    c.rect(x0 + 1, yw, x1 - 1, yw + 1, rgb("#8A4A34"))
    for y in range(yw + 1, yw + wall_h):
        for x in range(x0 + 1, x1 - 1):
            col = wall[0] if x < x1 - 1 - w * 0.25 else wall[1]
            if y >= yw + wall_h - 2:
                col = wall[2]
            c.px(x, y, rgb(col))
    # ventanas encendidas con contraventanas verdes
    for wx in windows:
        wy = yw + 3
        c.rect(wx - 1, wy, wx + 4, wy + 5, rgb("#5A3420"))
        c.rect(wx, wy + 1, wx + 3, wy + 4, rgb("#F4CC58"))
        c.px(wx + 1, wy + 1, rgb("#FFF098"))
        c.rect(wx, wy + 3, wx + 3, wy + 4, rgb("#E8A040"))
        c.rect(wx - 2, wy, wx - 1, wy + 5, rgb("#2E8450"))
        c.rect(wx + 4, wy, wx + 5, wy + 5, rgb("#2E8450"))
    if door is not None:
        dy0 = yw + wall_h - 8
        c.rect(door - 1, dy0 - 1, door + 5, yw + wall_h, rgb("#5A3420"))
        c.rect(door, dy0, door + 4, yw + wall_h, rgb("#9C6C42"))
        c.rect(door + 2, dy0, door + 3, yw + wall_h, rgb("#875430"))
    if chimney is not None:
        c.rect(chimney, 0, chimney + 3, 4, rgb("#D09058"))
        c.rect(chimney, 0, chimney + 3, 1, rgb("#8A4A34"))
    c.outline(rgba(OUTL))
    out = Canvas(w + 6, H + 6)
    out.ellipse((w + 6) / 2, H + 2, (w + 4) / 2, 2.5, SHADOW)
    a = c.crop()
    hh, ww = a.shape[:2]
    ox = (w + 6 - ww) // 2; oy = H + 3 - hh
    reg = out.a[oy:oy + hh, ox:ox + ww]
    m = a[..., 3] > 0
    reg[m] = a[m]
    return out.crop()


def houses():
    t = {}
    t["casa0"] = house(42, 19, 16, [6, 30], 18, chimney=30, seed=1)
    t["casa1"] = house(34, 18, 14, [6], 21, chimney=7, seed=2)
    t["casa2"] = house(50, 20, 17, [6, 22, 38], 30, chimney=10, seed=3)
    t["casa3"] = house(30, 17, 13, [19], 6, seed=4)
    t["casa4"] = house(40, 19, 15, [6, 28], 17, chimney=28, wall=("#F8EAC8", "#E8D4B0", "#C8B088"), seed=5)
    t["cortijo"] = house(74, 20, 17, [6, 22, 48, 62], 34, chimney=14, seed=6)
    AZUL = ("#284C8C", "#3C64B4", "#5A84D0", "#8CB0EC")
    NARANJA = ("#A85020", "#D88030", "#F0A048", "#FCC878")
    MARRON = ("#6E3C28", "#A0603C", "#BC7C50", "#D8A070")
    t["casa5"] = house(36, 18, 14, [6], 22, chimney=24, roof=AZUL, wall=("#F8F0E0", "#E4D8C4", "#C8B898"), seed=11)
    t["casa6"] = house(38, 18, 15, [6, 26], 17, chimney=8, roof=NARANJA, seed=12)
    t["casa7"] = house(34, 18, 14, [21], 6, chimney=22, roof=MARRON, wall=("#F0D8B8", "#E0C4A0", "#C0A080"), seed=13)
    t["cortijo1"] = house(70, 20, 17, [6, 24, 44], 58, chimney=30, roof=AZUL, seed=14)
    t["granero"] = house(60, 24, 16, [], 26, wall=("#C84838", "#A83830", "#802820"), roof=("#6E2018", "#A83830", "#C84838", "#E07060"), flat=True, seed=15)
    t["nave"] = house(60, 22, 12, [], 26, wall=("#D8DCE0", "#B8C0C8", "#8894A0"), roof=("#5E6B78", "#8394A4", "#A9B8C6", "#C8D4DE"), flat=True, seed=7)
    # iglesia: nave y campanario
    ig = Canvas(72, 80)
    nave = house(46, 22, 16, [8, 32], None, seed=8)
    torre = Canvas(20, 62)
    torre.rect(1, 8, 19, 62, rgb(WALL[0]))
    torre.rect(14, 8, 19, 62, rgb(WALL[1]))
    for y in range(0, 9):
        for x in range(10 - y - 1, 10 + y + 1):
            torre.px(x, y, rgb(ROOF[1] if x < 10 else ROOF[0]))
    torre.rect(6, 13, 14, 23, rgb("#5A3420"))
    torre.rect(7, 14, 13, 23, rgb("#2A2020"))
    torre.rect(8, 16, 12, 20, rgb("#E0C45A"))
    torre.rect(8, 28, 12, 33, rgb("#5A3420"))
    torre.rect(9, 29, 11, 32, rgb("#F4CC58"))
    torre.rect(6, 49, 14, 62, rgb("#5A3420"))
    torre.rect(7, 50, 13, 62, rgb("#9C6C42"))
    torre.rect(1, 60, 19, 62, rgb(WALL[2]))
    torre.outline(rgba(OUTL))
    ig.ellipse(36, 76, 34, 2.5, SHADOW)
    a = nave; hh, ww = a.shape[:2]
    reg = ig.a[78 - hh:78, 18:18 + ww]; m = a[..., 3] > 0; reg[m] = a[m]
    a = torre.crop(); hh, ww = a.shape[:2]
    reg = ig.a[77 - hh:77, 2:2 + ww]; m = a[..., 3] > 0; reg[m] = a[m]
    t["iglesia"] = ig.crop()
    # casa cueva (Guadix): fachada blanca y chimenea
    cu = Canvas(22, 18)
    cu.ellipse(11, 15, 10, 2, SHADOW)
    for y in range(6, 16):
        half = 9 if y > 8 else 9 - (8 - y) * 1.5
        for x in range(int(11 - half), int(11 + half)):
            cu.px(x, y, rgb(WALL[0] if x < 15 else WALL[1]))
    cu.rect(9, 10, 13, 16, rgb("#4F78A0"))
    cu.rect(3, 9, 6, 12, rgb("#4F78A0"))
    cu.rect(15, 0, 19, 7, rgb(WALL[0]))
    cu.rect(14, 0, 20, 1, rgb(WALL[2]))
    cu.outline(rgba(OUTL))
    t["cueva"] = cu.crop()
    return t


# ------------------------------------------------------------ granja y campo
def farm():
    t = {}
    # alambique de cobre para destilar aromáticas
    c = Canvas(20, 24)
    c.ellipse(10, 22, 9, 2, SHADOW)
    c.rect(3, 15, 17, 22, rgb("#A85838"))
    for x in range(3, 17, 3):
        c.rect(x, 15, x + 1, 22, rgb("#7A3A28"))
    c.rect(7, 18, 13, 21, rgb("#F4A040"))
    c.rect(8, 19, 12, 21, rgb("#FCD864"))
    c.ellipse(10, 10, 6.5, 6, rgb("#C87838"))
    c.ellipse(9, 9, 4, 3.5, rgb("#E89850"))
    c.px(7, 7, rgb("#FFD0A0")); c.px(8, 7, rgb("#FFD0A0"))
    c.rect(9, 1, 11, 4, rgb("#C87838"))
    c.rect(11, 1, 18, 2, rgb("#A86030"))
    c.rect(17, 1, 18, 12, rgb("#A86030"))
    c.outline(rgba("#4A2430"))
    t["alambique"] = c.crop()
    # majano (montón de piedras de las lindes)
    c = Canvas(20, 12)
    c.ellipse(10, 10, 9, 2, SHADOW)
    for (x, y, rx, ry) in ((5, 8, 4, 2.6), (14, 8, 4.5, 2.6), (9, 5, 4, 2.6), (13, 4, 3, 2)):
        c.ellipse(x, y, rx, ry, rgb("#A8A8B4"))
        c.ellipse(x - 1, y - 1, rx * 0.6, ry * 0.5, rgb("#D8D8E0"))
    c.outline(rgba("#63636F"))
    t["majano"] = c.crop()
    # charca con juncos
    c = Canvas(30, 14)
    c.ellipse(15, 8, 14, 5.5, rgb("#7A9050"))
    c.ellipse(15, 8, 12, 4.2, rgb("#3F6F6F"))
    c.ellipse(15, 8.5, 11, 3.5, rgb("#6993B7"))
    c.rect(9, 7, 13, 8, rgb("#CFFFF9")); c.rect(17, 10, 20, 11, rgb("#CFFFF9"))
    for x in (3, 4, 26, 27, 25):
        c.rect(x, 2 + (x % 2), x + 1, 7, rgb("#3FA56F"))
        c.px(x, 2 + (x % 2), rgb("#754509"))
    t["charca"] = c.crop()
    # molino de viento
    c = Canvas(34, 46)
    c.ellipse(17, 43, 9, 2, SHADOW)
    for y in range(18, 44):
        half = 5 + (y - 18) * 0.12
        for x in range(int(17 - half), int(17 + half) + 1):
            c.px(x, y, rgb("#F0B848" if x < 17 + half * 0.3 else "#D09030"))
    for y in range(13, 19):
        for x in range(17 - (y - 12), 17 + (y - 12) + 1):
            c.px(x, y, rgb("#A83830" if x < 18 else "#802820"))
    c.rect(15, 35, 19, 44, rgb("#5A3420")); c.rect(16, 36, 18, 44, rgb("#875430"))
    c.rect(16, 24, 18, 27, rgb("#5A3420"))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        for d in range(2, 15):
            x = 17 + math.cos(a) * d; y = 16 + math.sin(a) * d
            c.px(x, y, rgb("#5A3420"))
            if d > 5:
                px_ = x + math.cos(a + math.pi / 2) * 2; py_ = y + math.sin(a + math.pi / 2) * 2
                c.px(px_, py_, rgb("#F0E6D6")); c.px((x + px_) / 2, (y + py_) / 2, rgb("#D8C8B0"))
    c.outline(rgba("#4A2430"))
    t["molino"] = c.crop()
    # valla de madera (tramo de una celda)
    c = Canvas(8, 6)
    c.rect(0, 1, 8, 2, rgb("#AB7E54")); c.rect(0, 3, 8, 4, rgb("#9C6C42"))
    c.rect(1, 0, 2, 6, rgb("#875430")); c.rect(5, 0, 6, 6, rgb("#875430"))
    c.px(1, 0, rgb("#AB7E54")); c.px(5, 0, rgb("#AB7E54"))
    t["valla"] = c.a.copy()
    # bala de paja
    c = Canvas(12, 9)
    c.ellipse(6, 7.5, 5.5, 1.5, SHADOW)
    c.rect(1, 2, 11, 8, rgb("#E8B844"))
    c.rect(1, 2, 11, 3, rgb("#FCD864"))
    for x in (3, 6, 9):
        c.rect(x, 3, x + 1, 8, rgb("#A87828"))
    c.outline(rgba("#5A4320"))
    t["paja"] = c.crop()
    # abeja
    c = Canvas(6, 5)
    c.rect(1, 2, 5, 4, rgb("#F4CC58")); c.rect(2, 2, 3, 4, rgb("#3A2A20")); c.rect(4, 2, 5, 4, rgb("#3A2A20"))
    c.rect(1, 0, 3, 2, rgb("#FFFFFF")); c.rect(3, 0, 5, 1, rgb("#E8F0FF"))
    t["abeja"] = c.crop()
    return t


# ------------------------------------------------------------ vehículos
def vehicles():
    t = {}
    # tractor rojo
    c = Canvas(32, 26)
    c.ellipse(16, 24, 14, 2, SHADOW)
    c.rect(4, 12, 26, 18, rgb("#D85048"))
    c.rect(4, 12, 26, 13, rgb("#F07858"))
    c.rect(19, 3, 29, 13, rgb("#2A2A2A"))
    c.rect(20, 4, 28, 12, rgb("#9ED4F0"))
    c.rect(21, 5, 23, 7, rgb("#E4F6FF"))
    c.rect(18, 2, 30, 3, rgb("#D85048"))
    c.rect(6, 8, 8, 12, rgb("#5A5A5A"))
    c.ellipse(23, 19, 6.5, 6.5, rgb("#2A2A2A"))
    c.ellipse(23, 19, 3.5, 3.5, rgb("#FCD864"))
    c.ellipse(23, 19, 1.5, 1.5, rgb("#A87828"))
    c.ellipse(7, 21, 3.5, 3.5, rgb("#2A2A2A"))
    c.ellipse(7, 21, 1.6, 1.6, rgb("#FCD864"))
    c.outline(rgba("#2A1A14"))
    t["tractor"] = c.crop()
    for name, body, light in (("coche", "#4F78A0", "#7FA8D0"), ("coche2", "#E8B844", "#FCD864"), ("coche3", "#D85048", "#F07858")):
        c = Canvas(28, 16)
        c.ellipse(14, 14.5, 13, 1.5, SHADOW)
        c.rect(2, 7, 26, 12, rgb(body))
        c.rect(2, 7, 26, 8, rgb(light))
        c.rect(7, 2, 21, 7, rgb(body))
        c.rect(8, 3, 13, 7, rgb("#9ED4F0")); c.rect(14, 3, 20, 7, rgb("#9ED4F0"))
        c.rect(24, 8, 26, 10, rgb("#FFF098"))
        c.ellipse(7, 12.5, 2.6, 2.6, rgb("#2A2A2A")); c.ellipse(21, 12.5, 2.6, 2.6, rgb("#2A2A2A"))
        c.px(7, 12, rgb("#A8A8B4")); c.px(21, 12, rgb("#A8A8B4"))
        c.outline(rgba("#1E1E2A"))
        t[name] = c.crop()
    c = Canvas(30, 18)
    c.ellipse(15, 16.5, 14, 1.5, SHADOW)
    c.rect(2, 3, 28, 14, rgb("#F0F0F0"))
    c.rect(2, 3, 28, 4, rgb("#FFFFFF"))
    c.rect(2, 10, 28, 11, rgb("#50AC48"))
    c.rect(21, 4, 27, 8, rgb("#9ED4F0"))
    c.ellipse(7, 14.5, 2.6, 2.6, rgb("#2A2A2A")); c.ellipse(23, 14.5, 2.6, 2.6, rgb("#2A2A2A"))
    c.outline(rgba("#1E1E2A"))
    t["furgoneta"] = c.crop()
    # pájaro pequeño volando (dos aleteos)
    for k, rows in enumerate((["x...x", ".x.x.", "..x.."], [".....", "xx.xx", "..x.."])):
        c = Canvas(5, 3)
        for y, r in enumerate(rows):
            for x, ch in enumerate(r):
                if ch == "x":
                    c.px(x, y, rgb("#2A2A3A"))
        t[f"pajaro{k}"] = c.a
    return t


# ------------------------------------------------------------ plantas de cada cultivo
def plants():
    """Plantas sueltas que se estampan por filas sobre la tierra de cada parcela."""
    t = {}

    def P(rows, pal):
        h = len(rows); w = max(len(r) for r in rows)
        c = Canvas(w, h)
        for y, r in enumerate(rows):
            for x, ch in enumerate(r):
                if ch != ".":
                    c.px(x, y, rgba(pal[ch]))
        return c.a

    WH = {"a": "#FFF098", "b": "#FCD864", "c": "#E8B844", "d": "#A87828"}
    t["p_trigo0"] = P([".a.a.", "ab.ba", "bcbcb", ".c.c.", ".d.d.", ".d.d."], WH)
    t["p_trigo1"] = P(["a..a", "ba.b", "cbbc", ".cc.", ".dd."], WH)
    CB = {"a": "#C4EE6C", "b": "#84D048", "c": "#50AC48", "d": "#2E8450"}
    t["p_cebada0"] = P([".a.a.", "ab.ba", "bcbcb", ".c.c.", ".d.d.", ".d.d."], CB)
    t["p_cebada1"] = P(["a..a", "ba.b", "cbbc", ".cc.", ".dd."], CB)
    LV = {"a": "#C498F8", "b": "#9860D8", "c": "#6838A8", "g": "#78A888", "h": "#548870", "k": "#244C48"}
    t["p_lavanda"] = P(["a.a.a.a", "b.b.b.b", "cgbgcgb", "ghgghhg", "hhhkhhk", ".kkkkk."], LV)
    SV = {"a": "#A8B0FC", "b": "#6870D0", "c": "#44449C", "g": "#ACCCA8", "h": "#84AC90", "k": "#3C6460"}
    t["p_salvia"] = P([".a.a.a.", ".b.b.b.", "gcgbgcg", "ghgghhg", "hhhkhhk", ".kkkkk."], SV)
    TM = {"p": "#FFD0E4", "q": "#F490BC", "g": "#88B874", "h": "#60945C", "k": "#2C5038"}
    t["p_tomillo"] = P([".pqp.", "qgqhq", "hqhhk", ".kkk."], TM)
    RM = {"b": "#B4DCFC", "c": "#68A0DC", "g": "#50945C", "h": "#347454", "k": "#163C40"}
    t["p_romero"] = P(["..cgcbg..", ".gchgcgc.", "ghhchhkhg", "khhkhkhhk", ".kkkkkkk."], RM)
    AZ = {"a": "#E4C8FF", "b": "#C498F8", "c": "#A470E0", "d": "#582C90", "r": "#E44448", "y": "#FCD864", "g": "#84D048", "h": "#50AC48"}
    t["p_azafran"] = P(["b.a.b", "cbrbc", "dcycd", ".ddd.", "..h..", ".ghg."], AZ)
    VN = {"a": "#C4EE6C", "b": "#84D048", "c": "#50AC48", "d": "#2E8450", "k": "#1E5C48", "u": "#B080E8", "v": "#6838A8", "t": "#744434"}
    t["p_vina"] = P(["..abba..", ".abbbcb.", "abbccccd", "bccdcvcd", ".kdkuvk.", "..vt.v..", "...t....", "...t....", "..ttt..."], VN)
    HU = {"a": "#C4EE6C", "b": "#84D048", "c": "#50AC48", "d": "#2E8450", "o": "#FC9440", "O": "#E86C28", "r": "#E44448", "R": "#903028", "y": "#FFD0A0"}
    t["p_lechuga"] = P([".aba.", "abacb", "bcbcd", ".ddd."], HU)
    t["p_calabaza"] = P(["..d..", ".oyo.", "oooOO", "OoOOR", ".RRR."], HU)
    t["p_tomate"] = P([".r.c.", "cdcrd", "rcdcc", ".cdr.", ".dcd.", "..d.."], HU)
    GR = {"a": "#C4EE6C", "b": "#84D048", "c": "#50AC48", "d": "#2E8450"}
    t["p_hierba"] = P(["a.b", "bcb", "c.d"], GR)
    FL = {"w": "#FFFAF2", "y": "#FCD864", "p": "#F06080", "v": "#C498F8", "g": "#50AC48"}
    t["p_flor0"] = P([".w.", "wyw", ".g."], FL)
    t["p_flor1"] = P([".p.", "pyp", ".g."], FL)
    t["p_flor2"] = P([".v.", "vyv", ".g."], FL)
    ES = {"a": "#B4C078", "b": "#8DA15D", "c": "#6E8E44", "d": "#4C7338"}
    t["p_esparto"] = P(["a.a.a", ".bab.", "bcbcb", ".dcd."], ES)
    RK = {"a": "#D8D8E0", "b": "#A8A8B4", "c": "#63636F"}
    t["p_piedra"] = P([".ab.", "abbc", ".cc."], RK)
    t["p_piedra2"] = P(["..aab.", ".abbbc", "abbbcc", ".cccc."], RK)
    JU = {"a": "#8DE15D", "b": "#3FA56F", "c": "#754509"}
    t["p_junco"] = P(["c.c", "a.b", "bab", "bbb"], JU)
    return t


def main():
    sprites = {}
    sprites.update(from_sheets())
    sprites.update(trees())
    sprites.update(houses())
    sprites.update(farm())
    sprites.update(vehicles())
    sprites.update(plants())
    # empaquetado en filas
    names = sorted(sprites, key=lambda n: -sprites[n].shape[0])
    W = 512
    x = y = rowh = 0
    pos = {}
    for n in names:
        h, w = sprites[n].shape[:2]
        if x + w + 1 > W:
            x = 0; y += rowh + 1; rowh = 0
        pos[n] = (x, y, w, h)
        x += w + 1; rowh = max(rowh, h)
    H = y + rowh + 1
    atlas = np.zeros((H, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items():
        atlas[y:y + h, x:x + w] = sprites[n]
    os.makedirs(os.path.dirname(OUT_PNG), exist_ok=True)
    Image.fromarray(atlas, "RGBA").save(OUT_PNG, optimize=True)
    json.dump({n: list(map(int, p)) for n, p in sorted(pos.items())}, open(OUT_JSON, "w"), separators=(",", ":"))
    print("atlas", W, H, len(pos))


if __name__ == "__main__":
    main()
