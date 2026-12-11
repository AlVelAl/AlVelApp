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
from mapa_rios import RIVERS, EMBALSES, RESERVOIR_POLYS  # noqa: E402
import mapa_monumentos
import mapa_arboles  # noqa: E402

A = 132.0        # píxeles por km (horizontal); en vertical, la mitad (vista isométrica)
UP = 2           # el terreno se calcula a A/UP (la resolución de los datos) y se amplía UP veces
STEP = 50.0      # metros de cada bancal
LP = int(round(12 * A / 66))   # píxeles de alto de cada bancal (crece con el mapa)
E0 = 400.0       # cota del bancal 0
CLIFF = int(round(96 * A / 66))   # alto del corte de la isla
T0 = time.time()
ZS = 2.0         # cuánto ha crecido el mapa respecto al de 27 px/km (separaciones)
F = A / 54.0     # lo que ha crecido respecto al mapa de 54 px/km
SS = 1.6 * F         # cuánto han crecido los dibujos (árboles, casas…)
TILE = 512       # trozos a tamaño real que carga la app
OV = 4           # la vista de lejos (mapa.webp) es 4 veces más pequeña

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
# secano del Altiplano: pasto seco y rastrojo, con las mismas pinceladas
S_BASE, S_LIGHT, S_MID, S_DARK = rgb("#C8C460"), rgb("#D8D07A"), rgb("#B0B050"), rgb("#94A044")
GR_BASE, GR_LIGHT, GR_DARK = rgb("#E2D4AC"), rgb("#F0E6C8"), rgb("#B4A68A")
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
# fuera del territorio: tierra en blanco con su relieve y el mar en azul, sin más detalle
B_TOP = [rgb("#F6F4EE"), rgb("#F1EFE8"), rgb("#ECE9E1")]
B_FACE = [rgb("#D8D4CB"), rgb("#CFCBC1"), rgb("#DDD9D0")]
B_LIP, B_BOTTOM = rgb("#FFFFFF"), rgb("#B9B4AA")
MAR, MAR_L = rgb("#8DB8DC"), rgb("#A8CBE8")
DEM_DIR = os.environ.get("MAPA_DEM", "/home/user/work/dem")
PATH, PATH_L, PATH_D = rgb("#A8703E"), rgb("#C08A58"), rgb("#86542E")
PAVE = rgb("#B4B0A4")
ST_BASE, ST_LIGHT, ST_DOT, ST_EDGE = rgb("#D8CBA4"), rgb("#E4D8B8"), rgb("#C2B28C"), rgb("#C4B488")
EARTH, EARTH_D = rgb("#B47A4E"), rgb("#94603A")
PLOT_EDGE = rgb("#7A4A2C")


def grass(x, gy, pal):
    """Hierba como la referencia: pinceladas horizontales cortas de varios verdes."""
    base, light, mid, dark = pal
    off = int(hsh(gy, 3) * 5)
    k = (x + off) // 4
    r = hsh(k, gy, 7)
    f = hsh(x, gy, 71)
    if f > 0.9975 and pal[0] == G_BASE:
        return rgb("#FFF6D8") if f > 0.9988 else rgb("#F4D040")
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
    return (s / (cy[:, None] * cx[None, :])).astype(np.float32)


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
    r = max(2, int(round(r * SS))); trunk = max(1, int(round(trunk * SS)))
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
    w, h = 11, 8
    s = Spr(w, h)
    for y in range(h):
        for x in range(w):
            d = ((x - 5) / 5.4) ** 2 + ((y - 4.2) / 3.8) ** 2
            if d <= 1:
                t = (-(x - 5) * 0.6 - (y - 4) * 0.8) / 4 + (hsh(x, y, seed) - 0.5) * 0.6
                c = rgb("#9CD45C") if t > 0.8 else rgb("#6CB43C") if t > 0.1 else rgb("#48902E") if t > -0.6 else rgb("#2E6A2A")
                if d > 0.8 and (x > 4 or y > 4):
                    c = rgb("#2E6A2A")
                s.put(x, y, c)
    return s.im


def rock(seed, w=6, h=4):
    w, h = int(w * SS), int(h * SS)
    s = Spr(w, h)
    for y in range(h):
        for x in range(w):
            if ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h * 0.6) / (h * 0.6)) ** 2 <= 1:
                c = rgb("#C8CED6") if y < h * 0.35 and x < w * 0.5 else rgb("#A0A6AE") if y < h / 2 and x < w * 0.7 else rgb("#80868E")
                if hsh(x, y, seed) < 0.08:
                    c = rgb("#6A707A")
                s.put(x, y, c)
    a = np.asarray(s.im).copy(); sol = a[..., 3] > 0
    p_ = np.pad(sol, 1); ring = (p_[:-2, 1:-1] | p_[2:, 1:-1] | p_[1:-1, :-2] | p_[1:-1, 2:]) & ~sol
    a[ring] = (58, 50, 52, 255)
    return Image.fromarray(a)


from mapa_casas import iso_house as _iso_house  # noqa: E402  (casas dibujadas píxel a píxel)


def iso_house(*a, **k):
    return _iso_house(*a, scale=SS, **k)


def windmill():
    """Molino de viento encalado con caperuza de madera y aspas de lona."""
    im = Image.new("RGBA", (34, 42), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    cx, cy = 17, 16
    dr.polygon([(11, 41), (12, 19), (17, 16), (22, 19), (23, 41)], fill=rgb("#FBF6EC"))
    dr.polygon([(17, 41), (17, 16), (22, 19), (23, 41)], fill=rgb("#DAD2C6"))
    dr.polygon([(10, 20), (17, 10), (24, 20)], fill=rgb("#9C5A30"))
    dr.polygon([(17, 10), (24, 20), (17, 20)], fill=rgb("#7A4424"))
    dr.rectangle([14, 33, 16, 40], fill=rgb("#6A4028"))
    dr.rectangle([19, 25, 20, 27], fill=rgb("#3A2A30"))
    dr.line([(11, 40), (23, 40)], fill=rgb("#B8A890"))
    for k in range(4):
        a = 0.5 + k * math.pi / 2
        ex, ey = cx + math.cos(a) * 15, cy + math.sin(a) * 15
        dr.line([(cx, cy), (ex, ey)], fill=rgb("#5A3A28"))
        px_, py_ = math.cos(a + 1.57) * 3, math.sin(a + 1.57) * 3
        dr.polygon([(cx + math.cos(a) * 4, cy + math.sin(a) * 4), (ex, ey), (ex + px_, ey + py_), (cx + math.cos(a) * 4 + px_, cy + math.sin(a) * 4 + py_)],
                   fill=rgb("#F2EAD8"))
        dr.line([(cx + math.cos(a) * 4 + px_, cy + math.sin(a) * 4 + py_), (ex + px_, ey + py_)], fill=rgb("#C8BCA4"))
    dr.rectangle([cx - 1, cy - 1, cx + 1, cy + 1], fill=rgb("#3A2A30"))
    return im


def bridge():
    """Puente de piedra de un ojo."""
    im = Image.new("RGBA", (24, 13), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    dr.rectangle([0, 3, 23, 9], fill=rgb("#C8C0B0"))
    for y in range(4, 10, 2):
        for x in range((y // 2) % 2 * 2, 24, 4):
            dr.point((x, y), fill=rgb("#A8A090"))
    dr.line([(0, 2), (23, 2)], fill=rgb("#E8E2D6"))
    dr.line([(0, 1), (23, 1)], fill=rgb("#9A9284"))
    dr.ellipse([6, 7, 17, 18], fill=(0, 0, 0, 0))
    dr.arc([5, 6, 18, 19], 180, 360, fill=rgb("#8A8274"))
    return im


# ------------------------------------------------------------ principal
def main(src, out_dir, proj_path):
    global A, F
    A_FULL, F_FULL = A, F
    A, F = A_FULL / UP, F_FULL / UP          # primera fase: terreno a la resolución de los datos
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
    fr = {k: block_frac(cls == k, ry, rx) for k in (AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, CULTIVO, DEHESA, PUEBLO, RIBERA, POLIGONO, RAMBLA, RIO, CARRETERA)}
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
    best = fr[keys[0]].copy(); gcls = np.full(best.shape, keys[0], np.uint8)
    for k_ in keys[1:]:
        m_ = fr[k_] > best
        best[m_] = fr[k_][m_]; gcls[m_] = k_
    del best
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
    LAT_O, LNG_O, KX, KY = meta["latO"], meta["lngO"], meta["kx"], meta["ky"]
    # fuera del territorio: la cota sale del modelo de elevación (teselas de terreno z10)
    outer = np.zeros((GH, GW), bool); sea = np.zeros((GH, GW), bool)
    try:
        dem = np.load(os.path.join(DEM_DIR, "dem.npy")).astype(np.float32)
        z_, tx0, ty0 = [int(v) for v in np.load(os.path.join(DEM_DIR, "meta.npy"), allow_pickle=True)]
        gxs = np.arange(GW) + 0.5; gys = np.arange(GH) + 0.5
        lng_ = LNG_O + (gxs / A + u0) / KX
        lat_ = LAT_O + (v1 - gys * 2 / A) / KY
        n_ = 2 ** z_ * 256
        px_ = (lng_ + 180) / 360 * n_ - tx0 * 256
        la_ = np.radians(lat_)
        py_ = (1 - np.log(np.tan(la_) + 1 / np.cos(la_)) / math.pi) / 2 * n_ - ty0 * 256
        px_ = np.clip(px_, 0, dem.shape[1] - 1.001); py_ = np.clip(py_, 0, dem.shape[0] - 1.001)
        x0_ = px_.astype(int); y0_ = py_.astype(int); fx_ = (px_ - x0_)[None, :]; fy_ = (py_ - y0_)[:, None]
        d00 = dem[y0_][:, x0_]; d01 = dem[y0_][:, x0_ + 1]; d10 = dem[y0_ + 1][:, x0_]; d11 = dem[y0_ + 1][:, x0_ + 1]
        eo = (d00 * (1 - fx_) + d01 * fx_) * (1 - fy_) + (d10 * (1 - fx_) + d11 * fx_) * fy_
        del d00, d01, d10, d11
        sea = (eo <= 0.5) & ~inside
        Lo = np.clip(np.floor((eo - E0) / STEP), 0, 40).astype(int)
        for _ in range(2):
            p = np.pad(Lo, 1, mode="edge")
            nb = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
            lone = (nb != Lo).all(0)
            Lo = np.where(lone, np.median(nb, 0).astype(int), Lo)
        Lo[sea] = 0
        outer = ~inside
        L = np.where(inside, L, Lo)
        del eo, Lo
    except FileNotFoundError:
        log("sin modelo de elevación: el territorio queda como una isla")

    def ground_xy(lat, lng):
        u = (lng - LNG_O) * KX; v = (lat - LAT_O) * KY
        return (u - u0) * A, (v1 - v) * A / 2

    def dil(m, n, iso=True):
        m = m.copy()
        for i in range(n):
            q = m.copy()
            q[:, 1:] |= m[:, :-1]; q[:, :-1] |= m[:, 1:]
            if not iso or i % 2 == 0:      # en vertical, la mitad (vista isométrica)
                q[1:, :] |= m[:-1, :]; q[:-1, :] |= m[1:, :]
            m = q
        return m

    def raster(lines, wiggle=0.0):
        r = np.zeros((GH, GW), bool)
        for line in lines:
            for (la1, ln1), (la2, ln2) in zip(line[:-1], line[1:]):
                x1, y1 = ground_xy(la1, ln1); x2, y2 = ground_xy(la2, ln2)
                n = int(max(abs(x2 - x1), abs(y2 - y1)) * 2) + 1
                for k in range(n + 1):
                    t = k / n
                    x = x1 + (x2 - x1) * t + (hsh(int(x1), k // 6, 5) - 0.5) * wiggle
                    y = y1 + (y2 - y1) * t
                    xi, yi = int(x), int(y)
                    if 0 <= yi < GH and 0 <= xi < GW:
                        r[yi, xi] = True
        return r

    # embalses: solo los reales
    yy_, xx_ = np.mgrid[0:GH, 0:GW]
    lake = fr[AGUA] > 0.5
    keep = np.zeros_like(lake)
    channel = fr[RIO] > 0.02
    for la, ln, rk in EMBALSES:
        ex, ey = ground_xy(la, ln)
        disk = ((xx_ - ex) / (A * (rk + 1.5))) ** 2 + ((yy_ - ey) / (A / 2 * (rk + 1.5))) ** 2 <= 1
        if (lake & disk).any():
            keep |= disk
        else:   # el embalse no está en los datos: se llena el valle alrededor del cauce
            core = ((xx_ - ex) / (A * rk)) ** 2 + ((yy_ - ey) / (A / 2 * rk)) ** 2 <= 1
            lake |= dil(channel & core, 4) & core
            keep |= core
    lake &= keep
    # embalses con su forma de OpenStreetMap
    pim = Image.new("L", (GW, GH), 0); pdr = ImageDraw.Draw(pim)
    for poly in RESERVOIR_POLYS.values():
        pdr.polygon([ground_xy(la, ln) for la, ln in poly], fill=255)
    lake |= np.asarray(pim) > 0
    gcls[(gcls == AGUA) & ~lake] = ARIDO       # manchas azules que no son embalses
    del yy_, xx_
    # ríos con agua: solo los de verdad (trazado de OpenStreetMap)
    named = raster(RIVERS, wiggle=0.0)
    river = named & ~lake
    dry = (fr[RIO] > 0.06) & ~dil(named, int(A * 0.6)) & ~lake    # los cauces grandes que no son ríos: ramblas secas
    # los ríos, de 2-3 píxeles de ancho
    rv = river.copy()
    rv[:, 1:] |= river[:, :-1]
    rv[1:, :] |= river[:-1, :]
    rv = dil(rv, 1, iso=False)
    water = (rv | lake) & inside
    # ramblas: cauces secos de grava, más anchos que los ríos
    rb = dry | (fr[RAMBLA] > 0.08)
    rb2 = rb.copy(); rb2[:, 1:] |= rb[:, :-1]; rb2[:, :-1] |= rb[:, 1:]; rb2[1:, :] |= rb[:-1, :]
    rambla = rb2 & inside & ~water
    # vega: tierras verdes y huertas junto a los ríos
    vega = water & ~lake
    for _ in range(int(14 * F)):
        v_ = vega.copy(); v_[:, 1:] |= vega[:, :-1]; v_[:, :-1] |= vega[:, 1:]; v_[1:, :] |= vega[:-1, :]; v_[:-1, :] |= vega[1:, :]
        vega = v_
    vega &= inside & ~water
    # caminos de tierra (las carreteras principales)
    path = np.zeros((GH, GW), bool)
    for line in ROADS:
        for (la1, ln1), (la2, ln2) in zip(line[:-1], line[1:]):
            x1, y1 = ground_xy(la1, ln1); x2, y2 = ground_xy(la2, ln2)
            n = int(max(abs(x2 - x1), abs(y2 - y1)) * 2) + 1
            for k in range(n + 1):
                t = k / n
                x = x1 + (x2 - x1) * t + math.sin(k / 9 + x1) * 1.5
                y = y1 + (y2 - y1) * t
                xi, yi = int(x), int(y)
                for dx in (-1, 0, 1):
                    if 0 <= yi < GH and 0 <= xi + dx < GW:
                        path[yi, xi + dx] = True
    path &= inside
    bridges = np.argwhere(path & water)
    path &= ~water
    # el agua va por el fondo del valle: nada de ríos colgados en el borde de un bancal
    m_ = L.copy()
    for k in range(1, 5):
        m_[:, k:] = np.minimum(m_[:, k:], L[:, :-k]); m_[:, :-k] = np.minimum(m_[:, :-k], L[:, k:])
    m2 = m_.copy()
    for k in range(1, 5):
        m2[k:, :] = np.minimum(m2[k:, :], m_[:-k, :]); m2[:-k, :] = np.minimum(m2[:-k, :], m_[k:, :])
    L = np.where(water & ~lake, m2, L)
    if os.environ.get("MAPA_DEBUG"):
        np.save("/tmp/lake.npy", lake); np.save("/tmp/water.npy", water)
        json.dump({"A": A, "u0": u0, "v1": v1}, open("/tmp/dbg.json", "w"))
        sys.exit(0)
    log("ríos", int(water.sum()), "caminos", int(path.sum()), "puentes", len(bridges))
    del fr, land, elev, cnt, e
    # segunda fase: todo al tamaño final (cada casilla del terreno pasa a UP×UP píxeles)
    if UP > 1:
        def up_(a_):
            return np.repeat(np.repeat(a_, UP, 0), UP, 1)
        gcls, gcrop, lake, path, rambla, vega, water, inside, outer, sea = [up_(a_) for a_ in (gcls, gcrop, lake, path, rambla, vega, water, inside, outer, sea)]
        L = up_(L.astype(np.int16)).astype(np.int32)
        # suaviza la escalera de los bordes de bancal y de agua: cada borde se desplaza medio paso al azar
        GH, GW = L.shape
        bridges = bridges * UP
        A, F = A_FULL, F_FULL
        log("ampliado", GW, GH)

    # ---------------- lienzo ----------------
    Lmax = int(L.max())
    MX = 24
    RT = Lmax * LP + 40          # sitio arriba para el relieve y los árboles
    W = GW + 2 * MX
    H = GH + RT + CLIFF + 16
    img = np.zeros((H, W, 4), np.uint8)
    depth = np.full((H, W), -1, np.int32)      # fila del suelo dibujada (mayor = más cerca)
    zone = np.zeros((H, W), np.uint8)

    # ---------------- parcelas ----------------
    P = int(round(16 * F))  # rombos de parcela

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
                if vega[yi, xi] and hsh(mi, ni, 4) < 0.6:
                    c = HUERTA
                info = (c, hsh(mi, ni, 9) < 0.18)
        plot_crop[k] = info
        return info

    def top_color(x, gy, c):
        if water[gy, x]:
            if lake[gy, x]:
                r = hsh(x // 3, gy, 2)
                return W_LIGHT if r < 0.08 else W_SPARK if r > 0.995 else W_BASE
            r = hsh(x // 3, gy, 4)
            near_bank = any(not water[min(GH - 1, max(0, gy + dy)), min(GW - 1, max(0, x + dx))] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if near_bank:
                return W_LIGHT
            return W_SPARK if hsh(x, gy, 5) > 0.985 else W_LIGHT if r < 0.18 else W_DEEP if r > 0.8 else W_BASE
        # orillas
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            xx, yy = x + dx, gy + dy
            if 0 <= xx < GW and 0 <= yy < GH and water[yy, xx]:
                return SAND
        if street[gy, x]:
            r = hsh(x, gy, 19)
            edge = not all(street[min(GH - 1, max(0, gy + dy)), min(GW - 1, max(0, x + dx))] for dx, dy in ((2, 0), (-2, 0), (0, 1), (0, -1)))
            if edge:
                return ST_EDGE
            return ST_DOT if r < 0.12 else ST_LIGHT if r > 0.9 else ST_BASE
        if rambla[gy, x]:
            r = hsh(x // 2, gy, 15)
            return GR_DARK if r < 0.1 else GR_LIGHT if r > 0.8 else GR_BASE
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
                row = int((x / 2 + gy)) % 2 == 0
                if crop_ == ALMENDRO:   # almendros sobre tierra roja labrada
                    return EARTH_D if row and x % 2 == 0 else EARTH
                if crop_ in (CEREAL, CEREAL_V, BARBECHO):
                    return rgb(dot) if row else rgb(base)
                if crop_ == OLIVO:
                    return EARTH_D if row and x % 3 == 0 else EARTH
                if crop_ == HUERTA:
                    return [rgb("#5CA834"), rgb("#E04838"), rgb("#F09838")][int(hsh(x // 2, gy, 1) * 3)] if row and x % 2 == 0 else rgb(base)
                return rgb(dot) if row and x % 2 == 0 else rgb(base)
            if vega[gy, x]:
                return grass(x, gy, (G_BASE, G_LIGHT, G_MID, G_DARK))
            return grass(x, gy, (S_BASE, S_LIGHT, S_MID, S_DARK))
        if c in (PUEBLO, RIBERA) or vega[gy, x]:
            return grass(x, gy, (G_BASE, G_LIGHT, G_MID, G_DARK))
        if c == DEHESA:
            return grass(x, gy, (S_BASE, S_LIGHT, S_MID, S_DARK))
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


    # ---------------- objetos ----------------
    S = {}
    S["arbol"] = [tree(r, i, ("#2E6A2A", "#48902E", "#6CB43C", "#9CD45C"), fruit="#E0B040" if i == 1 else None) for i, r in enumerate((5, 5, 4, 5))]
    # árboles del monte (mapa_arboles): encinas de dos formas, pino piñonero y pino negral
    TS = SS * 0.47
    S["pino"] = [mapa_arboles.pino(1, TS * (0.9 + 0.1 * i), 10 + i) for i in range(2)]        # negral, en lo alto
    S["pinon"] = [mapa_arboles.pino(0, TS * (0.9 + 0.1 * i), 12 + i) for i in range(2)]       # piñonero, más abajo
    S["encina"] = [mapa_arboles.encina(i // 2, TS * (0.85 + 0.15 * (i % 2)), 20 + i) for i in range(4)]
    # árboles de cultivo: dos diseños de almendro (sin flor) y dos de olivo; cada parcela usa uno
    CS = SS * 0.3
    S["almendro"] = [mapa_arboles.almendro(i // 2, CS, 30 + i) for i in range(4)]
    S["olivo"] = [mapa_arboles.olivo(i // 2, CS, 40 + i) for i in range(4)]
    S["chopo"] = [tree(3, 50 + i, ("#3C7C2C", "#58A038", "#80C048", "#A8DC60"), cone=True, trunk=2) for i in range(2)]
    S["mata"] = [bush(i) for i in range(2)]
    S["adelfa"] = [tree(2, 90 + i, ("#2E6A2A", "#48902E", "#6CB43C", "#9CD45C"), fruit="#F070A8", trunk=1) for i in range(2)]
    S["roca"] = [rock(i) for i in range(2)] + [rock(3, 8, 5)]
    # casas del Altiplano: encaladas (o de tono ocre), con teja árabe
    TEJA = [("#7A321E", "#B4553A", "#DA8458"), ("#6A2C1C", "#9C4630", "#C8704C"), ("#8A4428", "#BC6844", "#E4986C")]
    CAL = [("#FFFBF2", "#DAD2C6"), ("#FFF6E4", "#DCCCB0"), ("#F2DDB0", "#CDB088")]
    PUERTA = ["#6A4028", "#3C6E9C", "#2E7A5A", "#6A4028"]
    S["casa"] = []
    for i in range(8):
        rf = TEJA[i % 3]; wl, wr = CAL[0 if i % 4 else (1 + (i // 4) % 2)]
        big = i % 2 == 0
        S["casa"].append(iso_house(6 if big else 5, 4 + (i % 3 == 0), 6 if big else 5, 4 if big else 3, rf, wl, wr, seed=i,
                                   chimney=i % 3 != 2, door=PUERTA[i % 4], espejo=i % 2 == 1))
    # casas de cada comarca, para que los pueblos no sean todos iguales
    LAUNA = ("#5E5A56", "#8A857C", "#AAA498")          # terraos de launa (Almanzora)
    TEJA_V = ("#8A3A1C", "#C8603A", "#EC9460")          # teja más anaranjada (Los Vélez)
    TEJA_M = ("#5E2A1A", "#8E4430", "#B86A4C")          # teja más oscura (Noroeste de Murcia)
    OCRES = [("#F2DDB0", "#CDB088"), ("#EBC9A0", "#C4A07A"), ("#F4E6C8", "#D0BC98"), ("#E8C2A8", "#C29C84")]

    def pool(spec):
        out = []
        for i, (w, d, H, R, roof, wall, chim) in enumerate(spec):
            for esp in (False, True):   # cada casa mirando a un lado o al otro
                out.append(iso_house(w, d, H, R, roof, wall[0], wall[1], seed=100 + i, chimney=chim, door=PUERTA[i % 4], espejo=esp))
                if w != d:   # y con el lado largo cambiado
                    out.append(iso_house(d, w, H, R, roof, wall[0], wall[1], seed=200 + i, chimney=chim, door=PUERTA[(i + 1) % 4], espejo=esp))
        return out

    S["casa_guadix"] = pool([(5, 4, 5, 3, TEJA[0], CAL[0], True), (6, 4, 5, 3, TEJA[1], CAL[0], True), (4, 4, 4, 3, TEJA[2], CAL[0], False),
                             (6, 5, 6, 4, TEJA[0], CAL[1], True), (5, 3, 5, 3, TEJA[1], CAL[0], True)])
    S["casa_baza"] = S["casa"]
    S["casa_almanzora"] = pool([(5, 4, 6, 1, LAUNA, CAL[0], True), (6, 4, 7, 1, LAUNA, CAL[0], False), (4, 4, 6, 1, LAUNA, CAL[0], True),
                                (5, 4, 6, 3, TEJA[1], CAL[0], True), (6, 5, 8, 1, LAUNA, CAL[1], True)])
    S["casa_velez"] = pool([(5, 4, 6, 3, TEJA_V, CAL[0], True), (6, 4, 6, 4, TEJA_V, CAL[0], True), (5, 4, 5, 3, TEJA[2], CAL[2], False),
                            (6, 5, 7, 4, TEJA_V, CAL[0], True), (4, 4, 5, 3, TEJA_V, CAL[1], True)])
    S["casa_murcia"] = pool([(6, 4, 8, 4, TEJA_M, OCRES[0], True), (5, 4, 9, 3, TEJA_M, OCRES[1], True), (6, 5, 8, 4, TEJA[0], OCRES[2], False),
                             (5, 4, 7, 3, TEJA_M, OCRES[3], True), (6, 4, 10, 4, TEJA_M, CAL[1], True)])

    def comarca(lat, lng):
        if lng < -2.88:
            return "guadix"
        if lat >= 37.92 and lng > -2.15:
            return "murcia"
        if lat < 37.45:
            return "almanzora"
        if lng > -2.35:
            return "velez"
        return "baza"

    # cortijos: casa larga encalada con su anexo
    S["granero"] = []
    for i in range(4):
        esp = i >= 2; i_ = i % 2
        cj = Image.new("RGBA", (int(44 * SS) + 4, int(30 * SS) + 4), (0, 0, 0, 0))
        main_ = iso_house(11, 5, 7, 4, TEJA[i_], CAL[0][0], CAL[0][1], seed=60 + i_, door=PUERTA[1 + i_], espejo=esp)
        anexo = iso_house(5, 4, 5, 3, TEJA[(i_ + 1) % 3], CAL[1][0], CAL[1][1], seed=70 + i_, chimney=False, win=False, door=False, espejo=esp)
        # la casa grande detrás y el anexo delante, los dos con el pie en el suelo
        if esp:
            cj.alpha_composite(main_, (0, cj.height - main_.height - 3))
            cj.alpha_composite(anexo, (cj.width - anexo.width, cj.height - anexo.height))
        else:
            cj.alpha_composite(main_, (cj.width - main_.width, cj.height - main_.height - 3))
            cj.alpha_composite(anexo, (0, cj.height - anexo.height))
        S["granero"].append(cj)
    S["nave"] = [iso_house(10, 7, 6, 2, ("#5E6B78", "#8394A4", "#A9B8C6"), "#C8D0D8", "#9AA4B0", chimney=False, win=False)]
    S["molino"] = [windmill()]
    # casa cueva: montículo de tierra con la fachada encalada y su chimenea (mapa_arboles.cueva)
    S["cueva"] = [mapa_arboles.cueva(i, SS * 0.42, 80 + i) for i in range(3)]
    # chimenea suelta que asoma del suelo (las cuevas de detrás)
    cs_ = max(1, int(round(SS * 0.42)))
    ch = Image.new("RGBA", (5 * cs_ + 2, 9 * cs_ + 2), (0, 0, 0, 0))
    dch = ImageDraw.Draw(ch)
    dch.rectangle([cs_, 2 * cs_, 4 * cs_, 9 * cs_], fill=rgb("#FFFBF2"))
    dch.rectangle([3 * cs_, 2 * cs_, 4 * cs_, 9 * cs_], fill=rgb("#DAD2C6"))
    dch.rectangle([0, cs_, 5 * cs_, 2 * cs_], fill=rgb("#8A4428"))
    dch.rectangle([2 * cs_, 3 * cs_, 2 * cs_ + max(1, cs_ // 2), 4 * cs_], fill=rgb("#3A2A30"))
    S["chimenea"] = [ch]
    S["esparto"] = []
    for i in range(2):
        es = Image.new("RGBA", (9, 7), (0, 0, 0, 0))
        des = ImageDraw.Draw(es)
        for k, x0 in enumerate((0, 2, 4, 6, 8)):
            des.line([(x0, hsh(i, k) * 2), (4, 6)], fill=rgb("#C8B058") if k % 2 else rgb("#A89040"))
        des.line([(2, 5), (6, 5)], fill=rgb("#7C6A28"))
        S["esparto"].append(es)
    S["puente"] = [bridge()]
    # iglesia de pueblo: nave con contrafuertes, portada y torre (cal o piedra, chapitel o tejadillo)
    mapa_monumentos.K = 2.5 * A / 66          # los monumentos crecen con el mapa, como las casas
    S["iglesia"] = []
    for esp in (False, True):          # mirando a un lado o al otro
        mapa_monumentos.ESPEJO[0] = esp
        S["iglesia"] += [mapa_monumentos.colegiata(mapa_monumentos.rgb("#F1E4C6"), torres=1, alto=19, ancho=9, remate="chapitel", fondo=5),
                         mapa_monumentos.colegiata(mapa_monumentos.rgb("#E2C48E"), torres=1, alto=18, ancho=8, remate="cupulin", fondo=5)]
    mapa_monumentos.ESPEJO[0] = False
    for k_, im_ in mapa_monumentos.build().items():
        S[k_] = [im_]

    objs = []   # (gy, x, nombre, variante)

    # edificios ya puestos, en cubetas de 64 px, para que nunca se monten unos encima de otros
    occ = {}
    big = [64]   # el edificio más grande puesto hasta ahora (para mirar lo bastante lejos)
    BUILD = ("casa", "granero", "iglesia", "nave", "molino", "cueva", "castillo", "catedral", "colegiata",
             "encarnacion", "caravaca", "torre", "alcazaba", "santuario", "canteras", "pena")

    def add(x, gy, name, var=None):
        xi, yi = int(x), int(gy)
        if not (0 <= yi < GH and 0 <= xi < GW and gcls[yi, xi] != OUT):
            return False
        v = (var if var is not None else int(hsh(xi, yi, 77) * len(S[name]))) % len(S[name])
        if name.startswith(BUILD):
            w = S[name][v].width; hh = S[name][v].height
            cx, cy = int(x) >> 6, int(gy) >> 6
            rk = 1 + (max(w, hh) + big[0]) // 128 + 1
            for kx in range(cx - rk, cx + rk + 1):
                for ky in range(cy - rk, cy + rk + 1):
                    for bx, bg, bw, bh in occ.get((kx, ky), ()):
                        # huellas en rombo que se tocan (con un margen)
                        dyc = (gy - w / 4) - (bg - bw / 4)
                        if abs(x - bx) / ((w + bw) / 2 + 1) + abs(dyc) / ((w + bw) / 4 + 1) < 1.0:
                            return False
                        # detrás de un edificio alto y asomando por encima: parecería montado encima
                        if bg > gy and abs(x - bx) < (w + bw) / 2 and bg - gy < bh * 0.7 and bh > 2 * hh:
                            return False
                        if gy > bg and abs(x - bx) < (w + bw) / 2 and gy - bg < hh * 0.7 and hh > 2 * bh:
                            return False
            # huella en rombo bajo el edificio: sin agua, y el suelo se allana a su nivel para que no flote
            rx, ry = w / 2 + 1, w / 4 + 1
            ys_, ye_ = max(0, int(gy - 2 * ry)), min(GH, int(gy) + 3)
            xs_, xe_ = max(0, int(x - rx)), min(GW, int(x + rx) + 1)
            if ye_ > ys_ and xe_ > xs_:
                yy_, xx_ = np.mgrid[ys_:ye_, xs_:xe_]
                foot = np.abs(xx_ - x) / rx + np.abs(yy_ - (gy - ry)) / ry <= 1.08
                if water[ys_:ye_, xs_:xe_][foot].any():
                    return False
                if not name.startswith("cueva"):
                    sub = L[ys_:ye_, xs_:xe_]
                    sub[foot & (gcls[ys_:ye_, xs_:xe_] != OUT)] = L[yi, xi]
            occ.setdefault((cx, cy), []).append((x, gy, w, hh)); big[0] = max(big[0], w, hh)
        else:
            cx, cy = int(x) >> 6, int(gy) >> 6
            rk = 1 + big[0] // 128
            for kx in range(cx - rk, cx + rk + 1):
                for ky in range(cy - rk, cy + rk + 1):
                    for bx, bg, bw, bh in occ.get((kx, ky), ()):
                        if abs(x - bx) < bw / 2 + 6 and -bw * 0.55 < gy - bg < bw * 0.6:
                            return False
        objs.append((gy, x, name, v))
        return True

    def free(x, gy):
        xi, yi = int(x), int(gy)
        return 0 <= yi < GH and 0 <= xi < GW and not water[yi, xi] and not path[yi, xi] and gcls[yi, xi] != OUT

    # las parcelas se deciden antes de poner árboles y casas
    for mi in range(-2, int((GW / 2 + GH) / P) + 2):
        for ni in range(int(-GH / P) - 2, int(GW / 2 / P) + 2):
            cx = (mi + 0.5 + ni + 0.5) * P; cy = (mi + 0.5 - (ni + 0.5)) * P / 2
            if 0 <= cy < GH and 0 <= cx < GW:
                plot_info(mi, ni)
    log("parcelas", sum(1 for v_ in plot_crop.values() if v_))

    # pueblos: casas alrededor del centro, iglesia en los grandes
    MUNIS = json.load(open(os.path.join(HERE, "..", "..", "src", "lib", "mapa", "municipios.json")))
    town_px = []
    TP = [ground_xy(m_["lat"], m_["lng"]) for m_ in MUNIS]

    def tdist(ax, ay, bx_, by_):
        return math.hypot(ax - bx_, 2 * (ay - by_))      # distancia en el suelo (la y va a la mitad)

    # primero los monumentos de todos los pueblos, para que nada les quite el sitio
    MON_HERE = []
    FO = F / 1.22
    for mi_, m in enumerate(MUNIS):
        x, gy = TP[mi_]
        mon_here = []
        for k_, de, dn in mapa_monumentos.MONUMENTOS.get(m["name"], []):
            ok_ = False
            for ox_, oy_ in ((0, 0), (50, 10), (-50, 10), (0, -30), (90, 0), (-90, 0), (0, 40), (130, 20), (-130, 20), (0, 90), (180, 40), (-180, 40), (0, -90)):
                mx_, my_ = x + de * A + ox_ * FO, gy - dn * A / 2 + 0.5 + oy_ * FO
                if add(mx_, my_, k_, 0):
                    mon_here.append((mx_, my_, S[k_][0].width)); ok_ = True
                    break
            if not ok_:
                log("monumento sin sitio", k_)
        MON_HERE.append(mon_here)
    for mi_, m in enumerate(MUNIS):
        x, gy = TP[mi_]
        size = m.get("size", 1)
        reg = comarca(m["lat"], m["lng"])
        # variedad: cada pueblo con su tamaño y su forma (más alargado o más redondo)
        n = {1: 8, 2: 20, 3: 36}[size] + int(hsh(int(x), 41) * (4 + 4 * size))
        # hueco entre pueblos: cada uno se queda en su parte del camino hasta el vecino más cercano
        # (el vecino cuenta según su tamaño: un pueblo grande junto a uno chico se queda con más sitio)
        dnear = min([tdist(x, gy, ox_, oy_) * 2 * size / (size + MUNIS[j_].get("size", 1))
                     for j_, (ox_, oy_) in enumerate(TP) if j_ != mi_] + [1e9])
        gapk = 0.44
        if reg in ("guadix", "almanzora"):
            gapk = 0.36                                   # pueblos más pequeños y separados
            if size < 3 and (size == 1 or hsh(int(x), 43) < 0.5):
                n = int(n * 0.7)
        elif reg == "murcia":
            gapk = 0.39
        rmax = None   # se fija cuando se sabe lo que ocupan los monumentos
        stretch = 0.8 + hsh(int(gy), 42) * 0.6
        town_px.append((x, gy, size))
        mons = mapa_monumentos.MONUMENTOS.get(m["name"], [])
        has_church = any(k_[0].startswith(("catedral", "colegiata", "encarnacion", "iglesia")) for k_ in mons)
        mon_here = MON_HERE[mi_]
        if not has_church:
            for dx_ in (0, 36, -36, 72, -72):
                v_ig = int(hsh(int(x), 91) * 4)
                if add(x + dx_, gy + 0.5 + abs(dx_) * 0.2, "iglesia", v_ig):
                    mon_here.append((x + dx_, gy + 0.5, S["iglesia"][v_ig].width))
                    break
        placed = 0
        mext = max([mw_ for _, _, mw_ in mon_here] + [0])
        rmax = max(F * (22 + 14 * size), gapk * dnear) + mext * 0.5
        for k in range(900):
            if placed >= n:
                break
            a = hsh(int(x), k, 1) * 6.283
            # casas apiñadas: el pueblo crece en corro alrededor del centro y se ensancha solo si no caben
            rr = (F * 10 + mext * 0.42 + math.sqrt(hsh(int(gy), k, 2)) * F * (14 + 13 * m.get("size", 1))
                  * (0.55 + 0.45 * min(1, k / 200)) * (1 + 0.6 * min(1, k / 500)))
            hx, hy = x + math.cos(a) * rr * 1.4 * stretch, gy + math.sin(a) * rr * 0.7 / stretch
            if not free(hx, hy) or tdist(hx, hy, x, gy) > rmax:
                continue
            if any(abs(hx - mx_) < mw_ / 2 + 14 and -10 < hy - mg_ < 24 + mw_ * 0.3 for mx_, mg_, mw_ in mon_here):
                continue
            if add(hx, hy, "casa_" + reg):
                placed += 1
        # barrio de cuevas en los pueblos del oeste (Guadix, Baza, Huéscar…)
        if reg in ("guadix", "baza") and m["lng"] < -2.45:
            nc = 0
            for k in range(60):
                if nc >= 1 + m.get("size", 1) // 2:
                    break
                a_ = hsh(int(x), k, 5) * 3.1416 + 3.1416   # detrás del pueblo (al norte)
                rr = F * (60 + 20 * m.get("size", 1) + hsh(int(gy), k, 6) * 28)
                hx, hy = x + math.cos(a_) * rr * 1.3, gy + math.sin(a_) * rr * 0.6
                if not free(hx, hy) or tdist(hx, hy, x, gy) > rmax * 1.1:
                    continue
                if add(hx, hy, "cueva"):
                    nc += 1
    # cortijos y molinos sueltos por el campo
    for gy in range(0, GH, int(34 * F)):
        for x in range(0, GW, int(56 * F)):
            jx = x + hsh(x, gy, 31) * 50 * F; jy = gy + hsh(x, gy, 32) * 28 * F
            xi, yi = int(jx), int(jy)
            if not (0 <= yi < GH and 0 <= xi < GW) or not free(jx, jy):
                continue
            c = gcls[yi, xi]
            r = hsh(x, gy, 33)
            if c in (CULTIVO, DEHESA) and r < 0.02:
                la_ = LAT_O + (v1 - jy * 2 / A) / KY; ln_ = LNG_O + (jx / A + u0) / KX
                add(jx, jy, "granero" if r < 0.012 else "casa_" + comarca(la_, ln_))
                for k in range(3):
                    add(jx + (10 + k * 5) * F, jy + (3 + k * 2) * F, "arbol")
            elif c == CULTIVO and r > 0.993 and gcrop[yi, xi] in (CEREAL, CEREAL_V, BARBECHO):
                add(jx, jy, "molino")
    # vegetación y cosas del campo en una rejilla con algo de azar
    for gy in range(0, GH, 5):
        for x in range(0, GW, 7):
            r = hsh(x, gy, 21)
            jx = x + hsh(x, gy, 22) * 7; jy = gy + hsh(x, gy, 23) * 5
            xi, yi = int(jx), int(jy)
            if not (0 <= yi < GH and 0 <= xi < GW) or not free(jx, jy):
                continue
            c = gcls[yi, xi]
            if rambla[yi, xi]:
                if r < 0.07:
                    add(jx, jy, "adelfa")
                continue
            if any(abs(jx - t[0]) < F * (28 + 24 * t[2]) and abs(jy - t[1]) < F * (16 + 12 * t[2]) for t in town_px):
                continue
            if c == BOSQUE:
                # bosquetes y claros: la densidad cambia por manchas
                cl_ = hsh(xi >> 6, yi >> 5, 61) * 0.6 + hsh(xi >> 4, yi >> 3, 62) * 0.4
                if r < 0.04 + 0.22 * cl_ * cl_ * 2:
                    elev_ = L[yi, xi] * STEP + E0
                    sp_ = hsh(xi >> 8, yi >> 7, 24)          # cada ladera con su especie
                    if elev_ > 1500:
                        add(jx, jy, "pino" if sp_ < 0.75 else "encina")
                    elif sp_ < 0.4:
                        add(jx, jy, "pinon" if hsh(xi, yi, 25) < 0.8 else "encina")
                    else:
                        add(jx, jy, "encina" if hsh(xi, yi, 25) < 0.85 else "pinon")
            elif c == DEHESA:
                if r < 0.025:
                    add(jx, jy, "encina")
                elif r < 0.10:
                    add(jx, jy, "mata")
            elif c == MATORRAL:
                if r < 0.10:
                    add(jx, jy, "mata")
                elif r < 0.14:
                    add(jx, jy, "esparto")
                elif r < 0.17:
                    add(jx, jy, "roca")
                elif r < 0.18:
                    add(jx, jy, "pinon" if hsh(xi >> 6, yi >> 5, 26) < 0.5 else "pino")
            elif c == ROCA:
                if r < 0.12:
                    add(jx, jy, "roca")
            elif c == RIBERA:
                if r < 0.3:
                    add(jx, jy, "chopo" if r < 0.15 else "arbol")
            elif c == CARCAVA:
                if r < 0.03:
                    add(jx, jy, "mata")
                elif r < 0.06:
                    add(jx, jy, "esparto")
                elif r > 0.9975 and jx < GW * 0.3 and any(abs(jx - t[0]) < 160 * F and abs(jy - t[1]) < 80 * F for t in town_px):
                    add(jx, jy, "cueva" if r > 0.9993 else "chimenea")
            elif c == ARIDO:
                if r < 0.06:
                    add(jx, jy, "esparto")
            elif c == POLIGONO:
                if r < 0.06:
                    add(jx, jy, "nave")
    # árboles de las parcelas de almendros y olivos (dos por parcela, en fila)
    for (mi, ni), info in list(plot_crop.items()):
        if not info or info[0] not in (ALMENDRO, OLIVO):
            continue
        for t in (0.3, 0.7):
            for s_ in (0.3, 0.7):
                x = (mi + t + ni + s_) * P; gy = (mi + t - (ni + s_)) * P / 2
                dz = int(hsh(mi, ni, 71) * 2) * 2 + int(hsh(mi, ni, int(t * 10), int(s_ * 10)) * 2)
                add(x, gy, "almendro" if info[0] == ALMENDRO else "olivo", dz)
    for yi, xi in bridges[::8]:
        add(xi + 0.5, yi + 0.5, "puente", 0)
    log("objetos", len(objs))

    # calles y placitas de tierra clara bajo los pueblos: las casas se asientan en el suelo
    street = np.zeros((GH, GW), bool)
    yy0, xx0 = np.ogrid[0:GH, 0:GW]
    for gy_, x_, name_, v_ in objs:
        if not name_.startswith(("casa_", "iglesia", "catedral", "colegiata", "encarnacion", "caravaca")):
            continue
        w_ = S[name_][v_].width
        big_ = not name_.startswith("casa_")
        rx_, ry_ = (w_ * 0.7, w_ * 0.36) if big_ else (w_ * 0.95, w_ * 0.55)
        x0_, x1_ = int(max(0, x_ - rx_)), int(min(GW, x_ + rx_ + 1)); y0_, y1_ = int(max(0, gy_ - ry_ * 1.2)), int(min(GH, gy_ + ry_ * 0.8 + 1))
        if x0_ >= x1_ or y0_ >= y1_:
            continue
        sub = ((xx0[:, x0_:x1_] - x_) / rx_) ** 2 + ((yy0[y0_:y1_] - gy_ + ry_ * 0.2) / ry_) ** 2 <= 1
        street[y0_:y1_, x0_:x1_] |= sub
    street &= ~water & inside
    # ---------------- suelo: columnas de delante (sur) hacia atrás ----------------
    log("suelo")
    for x in range(GW):
        X = x + MX
        ycur = H
        first = True
        for gy in range(GH - 1, -1, -1):
            c = gcls[gy, x]
            blanco = c == OUT
            if blanco and not outer[gy, x]:
                continue
            lv = L[gy, x]
            ys = gy + RT - lv * LP
            if first:
                # corte de abajo: hasta una base común, para que el borde sea limpio
                depth_ = (CLIFF + min(lv, 10) * LP // 2) if not blanco else LP + lv * LP
                for k in range(1, depth_):
                    y = ys + k
                    if y >= H:
                        break
                    band = (k + (lv * LP)) // 4 % 3
                    if blanco:
                        col = B_BOTTOM if k >= depth_ - 2 else B_FACE[band]
                        if k == 1:
                            col = B_LIP
                    else:
                        col = FACE_BOTTOM if k >= depth_ - 2 else (FACE[band] if hsh(X, y, 12) > 0.12 else FACE_STONE)
                        if k == 1:
                            col = FACE_LIP
                    img[y, X, :3] = col; img[y, X, 3] = 255; depth[y, X] = gy
                ycur = ys + 1
                first = False
            if ys >= ycur:
                continue
            if blanco:
                if sea[gy, x]:
                    col = MAR_L if hsh(x // 4, gy, 3) < 0.05 else MAR
                else:
                    col = B_TOP[0 if hsh(x // 3, gy // 2, 8) < 0.7 else 1 + int(hsh(x, gy, 9) * 2)]
                    if gy > 0 and L[gy - 1, x] > lv:
                        col = tuple(int(v * 0.9) for v in col)
                img[ys, X, :3] = col; img[ys, X, 3] = 255; depth[ys, X] = gy
                for y in range(ys + 1, ycur):
                    k = y - ys
                    colf = B_LIP if k == 1 else B_BOTTOM if (y == ycur - 1 and k > 2) else B_FACE[((y + int(hsh(X // 9, 5) * 3)) // 3) % 3]
                    img[y, X, :3] = colf; img[y, X, 3] = 255; depth[y, X] = gy
                ycur = ys
                continue
            col = top_color(x, gy, c)
            if not water[gy, x]:
                if gy > 0 and L[gy - 1, x] > lv:          # sombra al pie del bancal
                    col = tuple(int(v * 0.8) for v in col)
                elif gy + 1 < GH and L[gy + 1, x] < lv and gcls[gy + 1, x] != OUT:   # luz en el borde
                    col = tuple(min(255, int(v * 1.12) + 6) for v in col)
            img[ys, X, :3] = col; img[ys, X, 3] = 255; depth[ys, X] = gy
            zone[ys, X] = ZONE.get(int(c), 0)
            # cara del bancal (lo que queda entre esta fila y la de delante)
            rocky = c in (ROCA, NIEVE)
            wet = water[gy, x] and gy + 1 < GH and water[gy + 1, x]   # cascada solo si el agua sigue hacia delante
            for y in range(ys + 1, ycur):
                k = y - ys
                if wet:
                    colf = W_LIGHT if hsh(X, y, 13) < 0.4 else W_BASE
                elif k == 1 or (k == 2 and not rocky and hsh(X, ys, 15) < 0.35) or (k == 3 and not rocky and hsh(X, ys, 16) < 0.08):
                    colf = R_LIGHT if rocky else (FACE_LIP if k == 1 else tuple(int(v * 0.8) for v in FACE_LIP))
                elif y == ycur - 1 and k > 2:
                    colf = FACE_BOTTOM
                else:
                    r = hsh(X, y, 14)
                    pal = ROCKFACE if rocky else FACE
                    stra = (y + int(hsh(X // 9, 5) * 3)) // 3            # estratos de la roca, en franjas
                    colf = FACE_STONE if r < 0.05 else FACE_LIGHT if (r > 0.93 and not rocky) else pal[stra % 3]
                    if (y + int(hsh(X // 9, 6) * 3)) % 6 == 0 and hsh(X // 3, y, 17) < 0.7:   # juntas entre estratos
                        colf = tuple(int(v * 0.8) for v in colf)
                    if X % 7 == 0 and k > 3 and hsh(X, ys, 18) < 0.5:   # grietas verticales
                        colf = tuple(int(v * 0.85) for v in colf)
                img[y, X, :3] = colf; img[y, X, 3] = 255; depth[y, X] = gy
                zone[y, X] = ZONE.get(int(c), 0)
            ycur = ys
    log("suelo listo")

    objs.sort(key=lambda o: o[0])
    gmask = img[..., 3] > 0
    # cada dibujo, preparado una vez: sus píxeles y la sombra que proyecta (luz de arriba a la izquierda)
    prep = {}
    SHADOW = ("casa", "castillo", "catedral", "colegiata", "encarnacion", "iglesia", "caravaca", "torre", "alcazaba",
              "santuario", "canteras", "granero", "molino", "nave", "cueva", "adelfa", "arbol", "encina", "pino",
              "almendro", "olivo", "chopo", "mata", "pena", "roca")

    def prepare(name, var):
        k = (name, var)
        if k in prep:
            return prep[k]
        sp = np.asarray(S[name][var])
        h, w = sp.shape[:2]
        jj, ii = np.nonzero(sp[..., 3])
        col = sp[jj, ii, :3]
        sh = None
        if name.startswith(SHADOW):
            hj = (h - 1 - jj).astype(np.float32)
            build = not name.startswith(("adelfa", "arbol", "encina", "pino", "almendro", "olivo", "chopo", "mata", "roca"))
            # la sombra sale del pie del dibujo hacia la derecha (luz de arriba a la izquierda), pegada al suelo
            sx = (ii + hj * (0.62 if build else 0.6)).astype(np.int32)
            sy = (jj + hj * (0.08 if build else 0.35)).astype(np.int32)
            u = np.unique(np.stack([sx, sy], 1), axis=0)
            sh = (u[:, 0], u[:, 1])
        prep[k] = (h, w, jj, ii, col, sh)
        return prep[k]

    for gy, x, name, var in objs:
        h, w, jj, ii, col, sh = prepare(name, var)
        xi, yi = int(x), int(gy)
        lv = L[yi, xi]
        bx = int(round(x)) + MX - w // 2
        byy = int(round(gy)) + RT - lv * LP + 1 - h
        if name == "puente":
            byy += 5
        if sh is not None:
            X = bx + sh[0]; Y = byy + sh[1]
            ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H)
            X, Y = X[ok], Y[ok]
            ok = gmask[Y, X] & (np.abs(depth[Y, X] - yi) <= 18)
            X, Y = X[ok], Y[ok]
            img[Y, X, :3] = (img[Y, X, :3] * 0.78).astype(np.uint8)
            gmask[Y, X] = False
        X = bx + ii; Y = byy + jj
        ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H)
        X, Y, c = X[ok], Y[ok], col[ok]
        ok = depth[Y, X] <= yi + 1           # lo que no tapa un bancal de delante
        X, Y, c = X[ok], Y[ok], c[ok]
        img[Y, X, :3] = c; img[Y, X, 3] = 255
        depth[Y, X] = yi
        gmask[Y, X] = False
    log("objetos dibujados")

    # ---------------- salida ----------------
    os.makedirs(out_dir, exist_ok=True)
    # acabado: un punto más de color, como la referencia
    for r0 in range(0, H, 1024):
        rgb_ = img[r0:r0 + 1024, :, :3].astype(np.float32)
        lum = rgb_ @ np.array([0.299, 0.587, 0.114], np.float32)
        img[r0:r0 + 1024, :, :3] = np.clip(lum[..., None] + (rgb_ - lum[..., None]) * 1.1, 0, 255).astype(np.uint8)
    full = Image.fromarray(img, "RGBA")
    # vista de lejos: el mismo dibujo, más pequeño
    full.resize((W // OV, H // OV), Image.LANCZOS).save(os.path.join(out_dir, "mapa.webp"), "WEBP", quality=88, method=6)
    # trozos a tamaño real
    tdir = os.path.join(out_dir, "t")
    os.makedirs(tdir, exist_ok=True)
    for f in os.listdir(tdir):
        os.remove(os.path.join(tdir, f))
    tiles = []
    for r in range((H + TILE - 1) // TILE):
        for c in range((W + TILE - 1) // TILE):
            a = img[r * TILE:(r + 1) * TILE, c * TILE:(c + 1) * TILE]
            if not a[..., 3].any():
                continue
            t = np.zeros((TILE, TILE, 4), np.uint8); t[:a.shape[0], :a.shape[1]] = a
            Image.fromarray(t, "RGBA").save(os.path.join(tdir, f"{c}_{r}.webp"), "WEBP", lossless=True, method=4)
            tiles.append(f"{c}_{r}")
    log("trozos", len(tiles))
    ZC = {1: (46, 125, 50), 2: (217, 164, 65), 3: (154, 65, 36)}
    for zid, name in ((1, "natural"), (2, "agricola"), (3, "economica")):
        zm = np.zeros((H, W, 4), np.uint8)
        zm[zone == zid] = (*ZC[zid], 255)
        Image.fromarray(zm, "RGBA").resize((W // OV, H // OV), Image.NEAREST).save(os.path.join(out_dir, f"zona-{name}.png"), optimize=True)
    # rejilla de bancales para colocar puntos (cada 3 píxeles de suelo): '0' fuera, si no chr(49 + bancal)
    k = 12 * UP
    sub_in = inside[::k, ::k]; sub_l = L[::k, ::k]
    grid = "".join(chr(49 + int(l)) if i else "0" for i, l in zip(sub_in.ravel(), sub_l.ravel()))
    proj = {
        "latO": LAT_O, "lngO": LNG_O, "kx": KX, "ky": KY, "a": A, "u0": u0, "v1": v1, "mx": MX, "rt": RT, "lp": LP,
        "width": W, "height": H,
        "tiles": {"size": TILE, "cols": (W + TILE - 1) // TILE, "rows": (H + TILE - 1) // TILE, "list": ",".join(tiles)},
        "grid": {"k": k, "cols": int(sub_in.shape[1]), "rows": int(sub_in.shape[0]), "d": grid},
    }
    # rectángulo interior sin huecos: la app no deja ver nada fuera de él
    a_ = img[::4, ::4, 3] > 200
    first_ = np.argmax(a_, 0); last_ = a_.shape[0] - 1 - np.argmax(a_[::-1], 0); cols_ = a_.any(0)
    top_, bot_ = int(first_[cols_].max()), int(last_[cols_].min())
    full_ = a_[top_:bot_ + 1].all(0)
    left_, right_ = int(np.argmax(full_)), int(a_.shape[1] - 1 - np.argmax(full_[::-1]))
    proj["safe"] = [(left_ + 1) * 4, (top_ + 1) * 4, (right_ - 1) * 4, (bot_ - 1) * 4]
    json.dump(proj, open(proj_path, "w"), separators=(",", ":"))
    log("ok", W, H)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
