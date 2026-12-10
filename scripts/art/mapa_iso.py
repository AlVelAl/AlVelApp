"""Mapa del territorio AlVelAl con el estilo de la escena de referencia del río
(scripts/art/referencias/rio.png): hierba verde lima con pinceladas, bancales de
tierra oscura, río azul con orillas de arena, caminos de tierra, parcelas en
rombo, árboles redondos, casas con tejados de colores, molinos y puentes.

Es UNA sola imagen a una sola escala (A píxeles por km): la app solo la amplía
o la reduce, así que se ve igual de lejos que de cerca.

Entrada: los datos finos del terreno que escribe mapa.py (carpeta d/ y meta.json:
clase de suelo, cultivo y cota de cada celda de 15 m).
Salida:
  public/art/mapa/mapa.webp            el mapa
  public/art/mapa/zona-*.png           las tres zonas (misma medida)
  src/lib/mapa/proyeccion.json         datos para colocar puntos encima

Uso: python3 mapa_iso.py <carpeta con d/ y meta.json> <public/art/mapa> <proyeccion.json>
"""
import json, math, os, sys, time
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from mapa_vias import ROADS  # noqa: E402

A = 9.0          # píxeles por km (horizontal); en vertical, la mitad (vista isométrica)
STEP = 100.0     # metros de cada bancal
LP = 4           # píxeles de alto de cada bancal
E0 = 400.0       # cota del bancal 0
CLIFF = 26       # alto del corte de la isla
T0 = time.time()

OUT, AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, CULTIVO, DEHESA, PUEBLO, RIBERA, POLIGONO, RIO, CARRETERA, RAMBLA = range(16)
ALMENDRO, OLIVO, VINA, CEREAL, CEREAL_V, BARBECHO, LAVANDA, HUERTA, SALVIA, TOMILLO, ROMERO, AZAFRAN = range(1, 13)
ZONE = {AGUA: 1, ROCA: 1, NIEVE: 1, BOSQUE: 1, MATORRAL: 1, CARCAVA: 1, ARIDO: 1, RIBERA: 1, RIO: 1, RAMBLA: 1,
        CULTIVO: 2, DEHESA: 2, PUEBLO: 3, POLIGONO: 3, CARRETERA: 3}


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


def rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def hsh(*v):
    x = 2166136261
    for k in v:
        x = ((x ^ (int(k) & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    x ^= x >> 13; x = (x * 1274126177) & 0xFFFFFFFF; x ^= x >> 16
    return (x & 0xFFFF) / 65536.0


# ------------------------------------------------------------ paleta (sacada de la referencia)
G_BASE, G_LIGHT, G_MID, G_DARK = rgb("#A8D048"), rgb("#BCDC5C"), rgb("#8CC440"), rgb("#70B038")
F_BASE, F_LIGHT, F_MID, F_DARK = rgb("#7CB840"), rgb("#94C850"), rgb("#64A436"), rgb("#4C8C2C")
M_BASE, M_LIGHT, M_MID, M_DARK = rgb("#B8C860"), rgb("#CCD474"), rgb("#9CB450"), rgb("#C4B070")
R_BASE, R_LIGHT, R_DARK = rgb("#9AA0A8"), rgb("#BCC2C8"), rgb("#6E747E")
SNOW, SNOW2 = rgb("#F2F6FA"), rgb("#D6E2F0")
C_BASE, C_LIGHT, C_DARK = rgb("#DAA86A"), rgb("#E8C088"), rgb("#B07848")
AR_BASE, AR_LIGHT, AR_DARK = rgb("#D8CC92"), rgb("#E4DAA8"), rgb("#B8B070")
W_BASE, W_DEEP, W_LIGHT, W_SPARK = rgb("#3C88C8"), rgb("#2C68B0"), rgb("#70B4E8"), rgb("#D8F0FF")
SAND = rgb("#D8C080")
BANK = rgb("#7A4A30")
FACE = [rgb("#7A4430"), rgb("#6C3A28"), rgb("#8C5238")]
FACE_LIGHT, FACE_STONE, FACE_BOTTOM, FACE_LIP = rgb("#A06446"), rgb("#9898A0"), rgb("#4E2A1C"), rgb("#5E9A30")
ROCKFACE = [rgb("#6E6A70"), rgb("#7E7A80"), rgb("#5E5A62")]
PATH, PATH_L, PATH_D = rgb("#A8703E"), rgb("#C08A58"), rgb("#86542E")
PAVE = rgb("#B4B0A4")
EARTH, EARTH_D = rgb("#B47A4E"), rgb("#94603A")
PLOT_EDGE = rgb("#7A4A2C")


def grass(x, gy, pal):
    """Hierba como la referencia: pinceladas horizontales cortas de varios verdes."""
    base, light, mid, dark = pal
    off = int(hsh(gy, 3) * 5)
    k = (x + off) // 4
    r = hsh(k, gy, 7)
    if r < 0.16:
        return light
    if r < 0.30:
        return mid
    if r < 0.335:
        return dark
    return base


# ------------------------------------------------------------ datos finos
def load_fine(src):
    meta = json.load(open(os.path.join(src, "meta.json")))
    d = meta["detail"]
    TW, TH, DT = d["tw"], d["th"], d["tile"]
    cls = np.zeros((TH, TW), np.uint8)
    crop = np.zeros((TH, TW), np.uint8)
    lev = np.zeros((TH, TW), np.uint8)
    for t in d["tiles"]:
        tx, ty = map(int, t.split("_"))
        a = np.asarray(Image.open(os.path.join(src, "d", f"{t}.png")).convert("RGB"))
        h, w = a.shape[:2]
        cls[ty * DT:ty * DT + h, tx * DT:tx * DT + w] = a[..., 0] & 15
        crop[ty * DT:ty * DT + h, tx * DT:tx * DT + w] = a[..., 0] >> 4
        lev[ty * DT:ty * DT + h, tx * DT:tx * DT + w] = a[..., 2]
    return meta, cls, crop, lev


def block_frac(mask, ry, rx):
    """Fracción de celdas verdaderas en cada bloque (índices de corte ry, rx)."""
    s = np.add.reduceat(np.add.reduceat(mask.astype(np.uint32), ry, axis=0), rx, axis=1)
    cy = np.diff(np.append(ry, mask.shape[0])); cx = np.diff(np.append(rx, mask.shape[1]))
    return s / (cy[:, None] * cx[None, :])


# ------------------------------------------------------------ sprites
class Spr:
    def __init__(self, w, h):
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.px = self.im.load()
        self.w, self.h = w, h

    def put(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[int(x), int(y)] = c + (255,) if len(c) == 3 else c


def tree(r, seed, pal, fruit=None, trunk=3, cone=False):
    """Árbol redondo con luz arriba a la izquierda, como los de la referencia."""
    dark, mid, light, hi = [rgb(c) for c in pal]
    w = 2 * r + 3
    h = 2 * r + trunk + 3
    s = Spr(w, h)
    cx, cy = w / 2, r + 1.5
    for y in range(h):
        for x in range(w):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            if cone:
                rr = r * (0.35 + 0.65 * max(0, (dy + r) / (2 * r)))
                inside = abs(dx) <= rr and -r <= dy <= r
                dist = abs(dx) / max(rr, 0.1)
            else:
                d = math.hypot(dx, dy * 1.05)
                inside = d <= r
                dist = d / r
            if not inside:
                continue
            t = (-dx * 0.6 - dy * 0.8) / r + (hsh(x, y, seed) - 0.5) * 0.5
            if dist > 0.86 and (dy > -r * 0.2 or dx > r * 0.3):
                c = dark
            elif t > 0.75:
                c = hi
            elif t > 0.2:
                c = light
            elif t > -0.4:
                c = mid
            else:
                c = dark
            s.put(x, y, c)
    # bultos: sombra interior de cada «lóbulo» de la copa
    if not cone and r >= 4:
        for k in range(3):
            a = hsh(seed, k) * 6.28
            bx, by = cx + math.cos(a) * r * 0.45, cy + math.sin(a) * r * 0.45 + 1
            for x in range(int(bx - 2), int(bx + 2)):
                if s.px[x, int(by + 1)][3] and hsh(x, k, seed) > 0.4:
                    s.put(x, int(by + 1), dark)
    if fruit:
        for k in range(max(2, r)):
            fx, fy = cx + (hsh(seed, k, 1) - 0.5) * r * 1.3, cy + (hsh(seed, k, 2) - 0.5) * r * 1.2
            if s.px[int(fx), int(fy)][3]:
                s.put(fx, fy, rgb(fruit))
    tx = int(cx) - 1
    for y in range(int(cy + r * 0.7), h - 1):
        s.put(tx, y, rgb("#6A3E24")); s.put(tx + 1, y, rgb("#8A5434"))
    return s.im


def bush(seed):
    s = Spr(7, 5)
    for y in range(5):
        for x in range(7):
            if ((x - 3) / 3.4) ** 2 + ((y - 2.6) / 2.4) ** 2 <= 1:
                s.put(x, y, rgb("#5CA034") if y < 2 and x < 5 else rgb("#387828"))
    s.put(2, 1, rgb("#88C848"))
    return s.im


def rock(seed, w=6, h=4):
    s = Spr(w, h)
    for y in range(h):
        for x in range(w):
            if ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h * 0.6) / (h * 0.6)) ** 2 <= 1:
                s.put(x, y, rgb("#B8BEC6") if y < h / 2 and x < w * 0.6 else rgb("#80868E"))
    return s.im


def iso_house(w, d, H, R, roof, wall_l, wall_r, seed=0, chimney=True, door=True, win=True):
    """Casa isométrica: dos paredes a la vista y tejado a dos aguas (como la referencia)."""
    W = 2 * w + 2 * d + 2
    Ht = w + d + H + R + 3
    im = Image.new("RGBA", (W, Ht), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    bx, by = 2 * d + 1, Ht - 1                    # vértice de abajo (esquina delante)
    L = (bx - 2 * d, by - d); Rr = (bx + 2 * w, by - w)
    up = lambda p, k=H: (p[0], p[1] - k)
    B = (bx, by)
    # paredes
    dr.polygon([B, L, up(L), up(B)], fill=rgb(wall_l))
    dr.polygon([B, Rr, up(Rr), up(B)], fill=rgb(wall_r))
    # cumbrera paralela a la pared derecha
    mL = ((B[0] + L[0]) / 2, (B[1] + L[1]) / 2 - H - R)
    mR = ((Rr[0] + Rr[0] - 2 * d) / 2, (Rr[1] + Rr[1] - d) / 2 - H - R)
    BK = (Rr[0] - 2 * d, Rr[1] - d)
    # hastial (triángulo sobre la pared izquierda)
    dr.polygon([up(B), up(L), mL], fill=rgb(wall_l))
    # faldón de atrás (se ve un poco) y faldón de delante
    rd, rm, rl = [rgb(c) for c in roof]
    dr.polygon([up(L), mL, mR, up(BK)], fill=rd)
    dr.polygon([(B[0] - 1, B[1] - H + 1), mL, mR, (Rr[0] + 1, Rr[1] - H + 1)], fill=rm)
    px = im.load()
    # tejas: líneas paralelas a la cumbrera
    for y in range(Ht):
        for x in range(W):
            if px[x, y][:3] == rm and (y + x // 2) % 3 == 0:
                px[x, y] = rd + (255,)
    dr.line([mL, mR], fill=rl)
    # ventanas y puerta
    def on_right(t, hgt):
        return (B[0] + (Rr[0] - B[0]) * t, B[1] + (Rr[1] - B[1]) * t - hgt)
    if win:
        for t in (0.3, 0.72) if w > 6 else (0.5,):
            x, y = on_right(t, H * 0.6)
            dr.rectangle([x, y - 1, x + 1, y + 1], fill=rgb("#3A2A30"))
        x, y = (B[0] + L[0]) / 2, (B[1] + L[1]) / 2 - H * 0.6
        dr.rectangle([x, y - 1, x + 1, y + 1], fill=rgb("#3A2A30"))
    if door:
        x, y = on_right(0.5 if w <= 6 else 0.5, 0)
        dr.rectangle([x, y - 4, x + 1, y - 1], fill=rgb("#5A3420"))
    if chimney:
        cx, cy = mR[0] - 3, mR[1] + 1
        dr.rectangle([cx, cy - 3, cx + 1, cy], fill=rgb("#8A5434"))
    # contorno oscuro
    a = np.asarray(im).copy()
    sol = a[..., 3] > 0
    ring = np.zeros_like(sol)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        ring |= np.roll(np.roll(sol, dy, 0), dx, 1)
    ring &= ~sol
    a[ring] = (58, 34, 30, 255)
    return Image.fromarray(a)


def windmill():
    im = Image.new("RGBA", (21, 26), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    dr.polygon([(7, 25), (7, 12), (10, 9), (14, 12), (14, 25)], fill=rgb("#E8A838"))
    dr.polygon([(11, 25), (11, 11), (14, 12), (14, 25)], fill=rgb("#C88028"))
    dr.polygon([(6, 12), (10, 6), (15, 12)], fill=rgb("#C86428"))
    dr.rectangle([9, 20, 10, 24], fill=rgb("#5A3420"))
    for a in (0.6, 0.6 + math.pi / 2, 0.6 + math.pi, 0.6 + 3 * math.pi / 2):
        x1, y1 = 10 + math.cos(a) * 9, 10 + math.sin(a) * 9
        dr.line([(10, 10), (x1, y1)], fill=rgb("#3A2A30"))
        x2, y2 = 10 + math.cos(a) * 9 + math.cos(a + 1.57) * 2, 10 + math.sin(a) * 9 + math.sin(a + 1.57) * 2
        dr.line([(10 + math.cos(a + 0.3) * 3, 10 + math.sin(a + 0.3) * 3), (x2, y2)], fill=rgb("#5A4A50"))
    return im


def bridge():
    im = Image.new("RGBA", (14, 8), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    dr.rectangle([0, 2, 13, 5], fill=rgb("#C8C4BC"))
    dr.line([(0, 2), (13, 2)], fill=rgb("#E8E4DC"))
    dr.ellipse([3, 4, 10, 10], fill=(0, 0, 0, 0))
    dr.line([(0, 1), (13, 1)], fill=rgb("#8A8680"))
    return im


# ------------------------------------------------------------ principal
def main(src, out_dir, proj_path):
    meta, cls, crop, lev = load_fine(src)
    d = meta["detail"]
    TU = d["tu"]
    TW, TH = d["tw"], d["th"]
    u0, v1 = d["u0"], d["v1"]
    log("datos", TW, TH)
    # rejilla del suelo: un píxel de x = 1/A km; un píxel de y = 2/A km
    GW = int(math.ceil(TW / TU * A)); GH = int(math.ceil(TH / TU * A / 2))
    rx = np.minimum((np.arange(GW) / A * TU).astype(int), TW - 1)
    ry = np.minimum((np.arange(GH) * 2 / A * TU).astype(int), TH - 1)
    rx = np.unique(rx); ry = np.unique(ry)
    GW, GH = len(rx), len(ry)
    land = block_frac(cls != OUT, ry, rx)
    fr = {k: block_frac(cls == k, ry, rx) for k in range(1, 16)}
    elev = np.add.reduceat(np.add.reduceat(np.where(cls != OUT, lev.astype(np.float32) * 35 + 17, 0).astype(np.float64), ry, 0), rx, 1)
    cnt = np.add.reduceat(np.add.reduceat((cls != OUT).astype(np.float64), ry, 0), rx, 1)
    elev = np.clip(elev / np.maximum(cnt, 1), 300, 2600)
    # cultivo del centro de cada píxel
    cyi = np.minimum(ry + int(TU / A), TH - 1); cxi = np.minimum(rx + int(TU / A / 2), TW - 1)
    gcrop = crop[cyi][:, cxi]
    del lev
    log("rejilla", GW, GH)

    inside = land > 0.45
    keys = [AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, CULTIVO, DEHESA, PUEBLO, RIBERA, POLIGONO, RAMBLA]
    stack = np.stack([fr[k] for k in keys])
    gcls = np.array(keys, np.uint8)[stack.argmax(0)]
    gcls[(fr[CARRETERA] > 0.0) & (gcls == CULTIVO)] = CULTIVO
    gcls[fr[PUEBLO] > 0.2] = PUEBLO
    gcls[~inside] = OUT
    # suaviza la cota y la pasa a bancales
    e = elev.copy()
    for _ in range(3):
        p = np.pad(e, 1, mode="edge")
        e = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + p[1:-1, 1:-1] * 2) / 6
    e = np.where(inside, e, elev)
    L = np.clip(np.floor((e - E0) / STEP), 0, 40).astype(int)
    # quita bancales sueltos de un píxel
    for _ in range(2):
        p = np.pad(L, 1, mode="edge")
        nb = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
        lone = (nb != L).all(0)
        L = np.where(lone, np.median(nb, 0).astype(int), L)
    # ríos y embalses
    water = (fr[RIO] > 0.02) | (fr[AGUA] > 0.5)
    lake = fr[AGUA] > 0.5
    river = (fr[RIO] > 0.02) & ~lake
    # los ríos, de 2-3 píxeles de ancho
    rv = river.copy()
    rv[:, 1:] |= river[:, :-1]
    rv[1:, :] |= river[:-1, :]
    big = fr[RIO] > 0.05            # los ríos grandes, más anchos
    rv[:, :-1] |= big[:, 1:]; rv[:, 2:] |= big[:, :-2]; rv[:-1, :] |= big[1:, :]
    water = (rv | lake) & inside
    # caminos de tierra (las carreteras principales)
    path = np.zeros((GH, GW), bool)
    LAT_O, LNG_O, KX, KY = meta["latO"], meta["lngO"], meta["kx"], meta["ky"]

    def ground_xy(lat, lng):
        u = (lng - LNG_O) * KX; v = (lat - LAT_O) * KY
        return (u - u0) * A, (v1 - v) * A / 2

    for line in ROADS:
        for (la1, ln1), (la2, ln2) in zip(line[:-1], line[1:]):
            x1, y1 = ground_xy(la1, ln1); x2, y2 = ground_xy(la2, ln2)
            n = int(max(abs(x2 - x1), abs(y2 - y1)) * 2) + 1
            for k in range(n + 1):
                t = k / n
                x = x1 + (x2 - x1) * t + (hsh(int(x1), k // 6, 5) - 0.5) * 0.8
                y = y1 + (y2 - y1) * t
                xi, yi = int(x), int(y)
                for dx in (0, 1):
                    if 0 <= yi < GH and 0 <= xi + dx < GW:
                        path[yi, xi + dx] = True
    path &= inside
    bridges = np.argwhere(path & water)
    path &= ~water
    log("ríos", int(water.sum()), "caminos", int(path.sum()), "puentes", len(bridges))

    # ---------------- lienzo ----------------
    Lmax = int(L[inside].max())
    MX = 24
    RT = Lmax * LP + 40          # sitio arriba para el relieve y los árboles
    W = GW + 2 * MX
    H = GH + RT + CLIFF + 16
    img = np.zeros((H, W, 4), np.uint8)
    depth = np.full((H, W), -1, np.int32)      # fila del suelo dibujada (mayor = más cerca)
    zone = np.zeros((H, W), np.uint8)

    # ---------------- parcelas ----------------
    P = 8  # rombos de 16×8 px

    def plot_at(x, gy):
        m = (x / 2 + gy) / P; n = (x / 2 - gy) / P
        mi, ni = math.floor(m), math.floor(n)
        fm, fn = m - mi, n - ni
        return mi, ni, fm, fn

    CROPCOL = {
        CEREAL: ("#E8C048", "#C89830"), CEREAL_V: ("#7CBC3C", "#5CA030"), BARBECHO: ("#B47A4E", "#94603A"),
        LAVANDA: ("#B47A4E", "#9858C8"), SALVIA: ("#B47A4E", "#7078D0"), TOMILLO: ("#B47A4E", "#F090B8"),
        ROMERO: ("#B47A4E", "#3C7C5C"), AZAFRAN: ("#B47A4E", "#A060D8"), VINA: ("#B47A4E", "#4C9430"),
        HUERTA: ("#B47A4E", "#5CA834"), ALMENDRO: ("#A8D048", "#A8D048"), OLIVO: ("#B47A4E", "#B47A4E"),
    }
    plot_crop = {}

    def plot_info(mi, ni):
        k = (mi, ni)
        if k in plot_crop:
            return plot_crop[k]
        # centro de la parcela en el suelo
        cx = (mi + 0.5 + ni + 0.5) * P
        cy = (mi + 0.5 - (ni + 0.5)) * P / 2
        xi, yi = int(cx), int(cy)
        info = None
        if 0 <= yi < GH and 0 <= xi < GW and gcls[yi, xi] == CULTIVO and hsh(mi, ni, 3) < 0.9:
            ok = True
            for ddx, ddy in ((-P, 0), (P, 0), (0, -P / 2), (0, P / 2)):
                xx, yy = int(cx + ddx * 0.9), int(cy + ddy * 0.9)
                if not (0 <= yy < GH and 0 <= xx < GW) or gcls[yy, xx] not in (CULTIVO, DEHESA) or water[yy, xx] or path[yy, xx] or L[yy, xx] != L[yi, xi]:
                    ok = False
            if ok:
                c = int(gcrop[yi, xi]) or CEREAL
                info = (c, hsh(mi, ni, 9) < 0.18)
        plot_crop[k] = info
        return info

    def top_color(x, gy, c):
        if water[gy, x]:
            if lake[gy, x]:
                r = hsh(x // 3, gy, 2)
                return W_LIGHT if r < 0.08 else W_SPARK if r > 0.995 else W_BASE
            r = hsh(x // 2, gy, 4)
            return W_LIGHT if r < 0.22 else W_DEEP if r > 0.85 else W_BASE
        # orillas
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            xx, yy = x + dx, gy + dy
            if 0 <= xx < GW and 0 <= yy < GH and water[yy, xx]:
                return SAND
        if path[gy, x]:
            r = hsh(x, gy, 6)
            return PATH_L if r < 0.18 else PATH_D if r > 0.85 else PATH
        if c in (CULTIVO,):
            mi, ni, fm, fn = plot_at(x, gy)
            info = plot_info(mi, ni)
            if info:
                crop_, fence = info
                edge = fm < 1 / P or fn < 1 / P
                if edge:
                    return PLOT_EDGE if not fence or (x + gy) % 3 else rgb("#4E2A1C")
                base, dot = CROPCOL.get(crop_, ("#E8C048", "#C89830"))
                if crop_ == ALMENDRO:
                    return grass(x, gy, (G_BASE, G_LIGHT, G_MID, G_DARK))
                row = int((x / 2 + gy)) % 2 == 0
                if crop_ in (CEREAL, CEREAL_V, BARBECHO):
                    return rgb(dot) if row else rgb(base)
                if crop_ == OLIVO:
                    return EARTH_D if row and x % 3 == 0 else EARTH
                if crop_ == HUERTA:
                    return [rgb("#5CA834"), rgb("#E04838"), rgb("#F09838")][int(hsh(x // 2, gy, 1) * 3)] if row and x % 2 == 0 else rgb(base)
                return rgb(dot) if row and x % 2 == 0 else rgb(base)
            return grass(x, gy, (G_BASE, G_LIGHT, G_MID, G_DARK))
        if c in (DEHESA, PUEBLO, RIBERA):
            return grass(x, gy, (G_BASE, G_LIGHT, G_MID, G_DARK))
        if c == BOSQUE:
            return grass(x, gy, (F_BASE, F_LIGHT, F_MID, F_DARK))
        if c == MATORRAL:
            return grass(x, gy, (M_BASE, M_LIGHT, M_MID, M_DARK))
        if c == ROCA:
            r = hsh(x // 2, gy, 8)
            return R_LIGHT if r < 0.2 else R_DARK if r > 0.88 else R_BASE
        if c == NIEVE:
            return SNOW2 if hsh(x // 3, gy, 9) < 0.2 else SNOW
        if c == CARCAVA:
            g = int(x * 0.5 + math.sin(gy * 0.4) * 2) % 5
            return C_DARK if g == 0 else C_LIGHT if g == 3 else C_BASE
        if c == ARIDO:
            r = hsh(x // 3, gy, 10)
            return AR_LIGHT if r < 0.2 else AR_DARK if r > 0.92 else AR_BASE
        if c == POLIGONO:
            return PAVE
        if c == RAMBLA:
            return SAND if hsh(x, gy, 11) < 0.8 else R_LIGHT
        if c == AGUA:
            return W_BASE
        return G_BASE

    # ---------------- suelo: columnas de delante (sur) hacia atrás ----------------
    log("suelo")
    for x in range(GW):
        X = x + MX
        ycur = H
        first = True
        for gy in range(GH - 1, -1, -1):
            c = gcls[gy, x]
            if c == OUT:
                continue
            lv = L[gy, x]
            ys = gy + RT - lv * LP
            if first:
                # corte de la isla: hasta una base común, para que el borde sea limpio
                depth_ = CLIFF + lv * LP // 2
                for k in range(1, depth_):
                    y = ys + k
                    if y >= H:
                        break
                    band = (k + (lv * LP)) // 4 % 3
                    col = FACE_BOTTOM if k >= depth_ - 2 else (FACE[band] if hsh(X, y, 12) > 0.12 else FACE_STONE)
                    if k == 1:
                        col = FACE_LIP
                    img[y, X, :3] = col; img[y, X, 3] = 255; depth[y, X] = gy
                ycur = ys + 1
                first = False
            if ys >= ycur:
                continue
            col = top_color(x, gy, c)
            img[ys, X, :3] = col; img[ys, X, 3] = 255; depth[ys, X] = gy
            zone[ys, X] = ZONE.get(int(c), 0)
            # cara del bancal (lo que queda entre esta fila y la de delante)
            rocky = c in (ROCA, NIEVE)
            wet = water[gy, x]
            for y in range(ys + 1, ycur):
                k = y - ys
                if wet:
                    colf = W_LIGHT if hsh(X, y, 13) < 0.4 else W_BASE
                elif k == 1:
                    colf = R_LIGHT if rocky else FACE_LIP
                elif y == ycur - 1 and k > 2:
                    colf = FACE_BOTTOM
                else:
                    r = hsh(X, y, 14)
                    pal = ROCKFACE if rocky else FACE
                    colf = FACE_STONE if r < 0.07 else FACE_LIGHT if (r > 0.9 and not rocky) else pal[(y // 2 + X // 3) % 3]
                img[y, X, :3] = colf; img[y, X, 3] = 255; depth[y, X] = gy
                zone[y, X] = ZONE.get(int(c), 0)
            ycur = ys
    log("suelo listo")

    # ---------------- objetos ----------------
    S = {}
    S["arbol"] = [tree(r, i, ("#387828", "#50A030", "#78C048", "#A0D860"), fruit="#D84838" if i % 2 else None) for i, r in enumerate((5, 6, 5, 4, 6))]
    S["pino"] = [tree(r, 10 + i, ("#1E5030", "#2E6A38", "#448A44", "#64A850"), cone=bool(i % 2), trunk=2) for i, r in enumerate((5, 4, 5, 4))]
    S["encina"] = [tree(r, 20 + i, ("#2C6430", "#3C7C34", "#5C9C3C", "#80B850"), trunk=3) for i, r in enumerate((5, 6, 4))]
    S["almendro"] = [tree(3, 30 + i, ("#C05888", "#E888B0", "#F8B8D0", "#FFE4F0"), trunk=2) for i in range(2)] + \
                    [tree(3, 32, ("#387828", "#50A030", "#78C048", "#A0D860"), trunk=2)]
    S["olivo"] = [tree(3, 40 + i, ("#4C6A50", "#6E8C6C", "#92AE8C", "#B8CCB0"), trunk=2) for i in range(2)]
    S["chopo"] = [tree(3, 50 + i, ("#3C7C2C", "#58A038", "#80C048", "#A8DC60"), cone=True, trunk=2) for i in range(2)]
    S["mata"] = [bush(i) for i in range(2)]
    S["roca"] = [rock(i) for i in range(2)] + [rock(3, 8, 5)]
    ROOFS = {
        "azul": (("#24408C", "#3C64B8", "#6890D8"), "#4C70B0", "#2E4E8C"),
        "naranja": (("#A85418", "#D88030", "#F0A858"), "#C08040", "#946030"),
        "marron": (("#6E3820", "#985030", "#C07048"), "#D8B890", "#B08C68"),
        "rojo": (("#801818", "#B82828", "#E05040"), "#E8D0B0", "#C0A080"),
        "beige": (("#8A4A30", "#B86848", "#D89070"), "#E8D4B4", "#C4A88A"),
    }
    S["casa"] = []
    for i, (nm, (rf, wl, wr)) in enumerate(ROOFS.items()):
        S["casa"].append(iso_house(6 + (i % 2), 4 + (i % 3 == 0), 6, 4, rf, wl, wr, seed=i))
        S["casa"].append(iso_house(5, 4, 5, 3, rf, wl, wr, seed=i + 9, chimney=False))
    S["granero"] = [iso_house(11, 6, 8, 3, ("#801818", "#B82828", "#E05040"), "#C83828", "#A02820", chimney=False),
                    iso_house(10, 6, 7, 4, ("#6E3820", "#985030", "#C07048"), "#E8D4B4", "#C4A88A")]
    S["nave"] = [iso_house(10, 7, 6, 2, ("#5E6B78", "#8394A4", "#A9B8C6"), "#C8D0D8", "#9AA4B0", chimney=False, win=False)]
    S["molino"] = [windmill()]
    S["puente"] = [bridge()]
    # iglesia: nave y torre
    ig = Image.new("RGBA", (30, 34), (0, 0, 0, 0))
    nave_ = iso_house(8, 5, 7, 4, ("#801818", "#B82828", "#E05040"), "#F4ECDC", "#D8CCB8", chimney=False)
    torre = iso_house(3, 3, 17, 5, ("#801818", "#B82828", "#E05040"), "#F4ECDC", "#D8CCB8", chimney=False, door=False)
    ig.alpha_composite(nave_, (30 - nave_.width, 34 - nave_.height))
    ig.alpha_composite(torre, (0, 34 - torre.height - 2))
    S["iglesia"] = [ig]

    objs = []   # (gy, x, nombre, variante)

    def add(x, gy, name, var=None):
        xi, yi = int(x), int(gy)
        if 0 <= yi < GH and 0 <= xi < GW and gcls[yi, xi] != OUT:
            v = var if var is not None else int(hsh(xi, yi, 77) * len(S[name]))
            objs.append((gy, x, name, v % len(S[name])))

    def free(x, gy):
        xi, yi = int(x), int(gy)
        return 0 <= yi < GH and 0 <= xi < GW and not water[yi, xi] and not path[yi, xi] and gcls[yi, xi] != OUT

    # pueblos: casas alrededor del centro, iglesia en los grandes
    MUNIS = json.load(open(os.path.join(HERE, "..", "..", "src", "lib", "mapa", "municipios.json")))
    town_px = []
    for m in MUNIS:
        x, gy = ground_xy(m["lat"], m["lng"])
        n = {1: 4, 2: 8, 3: 14}[m.get("size", 1)]
        town_px.append((x, gy, m.get("size", 1)))
        if m.get("size", 1) >= 2:
            add(x, gy + 0.5, "iglesia", 0)
        placed = 0
        for k in range(80):
            if placed >= n:
                break
            a = hsh(int(x), k, 1) * 6.283
            rr = 5 + math.sqrt(hsh(int(gy), k, 2)) * (7 + 3 * m.get("size", 1))
            hx, hy = x + math.cos(a) * rr * 1.4, gy + math.sin(a) * rr * 0.7
            if not free(hx, hy):
                continue
            if any(abs(hx - o[1]) < 9 and abs(hy - o[0]) < 5 for o in objs[-placed - 1:]):
                continue
            add(hx, hy, "casa")
            placed += 1
    # vegetación y cosas del campo en una rejilla con algo de azar
    for gy in range(0, GH, 2):
        for x in range(0, GW, 3):
            r = hsh(x, gy, 21)
            jx = x + hsh(x, gy, 22) * 3; jy = gy + hsh(x, gy, 23) * 2
            xi, yi = int(jx), int(jy)
            if not (0 <= yi < GH and 0 <= xi < GW) or not free(jx, jy):
                continue
            c = gcls[yi, xi]
            if any(abs(jx - t[0]) < 6 + 4 * t[2] and abs(jy - t[1]) < 4 + 2 * t[2] for t in town_px):
                continue
            if c == BOSQUE:
                if r < 0.55:
                    high = L[yi, xi] * STEP + E0 > 1500
                    add(jx, jy, "pino" if high or hsh(xi >> 3, yi >> 3, 24) < 0.5 else "encina")
            elif c == DEHESA:
                if r < 0.08:
                    add(jx, jy, "encina")
                elif r < 0.10:
                    add(jx, jy, "mata")
            elif c == MATORRAL:
                if r < 0.14:
                    add(jx, jy, "mata")
                elif r < 0.17:
                    add(jx, jy, "roca")
                elif r < 0.2:
                    add(jx, jy, "pino")
            elif c == ROCA:
                if r < 0.12:
                    add(jx, jy, "roca")
            elif c == RIBERA:
                if r < 0.3:
                    add(jx, jy, "chopo" if r < 0.15 else "arbol")
            elif c == CARCAVA:
                if r < 0.03:
                    add(jx, jy, "mata")
            elif c == ARIDO:
                if r < 0.04:
                    add(jx, jy, "mata")
            elif c == POLIGONO:
                if r < 0.06:
                    add(jx, jy, "nave")
    # árboles de las parcelas de almendros y olivos (dos por parcela, en fila)
    for (mi, ni), info in list(plot_crop.items()):
        if not info or info[0] not in (ALMENDRO, OLIVO):
            continue
        for t in (0.33, 0.67):
            for s_ in (0.33, 0.67):
                x = (mi + t + ni + s_) * P; gy = (mi + t - (ni + s_)) * P / 2
                add(x, gy, "almendro" if info[0] == ALMENDRO else "olivo")
    # cortijos y molinos sueltos por el campo
    for gy in range(0, GH, 14):
        for x in range(0, GW, 22):
            jx = x + hsh(x, gy, 31) * 20; jy = gy + hsh(x, gy, 32) * 12
            xi, yi = int(jx), int(jy)
            if not (0 <= yi < GH and 0 <= xi < GW) or not free(jx, jy):
                continue
            c = gcls[yi, xi]
            r = hsh(x, gy, 33)
            if c in (CULTIVO, DEHESA) and r < 0.06:
                add(jx, jy, "granero" if r < 0.02 else "casa")
                for k in range(3):
                    add(jx + 6 + k * 3, jy + 2 + k, "arbol")
            elif c == CULTIVO and r > 0.985 and gcrop[yi, xi] in (CEREAL, CEREAL_V, BARBECHO):
                add(jx, jy, "molino")
    for yi, xi in bridges[::3]:
        add(xi + 0.5, yi + 0.5, "puente", 0)
    log("objetos", len(objs))

    objs.sort(key=lambda o: o[0])
    for gy, x, name, var in objs:
        sp = np.asarray(S[name][var])
        h, w = sp.shape[:2]
        xi, yi = int(x), int(gy)
        lv = L[yi, xi]
        bx = int(round(x)) + MX - w // 2
        byy = int(round(gy)) + RT - lv * LP + 1 - h
        if name == "puente":
            byy += 3
        for j in range(h):
            Y = byy + j
            if Y < 0 or Y >= H:
                continue
            for i in range(w):
                a = sp[j, i, 3]
                if not a:
                    continue
                Xp = bx + i
                if Xp < 0 or Xp >= W:
                    continue
                if depth[Y, Xp] > yi + 1:
                    continue   # lo tapa un bancal de delante
                img[Y, Xp, :3] = sp[j, i, :3]; img[Y, Xp, 3] = 255
                depth[Y, Xp] = yi
        # sombra suave bajo árboles y casas
        if name in ("arbol", "encina", "pino", "casa", "granero", "iglesia", "molino", "nave"):
            sy = int(round(gy)) + RT - lv * LP + 1
            for i in range(-w // 2 + 1, w // 2):
                Xp = int(round(x)) + MX + i
                if 0 <= sy < H and 0 <= Xp < W and depth[sy, Xp] == yi and img[sy, Xp, 3]:
                    img[sy, Xp, :3] = (img[sy, Xp, :3] * 0.72).astype(np.uint8)
    log("objetos dibujados")

    # ---------------- salida ----------------
    os.makedirs(out_dir, exist_ok=True)
    Image.fromarray(img, "RGBA").save(os.path.join(out_dir, "mapa.webp"), "WEBP", lossless=True, method=6)
    ZC = {1: (46, 125, 50), 2: (217, 164, 65), 3: (154, 65, 36)}
    for zid, name in ((1, "natural"), (2, "agricola"), (3, "economica")):
        zm = np.zeros((H, W, 4), np.uint8)
        zm[zone == zid] = (*ZC[zid], 255)
        Image.fromarray(zm, "RGBA").save(os.path.join(out_dir, f"zona-{name}.png"), optimize=True)
    # rejilla de bancales para colocar puntos (cada 3 píxeles de suelo): '0' fuera, si no chr(49 + bancal)
    k = 3
    sub_in = inside[::k, ::k]; sub_l = L[::k, ::k]
    grid = "".join(chr(49 + int(l)) if i else "0" for i, l in zip(sub_in.ravel(), sub_l.ravel()))
    proj = {
        "latO": LAT_O, "lngO": LNG_O, "kx": KX, "ky": KY, "a": A, "u0": u0, "v1": v1, "mx": MX, "rt": RT, "lp": LP,
        "width": W, "height": H,
        "grid": {"k": k, "cols": int(sub_in.shape[1]), "rows": int(sub_in.shape[0]), "d": grid},
    }
    json.dump(proj, open(proj_path, "w"), separators=(",", ":"))
    log("ok", W, H)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
