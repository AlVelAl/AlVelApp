"""Mapa del territorio AlVelAl hecho con las piezas de Miguel (scripts/art/piezas):
casillas isométricas de tierra con su bloque marrón, como un diorama.

- Cada casilla es 1 km x 1 km (girada 45°, con el norte arriba).
- El relieve sube y baja las casillas en escalones (STEP_M metros por escalón).
- Los pueblos con dibujo propio van en su sitio; el resto usa los pueblos genéricos.
  Si dos pueblos se montan, el más pequeño se aparta lo justo.
- El campo se llena con las casillas de cultivo, árboles, matorral, roca y nieve
  según los datos del terreno (los mismos que usaba mapa_iso.py).
- Ríos y caminos se dibujan con casillas nuevas en el estilo de las piezas.
- Fuera del territorio, casillas blancas con su relieve y el mar en azul.

Uso: python3 mapa_voxel.py <carpeta con d/ y meta.json> <public/art/mapa> <proyeccion.json>
"""
import json, math, os, sys, time
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from mapa_vias import ROADS  # noqa: E402
from mapa_rios import RIVERS, EMBALSES, RESERVOIR_POLYS  # noqa: E402

PZ = os.path.join(HERE, "piezas")
DEM_DIR = os.environ.get("MAPA_DEM", "/home/user/work/dem")
T0 = time.time()

TW_, TH_ = 160, 80            # casilla: rombo de 160 x 80 píxeles
SIDE = 24                     # grosor del bloque de tierra de una casilla
LP = 24                       # píxeles que sube cada escalón
STEP_M = 25.0                 # metros de cada escalón (montañas más altas)
K = 4                         # casillas por km (cada casilla, un cuarto de km de lado)
A = 80 * math.sqrt(2) * K     # píxeles por km en horizontal
TILE = 512
OV = 16

OUT, AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, CULTIVO, DEHESA, PUEBLO, RIBERA, POLIGONO, RIO, CARRETERA, RAMBLA = range(16)
ALMENDRO, OLIVO, VINA, CEREAL, CEREAL_V, BARBECHO, LAVANDA, HUERTA, SALVIA, TOMILLO, ROMERO, AZAFRAN = range(1, 13)


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


def hsh(*v):
    x = 2166136261
    for k in v:
        x = ((x ^ (int(k) & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    x ^= x >> 13; x = (x * 1274126177) & 0xFFFFFFFF; x ^= x >> 16
    return (x & 0xFFFF) / 65536.0


def pick(lst, *seed):
    return lst[int(hsh(*seed) * len(lst)) % len(lst)]


def hexc(h):
    h = h.lstrip("#"); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


# ------------------------------------------------------------ piezas
_cache = {}


def piece(name):
    if name not in _cache:
        _cache[name] = Image.open(os.path.join(PZ, name + ".png")).convert("RGBA")
    return _cache[name]


from functools import lru_cache


@lru_cache(None)
def slab(name):
    """Medidas de la base de una pieza grande: lados A (hacia i) y B (hacia j) en casillas
    y la altura (y) del vértice de arriba de su rombo."""
    a = np.asarray(piece(name))[..., 3] > 0
    H, W = a.shape
    yl = int(np.argmax(a[:, 1])); yr = int(np.argmax(a[:, W - 2]))
    A_ = (W / 80 + (yr - yl) / 40) / 2; B_ = W / 80 - A_
    return A_, B_, yl - 40 * B_


# casillas generadas en el estilo de las piezas (ríos, caminos, puentes, blanco)
WATER, WATER2, WFACE, WFACE2 = hexc("#8cc8e8"), hexc("#80c4d4"), hexc("#4c88b8"), hexc("#68a8d4")
SAND, PATH, PATH2, PATH_EDGE = hexc("#f8e4b8"), hexc("#f0dcb0"), hexc("#e4cc9c"), hexc("#b49c70")
PLANK, PLANK2 = hexc("#a06c40"), hexc("#7c4c30")


def tile_ab():
    """Para cada píxel de una casilla de 160x104: (a, b) en el rombo de arriba, y qué cara es."""
    y, x = np.mgrid[0:SIDE + TH_, 0:TW_].astype(np.float32)
    xc = x + 0.5; yc = y + 0.5
    a = (yc / 40 + (xc - 80) / 80) / 2
    b = (yc / 40 - (xc - 80) / 80) / 2
    top = (a >= 0) & (a < 1) & (b >= 0) & (b < 1)
    return a, b, top


AB = tile_ab()


def conn_tile(base, conns, kind, seed):
    """Casilla con un río o camino que sale del centro hacia los lados de `conns`
    (0 = i-, 1 = i+, 2 = j-, 3 = j+). kind: 'rio', 'camino', 'puente' (camino sobre río)."""
    im = np.array(piece(base))
    a, b, top = AB
    alpha = im[..., 3] > 0
    # rejilla de cubitos de la pieza: 10 x 10 por casilla
    qa = (np.floor(np.clip(a, 0, 0.999) * 10) + 0.5) / 10
    qb = (np.floor(np.clip(b, 0, 0.999) * 10) + 0.5) / 10
    ends = {0: (0.0, 0.5), 1: (1.0, 0.5), 2: (0.5, 0.0), 3: (0.5, 1.0)}

    def dist(conns_):
        d = np.full(a.shape, 9.0, np.float32)
        for c in conns_:
            ea, eb = ends[c]
            # segmento del centro (0.5, 0.5) al borde
            va, vb = ea - 0.5, eb - 0.5
            t = np.clip(((qa - 0.5) * va + (qb - 0.5) * vb) / (va * va + vb * vb), 0, 1)
            d = np.minimum(d, np.hypot(qa - 0.5 - t * va, qb - 0.5 - t * vb))
        if not conns_:
            d = np.hypot(qa - 0.5, qb - 0.5)
        return d

    def paint(conns_, w_in, w_rim, col_in, col_in2, col_rim, face):
        d = dist(conns_)
        inn = top & (d < w_in); rim = top & (d >= w_in) & (d < w_rim)
        cell = (np.floor(a * 10) + np.floor(b * 10) * 7 + seed) % 5 == 0
        im[rim, :3] = col_rim
        im[inn, :3] = col_in
        im[inn & cell, :3] = col_in2
        if face is not None:
            # caras de delante: el agua se ve por el lado por donde sale
            below = alpha & ~top & (np.mgrid[0:SIDE + TH_, 0:TW_][0] > 39)
            x = np.mgrid[0:SIDE + TH_, 0:TW_][1] + 0.5
            right = below & (x > 80)
            left = below & (x <= 80)
            if 1 in conns_:
                bb = (np.floor((160 - x) / 80 * 10) + 0.5) / 10
                im[right & (np.abs(bb - 0.5) < w_in), :3] = face
            if 3 in conns_:
                aa = (np.floor(x / 80 * 10) + 0.5) / 10
                im[left & (np.abs(aa - 0.5) < w_in), :3] = face
    if kind in ("rio", "puente"):
        rc = conns if kind == "rio" else conns[0]
        paint(rc, 0.16, 0.23, WATER, WATER2, SAND, WFACE)
    if kind == "camino":
        paint(conns, 0.12, 0.17, PATH, PATH2, PATH_EDGE, None)
    if kind == "puente":
        paint(conns[1], 0.1, 0.13, PLANK, PLANK, PLANK2, None)
    return Image.fromarray(im, "RGBA")


def recolor(img, top_fn, side_fn):
    im = np.array(img).astype(np.float32)
    a, b, top = AB
    h = im.shape[0]
    topm = np.zeros(im.shape[:2], bool); topm[h - (SIDE + TH_):] = top
    al = im[..., 3] > 0
    lum = im[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
    t = al & topm; s = al & ~topm
    im[t, :3] = top_fn(lum[t])
    im[s, :3] = side_fn(lum[s])
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), "RGBA")


def white_tile(base):
    def top(l):
        v = 236 + (l - 170) * 0.18
        return np.stack([v, v, v + 3], -1)

    def side(l):
        v = 200 + (l - 120) * 0.25
        return np.stack([v + 2, v, v - 6], -1)
    return recolor(piece(base), top, side)


def sea_tile(base):
    im = np.array(piece(base)).astype(np.float32)
    m = im[..., 3] > 0
    im[m, :3] = im[m, :3] * np.array([0.82, 0.92, 1.0])
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), "RGBA")


# ------------------------------------------------------------ qué pieza va en cada casilla
TREES = {
    "negral": ["pino_negral", "pino_negral_1", "pino_negral_2", "pino_negral_3"],
    "carrasco": ["pino_carrasco", "pino_carrasco_1", "pino_carrasco_2", "pino_carrasco_3", "pino_carrasco_4"],
    "pinonero": ["pino_pinonero", "pino_pinonero_1", "pino_pinonero_2"],
    "encina": ["encina", "encina_1", "encina_2", "encina_3", "encina_4"],
    "sabina": ["sabina", "sabina_1", "sabina_2", "sabina_3"],
}
CROPS = {
    ALMENDRO: [["almendro_verde_1", "almendro_verde_2", "almendro_verde_3", "almendro"],
               ["almendro_con_fruto", "almendro_con_fruto_1", "almendro_con_fruto_2"],
               ["almendro_en_invierno_1", "almendro_en_invierno_2"]],
    OLIVO: [["olivo", "olivo_1", "olivo_2", "olivo_3"], ["olivo_centenario_1", "olivo_centenario_2"], ["olivo_joven_1", "olivo_joven_2"]],
    VINA: [["vinedo"]],
    CEREAL: [["trigo_maduro_1", "trigo_maduro_2"], ["trigo_espigado_1", "trigo_espigado_2"], ["cebada_madura_1", "cebada_madura_2"],
             ["avena_1", "avena_2"], ["centeno_1", "centeno_2"], ["siega_1", "siega_2"], ["rastrojo_con_pacas_1", "rastrojo_con_pacas_2"],
             ["rastrojo_1", "rastrojo_2"]],
    CEREAL_V: [["cereal_nacido_1", "cereal_nacido_2"], ["trigo_verde_1", "trigo_verde_2"], ["cebada_verde_1", "cebada_verde_2"]],
    BARBECHO: [["barbecho_arado_1", "barbecho_arado_2"], ["tierra_1", "tierra_2"], ["rastrojo_1", "rastrojo_2"]],
    LAVANDA: [["lavanda_1", "lavanda_2"], ["lavandin_1", "lavandin_2"]],
    HUERTA: [["prado_1", "prado_2", "nogal_1", "nogal_2", "prado_florido_1"]],
    SALVIA: [["salvia_1", "salvia_2"]],
    TOMILLO: [["tomillo_1", "tomillo_2"]],
    ROMERO: [["romero_1", "romero_2"]],
    AZAFRAN: [["oregano_1", "oregano_2"], ["hisopo_1", "hisopo_2"], ["ajedrea_1", "ajedrea_2"], ["santolina_1", "santolina_2"],
              ["aromaticas_sin_flor_1", "aromaticas_sin_flor_2"]],
}


EARTH = ["tierra_1", "tierra_2", "tierra_1", "barbecho_arado_1", "barbecho_arado_2"]


def ground_piece(c, crop, elev, i, j, edge=False):
    """Nombre de la pieza de una casilla del territorio según su suelo, su cultivo y su altura."""
    r = hsh(i, j, 1)
    if c == NIEVE or elev > 2150:
        return pick(["nieve_1", "nieve_2"], i, j) if elev > 1900 or r < 0.7 else pick(["roca_caliza_1", "roca_caliza_2"], i, j)
    if c == ROCA:
        if elev > 1950 and r < 0.35:
            return pick(["nieve_1", "nieve_2"], i, j)
        return pick(["roca_caliza_1", "roca_caliza_2", "roca_1", "roca_2", "pedregal_1"], i, j)
    if c == BOSQUE:
        # bosquetes: la especie cambia por manchas y con la altura
        z = hsh(i // (4 * K), j // (4 * K), 7)
        # más claro en las cumbres y en el borde del bosque
        thin = 0.14 + (0.4 if edge else 0) + (0.4 if elev > 1750 else 0)
        if r < thin:
            if elev > 1750:
                return pick(["pedregal_1", "pedregal_2", "matorral_2", "roca_caliza_1", "enebro_1", "suelo_de_pinar_1"], i, j, 2)
            return pick(["suelo_de_pinar_1", "suelo_de_pinar_2", "matorral_1", "coscoja_1", "espartal_1", "tierra_1"], i, j, 2)
        if elev > 1650:
            sp = "sabina" if z < 0.25 else "negral"
        elif elev > 1250:
            sp = "negral" if z < 0.45 else ("encina" if z < 0.7 else "carrasco")
        else:
            sp = "carrasco" if z < 0.45 else ("encina" if z < 0.75 else "pinonero")
        return pick(TREES[sp], i, j, 3)
    if c == DEHESA:
        if r < 0.4:
            return pick(TREES["encina"], i, j, 3)
        return pick(["prado_1", "prado_2", "espartal_1", "matorral_2"], i, j, 4)
    if c == MATORRAL:
        if elev > 1600:
            return pick(["enebro_1", "enebro_2", "sabina_1", "matorral_2", "pedregal_2", "aromaticas_sin_flor_1"], i, j, 5)
        return pick(["matorral_1", "matorral_2", "coscoja_1", "coscoja_2", "retama_en_flor_1", "retama_en_flor_2",
                     "romero_1", "tomillo_2", "espartal_1", "aromaticas_sin_flor_2", "enebro_1"], i, j, 5)
    if c == ARIDO:
        if r < 0.3:
            return pick(EARTH, i, j, 95)
        return pick(["espartal_1", "espartal_2", "estepa_1", "estepa_2", "tierra_1", "pedregal_2", "matorral_1"], i, j, 6)
    if c == CARCAVA:
        return pick(["tierra_roja_1", "tierra_roja_2", "tierra_2", "pedregal_1", "tierra_roja_1", "espartal_2"], i, j, 7)
    if c == RIBERA:
        return pick(["chopo_1", "chopo_2", "chopo_en_otono_1", "nogal_1", "prado_1", "chopo_en_otono_2", "prado_2"], i, j, 8)
    if c == AGUA:
        return pick(["agua_1", "agua_2"], i, j)
    if c in (CULTIVO, POLIGONO, PUEBLO, CARRETERA, RIO, RAMBLA):
        # parcelas sin cultivar (tierra, barbecho, pasto) y casillas sueltas de tierra
        zb = hsh(i // (3 * K), j // (3 * K), 91)
        if zb < 0.42:
            return pick(EARTH + ["prado_1", "espartal_1", "rastrojo_1", "prado_2"], i // K, j // K, 92)
        if r < 0.2:
            return pick(EARTH, i, j, 93)
        if crop in (ALMENDRO, OLIVO) and r < 0.38:
            return pick(EARTH, i, j, 94)
        if crop in CROPS:
            # parcelas: varias casillas seguidas con la misma fase
            groups = CROPS[crop]
            if crop == ALMENDRO:     # la misma estación por comarcas: casi todo verde, algo de fruto y poco de invierno
                z = hsh(i // (9 * K), j // (9 * K), 21)
                g = groups[0] if z < 0.6 else (groups[1] if z < 0.9 else groups[2])
            else:
                g = groups[int(hsh(i // (4 * K), j // (3 * K), 11 + crop) * len(groups)) % len(groups)]
            return g[(i + j) % len(g)] if len(g) <= 2 else pick(g, i // (2 * K), j // (2 * K), 12)
        if c == CULTIVO:
            g = CROPS[CEREAL][int(hsh(i // (4 * K), j // (3 * K), 11) * 8) % 8]
            return g[(i + j) % len(g)]
        return pick(["prado_1", "prado_2", "prado_florido_1", "tierra_1"], i, j, 13)
    return pick(["prado_1", "prado_2"], i, j)


TOWNS_ART = {
    "albanchez", "albox", "archivel", "barranda", "baza", "benalua", "benamaurel", "bullas", "calasparra", "caniles",
    "cantoria", "caravaca_de_la_cruz", "castillejar", "castril", "cehegin", "chirivel", "cortes_de_baza", "cullar",
    "fines", "fonelas", "freila", "galera", "gor", "guadix", "huescar", "jerez_del_marquesado", "la_calahorra",
    "macael", "maria", "moratalla", "olula_del_rio", "orce", "oria", "puebla_de_don_fadrique", "purchena",
    "purullena", "seron", "tijola", "velez_blanco", "velez_rubio", "zujar"}
ART_FILE = {"caravaca_de_la_cruz": "caravaca"}
# municipios de la lista general que no son del territorio AlVelAl (lista de Miguel, 76 municipios)
NO_MAP = {"darro", "diezma", "gobernador", "la_peza", "morelabor", "pedro_martinez"}
EXTRA_TOWNS = [("archivel", "Archivel", 38.083, -1.990), ("barranda", "Barranda", 38.043, -2.005)]
GENERIC = ["pueblo_pequeno_torre", "pueblo_pequeno_iglesia", "cortijada"]
CASAS = ["casa_azotea2_1p_1", "casa_azotea2_2p_2", "casa_azotea_1p_1", "casa_azotea_2p_2", "casa_camara_2p_1",
         "casa_camara_2p_2", "casa_casona_2p_1", "casa_casona_3p_2", "casa_corral_1p_1", "casa_corral_2p_2",
         "casa_dos_aguas_1p_1", "casa_dos_aguas_2p_2", "casa_un_agua_1p_1", "casa_un_agua_2p_2"]
CUEVAS = ["casa_cueva_1p_1", "casa_cueva_1p_2"]


def slug(s):
    import unicodedata
    return unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode().replace(" ", "_").replace("-", "_")


# ------------------------------------------------------------ datos
def load_fine(src):
    meta = json.load(open(os.path.join(src, "meta.json")))
    d = meta["detail"]
    TW, TH, DT = d["tw"], d["th"], d["tile"]
    S = 2    # un dato de cada 2
    cls = np.zeros(((TH + S - 1) // S, (TW + S - 1) // S), np.uint8)
    crop = np.zeros_like(cls); lev = np.zeros_like(cls)
    for t in d["tiles"]:
        tx, ty = map(int, t.split("_"))
        a = np.asarray(Image.open(os.path.join(src, "d", f"{t}.png")).convert("RGB"))
        y0, x0 = ty * DT, tx * DT
        ys = (-y0) % S; xs = (-x0) % S
        sub = a[ys::S, xs::S]
        r0, c0 = (y0 + ys) // S, (x0 + xs) // S
        h, w = sub.shape[:2]
        cls[r0:r0 + h, c0:c0 + w] = sub[..., 0] & 15
        crop[r0:r0 + h, c0:c0 + w] = sub[..., 0] >> 4
        lev[r0:r0 + h, c0:c0 + w] = sub[..., 2]
    return meta, cls, crop, lev, S


def dem_sampler(LAT_O, LNG_O, KX, KY, u0, v1):
    try:
        dem = np.load(os.path.join(DEM_DIR, "dem.npy")).astype(np.float32)
        z_, tx0, ty0 = [int(v) for v in np.load(os.path.join(DEM_DIR, "meta.npy"), allow_pickle=True)]
    except FileNotFoundError:
        log("sin modelo de elevación")
        return None

    def f(gx, gy):
        lng_ = LNG_O + (gx / A + u0) / KX
        lat_ = LAT_O + (v1 - gy * 2 / A) / KY
        n_ = 2 ** z_ * 256
        px_ = (lng_ + 180) / 360 * n_ - tx0 * 256
        la_ = np.radians(lat_)
        py_ = (1 - np.log(np.tan(la_) + 1 / np.cos(la_)) / math.pi) / 2 * n_ - ty0 * 256
        px_ = np.clip(px_, 0, dem.shape[1] - 1.001); py_ = np.clip(py_, 0, dem.shape[0] - 1.001)
        x0_ = px_.astype(int); y0_ = py_.astype(int); fx_ = px_ - x0_; fy_ = py_ - y0_
        return ((dem[y0_, x0_] * (1 - fx_) + dem[y0_, x0_ + 1] * fx_) * (1 - fy_)
                + (dem[y0_ + 1, x0_] * (1 - fx_) + dem[y0_ + 1, x0_ + 1] * fx_) * fy_)
    return f


def main(src, out_dir, proj_path):
    meta, cls, crop, lev, S = load_fine(src)
    d = meta["detail"]
    TU, TW, TH, u0, v1 = d["tu"], d["tw"], d["th"], d["u0"], d["v1"]
    LAT_O, LNG_O, KX, KY = meta["latO"], meta["lngO"], meta["kx"], meta["ky"]
    Wg = int(math.ceil(TW / TU * A)); Hg = int(math.ceil(TH / TU * A / 2))
    OJ = int(math.ceil(Wg / 160)) + 2
    NI = int(math.ceil((Hg / 40 + Wg / 80) / 2)) + 3
    NJ = OJ + int(math.ceil(Hg / 80)) + 3
    log("datos", cls.shape, "suelo", Wg, Hg, "casillas", NI, NJ)

    def pq(gx, gy):
        return (gy / 40 + gx / 80) / 2, (gy / 40 - gx / 80) / 2 + OJ

    def ground_xy(lat, lng):
        u = (lng - LNG_O) * KX; v = (lat - LAT_O) * KY
        return (u - u0) * A, (v1 - v) * A / 2

    def tile_of(lat, lng):
        p, q = pq(*ground_xy(lat, lng))
        return p, q

    # --- resumen de los datos en cada casilla
    R, C = cls.shape
    cc, rr = np.meshgrid((np.arange(C) * S + S / 2) / TU * A, (np.arange(R) * S + S / 2) / TU * A / 2)
    p, q = pq(cc, rr)
    idx = (np.floor(p).astype(np.int64) * NJ + np.floor(q).astype(np.int64)).ravel()
    del cc, rr, p, q
    n_all = np.bincount(idx, minlength=NI * NJ).astype(np.float32)
    cl = cls.ravel()
    frac = np.zeros((16, NI * NJ), np.float32)
    for k in range(16):
        frac[k] = np.bincount(idx, weights=(cl == k), minlength=NI * NJ)
    inside_n = n_all - frac[OUT]
    elev = np.bincount(idx, weights=np.where(cl != OUT, lev.ravel().astype(np.float32) * 35 + 17, 0), minlength=NI * NJ) / np.maximum(inside_n, 1)
    cropc = np.zeros((13, NI * NJ), np.float32)
    cr = crop.ravel()
    culti = (cl == CULTIVO) | (cl == DEHESA)
    for k in range(1, 13):
        cropc[k] = np.bincount(idx, weights=culti & (cr == k), minlength=NI * NJ)
    del cl, cr, culti, idx, cls, crop, lev
    tot = np.maximum(n_all, 1)
    frac /= tot
    inside = (inside_n / tot > 0.5).reshape(NI, NJ)
    frac = frac.reshape(16, NI, NJ)
    elev = elev.reshape(NI, NJ)
    # cultivo de cada casilla: se sortea por parcelas (4 x 3 casillas) según lo que hay en los datos,
    # así se mezclan como en el campo de verdad
    cw = cropc.reshape(13, NI, NJ)
    cw = cw / np.maximum(cw.sum(0, keepdims=True), 1e-6)
    cum = np.cumsum(cw, 0)
    pi_, pj_ = np.mgrid[0:NI, 0:NJ]
    rr_ = np.vectorize(lambda a_, b_: hsh(a_ // (4 * K), b_ // (3 * K), 77))(pi_, pj_)
    tcrop = np.argmax(cum > rr_[None], 0)
    tcrop[cropc.max(0).reshape(NI, NJ) <= 0] = 0
    keys = [AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, CULTIVO, DEHESA, RIBERA, POLIGONO, PUEBLO]
    fk = np.stack([frac[k] for k in keys])
    tcls = np.array(keys, np.uint8)[np.argmax(fk, 0)]
    # los pueblos de los datos no cuentan: se dibujan aparte
    nop = fk.copy(); nop[keys.index(PUEBLO)] = 0
    tcls = np.where(tcls == PUEBLO, np.array(keys, np.uint8)[np.argmax(nop, 0)], tcls)
    del fk, nop
    log("resumen hecho", int(inside.sum()), "casillas dentro")

    # --- cota de cada casilla
    ii, jj = np.mgrid[0:NI, 0:NJ]
    gxc = ((ii + 0.5) - (jj + 0.5 - OJ)) * 80.0
    gyc = ((ii + 0.5) + (jj + 0.5 - OJ)) * 40.0
    dem = dem_sampler(LAT_O, LNG_O, KX, KY, u0, v1)
    eo = dem(gxc, gyc) if dem else np.full((NI, NJ), 500.0)
    sea = (eo <= 0.5) & ~inside
    e = np.where(inside, elev, eo)
    e = np.where(sea, e, ndimage.uniform_filter(e, size=K + 1))
    # las sierras, más altas: por encima de 1100 m cada metro cuenta casi el doble
    e = e + np.maximum(0, e - 1100) * 0.9
    # en el borde del territorio, las dos cotas se mezclan para que no haya escalones raros
    L = np.where(sea, 0, np.clip(np.floor((e - 200) / STEP_M) + 1, 1, 200)).astype(int)
    for _ in range(3):
        pd_ = np.pad(L, 1, mode="edge")
        nb = np.stack([pd_[:-2, 1:-1], pd_[2:, 1:-1], pd_[1:-1, :-2], pd_[1:-1, 2:]])
        lone = (nb != L).all(0) & ~sea
        L = np.where(lone, np.median(nb, 0).astype(int), L)
    log("cotas", int(L.min()), int(L.max()))

    # --- embalses
    lake = np.zeros((NI, NJ), bool)
    SC = 4
    pim = Image.new("L", (NJ * SC, NI * SC), 0); pdr = ImageDraw.Draw(pim)
    for poly in RESERVOIR_POLYS.values():
        pts = [tile_of(la, ln) for la, ln in poly]
        pdr.polygon([(qq * SC, pp * SC) for pp, qq in pts], fill=255)
    pa = np.asarray(pim)[SC // 2::SC, SC // 2::SC] > 0
    lake |= pa[:NI, :NJ]
    for la, ln, rk in EMBALSES:
        pp, qq = tile_of(la, ln)
        dd = np.hypot(ii + 0.5 - pp, jj + 0.5 - qq)
        lake |= (dd <= max(1.0, rk * 0.6 * K)) & (frac[AGUA] > 0.25)
    lake &= inside
    # cada embalse, plano a la cota más baja de su orilla
    lab, nl = ndimage.label(lake)
    for k in range(1, nl + 1):
        m = lab == k
        L[m] = int(L[m].min())

    # --- ríos y caminos: cadenas de casillas unidas por los lados
    conn_r = np.zeros((NI, NJ), np.uint8); conn_c = np.zeros((NI, NJ), np.uint8)

    def chain(line, conn):
        cells = []
        for (la1, ln1), (la2, ln2) in zip(line[:-1], line[1:]):
            p1, q1 = tile_of(la1, ln1); p2, q2 = tile_of(la2, ln2)
            n = int(max(abs(p2 - p1), abs(q2 - q1)) * 4) + 1
            for k in range(n + 1):
                t = k / n
                c = (int(math.floor(p1 + (p2 - p1) * t)), int(math.floor(q1 + (q2 - q1) * t)))
                if not cells or cells[-1] != c:
                    if cells and abs(c[0] - cells[-1][0]) + abs(c[1] - cells[-1][1]) == 2:
                        cells.append((c[0], cells[-1][1]))
                    cells.append(c)
        for (a1, b1), (a2, b2) in zip(cells[:-1], cells[1:]):
            if not (0 <= a1 < NI and 0 <= b1 < NJ and 0 <= a2 < NI and 0 <= b2 < NJ):
                continue
            if a2 == a1 + 1: conn[a1, b1] |= 2; conn[a2, b2] |= 1
            elif a2 == a1 - 1: conn[a1, b1] |= 1; conn[a2, b2] |= 2
            elif b2 == b1 + 1: conn[a1, b1] |= 8; conn[a2, b2] |= 4
            elif b2 == b1 - 1: conn[a1, b1] |= 4; conn[a2, b2] |= 8
    for line in RIVERS:
        chain(line, conn_r)
    for line in ROADS:
        chain(line, conn_c)
    conn_r[~inside | lake] = 0
    conn_c[~inside | lake] = 0
    river = conn_r > 0
    # el río va por el fondo del valle
    m_ = ndimage.minimum_filter(L, size=3)
    L = np.where(river, np.minimum(L, m_ + 0), L)
    # ramblas: cauces de los datos que no son ríos
    rambla = inside & ~river & ~lake & ((frac[RAMBLA] > 0.12) | (frac[RIO] > 0.08))
    log("ríos", int(river.sum()), "caminos", int((conn_c > 0).sum()), "embalses", nl, "ramblas", int(rambla.sum()))

    # --- pueblos
    occ = np.zeros((NI, NJ), np.int32)       # 0 libre, >0 objeto
    objs = []                                  # (nombre pieza, i0, j0, na, nb, etiqueta)
    munis = json.load(open(os.path.join(HERE, "..", "..", "src", "lib", "mapa", "municipios.json")))
    towns = [(slug(m["name"]), m["name"], m["lat"], m["lng"], m.get("size", 1)) for m in munis if slug(m["name"]) not in NO_MAP]
    towns += [(s, n, la, ln, 1) for s, n, la, ln in EXTRA_TOWNS]

    def town_art(s, k):
        if s in TOWNS_ART:
            return ART_FILE.get(s, s)
        return None
    plan = []
    for s, name, la, ln, size in towns:
        art = town_art(s, 0)
        plan.append([s, name, la, ln, size, art])
    # genéricos: se reparten para que dos vecinos no repitan
    gen_ix = 0
    for t in sorted(plan, key=lambda t: (t[2], t[3])):
        if t[5] is None:
            t[5] = GENERIC[gen_ix % 3]
            gen_ix += 1
    # los grandes primero; los demás se apartan lo justo
    plan.sort(key=lambda t: (-(slab(t[5])[0] * slab(t[5])[1]), t[0]))
    placed = {}

    def fits(i0, j0, na, nb, gap):
        if i0 - gap < 0 or j0 - gap < 0 or i0 + na + gap > NI or j0 + nb + gap > NJ:
            return False
        if occ[i0 - gap:i0 + na + gap, j0 - gap:j0 + nb + gap].any():
            return False
        return bool(inside[i0:i0 + na, j0:j0 + nb].mean() > 0.6) and not lake[i0:i0 + na, j0:j0 + nb].any()

    def place(art, p0, q0, label, gap=3, maxr=12 * K):
        A_, B_, _ = slab(art)
        na, nb = max(1, math.ceil(A_ - 0.05)), max(1, math.ceil(B_ - 0.05))
        bi, bj = int(round(p0 - na / 2)), int(round(q0 - nb / 2))
        best = None
        for r in range(0, maxr + 1):
            cand = []
            for di in range(-r, r + 1):
                for dj in range(-r, r + 1):
                    if max(abs(di), abs(dj)) != r:
                        continue
                    if fits(bi + di, bj + dj, na, nb, gap):
                        cand.append((di * di + dj * dj, bi + di, bj + dj))
            if cand:
                best = min(cand)
                break
        if best is None:
            return None
        _, i0, j0 = best
        k = len(objs) + 1
        occ[i0:i0 + na, j0:j0 + nb] = k
        objs.append((art, i0, j0, na, nb, label))
        return (i0, j0, na, nb)
    moved = []
    hamlets = []
    for s, name, la, ln, size, art in plan:
        p0, q0 = tile_of(la, ln)
        big = s in TOWNS_ART
        r_ = place(art, p0, q0, name, maxr=12 * K if big else 4 * K)
        if r_ is None:
            r_ = place(art, p0, q0, name, gap=1, maxr=12 * K if big else 4 * K)
        if r_ is None:
            hamlets.append((s, name, p0, q0))
            continue
        i0, j0, na, nb = r_
        dkm = math.hypot(i0 + na / 2 - p0, j0 + nb / 2 - q0) / K
        if dkm > 1.5:
            moved.append((name, round(dkm, 1)))
        placed[s] = objs[-1]
    # los núcleos que no caben como pueblo: un caserío de 2 o 3 casas sueltas
    for s, name, p0, q0 in hamlets:
        got = []
        for k in range(3 if hsh(len(name), 5) < 0.5 else 2):
            art = pick(CASAS, len(name), k, 41)
            r_ = place(art, p0 + (k % 2) * 1.2, q0 + (k // 2) * 1.2 - (k % 2) * 0.6, name if k == 0 else None, gap=1, maxr=10 * K)
            if r_:
                got.append(objs[-1])
        if got:
            placed[s] = got[0]
        else:
            log("sin sitio:", name)
    log("caseríos", [h[1] for h in hamlets])
    log("pueblos", len(placed), "apartados >1.5 km:", moved)
    names_of = {s: name for s, name, *_ in plan}
    town_mask = occ > 0
    near_town = ndimage.binary_dilation(town_mask, iterations=4 * K)
    # los pueblos se asientan: el suelo de debajo, plano
    for art, i0, j0, na, nb, _ in objs:
        m = L[i0:i0 + na, j0:j0 + nb]
        L[i0:i0 + na, j0:j0 + nb] = int(np.median(m))
    # que la montaña de delante no tape el pueblo: el terreno de delante baja como mucho
    # hasta un escalón por encima del pueblo, y se va levantando poco a poco al alejarse
    for art, i0, j0, na, nb, _ in objs:
        lt = int(L[i0, j0]); D = 6 * K
        i1, j1 = i0 + na - 1, j0 + nb - 1
        for i in range(max(0, i0 - D), min(NI, i1 + D + 1)):
            for j in range(max(0, j0 - D), min(NJ, j1 + D + 1)):
                if occ[i, j] or not (i > i1 or j > j1):
                    continue
                di = max(0, i0 - i, i - i1); dj = max(0, j0 - j, j - j1)
                L[i, j] = min(L[i, j], lt + 2 * max(di, dj))
    conn_c[town_mask] = 0; conn_r[town_mask] = 0; river &= ~town_mask

    # --- naves, almazaras, cortijos y casas cueva
    def scatter(names, cond, every, seed, gap=1):
        cand = np.argwhere(cond)
        n = 0
        for i, j in cand:
            if hsh(i, j, seed) * every >= 1:
                continue
            art = pick(names, i, j, seed + 1)
            A_, B_, _ = slab(art)
            na, nb = math.ceil(A_ - 0.05), math.ceil(B_ - 0.05)
            i0, j0 = i - na // 2, j - nb // 2
            if fits(i0, j0, na, nb, gap) and not river[i0 - 1:i0 + na + 1, j0 - 1:j0 + nb + 1].any() \
                    and (conn_c[i0:i0 + na, j0:j0 + nb] == 0).all() and np.ptp(L[i0:i0 + na, j0:j0 + nb]) <= 1:
                occ[i0:i0 + na, j0:j0 + nb] = len(objs) + 1
                objs.append((art, i0, j0, na, nb, None))
                L[i0:i0 + na, j0:j0 + nb] = int(np.median(L[i0:i0 + na, j0:j0 + nb]))
                n += 1
        return n
    ring = ndimage.binary_dilation(town_mask, iterations=3 * K) & ~ndimage.binary_dilation(town_mask, iterations=K)
    olive = tcrop == OLIVO
    n1 = scatter(["almazara"], ring & olive & inside, 14 * K * K // 4, 31)
    n2 = scatter(["nave_agricola", "almacen_con_silos", "nave_ganadera"], ring & inside & (tcls == CULTIVO), 24 * K * K // 4, 33)
    n3 = scatter(["nave_agricola", "almacen_con_silos"], inside & (frac[POLIGONO] > 0.15), 8 * K * K // 4, 35)
    agri = inside & ~near_town & np.isin(tcls, [CULTIVO, DEHESA]) & ~rambla
    n4 = scatter(CASAS, agri, 80 * K * K // 4, 37)
    guadix_baza = (ii > 0)  # todo; se filtra por cárcavas
    n5 = scatter(CUEVAS, inside & (tcls == CARCAVA) & ndimage.binary_dilation(town_mask, iterations=8 * K) & guadix_baza, 18 * K * K // 4, 39)
    log("almazaras", n1, "naves", n2 + n3, "cortijos", n4, "cuevas", n5)

    # --- pieza de cada casilla
    forest = tcls == BOSQUE
    fedge = forest & ~ndimage.binary_erosion(forest, iterations=K)
    names = np.empty((NI, NJ), object)
    for i in range(NI):
        for j in range(NJ):
            if not inside[i, j]:
                names[i, j] = "~mar" if sea[i, j] else "~blanco"
            elif lake[i, j]:
                names[i, j] = pick(["agua_1", "agua_2"], i, j)
            elif river[i, j] or conn_c[i, j]:
                names[i, j] = "~conn"
            elif rambla[i, j]:
                names[i, j] = pick(["rambla_1", "rambla_2"], i, j)
            else:
                e_ = elev[i, j]
                names[i, j] = ground_piece(int(tcls[i, j]), int(tcrop[i, j]), e_, i, j, bool(fedge[i, j]))
    # alrededor de los pueblos, nada alto pegado a las casas: prado y huertas
    for i, j in np.argwhere(ndimage.binary_dilation(town_mask, iterations=1) & ~town_mask & inside):
        nm = names[i, j]
        if isinstance(nm, str) and nm.startswith(("pino", "encina", "sabina", "chopo", "nogal")):
            names[i, j] = pick(["prado_1", "prado_2", "prado_florido_1"], i, j)

    # --- piezas ya preparadas
    gen = {}

    def get_tile(i, j):
        nm = names[i, j]
        if nm == "~blanco":
            k = ("w", int(hsh(i, j) * 2))
            if k not in gen:
                gen[k] = white_tile(["prado_1", "prado_2"][k[1]])
            return gen[k]
        if nm == "~mar":
            k = ("m", int(hsh(i, j) * 2))
            if k not in gen:
                gen[k] = sea_tile(["agua_1", "agua_2"][k[1]])
            return gen[k]
        if nm == "~conn":
            cr_, cc_ = int(conn_r[i, j]), int(conn_c[i, j])
            lr = [b for b in range(4) if cr_ >> b & 1]; lc = [b for b in range(4) if cc_ >> b & 1]
            base = pick(["prado_1", "prado_2"], i, j)
            if lr and lc:
                k = ("p", tuple(lr), tuple(lc), base)
                if k not in gen:
                    gen[k] = conn_tile(base, (lr, lc), "puente", 3)
            elif lr:
                k = ("r", tuple(lr), base)
                if k not in gen:
                    gen[k] = conn_tile(base, lr, "rio", 3)
            else:
                k = ("c", tuple(lc), base)
                if k not in gen:
                    gen[k] = conn_tile(base, lc, "camino", 3)
            return gen[k]
        return piece(nm)

    # --- lienzo
    Lmax = int(L.max())
    RT = Lmax * LP + 260
    W = Wg; H = Hg + RT + 80
    log("lienzo", W, H)
    soil = {}

    def soil_block(i, j):
        nm = names[i, j]
        k = "w" if nm == "~blanco" else ("m" if nm == "~mar" else "t")
        if k not in soil:
            soil[k] = white_tile("tierra_1") if k == "w" else (sea_tile("agua_1") if k == "m" else piece("tierra_1"))
        return soil[k]

    def top_xy(i, j, lv):
        return (i - (j - OJ)) * 80, (i + (j - OJ)) * 40 + RT - lv * LP

    def visible(i, j):
        x, y = top_xy(i, j, L[i, j])
        return -200 < x < W + 200 and -400 < y < H + 100

    # orden de dibujo: de atrás adelante; cada objeto grande entre las casillas de detrás y las de delante
    items = []
    obj_key = {}
    for k, (art, i0, j0, na, nb, _) in enumerate(objs, 1):
        obj_key[k] = i0 + j0 + (na + nb) / 2 - 1
    key = (ii + jj).astype(np.float32)
    # casillas pegadas a un objeto: delante o detrás de él
    for k, (art, i0, j0, na, nb, _) in enumerate(objs, 1):
        c = obj_key[k]
        a0, a1, b0, b1 = max(0, i0 - 3), min(NI, i0 + na + 3), max(0, j0 - 3), min(NJ, j0 + nb + 3)
        for i in range(a0, a1):
            for j in range(b0, b1):
                if occ[i, j]:
                    continue
                df = max(i - (i0 + na - 1), j - (j0 + nb - 1)); db = max(i0 - i, j0 - j)
                if df > 0 and db <= 0:
                    key[i, j] = max(key[i, j], c + 0.25)
                elif db > 0 and df <= 0:
                    key[i, j] = min(key[i, j], c - 0.25)
    for i in range(NI):
        for j in range(NJ):
            if not visible(i, j):
                continue
            if occ[i, j]:
                k = occ[i, j]
                items.append((obj_key[k] - 0.5, i, 0, i, j))     # suelo debajo del objeto
            else:
                items.append((float(key[i, j]), i, 0, i, j))
    for k, (art, i0, j0, na, nb, _) in enumerate(objs, 1):
        items.append((obj_key[k], i0 + na, 1, -k, 0))
    items.sort(key=lambda t: (t[0], t[1], t[2]))
    log("a dibujar", len(items))

    def front_min(i, j):
        m = L[i, j]
        for di, dj in ((1, 0), (0, 1), (1, 1)):
            a_, b_ = i + di, j + dj
            m = min(m, L[a_, b_] if a_ < NI and b_ < NJ else 0)
        return m
    # primero, la lista de dibujos en orden; luego se pintan por franjas (el mapa entero no cabe en memoria)
    ops = []
    for kk, _, typ, a_, b_ in items:
        if typ == 0:
            i, j = a_, b_
            lv = int(L[i, j])
            lo = front_min(i, j)
            sb = soil_block(i, j)
            for l_ in range(max(lo, lv - 200), lv):
                x, y = top_xy(i, j, l_)
                ops.append((sb, x - 80, y))
            t = gen.setdefault(("g", 0), piece("prado_1")) if occ[i, j] else get_tile(i, j)
            x, y = top_xy(i, j, lv)
            ops.append((t, x - 80, y - (t.height - (TH_ + SIDE))))
        else:
            art, i0, j0, na, nb, _ = objs[-a_ - 1]
            A_, B_, yt = slab(art)
            sp = piece(art)
            lv = int(L[i0, j0])
            ci, cj = i0 + na / 2, j0 + nb / 2
            cx = (ci - (cj - OJ)) * 80; cy = (ci + (cj - OJ)) * 40 + RT - lv * LP
            sx = cx - (80 * B_ + (A_ - B_) * 40); sy = cy - (yt + (A_ + B_) * 20)
            ops.append((sp, int(round(sx)), int(round(sy))))
    del items
    oy = np.array([o[2] for o in ops], np.int64); oh = np.array([o[0].height for o in ops], np.int64)
    ox = np.array([o[1] for o in ops], np.int64); ow = np.array([o[0].width for o in ops], np.int64)
    log("dibujos", len(ops))

    os.makedirs(out_dir, exist_ok=True)
    tdir = os.path.join(out_dir, "t")
    os.makedirs(tdir, exist_ok=True)
    for f in os.listdir(tdir):
        os.remove(os.path.join(tdir, f))
    BH = TILE * 4
    over = Image.new("RGBA", (W // OV, (H + OV - 1) // OV), (0, 0, 0, 0))
    alpha4 = np.zeros(((H + 3) // 4, (W + 3) // 4), bool)
    tiles = []
    for y0 in range(0, H, BH):
        bh = min(BH, H - y0)
        band = Image.new("RGBA", (W, bh), (0, 0, 0, 0))
        sel = np.nonzero((oy < y0 + bh) & (oy + oh > y0) & (ox < W) & (ox + ow > 0))[0]
        for n_ in sel:
            im_, x_, y_ = ops[n_]
            band.paste(im_, (int(x_), int(y_ - y0)), im_)
        arr = np.asarray(band)
        alpha4[y0 // 4:y0 // 4 + (bh + 3) // 4] = arr[::4, ::4, 3] > 200
        over.paste(band.resize((W // OV, max(1, bh // OV)), Image.LANCZOS), (0, y0 // OV))
        for r in range(bh // TILE + (1 if bh % TILE else 0)):
            for c in range((W + TILE - 1) // TILE):
                a = arr[r * TILE:(r + 1) * TILE, c * TILE:(c + 1) * TILE]
                if not a[..., 3].any():
                    continue
                t = np.zeros((TILE, TILE, 4), np.uint8); t[:a.shape[0], :a.shape[1]] = a
                name_ = f"{c}_{y0 // TILE + r}"
                Image.fromarray(t, "RGBA").save(os.path.join(tdir, f"{name_}.webp"), "WEBP", lossless=True, method=4)
                tiles.append(name_)
        del arr, band
        log("franja", y0, "de", H, "trozos", len(tiles))
    over.save(os.path.join(out_dir, "mapa.webp"), "WEBP", quality=88, method=6)
    log("trozos", len(tiles))
    # zonas del paisaje (natural, agrícola, económica), casilla a casilla, a la medida de la vista de lejos
    zone = np.zeros((NI, NJ), np.uint8)
    nat = np.isin(tcls, [AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, RIBERA]) | lake | river | rambla
    zone[nat] = 1
    zone[np.isin(tcls, [CULTIVO, DEHESA]) & ~river & ~lake & ~rambla] = 2
    zone[(occ > 0) | (tcls == POLIGONO)] = 3
    zone[~inside] = 0
    ZC = {1: (46, 125, 50, 255), 2: (217, 164, 65, 255), 3: (154, 65, 36, 255)}
    for zid, zname in ((1, "natural"), (2, "combinada"), (3, "economica")):
        zim = Image.new("RGBA", (W // OV, H // OV), (0, 0, 0, 0)); zd = ImageDraw.Draw(zim)
        for i, j in np.argwhere(zone == zid):
            x, y = top_xy(i, j, L[i, j])
            zd.polygon([(x / OV, y / OV), ((x + 80) / OV, (y + 40) / OV), (x / OV, (y + 80) / OV), ((x - 80) / OV, (y + 40) / OV)], fill=ZC[zid])
        zim.save(os.path.join(out_dir, f"zona-{zname}.png"), optimize=True)
    # rejilla de escalones para colocar puntos: '0' fuera, si no chr(49 + escalón)
    k = int(16 * K)
    gys, gxs = np.mgrid[0:Hg:k, 0:Wg:k].astype(np.float32)
    pp, qq = pq(gxs + k / 2, gys + k / 2)
    pi_ = np.clip(np.floor(pp).astype(int), 0, NI - 1); qi_ = np.clip(np.floor(qq).astype(int), 0, NJ - 1)
    gin = inside[pi_, qi_]; gl = L[pi_, qi_]
    grid = "".join(chr(49 + int(l)) if i_ else "0" for i_, l in zip(gin.ravel(), gl.ravel()))
    proj = {
        "latO": LAT_O, "lngO": LNG_O, "kx": KX, "ky": KY, "a": A, "u0": u0, "v1": v1, "mx": 0, "rt": RT, "lp": LP,
        "width": W, "height": H,
        "tiles": {"size": TILE, "cols": (W + TILE - 1) // TILE, "rows": (H + TILE - 1) // TILE, "list": ",".join(tiles)},
        "grid": {"k": k, "cols": int(gin.shape[1]), "rows": int(gin.shape[0]), "d": grid},
    }
    # dónde ha quedado cada pueblo (para poner su nombre encima)
    tw = {}
    for s_, (art, i0, j0, na, nb, _) in placed.items():
        lv = int(L[i0, j0]); ci, cj = i0 + na / 2, j0 + nb / 2
        tw[names_of[s_]] = [round((ci - (cj - OJ)) * 80), round((ci + (cj - OJ)) * 40 + RT - lv * LP)]
    proj["towns"] = tw
    a_ = alpha4
    first_ = np.argmax(a_, 0); last_ = a_.shape[0] - 1 - np.argmax(a_[::-1], 0); cols_ = a_.any(0)
    top_, bot_ = int(first_[cols_].max()), int(last_[cols_].min())
    full_ = a_[top_:bot_ + 1].all(0)
    left_, right_ = int(np.argmax(full_)), int(a_.shape[1] - 1 - np.argmax(full_[::-1]))
    proj["safe"] = [(left_ + 1) * 4, (top_ + 1) * 4, (right_ - 1) * 4, (bot_ - 1) * 4]
    json.dump(proj, open(proj_path, "w"), separators=(",", ":"))
    log("ok", W, H, "seguro", proj["safe"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
