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
from mapa_rios import RIVERS, EMBALSES, RESERVOIR_POLYS  # noqa: E402
from mapa_red import mask_of  # noqa: E402

PZ = os.path.join(HERE, "piezas")
DEM_DIR = os.environ.get("MAPA_DEM", "/home/user/work/dem")
T0 = time.time()

# (18-12) el margen de arriba no cambia aunque baje el pico más alto: si cambiara, se moverían todos los trozos
# del mapa y habría que volver a subirlos todos (unos 100 MB)
LMAX_FIJO = 200
TW_, TH_ = 160, 80            # casilla: rombo de 160 x 80 píxeles
SIDE = 24                     # grosor del bloque de tierra de una casilla
LP = 24                       # píxeles que sube cada escalón
STEP_M = 25.0                 # metros de cada escalón (montañas más altas)
K = 4                         # casillas por km (cada casilla, un cuarto de km de lado)
A = 80 * math.sqrt(2) * K     # píxeles por km en horizontal
TILE = 512
OV = 16
MARGEN_KM = 14.0              # borde blanco/mar alrededor (para poder alejar más)
PLANO_JSON = os.path.join(HERE, "..", "..", "data", "mapa", "plano_carreteras.json")
PROL = 1                      # (Miguel, 16-12: la vía acaba en el borde) solo para saber dónde va el cartel
MOLINOS_JSON = os.path.join(HERE, "..", "..", "data", "mapa", "molinos.json")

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


@lru_cache(None)
def piece_sin_peana(name):
    """La pieza grande (pueblo) sin las paredes de tierra de su peana: solo su suelo de arriba y lo que hay encima.
    Así el pueblo asienta en el terreno como una casilla más, sin quedar como un bloque recortado (Miguel, 14-12)."""
    im = np.array(piece(name))
    A_, B_, yt = slab(name)
    H, W = im.shape[:2]
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    a = ((y + 0.5 - yt) / 40 + (x + 0.5 - 80 * B_) / 80) / 2
    b = ((y + 0.5 - yt) / 40 - (x + 0.5 - 80 * B_) / 80) / 2
    fuera = (a > A_ + 0.012) | (b > B_ + 0.012)
    # lo que queda por debajo del rombo es pared de la peana (las casas del borde están encima del rombo)
    im[fuera, 3] = 0
    return Image.fromarray(im)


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
    if c == AGUA:      # el agua de verdad (embalses, ríos) va aparte; aquí ya no llega
        return pick(["prado_1", "prado_2"], i, j)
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
    M_ = MARGEN_KM
    u0 = u0 - M_; v1 = v1 + M_
    Wg = int(math.ceil((TW / TU + 2 * M_) * A)); Hg = int(math.ceil((TH / TU + 2 * M_) * A / 2))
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
    cc, rr = np.meshgrid((np.arange(C) * S + S / 2) / TU * A + M_ * A, (np.arange(R) * S + S / 2) / TU * A / 2 + M_ * A / 2)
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
    # el agua de los datos de suelo solo vale en los embalses: fuera de ellos, lo que haya debajo
    nop[keys.index(AGUA)] = 0
    sin_agua = np.array(keys, np.uint8)[np.argmax(nop, 0)]
    sin_agua[nop.max(0) <= 0] = CULTIVO        # casillas que en los datos son solo agua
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
    # Miguel (12-12): sobran lagos. Fuera de los embalses no hay agua (antes salían charcas sueltas, p. ej. junto a Serón)
    tcls = np.where((tcls == AGUA) & ~lake, sin_agua, tcls)
    # cada embalse, plano a la cota más baja de su orilla
    lab, nl = ndimage.label(lake)
    for k in range(1, nl + 1):
        m = lab == k
        L[m] = int(L[m].min())

    # --- ríos y caminos: cadenas de casillas unidas por los lados
    conn_r = np.zeros((NI, NJ), np.uint8); conn_c = np.zeros((NI, NJ), np.uint8)

    def cells_of(line):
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
        return cells

    def chain(line, conn, cells=None):
        if cells is None:
            cells = cells_of(line)
        for (a1, b1), (a2, b2) in zip(cells[:-1], cells[1:]):
            if not (0 <= a1 < NI and 0 <= b1 < NJ and 0 <= a2 < NI and 0 <= b2 < NJ):
                continue
            if a2 == a1 + 1: conn[a1, b1] |= 2; conn[a2, b2] |= 1
            elif a2 == a1 - 1: conn[a1, b1] |= 1; conn[a2, b2] |= 2
            elif b2 == b1 + 1: conn[a1, b1] |= 8; conn[a2, b2] |= 4
            elif b2 == b1 - 1: conn[a1, b1] |= 4; conn[a2, b2] |= 8
    for line in RIVERS:
        chain(line, conn_r)
    # carreteras (Miguel, 16-12): el plano simplificado de data/mapa/plano_carreteras.json es la fuente de verdad.
    # Cada celda trae sus salidas (bits 1=i-, 2=i+, 4=j-, 8=j+, como mapa_red.py) y su clase; no se añade ni se quita
    # ningún tramo. Antes se trazaban desde OpenStreetMap (data/mapa/carreteras.geojson.json), que queda solo como referencia.
    road_cls = np.zeros((NI, NJ), np.uint8)    # 3 autovía, 2 carretera, 1 carretera local (se dibuja como camino de tierra)
    plano = json.load(open(PLANO_JSON))
    pc_ = plano["casillas"]
    if (pc_["oj"], pc_["ni"], pc_["nj"]) != (OJ, NI, NJ):
        raise SystemExit(f"el plano de carreteras es de otra rejilla ({pc_}) que la de este mapa ({OJ}, {NI}, {NJ})")
    RK = {"autovia": 3, "carretera": 2, "carretera_local": 1}
    plano_bits = {}
    for i_, j_, bits_, cl_ in plano["celdas"]:
        conn_c[i_, j_] = bits_; road_cls[i_, j_] = RK[cl_]
        plano_bits[(i_, j_)] = (int(bits_), RK[cl_])
    rotonda = np.zeros((NI, NJ), bool)
    for i_, j_ in plano["rotondas"]:
        rotonda[i_, j_] = True
    salidas = {txt: (int(a_), int(b_)) for txt, (a_, b_) in plano["salidas"].items()}
    log("carreteras del plano", len(plano_bits), "casillas,", int(rotonda.sum()), "rotondas,", len(salidas), "salidas")
    # Salidas del territorio: la vía sigue recta hacia fuera (por el lado más corto, mejor sin girar) hasta salir del
    # territorio; ahí acaba (Miguel, 16-12: nada de vías por fuera) y, pegado al final, su cartel.
    D4 = {1: (-1, 0), 2: (1, 0), 4: (0, -1), 8: (0, 1)}
    OPP4 = {1: 2, 2: 1, 4: 8, 8: 4}
    prolongas = []           # (texto, clase, bit hacia fuera, casillas de fuera)
    for txt, (si, sj) in salidas.items():
        bits_, rk_ = plano_bits[(si, sj)]
        recto = OPP4[bits_] if bits_ in OPP4 else None
        opciones = []
        for o_, (di, dj) in D4.items():
            if bits_ & o_:
                continue
            k_ = 0
            while 0 <= si + k_ * di < NI and 0 <= sj + k_ * dj < NJ and inside[si + k_ * di, sj + k_ * dj] and k_ < 40:
                k_ += 1
            opciones.append((k_, o_ != recto, o_))
        k_, _, o_ = min(opciones)
        di, dj = D4[o_]
        a_, b_ = si, sj
        for _ in range(k_ - 1):            # casillas que aún son del territorio: la misma vía, sin cambios de clase
            conn_c[a_, b_] |= o_
            a_, b_ = a_ + di, b_ + dj
            conn_c[a_, b_] |= OPP4[o_]; road_cls[a_, b_] = rk_
        conn_c[a_, b_] |= o_               # la última apunta fuera
        fuera_ = [(a_ + di * n_, b_ + dj * n_) for n_ in range(1, PROL + 1)]
        fuera_ = [c_ for c_ in fuera_ if 0 <= c_[0] < NI and 0 <= c_[1] < NJ]
        prolongas.append((txt, int(rk_), o_, fuera_))
        if k_ > 1:
            log("salida", txt, ": la vía sigue", k_ - 1, "casillas hasta el borde")
    conn_r[~inside | lake] = 0
    perdidas = int((~inside & (conn_c > 0)).sum())
    if perdidas:
        log("AVISO: casillas del plano fuera del territorio (no se dibujan):", perdidas)
    conn_c[~inside] = 0      # en los embalses no se quitan: la vía los cruza por un puente (A-315 en el Negratín)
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
    # Miguel (17-12): pueblos que se apartan unas casillas (di, dj) de su sitio. Dólar y Huéneja, hacia el SO (+j),
    # fuera de la autovía (que pasa por j ≈ 790-793); la sierra de delante se rebaja para que se vean (BAJA_DELANTE)
    MUEVE_PUEBLO = {"Dólar": (0, 3), "Huéneja": (0, 9)}
    # Miguel (18-12): Macael y Olula del Río quedaban enterrados (el terreno de al lado, más alto que el pueblo, tapaba
    # parte del dibujo). Se suben y el terreno de alrededor sube en rampa hasta ellos, sin escalón ni corte en el borde
    SUBE_PUEBLO = {"Macael", "Olula del Río", "Tíjola", "Bayarque"}
    for s, name, la, ln, size, art in plan:
        p0, q0 = tile_of(la, ln)
        p0 += MUEVE_PUEBLO.get(name, (0, 0))[0]; q0 += MUEVE_PUEBLO.get(name, (0, 0))[1]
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
        if name in MUEVE_PUEBLO:
            log("pueblo movido:", name, "en", (i0, j0, na, nb))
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
    # Miguel (14-12): en el borde de abajo del territorio (Guadix con Sierra Nevada) las montañas de fuera, que quedan
    # delante en la vista, tapaban a mordiscos el borde. Fuera y delante del territorio, el terreno arranca a la altura
    # del borde y sube de escalón en escalón
    d_in, (ni_, nj_) = ndimage.distance_transform_edt(~inside, return_indices=True)
    delante_t = ~inside & ((ii + jj) > (ni_ + nj_))
    tope = L[ni_, nj_].astype(np.int32) + np.maximum(0, np.ceil(d_in).astype(np.int32) - 1)
    L_sin_tope = L.copy()
    L = np.where(delante_t, np.minimum(L, tope), L).astype(L.dtype)
    # Miguel (18-12): Sierra Nevada con su forma de siempre, pero escalada para que sus cumbres lleguen a la línea que
    # marcó (data/mapa/sierra_nevada_cumbres.json) y no tapen los pueblos. Por delante de los pueblos de la sierra, lo que
    # sube por encima de la altura de esos pueblos se multiplica por un factor que cambia poco a poco (cerca de la línea,
    # más bajo; lejos, casi entero), el justo para que nada pase de la línea. Pasados los extremos, el factor se va
    # soltando poco a poco: sin caídas artificiales.
    PUEBLOS_SIERRA = {"Policar", "Cogollos de Guadix", "Lugros", "Jérez del Marquesado", "Lanteira", "Alquife", "Aldeire", "La Calahorra", "Ferreira",
                      "Dólar", "Huéneja"}
    ref_ = sorted(((pi_ - (pj_ - OJ)) * 80.0, (pi_ + (pj_ - OJ)) * 40.0, float(np.median(L[pi_:pi_ + na_, pj_:pj_ + nb_])))
                  for art_, pi_, pj_, na_, nb_, lbl_ in objs if lbl_ in PUEBLOS_SIERRA)
    with open(os.path.join(HERE, "..", "..", "data", "mapa", "sierra_nevada_cumbres.json"), encoding="utf-8") as f_:
        CUMBRES = np.array(json.load(f_)["puntos"], float)
    zona_sierra = np.zeros((NI, NJ), bool)
    if ref_:
        rx_ = np.array([r[0] for r in ref_]); ry_ = np.array([r[1] for r in ref_]); rl_ = np.array([r[2] for r in ref_])
        sxs_ = (ii - (jj - OJ)) * 80.0
        sys_ = (ii + (jj - OJ)) * 40.0
        lref_ = np.interp(sxs_, rx_, rl_)
        yb_ = np.interp(sxs_, CUMBRES[:, 0], CUMBRES[:, 1])
        # filas por delante de la línea (a la altura de los pueblos); la zona empieza 8 filas antes de la línea
        filas_ = (sys_ - lref_ * LP - yb_) / 40.0 + 8
        # fuera del territorio, la sierra recupera su altura de verdad (sin el tope del borde) para que se vea entera
        # hasta la línea; se escala igual que lo de dentro. Pasados los extremos, vuelve poco a poco al tope.
        fx_ = np.maximum(CUMBRES[0, 0] - 2000 - sxs_, sxs_ - CUMBRES[-1, 0] - 2000).clip(min=0) / 8000.0
        w_ = 1 - np.clip(fx_, 0, 1) ** 1.5
        rec_ = delante_t & (filas_ > 0)
        L = np.where(rec_, np.round(L + (L_sin_tope.astype(np.float64) - L) * w_), L).astype(L.dtype)
        zona_ = (filas_ > 0) & (L > lref_) & ~(occ > 0)
        # el factor de cada casilla: el mayor que la deja por debajo de la línea; luego se suaviza (primero el mínimo de
        # las de alrededor y después la media) para que la sierra conserve su forma, sin escalones ni fachadas
        from scipy.ndimage import minimum_filter, gaussian_filter
        req_ = np.where(zona_, (sys_ - yb_ - lref_ * LP) / np.maximum((L - lref_) * LP, 1e-6), 1.0)
        rq_ = np.clip(req_, 0.0, 1.0)
        fc_ = gaussian_filter(minimum_filter(rq_, size=7), sigma=3)
        for _ in range(2):                       # que nada asome: se vuelve a recortar y a suavizar un poco
            fc_ = gaussian_filter(np.minimum(fc_, rq_), sigma=1.5)
        fc_ = np.minimum(fc_, rq_ + 0.04)
        # pasados los extremos de la línea (más 2 km), el factor vuelve a 1 en 8 km
        # además entra poco a poco: de nada 8 filas antes de la línea a todo en la línea (sin paredes en el borde)
        f_ = 1.0 - (1.0 - np.clip(fc_, 0.1, 1.0)) * w_ * np.clip(filas_ / 8.0, 0, 1)
        lejos_ = zona_ & (sys_ - lref_ * LP > yb_ + 80)
        if os.environ.get("MAPA_DEBUG_SIERRA"):
            asoma_ = zona_ & (w_ > 0.999) & (sys_ - (lref_ + (L - lref_) * f_) * LP < yb_ - 48)
            log("debug: casillas que asoman más de 2 escalones sobre la línea:", int(asoma_.sum()))
        baja_ = zona_ & (f_ < 1.0)
        zona_sierra = (rec_ | zona_) & (w_ > 0)
        L = np.where(baja_, np.round(lref_ + (L - lref_) * f_), L).astype(L.dtype)
        log("Sierra Nevada: escalada en", int(baja_.sum()), "casillas; factor medio delante de la línea",
            round(float(f_[lejos_].mean()), 2) if lejos_.any() else None)
    # los pueblos se asientan: el suelo de debajo, plano
    for art, i0, j0, na, nb, lbl_ in objs:
        m = L[i0:i0 + na, j0:j0 + nb]
        # Miguel (14-12): el pueblo, al mismo nivel que el terreno de alrededor, como una baldosa más. Los pueblos
        # movidos a una ladera (17-12) se asientan abajo, para que no queden subidos en un pedestal
        L[i0:i0 + na, j0:j0 + nb] = int(np.percentile(m, 10) if lbl_ in MUEVE_PUEBLO else np.median(m))
        if lbl_ in SUBE_PUEBLO:
            # a la altura de lo más alto que tiene pegado (2 casillas alrededor), y una rampa de 1 escalón por casilla
            anillo = L[max(0, i0 - 2):i0 + na + 2, max(0, j0 - 2):j0 + nb + 2]
            lt = max(int(L[i0, j0]), int(anillo.max()))
            log("sube pueblo:", lbl_, (i0, j0, na, nb), "de", int(L[i0, j0]), "a", lt)
            L[i0:i0 + na, j0:j0 + nb] = lt
            R_ = 10
            a0, a1, b0, b1 = max(0, i0 - R_), min(NI, i0 + na + R_), max(0, j0 - R_), min(NJ, j0 + nb + R_)
            si, sj = np.mgrid[a0:a1, b0:b1]
            dd = np.maximum(np.maximum(np.maximum(i0 - si, si - (i0 + na - 1)), 0), np.maximum(np.maximum(j0 - sj, sj - (j0 + nb - 1)), 0))
            sub = L[a0:a1, b0:b1]
            libre = ~(occ[a0:a1, b0:b1] > 0)
            sub[libre] = np.maximum(sub[libre], (lt - dd[libre]).astype(sub.dtype))
    # alrededor del pueblo, una casilla a su mismo nivel (si el desnivel es pequeño): sin escalones ni peana recortada
    for art, i0, j0, na, nb, _ in objs:
        lt = int(L[i0, j0])
        for i in range(max(0, i0 - 1), min(NI, i0 + na + 1)):
            for j in range(max(0, j0 - 1), min(NJ, j0 + nb + 1)):
                if not occ[i, j] and abs(int(L[i, j]) - lt) <= 2:
                    L[i, j] = lt
    # que la montaña de delante no tape el pueblo: el terreno de delante baja hasta la altura del pueblo
    # y se va levantando poco a poco al alejarse
    # Miguel (16-12): antes el recorte acababa en seco en un cuadrado de 6 km y, junto a las sierras, dejaba «bocados»
    # (paredes rectas que no son del relieve). Ahora el tope sube cada vez más deprisa al alejarse y de lado, así que
    # se junta solo con el terreno, sin cortes
    # Miguel (17-12): delante de Dólar la sierra se rebaja más y más lejos, lo justo para que el pueblo se vea
    BAJA_DELANTE = {"Dólar", "Huéneja"}
    for art, i0, j0, na, nb, lbl_ in objs:
        if lbl_ in PUEBLOS_SIERRA:      # (18-12) Sierra Nevada ya está escalada hasta la línea: el recorte hacía cañones
            continue
        lt = int(L[i0, j0]); D = 10 * K
        mas_ = lbl_ in BAJA_DELANTE
        if mas_:
            D = 16 * K
        i1, j1 = i0 + na - 1, j0 + nb - 1
        a0, a1, b0, b1 = max(0, i0 - D), min(NI, i1 + D + 1), max(0, j0 - D), min(NJ, j1 + D + 1)
        si, sj = np.mgrid[a0:a1, b0:b1]
        delante = (si > i1) | (sj > j1)
        dfr = np.maximum(np.maximum(si - i1, 0), np.maximum(sj - j1, 0))       # cuánto por delante
        dlado = np.maximum(np.maximum(i0 - si, 0), np.maximum(j0 - sj, 0))     # cuánto se aparta hacia los lados
        dd = np.maximum(dfr, dlado)
        # Miguel (14-12): la primera casilla, como mucho a la altura del pueblo, y luego sube de escalón en escalón
        tope = lt + np.maximum(0, dfr - 1) + 3 * dlado + np.maximum(0, dd - 2 * K) ** 2 // 4
        if mas_:
            tope = lt + np.maximum(0, dfr - 1) // 2 + 2 * dlado + np.maximum(0, dd - 5 * K) ** 2 // 8
        # (18-12) en Sierra Nevada no: allí ya está escalada para no tapar los pueblos, y el recorte dejaba hoyos
        m = delante & ~(occ[a0:a1, b0:b1] > 0) & ~zona_sierra[a0:a1, b0:b1]
        sub = L[a0:a1, b0:b1]
        sub[m] = np.minimum(sub[m], tope[m])
    conn_c[town_mask] = 0; conn_r[town_mask] = 0; river &= ~town_mask
    # Miguel (16-12, v3): el Segura cruza la pieza de Calasparra a lo largo de su fila de delante (i = i0+na-1): entra por
    # la esquina de abajo y sale por la de la derecha. Fuera del bloque, el río del mapa llega a esas dos esquinas y
    # sigue hasta su cauce; ningún otro tramo de río toca el bloque.
    for art, i0, j0, na, nb, lbl in objs:
        if art != "calasparra":
            continue
        fi = i0 + na - 1
        bloque = np.zeros((NI, NJ), bool); bloque[i0:i0 + na, j0:j0 + nb] = True
        cerca = ndimage.binary_dilation(bloque, iterations=2)
        river &= ~cerca; conn_r[cerca] = 0
        lejos = ndimage.binary_dilation(bloque, iterations=10) & ~cerca & river
        # que solo cuenten los cauces largos (el Segura), no un hilo suelto
        lab_, nl_ = ndimage.label(river, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
        tam_ = np.bincount(lab_.ravel())
        lejos &= tam_[lab_] >= 15
        borde1 = ndimage.binary_dilation(bloque, iterations=1)
        usado = np.zeros((NI, NJ), bool)
        from collections import deque
        for (ei, ej), bt in (((fi, j0 + nb), 4), ((fi, j0 - 1), 8)):
            # el río pegado a la esquina, mirando al bloque, a la altura del pueblo (sin escalón con el agua de la pieza)
            conn_r[ei, ej] |= bt; river[ei, ej] = True; L[ei, ej] = L[i0, j0]
            # el camino más corto, por fuera del bloque, hasta el cauce que queda más allá
            prev_ = {(ei, ej): None}; dq_ = deque([(ei, ej)]); fin_ = None
            while dq_:
                c_ = dq_.popleft()
                if lejos[c_] and not usado[c_]:
                    fin_ = c_; break
                for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n_ = (c_[0] + di, c_[1] + dj)
                    if n_ in prev_ or not (0 <= n_[0] < NI and 0 <= n_[1] < NJ) or occ[n_] or (borde1[n_] and n_ != (ei, ej)):
                        continue
                    prev_[n_] = c_; dq_.append(n_)
            if fin_ is None:
                log("calasparra: sin cauce para la esquina", (ei, ej)); continue
            # si un cauce le sirve a una esquina, no le sirve a la otra
            usado |= (lab_ == lab_[fin_]) & lejos if (lab_ == lab_[fin_]).sum() < 40 else np.zeros_like(usado)
            ruta_ = [fin_]
            while prev_[ruta_[-1]] is not None:
                ruta_.append(prev_[ruta_[-1]])
            for a_, b_ in zip(ruta_[:-1], ruta_[1:]):
                d_ = (b_[0] - a_[0], b_[1] - a_[1])
                bt_ = {(-1, 0): 1, (1, 0): 2, (0, -1): 4, (0, 1): 8}[d_]
                conn_r[a_] |= bt_; conn_r[b_] |= {1: 2, 2: 1, 4: 8, 8: 4}[bt_]
                river[a_] = river[b_] = True
            log("calasparra: río a la esquina", (ei, ej), "con", len(ruta_) - 1, "casillas desde", fin_)
    # rotondas y clase de cada tramo, tal cual vienen en el plano (ya no se «ordena» la red: ni se quitan ramales ni se
    # funden paralelas, porque el plano ya está limpio)
    # Ninguna vía acaba en una casilla sin pueblo, rotonda, cruce o salida. Donde el plano termina a una o dos casillas de
    # otra vía o de un pueblo (porque el pueblo se dibujó un poco apartado de su sitio), se une con el tramo más corto.
    def quedan_callejones():
        out = []
        for i, j in np.argwhere(conn_c > 0):
            b_ = int(conn_c[i, j])
            if b_ not in D4:
                continue
            vec = [(i + di, j + dj) for di, dj in D4.values() if 0 <= i + di < NI and 0 <= j + dj < NJ]
            if not any(town_mask[c_] or not inside[c_] for c_ in vec):
                out.append((int(i), int(j)))
        return out
    from collections import deque as _dq
    for c0 in quedan_callejones():
        # su propio tramo (unas casillas) no cuenta como destino
        propio = {c0}; cur, prev = c0, None
        for _ in range(8):
            nx = [(cur[0] + di, cur[1] + dj) for b_, (di, dj) in D4.items() if conn_c[cur] & b_]
            nx = [n_ for n_ in nx if n_ != prev and conn_c[n_]]
            if len(nx) != 1:
                break
            prev, cur = cur, nx[0]; propio.add(cur)
        prev_ = {c0: None}; dq = _dq([(c0, 0)]); fin = None
        while dq and fin is None:
            c_, d_ = dq.popleft()
            for di, dj in D4.values():
                n_ = (c_[0] + di, c_[1] + dj)
                if n_ in prev_ or not (0 <= n_[0] < NI and 0 <= n_[1] < NJ) or n_ in propio or lake[n_] or not inside[n_]:
                    continue
                if town_mask[n_] or conn_c[n_]:
                    prev_[n_] = c_; fin = n_; break
                if d_ < 3:
                    prev_[n_] = c_; dq.append((n_, d_ + 1))
        if fin is None:
            log("AVISO: vía sin salida en", c0)
            continue
        camino_ = [fin]
        while prev_[camino_[-1]] is not None:
            camino_.append(prev_[camino_[-1]])
        for a_, b_ in zip(camino_[:-1], camino_[1:]):          # de fin a c0
            bt = [k_ for k_, (di, dj) in D4.items() if (a_[0] + di, a_[1] + dj) == b_][0]
            if not town_mask[a_]:
                conn_c[a_] |= bt
            conn_c[b_] |= OPP4[bt]
            if not town_mask[b_] and not road_cls[b_]:
                road_cls[b_] = road_cls[c0]
        log("vía rematada en", c0, "con", len(camino_) - 2, "casillas nuevas hasta", "un pueblo" if town_mask[fin] else "otra vía")
    glorieta = rotonda & (conn_c > 0)
    road_local = road_cls == 1

    # --- tren y vías verdes (Miguel, 16-12, v4): data/mapa/plano_tren.json, en la misma rejilla que el plano de
    # carreteras. Tienen preferencia sobre los cultivos, pero no sobre pueblos ni carreteras (con ellas solo se cruzan,
    # en perpendicular, donde el plano lo dice). Si una casilla cae en un pueblo, el trazado se desvía lo mínimo.
    from collections import deque
    TREN = json.load(open(os.path.join(HERE, "..", "..", "data", "mapa", "plano_tren.json")))["lineas"]
    tren_m = np.zeros((NI, NJ), bool)
    tren_pz = {}                  # casilla → pieza (vía, cruce o estación antigua)
    tren_anim = {}                # casilla → baldosa animada (estación en servicio)
    tren_out = {}
    D4B = {(-1, 0): 1, (1, 0): 2, (0, -1): 4, (0, 1): 8}
    for clave_l, lin in TREN.items():
        cls_l = lin["clase"]
        cel = [(int(c[0]), int(c[1])) for c in lin["celdas"]]
        cruce = {(int(c[0]), int(c[1])): (c[4], c[5]) for c in lin["celdas"] if len(c) >= 6}
        def malo(c_):
            return bool(occ[c_] or lake[c_] or (conn_c[c_] and c_ not in cruce) or tren_m[c_])
        # tramos que chocan → rodeo por las casillas libres más cercanas
        k_ = 0; nuevo = []
        while k_ < len(cel):
            if not malo(cel[k_]):
                nuevo.append(cel[k_]); k_ += 1; continue
            a_ = k_
            while k_ < len(cel) and malo(cel[k_]):
                k_ += 1
            ini = nuevo[-1] if nuevo else None
            fin = cel[k_] if k_ < len(cel) else None
            if ini is None or fin is None:
                log("tren:", clave_l, "tramo del borde que choca, se quita", cel[a_:k_][:3]); continue
            # el rodeo puede cruzar una carretera recta, en perpendicular (salta su casilla y sigue recto)
            prev_ = {ini: None}; dq_ = deque([ini]); salto_ = {}
            while dq_:
                c_ = dq_.popleft()
                if c_ == fin:
                    break
                for d_ in D4B:
                    n_ = (c_[0] + d_[0], c_[1] + d_[1])
                    if n_ in prev_ or not (0 <= n_[0] < NI and 0 <= n_[1] < NJ) or abs(n_[0] - ini[0]) + abs(n_[1] - ini[1]) > 60:
                        continue
                    if n_ != fin and conn_c[n_] and not occ[n_] and not tren_m[n_] and not glorieta[n_]:
                        perp_ = 12 if d_[0] else 3          # la carretera, de lado a lado de la vía
                        n2_ = (n_[0] + d_[0], n_[1] + d_[1])
                        if conn_c[n_] == perp_ and 0 <= n2_[0] < NI and 0 <= n2_[1] < NJ and n2_ not in prev_ \
                                and (n2_ == fin or not (malo(n2_) or conn_c[n2_])):
                            prev_[n_] = c_; prev_[n2_] = n_; salto_[n_] = True; dq_.append(n2_)
                        continue
                    if n_ != fin and malo(n_):
                        continue
                    prev_[n_] = c_; dq_.append(n_)
            if fin not in prev_:
                log("tren:", clave_l, "sin rodeo entre", ini, fin); continue
            r_ = [fin]
            while prev_[r_[-1]] is not None:
                r_.append(prev_[r_[-1]])
            r_ = r_[::-1][1:-1]
            for c_ in r_:
                if c_ in salto_:
                    rk_ = int(road_cls[c_])
                    # Miguel (17-12): todos los cruces de tren y carretera, pasos a nivel (los puentes quedaban descolgados)
                    tipo_ = "paso_a_nivel" if cls_l == "via_tren" else "paso_via_verde"
                    cruce[c_] = (tipo_, "carretera_local" if road_local[c_] else ("autovia" if rk_ == 3 else "carretera"))
            log("tren:", clave_l, "rodeo de", k_ - a_, "casillas por", len(r_), "junto a", cel[a_])
            nuevo += r_
        # sin lazos: si el rodeo vuelve a pisar una casilla de la línea, se corta el trozo de en medio
        cel, visto_ = [], {}
        for c_ in nuevo:
            if c_ in visto_:
                for q_ in cel[visto_[c_] + 1:]:
                    visto_.pop(q_, None)
                cel = cel[:visto_[c_] + 1]
                continue
            visto_[c_] = len(cel); cel.append(c_)
        bits = {}
        for a_, b_ in zip(cel[:-1], cel[1:]):
            d_ = (b_[0] - a_[0], b_[1] - a_[1])
            if d_ not in D4B:
                log("tren:", clave_l, "salto entre", a_, b_); continue
            bits[a_] = bits.get(a_, 0) | D4B[d_]
            bits[b_] = bits.get(b_, 0) | {1: 2, 2: 1, 4: 8, 8: 4}[D4B[d_]]
        # los extremos de la línea en servicio salen por el borde: la vía sigue recta hacia fuera
        for c_ in (cel[0], cel[-1]):
            b_ = bits.get(c_, 0)
            if cls_l == "via_tren" and b_ in (1, 2, 4, 8):
                bits[c_] = b_ | {1: 2, 2: 1, 4: 8, 8: 4}[b_]
        for c_ in cel:
            if not inside[c_]:
                continue
            tren_m[c_] = True
            _, sides = mask_of(bits.get(c_, 0))
            if c_ in cruce:
                tipo, rc_ = cruce[c_]
                ori = "NE-SO" if bits[c_] in (3,) else "SE-NO"      # orientación de la carretera (la vía la cruza)
                if tipo.startswith("viaducto"):
                    tren_pz[c_] = f"tren/paso_a_nivel_carretera_{ori}"     # Miguel (17-12): sin puentes, paso a nivel
                else:
                    tren_pz[c_] = f"tren/{tipo}_{'carretera_local' if rc_ == 'carretera_local' else 'carretera'}_{ori}"
            else:
                tren_pz[c_] = f"tren/{cls_l}_{sides}"
        # estaciones: en la casilla recta más cercana de la línea
        est = []
        for e_ in lin["estaciones"]:
            c0 = (int(e_["celda"][0]), int(e_["celda"][1]))
            rect = [c_ for c_ in cel if bits.get(c_) in (3, 12) and c_ not in cruce and inside[c_]
                    and not any(c_ == (x_[0], x_[1]) for x_ in est)]
            c_ = min(rect, key=lambda q: abs(q[0] - c0[0]) + abs(q[1] - c0[1]))
            if c_ != c0:
                log("tren: estación", e_["nombre"], "movida de", c0, "a", c_)
            ori = "NE-SO" if bits[c_] == 12 else "SE-NO"
            if cls_l == "via_tren":
                tren_anim[c_] = f"estacion_guadix_{ori}"
            else:
                tren_pz[c_] = f"tren/antigua_estacion_{ori}"
            est.append([c_[0], c_[1], e_["nombre"], cel.index(c_)])
        for c_, pz_ in list(tren_pz.items()):
            if not os.path.exists(os.path.join(PZ, pz_ + ".png")):
                log("tren: falta la pieza", pz_, "en", c_)
        tren_out[clave_l] = {"nombre": lin["nombre"], "clase": cls_l, "celdas": [[int(a_), int(b_)] for a_, b_ in cel],
                             "estaciones": est}
        log("tren:", clave_l, len(cel), "casillas,", len(est), "estaciones,", len(cruce), "cruces")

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
                    and not tren_m[i0 - 1:i0 + na + 1, j0 - 1:j0 + nb + 1].any() \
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

    # --- caminos de tierra: de cada cortijo, nave o almazara a la carretera o el pueblo más cercano
    conn_t = np.zeros((NI, NJ), np.uint8)
    from collections import deque
    # (16-12) los caminos de los cortijos no cruzan carreteras ni les añaden ramales: el plano manda
    free = inside & ~lake & ~river & (occ == 0) & ~town_mask & (conn_c == 0) & ~tren_m
    goal = ((conn_c > 0) & (road_cls < 3)) | (ndimage.binary_dilation(town_mask, iterations=1) & ~town_mask)
    n_cam = 0
    for k_, (art, i0, j0, na, nb, lbl) in enumerate(objs, 1):
        if lbl is not None or art in CUEVAS:
            continue
        # sale por el lado de delante (abajo a la derecha o a la izquierda)
        starts = [(i0 + na, j0 + t_) for t_ in range(nb)] + [(i0 + t_, j0 + nb) for t_ in range(na)]
        prev = {}
        dq = deque()
        for st in starts:
            if 0 <= st[0] < NI and 0 <= st[1] < NJ and free[st] | goal[st]:
                prev[st] = None; dq.append((st, 0))
        end = None
        while dq:
            c_, d_ = dq.popleft()
            if goal[c_] or conn_t[c_]:
                end = c_; break
            if d_ >= 2 * K:
                continue
            for di, dj in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                n_ = (c_[0] + di, c_[1] + dj)
                if 0 <= n_[0] < NI and 0 <= n_[1] < NJ and n_ not in prev and (free[n_] or goal[n_]) \
                        and abs(int(L[n_]) - int(L[c_])) <= 2:
                    prev[n_] = c_; dq.append((n_, d_ + 1))
        if end is None:
            continue
        path = []
        c_ = end
        while c_ is not None:
            path.append(c_); c_ = prev[c_]
        path.reverse()   # del cortijo a la carretera
        if len(path) < 2:
            continue
        for (a1, b1), (a2, b2) in zip(path[:-1], path[1:]):
            tgt = [conn_t if conn_c[a1, b1] == 0 else None, conn_t if conn_c[a2, b2] == 0 else None]
            if a2 == a1 + 1: bits = (2, 1)
            elif a2 == a1 - 1: bits = (1, 2)
            elif b2 == b1 + 1: bits = (8, 4)
            else: bits = (4, 8)
            for (a_, b_), bit, tg in (((a1, b1), bits[0], tgt[0]), ((a2, b2), bits[1], tgt[1])):
                if tg is not None:
                    tg[a_, b_] |= bit
        # si acaba junto a un pueblo, entra en él
        a_, b_ = path[-1]
        if not conn_c[a_, b_]:
            for bit, (di, dj) in ((1, (-1, 0)), (2, (1, 0)), (4, (0, -1)), (8, (0, 1))):
                if 0 <= a_ + di < NI and 0 <= b_ + dj < NJ and town_mask[a_ + di, b_ + dj]:
                    conn_t[a_, b_] |= bit
                    break
        # el primer tramo llega hasta la puerta del cortijo
        a_, b_ = path[0]
        conn_t[a_, b_] |= 1 if a_ == i0 + na else 4
        n_cam += 1
    log("caminos de tierra", n_cam, "casillas", int((conn_t > 0).sum()))

    # --- pieza de cada casilla
    forest = tcls == BOSQUE
    fedge = forest & ~ndimage.binary_erosion(forest, iterations=K)
    names = np.empty((NI, NJ), object)
    for i in range(NI):
        for j in range(NJ):
            if not inside[i, j]:
                names[i, j] = "~mar" if sea[i, j] else "~blanco"
            elif lake[i, j] and not conn_c[i, j]:
                names[i, j] = pick(["agua_1", "agua_2"], i, j)
            elif tren_m[i, j]:
                names[i, j] = "~tren"
            elif river[i, j] or conn_c[i, j] or conn_t[i, j]:
                names[i, j] = "~conn"
            elif rambla[i, j]:
                names[i, j] = pick(["rambla_1", "rambla_2"], i, j)
            else:
                e_ = elev[i, j]
                names[i, j] = ground_piece(int(tcls[i, j]), int(tcrop[i, j]), e_, i, j, bool(fedge[i, j]))
    # alrededor de los pueblos, nada alto pegado a las casas: prado y huertas
    ALTOS = ("pino", "encina", "sabina", "chopo", "nogal", "almendro", "olivo", "enebro")
    for i, j in np.argwhere(ndimage.binary_dilation(town_mask, iterations=1) & ~town_mask & inside):
        nm = names[i, j]
        if isinstance(nm, str) and nm.startswith(ALTOS):
            names[i, j] = pick(["prado_1", "prado_2", "prado_florido_1"], i, j)
    # Miguel (12-12): menos árboles junto a los pueblos para que no los tapen; sobre todo delante (abajo en pantalla)
    dist_t = ndimage.distance_transform_cdt(~town_mask, metric="chessboard")
    delante = np.zeros((NI, NJ), bool)
    for a_ in range(1, 4 * K // 2 + 1):          # casillas con un pueblo detrás (i o j menor), hasta medio km
        delante[a_:, :] |= town_mask[:-a_, :]
        delante[:, a_:] |= town_mask[:, :-a_]
        delante[a_:, a_:] |= town_mask[:-a_, :-a_]
    for i, j in np.argwhere(inside & ~town_mask & (dist_t <= 3 * K)):
        nm = names[i, j]
        if not (isinstance(nm, str) and nm.startswith(ALTOS)):
            continue
        quita = 0.9 if delante[i, j] else (0.6 if dist_t[i, j] <= 2 * K else 0.35)
        if hsh(i, j, 97) < quita:
            names[i, j] = pick(["prado_1", "prado_2", "prado_florido_1", "rastrojo_1", "tierra_1"], i, j, 98)

    # --- cárcavas del geoparque: ver más abajo (versión 3, barrancos excavados en el propio terreno)
    busy = (~inside) | lake | river | tren_m | (conn_c > 0) | (conn_t > 0) | (occ > 0) | ndimage.binary_dilation(town_mask, iterations=2)
    busy_g = (~inside) | lake | river | (conn_c > 0) | (occ > 0) | ndimage.binary_dilation(town_mask, iterations=2)
    # lados de una casilla: NO = i-1, SE = i+1, NE = j-1, SO = j+1 (máscara de Miguel NE=1 SE=2 SO=4 NO=8)
    LADO = {"NE": (0, -1), "SE": (1, 0), "SO": (0, 1), "NO": (-1, 0)}
    BIT = {"NE": 1, "SE": 2, "SO": 4, "NO": 8}
    ORDEN = ["NE", "SE", "SO", "NO"]
    geo = np.zeros((NI, NJ), bool)            # casillas reservadas (cárcavas, hito, barrios de cuevas)
    canon = np.zeros((NI, NJ), np.uint8)
    hitos_px = {}

    # --- cárcavas del Geoparque, versión 3 (Miguel, 14-12): barrancos excavados en las baldosas del propio terreno.
    # Cada casilla de barranco lleva la pieza de su mismo suelo; las piezas se encajan como los caminos (por las vecinas).
    NUC = json.load(open(os.path.join(HERE, "..", "..", "data", "mapa", "geoparque_nucleo.json")))
    poly_img = Image.new("L", (NJ, NI), 0)
    ImageDraw.Draw(poly_img).polygon([tuple(reversed(tile_of(la_, ln_))) for la_, ln_ in NUC["poligono"]], fill=1)
    nucleo = (np.asarray(poly_img) > 0) & inside
    libre_c = nucleo & ~busy_g & (conn_t == 0) & ~(river & lake)
    rio_c = river & ~lake & nucleo & (conn_c == 0) & (occ == 0) & ~ndimage.binary_dilation(town_mask, iterations=2)
    libre_c |= rio_c
    car = np.zeros((NI, NJ), bool)            # casillas de barranco
    def cabe(i, j, de=None):
        """Se puede poner barranco en (i, j) sin hacer bloques de 2 x 2 ni tocar otro barranco que no sea `de`."""
        if not (1 <= i < NI - 1 and 1 <= j < NJ - 1) or not libre_c[i, j] or car[i, j]:
            return False
        for x in ORDEN:
            a_, b_ = i + LADO[x][0], j + LADO[x][1]
            if car[a_, b_] and (a_, b_) != de:
                return False
        for da_, db_ in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            if car[i + da_, j] and car[i, j + db_] and car[i + da_, j + db_]:
                return False
        return True
    # el hito, cerca de Gorafe: 3 x 3 casillas llanas
    hito_c = tile_of(*NUC["hito"])
    hito_ij = None
    best_ = None
    for di in range(-6 * K, 6 * K + 1):
        for dj in range(-6 * K, 6 * K + 1):
            i0, j0 = int(hito_c[0]) + di, int(hito_c[1]) + dj
            blk = (slice(i0 - 1, i0 + 5), slice(j0 - 1, j0 + 5))
            if i0 < 2 or j0 < 2 or i0 + 6 >= NI or j0 + 6 >= NJ or not libre_c[blk].all() or rio_c[blk].any() or np.ptp(L[blk]) > 2:
                continue
            dd = di * di + dj * dj
            if best_ is None or dd < best_[0]:
                best_ = (dd, i0, j0)
    hito_blk = np.zeros((NI, NJ), bool)
    if best_:
        _, i0, j0 = best_
        hito_ij = (i0, j0)
        L[i0 - 1:i0 + 4, j0 - 1:j0 + 4] = int(np.median(L[i0:i0 + 3, j0:j0 + 3]))
        hito_blk[i0:i0 + 3, j0:j0 + 3] = True
        libre_c[hito_blk] = False
        hitos_px["carcavas-del-geoparque"] = (i0 + 1.5, j0 + 1.5, int(L[i0, j0]))
    # 1) cauces principales: los ríos que cruzan el núcleo (Fardes, Gor, Guadiana Menor, Baza, Castril)
    for i, j in np.argwhere(rio_c):
        car[i, j] = True
    river[rio_c] = False; conn_r[rio_c] = 0
    def camino(i, j, dir_, largo, sem, une_prob=0.35):
        """Un barranco que sale de (i, j) hacia `dir_`, culebreando un poco; acaba en cabecera o se une a otro."""
        n_ = 0
        de = (i, j)
        for paso in range(largo):
            opciones = [dir_, dir_, ORDEN[(ORDEN.index(dir_) + 1) % 4], ORDEN[(ORDEN.index(dir_) + 3) % 4]]
            x = opciones[int(hsh(i, j, sem + paso) * len(opciones))]
            if not cabe(i + LADO[x][0], j + LADO[x][1], de):
                x = dir_
            a_, b_ = i + LADO[x][0], j + LADO[x][1]
            if not cabe(a_, b_, de):
                # ¿se puede unir a otro barranco que está justo delante?
                c_ = (a_ + LADO[x][0], b_ + LADO[x][1])
                if (n_ > 0 and libre_c[a_, b_] and not car[a_, b_] and 0 <= c_[0] < NI and 0 <= c_[1] < NJ and car[c_]
                        and hsh(a_, b_, sem + 99) < une_prob):
                    car[a_, b_] = True
                    n_ += 1
                break
            car[a_, b_] = True
            n_ += 1
            de, i, j = (i, j), a_, b_
        return n_
    # 2) la red crece desde los cauces como un árbol: de cada barranco salen afluentes más o menos perpendiculares,
    # alternando de lado, cada 2-3 casillas; los afluentes cortos (2 a 4 casillas) acaban en cabecera o se unen a otro.
    # Los trozos del núcleo lejos de un río reciben un cauce propio que culebrea a lo largo de la banda.
    total_ = max(1, int((libre_c | car).sum()))
    def crece(sem, largo_min, largo_max, prob):
        lado_ = {}
        celdas = sorted((hsh(i, j, sem), i, j) for i, j in np.argwhere(car))
        for h_, i, j in celdas:
            if car.sum() >= 0.42 * total_:
                return
            if h_ > prob:
                continue
            eje_i = car[i - 1, j] or car[i + 1, j]
            eje_j = car[i, j - 1] or car[i, j + 1]
            if eje_i and eje_j:
                continue                        # cruce o codo: de ahí no sale nada
            lados = ["NE", "SO"] if eje_i else ["SE", "NO"] if eje_j else list(ORDEN)
            x = lados[int(hsh(i, j, sem + 3) * len(lados))]
            a_, b_ = i + LADO[x][0], j + LADO[x][1]
            if cabe(a_, b_, (i, j)):
                car[a_, b_] = True
                camino(a_, b_, x, largo_min - 1 + int(hsh(i, j, sem + 1) * (largo_max - largo_min + 1)), sem + 7 * i + j,
                       une_prob=0.3)
    for ronda in range(6):
        if car.sum() >= 0.42 * total_:
            break
        # cauces nuevos donde no llega ninguno: tramos largos que siguen la banda
        lejos = ndimage.distance_transform_cdt(~car, metric="taxicab") >= 6
        for _, i, j in sorted((hsh(i, j, 931 + ronda), i, j) for i, j in np.argwhere(libre_c & ~car & lejos)):
            if not cabe(i, j) or car[max(0, i - 5):i + 6, max(0, j - 5):j + 6].any():
                continue
            car[i, j] = True
            x = ORDEN[int(hsh(i, j, 932) * 4)]
            camino(i, j, x, 10 + int(hsh(i, j, 933) * 12), 3000 + 11 * ronda + i, une_prob=1.0)
            camino(i, j, ORDEN[(ORDEN.index(x) + 2) % 4], 6 + int(hsh(i, j, 934) * 10), 5000 + 13 * ronda + j, une_prob=1.0)
        crece(911 + ronda * 100, 3, 6, 0.6)
        for pasada in range(4):
            crece(951 + ronda * 100 + pasada * 10, 2, 4, 0.55)
    # 4) las dos salidas del hito (SE de x2,y1 y SO de x1,y2) se unen a la red
    salidas = []
    if hito_ij:
        i0, j0 = hito_ij
        for (si, sj), x in (((i0 + 3, j0 + 1), "SE"), ((i0 + 1, j0 + 3), "SO")):
            if libre_c[si, sj]:
                car[si, sj] = True
                salidas.append((si, sj, x))
                camino(si, sj, x, 4 + int(hsh(si, sj, 961) * 5), 970 + si, une_prob=1.0)
    # pieza de cada casilla: su suelo y las vecinas que también son barranco (las salidas del hito cuentan)
    def suelo_de(nm):
        nm = nm if isinstance(nm, str) else ""
        if nm.startswith("estepa"):
            return "estepa"
        if nm.startswith(("espartal", "matorral", "romero", "tomillo", "retama", "coscoja", "ajedrea", "lavanda", "aromatic")):
            return "espartal"
        if nm.startswith("barbecho"):
            return "barbecho"
        if nm.startswith(("trigo", "cebada", "rastrojo", "avena", "cereal")):
            return "cereal"
        if nm.startswith("prado"):
            return "prado"
        if nm.startswith(("tierra", "almendro", "olivo", "vid", "vina", "huerta", "frutal", "nogal", "chopo")):
            return "tierra"
        return "estepa"
    n_car = 0
    for i, j in np.argwhere(car):
        m_ = [x for x in ORDEN if car[i + LADO[x][0], j + LADO[x][1]]]
        for (si, sj, x) in salidas:
            if (i, j) == (si, sj):
                m_.append({"SE": "NO", "SO": "NE"}[x])
        m_ = [x for x in ORDEN if x in m_]
        su = suelo_de(names[i, j])
        names[i, j] = (f"carcavas/carcava_{su}_" + "-".join(m_)) if m_ else f"carcavas/carcava_{su}_dolina_{1 + int(hsh(i, j, 981) * 2)}"
        canon[i, j] = sum(BIT[x] for x in m_)
        n_car += 1
    # dolinas sueltas: más o menos 1 de cada 15 casillas libres del núcleo, nunca pegadas a un barranco
    cerca_car = ndimage.binary_dilation(car)
    n_dol = 0
    for i, j in np.argwhere(libre_c & ~cerca_car):
        if hsh(i, j, 991) < 1 / 15:
            names[i, j] = f"carcavas/carcava_{suelo_de(names[i, j])}_dolina_{1 + int(hsh(i, j, 992) * 2)}"
            car[i, j] = True
            n_dol += 1
    if hito_ij:
        i0, j0 = hito_ij
        for a_ in range(3):
            for b_ in range(3):
                names[i0 + a_, j0 + b_] = f"carcavas/hito/carcavas_hito_x{a_}_y{b_}"
    geo |= car | hito_blk
    log("cárcavas: ríos", int(rio_c.sum()), "núcleo", total_, "casillas; barranco", n_car, "(%.0f %%)" % (100 * n_car / total_), "dolinas", n_dol,
        "hito", "sí" if hito_ij else "no")

    # --- barrios de casas cueva (Miguel, 14-12): un trozo de meseta junto al pueblo, con las fachadas encaladas en los
    # escarpes que miran a SE o SO (las caras que se ven) y las chimeneas detrás; los escarpes a NE o NO, bordes normales.
    # Lado del barrio respecto al pueblo, en casillas (di, dj): +i = SE, +j = SO (aprox. según el barrio real)
    BARRIOS = {"guadix": (1, 1), "purullena": (-1, 0), "benalua": (0, 1), "galera": (-1, -1), "huescar": (1, 0), "orce": (-1, -1)}
    # Miguel (14-12): nada de mazacotes; cada barrio son varios grupitos sueltos de forma irregular (de 1 a 6 casillas)
    # repartidos por ese lado del pueblo, y alguna cueva suelta más lejos.
    n_cuevas = 0
    for s_, (di_, dj_) in BARRIOS.items():
        if s_ not in placed:
            continue
        _, ti0, tj0, tna, tnb, _ = placed[s_]
        ci_, cj_ = ti0 + tna / 2, tj0 + tnb / 2
        semb = sum(ord(c) for c in s_) * 101
        n_grupos = 4 + int(hsh(ti0, tj0, semb) * 3)
        hechos = 0
        for g_ in range(n_grupos + 6):                # unos intentos de más por si no cabe alguno
            if hechos >= n_grupos:
                break
            # sitio: hacia el lado del barrio, a distancia y ángulo variables
            dist = 3 + hsh(g_, semb, 1) * (5 + 2 * g_ / n_grupos * 4)
            ang = math.atan2(dj_, di_) + (hsh(g_, semb, 2) - 0.5) * 2.2
            gi, gj = int(round(ci_ + math.cos(ang) * (tna / 2 + dist))), int(round(cj_ + math.sin(ang) * (tnb / 2 + dist)))
            tam = 1 + int(hsh(g_, semb, 3) ** 1.4 * 6)  # muchos pequeños, pocos de 5-6
            grupo = {(gi, gj)}
            for k_ in range(40):
                if len(grupo) >= tam:
                    break
                ci2, cj2 = sorted(grupo)[int(hsh(k_, g_, semb + 4) * len(grupo))]
                x = ORDEN[int(hsh(k_, g_, semb + 5) * 4)]
                grupo.add((ci2 + LADO[x][0], cj2 + LADO[x][1]))
            gm = np.zeros((NI, NJ), bool)
            for i, j in grupo:
                if 1 <= i < NI - 2 and 1 <= j < NJ - 2:
                    gm[i, j] = True
            frente = (np.roll(gm, 1, 0) | np.roll(gm, 1, 1) | np.roll(np.roll(gm, 1, 0), 1, 1)) & ~gm
            zona = gm | frente
            if not gm.any() or (busy_g & zona).any() or (geo & ndimage.binary_dilation(zona)).any() or np.ptp(L[zona]) > 1:
                continue
            base_ = int(np.median(L[zona]))
            L[zona] = base_
            # Casas cueva v2 (Miguel, 16-12): cada pieza ya trae su meseta (dos escalones por encima del llano) y una sola
            # fachada grande por cara, así que la casilla se queda a la altura del llano. Detrás (NE y NO), el terreno
            # sigue a la altura de la meseta y baja poco a poco: el techo de las cuevas es una lomita.
            L[gm] = base_
            detras1 = (np.roll(gm, -1, 0) | np.roll(gm, -1, 1) | np.roll(np.roll(gm, -1, 0), -1, 1)) & ~gm & ~frente
            detras2 = ndimage.binary_dilation(gm | detras1) & ~gm & ~detras1 & ~frente
            for m_, alto in ((detras1, 2), (detras2, 1)):
                for i, j in np.argwhere(m_ & ~busy_g & ~geo):
                    L[i, j] = max(int(L[i, j]), base_ + alto)
            # regla de casas_cueva.json: con el llano al SE -> recto_bajo_SE; al SO -> recto_bajo_SO; a los dos lados ->
            # exterior; solo en la diagonal -> interior; detrás de una fachada -> meseta con chimeneas; el resto, meseta
            fachada = np.zeros_like(gm)
            for i, j in np.argwhere(gm):
                fachada[i, j] = not gm[i + 1, j] or not gm[i, j + 1] or not gm[i + 1, j + 1]
            for i, j in np.argwhere(gm):
                se, so = not gm[i + 1, j], not gm[i, j + 1]
                if se and so:
                    nm = "cuevas_exterior_bajo_SE-SO"
                elif se:
                    nm = "cuevas_recto_bajo_SE_%d" % (1 + (i + j) % 2)
                elif so:
                    nm = "cuevas_recto_bajo_SO_%d" % (1 + (i + j) % 2)
                elif not gm[i + 1, j + 1]:
                    nm = "cuevas_interior_bajo_SE-SO"
                elif fachada[i + 1, j] or fachada[i, j + 1] or fachada[i + 1, j + 1]:
                    nm = "cuevas_meseta_chimeneas_%d" % (1 + (i * 3 + j) % 2)
                else:
                    nm = "cuevas_meseta"
                names[i, j] = "cuevas/" + nm
                n_cuevas += 1
            # delante de las fachadas, un poco de llano (alguna era); el resto, el terreno de siempre
            for i, j in np.argwhere(frente):
                names[i, j] = "cuevas/" + ("cuevas_llano_era" if hsh(i, j, 77) < 0.15 else "cuevas_llano")
            geo[zona] = True
            hechos += 1
        if hechos == 0:
            log("cuevas: sin sitio en", s_)
    log("cuevas: casillas de meseta", n_cuevas)
    conn_t[geo] = 0

    # los demás hitos del territorio: dibujo a ×2 sobre 2 x 2 casillas llanas, fuera de pueblos y carreteras,
    # sin árboles delante (Miguel, 12-12: «que se vean, aunque ocupen 4 baldosas»)
    bloques = {}
    reserva = np.zeros((NI, NJ), bool)
    for h_ in json.load(open(os.path.join(HERE, "..", "..", "data", "mapa", "hitos_territorio.json")))["hitos"]:
        if h_["id"] in ("carcavas-del-geoparque", "pico-de-la-sagra"):
            continue
        hc = tile_of(h_["lat"], h_["lon"])
        best_ = None
        for di in range(-8 * K, 8 * K + 1):
            for dj in range(-8 * K, 8 * K + 1):
                i0, j0 = int(hc[0]) + di, int(hc[1]) + dj
                if not (0 <= i0 < NI - 5 and 0 <= j0 < NJ - 5):
                    continue
                blk = (slice(i0, i0 + 2), slice(j0, j0 + 2))
                if busy[blk].any() or geo[blk].any() or reserva[i0 - 1:i0 + 3, j0 - 1:j0 + 3].any() or np.ptp(L[blk]) > 0:
                    continue
                # delante, que no haya pueblo, carretera ni agua (lo que no se puede quitar)
                fr_ = (slice(i0, i0 + 4), slice(j0, j0 + 4))
                if busy[fr_].any():
                    continue
                dd = di * di + dj * dj
                if best_ is None or dd < best_[0]:
                    best_ = (dd, i0, j0)
        if not best_:
            log("hito sin sitio:", h_["id"])
            continue
        _, i0, j0 = best_
        reserva[i0:i0 + 2, j0:j0 + 2] = True
        for a_ in range(4):
            for b_ in range(4):
                ia, jb = i0 + a_, j0 + b_
                if a_ < 2 and b_ < 2:
                    names[ia, jb] = pick(["prado_1", "prado_2"], ia, jb)
                elif isinstance(names[ia, jb], str) and names[ia, jb].startswith(ALTOS):
                    names[ia, jb] = pick(["prado_1", "prado_2", "rastrojo_1", "tierra_1"], ia, jb, 96)
        bloques[h_["id"]] = [int(i0), int(j0), int(L[i0, j0])]
    geo_y_hitos = geo | reserva
    log("hitos en 2 x 2:", len(bloques))
    # Miguel (14-12): «integra las baldosas de los hitos en el mapa, que sean una baldosa más»: su dibujo (×2) va
    # pintado en el propio mapa, en sus 2 x 2 casillas, como un objeto más (la app solo lo apaga al filtrar por retorno)
    hito_occ = np.zeros((NI, NJ), bool)
    SPR = {h_["id"]: h_.get("sprite") for h_ in json.load(open(os.path.join(HERE, "..", "..", "data", "mapa", "hitos_territorio.json")))["hitos"]}
    for id_, (i0, j0, _) in bloques.items():
        src_ = SPR.get(id_)
        fp_ = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", src_ or "")
        if not src_ or not os.path.exists(fp_):
            continue
        im_ = Image.open(fp_).convert("RGBA")
        nm_ = "hito:" + id_
        _cache[nm_] = im_.resize((im_.width * 2, im_.height * 2), Image.NEAREST)
        objs.append((nm_, i0, j0, 2, 2, None))
        occ[i0:i0 + 2, j0:j0 + 2] = len(objs)
        hito_occ[i0:i0 + 2, j0:j0 + 2] = True

    # --- hitos especiales (Miguel, 16-12): los proyectos de AlVelAl de los que solo hay uno y no son fincas son escenas
    # animadas de 2 x 2 casillas (vida/proyectos/hitos/<nombre>_tira.png). El mapa les deja sus 4 casillas llanas y sin
    # nada encima (ni árboles, ni cultivos, ni carreteras) y la app pinta encima la tira. Si el punto cae en una carretera
    # o en un pueblo, el bloque se aparta a la casilla libre más cercana (la carretera del plano no se toca).
    # Los puntos del mapa tal como los ve la app (scripts/art/mapa_puntos.mts, con los datos de ejemplo). Todo lo que
    # lleva dibujo se hornea en el mapa (Miguel, 16-12): los dibujos de proyectos en su bloque llano de 2 x 2 (3 x 3 los
    # muy anchos, como AlVelAl 8000), y los puntos de la leyenda (fincas, empresas…) en su casilla con su baldosa.
    # La app reconoce cada punto por su clave (tipo@x,y) y solo pinta encima lo que se mueve.
    PUNTOS_JSON = os.environ.get("MAPA_PUNTOS", "/tmp/mapa_puntos.json")
    if not os.environ.get("MAPA_PUNTOS"):
        import subprocess
        subprocess.run(["npx", "tsx", "--conditions", "react-server", os.path.join(HERE, "mapa_puntos.mts"), PUNTOS_JSON],
                       check=True, cwd=os.path.join(HERE, "..", ".."),
                       env={k_: v_ for k_, v_ in os.environ.items() if "SUPABASE" not in k_})
    PUNTOS = json.load(open(PUNTOS_JSON))
    ANIMS_ = json.load(open(os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", "vida", "animaciones.json")))

    def clave_punto(p_):
        return p_["clave"]          # tipo@lat,lng (no cambia aunque cambie el relieve del mapa)

    RT0 = max(int(L.max()), LMAX_FIJO) * LP + 260         # el mismo RT que el lienzo (ver más abajo)

    def casilla_xy(x_, y_):
        """Casilla de un punto en píxeles del mapa (como casillaDe de la app)."""
        lv_ = 0
        for _ in range(6):
            a_ = x_ / 80; b_ = (y_ - RT0 + lv_ * LP) / 40
            i_ = int(round((a_ + b_) / 2)); j_ = int(round((b_ - a_) / 2 + OJ))
            if not (0 <= i_ < NI and 0 <= j_ < NJ):
                return i_, j_
            lv_ = int(L[i_, j_])
        return i_, j_

    def tira_de(src_):
        """(fotogramas, ancho, alto, ms) de un dibujo de proyecto (tira o dibujo quieto)."""
        k_ = src_.replace("vida/", "", 1).replace("_tira.png", "").replace(".png", "")
        fp_ = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", src_)
        im_ = Image.open(fp_).convert("RGBA")
        a_ = ANIMS_.get(k_)
        if a_ and im_.width >= a_["frame_w"] * a_["frames"]:
            fw_, fh_ = a_["frame_w"], a_["frame_h"]
            return [im_.crop((n_ * fw_, 0, (n_ + 1) * fw_, fh_)) for n_ in range(a_["frames"])], fw_, fh_, a_["ms_por_frame"]
        return [im_], im_.width, im_.height, 0

    LEYENDA_ANIMADA = {   # como en Vida.tsx
        "finca": "leyenda_finca_agricola", "finca_ganadera": "leyenda_finca_agricola_ganadera",
        "finca_apicola": "leyenda_finca_agricola_apicola", "finca_turistica": "leyenda_finca_agricola_turistica",
        "finca_educacion": "leyenda_finca_agricola_educacion", "finca_bodega": "leyenda_finca_agricola_bodega",
        "certificacion": "leyenda_certificacion_regenerativa", "restauracion": "leyenda_restauracion_zona_natural",
        "empresa": "leyenda_empresa_asociada",
    }
    fijos_pts, celdas_pts = [], []
    for p_ in PUNTOS:
        if p_["kind"] == "estraperlo":
            continue
        esp_ = "/hitos/" in (p_.get("sprite") or "")
        if p_["kind"] in LEYENDA_ANIMADA and not esp_:
            celdas_pts.append(p_)
        elif p_.get("sprite"):
            fijos_pts.append(p_)
    esp_mask = np.zeros((NI, NJ), bool)
    fijos_out = {}           # clave -> [i0, j0, escalón, lado del bloque]
    fijo_objs = []           # (clave, i0, j0, n, fotogramas, ms)
    # Miguel (17-12): dibujos que se suben un poco en la vista (y sin nada alto delante en 3 casillas) para que se vean
    SUBE_FIJO = {"orgullo_rural@37.33600,-2.51800": K}
    for p_ in fijos_pts:
        frs_, fw_, fh_, ms_ = tira_de(p_["sprite"])
        nb_ = 3 if fw_ * 2 > 320 else 2
        ci_, cj_ = casilla_xy(p_["x"], p_["y"])
        sube_ = SUBE_FIJO.get(clave_punto(p_), 0)
        ci_, cj_ = ci_ - sube_, cj_ - sube_
        best_ = None
        for di in range(-6 * K, 6 * K + 1):
            for dj in range(-6 * K, 6 * K + 1):
                i0, j0 = ci_ + di, cj_ + dj
                if not (1 <= i0 < NI - 6 and 1 <= j0 < NJ - 6):
                    continue
                blk = (slice(i0, i0 + nb_), slice(j0, j0 + nb_))
                if not inside[blk].all() or busy[blk].any() or geo[blk].any() or np.ptp(L[blk]) > 1 \
                        or reserva[i0 - 1:i0 + nb_ + 1, j0 - 1:j0 + nb_ + 1].any() \
                        or esp_mask[i0 - 1:i0 + nb_ + 1, j0 - 1:j0 + nb_ + 1].any():
                    continue
                dd = di * di + dj * dj
                if best_ is None or dd < best_[0]:
                    best_ = (dd, i0, j0)
        if not best_:
            log("dibujo sin sitio:", p_["key"], p_["title"])
            continue
        _, i0, j0 = best_
        blk = (slice(i0, i0 + nb_), slice(j0, j0 + nb_))
        L[blk] = int(np.max(L[blk]))
        esp_mask[blk] = True
        conn_t[blk] = 0
        mar_ = 3 if clave_punto(p_) in SUBE_FIJO else 1
        for a_ in range(-1, nb_ + 1 + mar_):
            for b_ in range(-1, nb_ + 1 + mar_):
                ia, jb = i0 + a_, j0 + b_
                if not (0 <= ia < NI and 0 <= jb < NJ):
                    continue
                if 0 <= a_ < nb_ and 0 <= b_ < nb_:
                    names[ia, jb] = pick(["prado_1", "prado_2"], ia, jb)
                elif a_ >= 0 and b_ >= 0 and isinstance(names[ia, jb], str) and names[ia, jb].startswith(ALTOS):
                    # delante, nada alto que lo tape
                    names[ia, jb] = pick(["prado_1", "prado_2", "rastrojo_1", "tierra_1"], ia, jb, 96)
        ck_ = clave_punto(p_)
        fijos_out[ck_] = [int(i0), int(j0), int(L[i0, j0]), nb_]
        fijo_objs.append((ck_, int(i0), int(j0), nb_, frs_, ms_))
        log("dibujo", p_["key"], p_["title"], "en", (i0, j0), "a", round(math.sqrt(best_[0]) / K, 2), "km de su punto")
    geo_y_hitos |= esp_mask
    for ck_, i0, j0, nb_, frs_, ms_ in fijo_objs:
        # el fotograma 0, a ×2, horneado como un objeto más sobre su bloque (la app solo pinta lo que se mueve)
        nm_ = "fijo:" + ck_
        _cache[nm_] = frs_[0].resize((frs_[0].width * 2, frs_[0].height * 2), Image.NEAREST)
        objs.append((nm_, i0, j0, nb_, nb_, None))
        occ[i0:i0 + nb_, j0:j0 + nb_] = len(objs)

    # --- molinos eólicos (Miguel, 16-12): 10 aerogeneradores en los Llanos de La Calahorra, al norte (arriba en pantalla)
    # de la A-92, en las casillas de data/mapa/molinos.json. Si una choca con algo, pasa a la casilla libre más cercana
    # del mismo lado de la autovía. La app los pinta encima, con el rotor girando.
    MOL = json.load(open(MOLINOS_JSON))
    autovia_ = (conn_c > 0) & (road_cls == 3)
    via_cerca = ndimage.binary_dilation(conn_c > 0)
    mol_mask = np.zeros((NI, NJ), bool)
    molinos = []             # (variante, i, j, desfase)

    def libre_molino(i, j):
        return (0 <= i < NI and 0 <= j < NJ and inside[i, j] and not busy[i, j] and not via_cerca[i, j]
                and not geo_y_hitos[i, j] and not mol_mask[i, j] and not lake[i, j])

    def cruza_autovia(a, b):
        n_ = max(abs(b[0] - a[0]), abs(b[1] - a[1]), 1)
        return any(autovia_[int(round(a[0] + (b[0] - a[0]) * t / n_)), int(round(a[1] + (b[1] - a[1]) * t / n_))]
                   for t in range(n_ + 1))
    for n_, (ci_, cj_) in enumerate(MOL["celdas"][:10]):
        sitio = (ci_, cj_) if libre_molino(ci_, cj_) else None
        for r_ in range(1, 4 * K + 1):
            if sitio:
                break
            cand = [(di * di + dj * dj, ci_ + di, cj_ + dj) for di in range(-r_, r_ + 1) for dj in range(-r_, r_ + 1)
                    if max(abs(di), abs(dj)) == r_]
            for _, a_, b_ in sorted(cand):
                if libre_molino(a_, b_) and not cruza_autovia((ci_, cj_), (a_, b_)):
                    sitio = (a_, b_)
                    break
        if not sitio:
            log("molino sin sitio:", (ci_, cj_))
            continue
        if sitio != (ci_, cj_):
            log("molino movido", (ci_, cj_), "->", sitio)
        i, j = sitio
        mol_mask[i, j] = True
        conn_t[i, j] = 0
        nm = names[i, j]
        if not isinstance(nm, str) or nm.startswith(ALTOS) or nm.startswith(("cuevas/", "carcavas/")):
            names[i, j] = pick(["prado_1", "prado_2", "rastrojo_1"], i, j, 95)
        molinos.append((MOL["reparto"][n_], int(i), int(j), int(MOL["desfase_fotogramas"][n_])))
    log("molinos", len(molinos))
    geo_y_hitos |= mol_mask

    # --- algo de deforestación (Miguel, 14-12), discreta y siempre igual (por el hash de la casilla):
    # bordes entre monte y cultivo de La Sagra, María, Las Estancias, Sierra de Baza y la Hoya de Baza; laderas muy
    # empinadas sin vegetación; algún almendral abandonado junto a los pueblos. Fuera de los parques naturales y lejos
    # (2 casillas) de las restauraciones y fincas de AlVelAl. Como mucho ~6 % del terreno y nunca más de 3 juntas.
    def disco(la_, ln_, rkm):
        p0, q0 = tile_of(la_, ln_)
        return np.hypot(ii - p0, jj - q0) <= rkm * K
    PARQUES_N = [(37.72, -2.15, 9), (37.30, -2.82, 9), (37.93, -2.76, 7), (37.95, -2.57, 3)]   # María-Los Vélez, Baza, Castril, cumbre de La Sagra
    ZONAS_D = [(37.955, -2.565, 12), (37.69, -2.18, 15), (37.45, -2.25, 14), (37.30, -2.82, 16), (37.50, -2.75, 12)]
    en_parque = np.zeros((NI, NJ), bool)
    for t_ in PARQUES_N:
        en_parque |= disco(*t_)
    zona_d = np.zeros((NI, NJ), bool)
    for t_ in ZONAS_D:
        zona_d |= disco(*t_)
    cuidado = np.zeros((NI, NJ), bool)
    for pt_ in json.load(open(os.path.join(HERE, "..", "..", "src", "lib", "mapa", "demo-puntos.json"))):
        if pt_["kind"] == "restauracion" or pt_["kind"].startswith("finca"):
            p0, q0 = tile_of(pt_["lat"], pt_["lng"])
            a_, b_ = int(round(p0)), int(round(q0))
            cuidado[max(0, a_ - 2):a_ + 3, max(0, b_ - 2):b_ + 3] = True
    libre_d = inside & ~busy & ~geo_y_hitos & ~en_parque & ~cuidado
    nm_ = np.array([n_ if isinstance(n_, str) else "" for n_ in names.ravel()], dtype=object).reshape(NI, NJ)
    es_monte = np.vectorize(lambda n_: n_.startswith(("pino", "encina", "sabina", "enebro", "coscoja")))(nm_)
    es_pino = np.vectorize(lambda n_: n_.startswith("pino"))(nm_)
    es_cult = np.vectorize(lambda n_: n_.startswith(("trigo", "cebada", "barbecho", "rastrojo", "almendro", "olivo", "vid")))(nm_)
    es_almendro = np.vectorize(lambda n_: n_.startswith("almendro"))(nm_)
    es_desnudo = np.vectorize(lambda n_: n_.startswith(("tierra", "rastrojo", "pedregal", "matorral")))(nm_)
    borde_mc = es_monte & ndimage.binary_dilation(es_cult, iterations=2 * K)
    pend = (ndimage.maximum_filter(L, size=3) - ndimage.minimum_filter(L, size=3)) >= 4
    cerca_pueblo = ndimage.binary_dilation(town_mask, iterations=4 * K) & ~town_mask
    defo = {}
    for i, j in np.argwhere(libre_d & zona_d & borde_mc):
        if hsh(i, j, 801) < 0.17:
            r_ = hsh(i, j, 802)
            defo[(i, j)] = "arbol_seco" if r_ < 0.12 else ("pinar_talado" if es_pino[i, j] else "tocones_estepa")
    for i, j in np.argwhere(libre_d & pend & es_desnudo):
        if hsh(i, j, 803) < 0.12:
            defo[(i, j)] = "ladera_erosionada"
    for i, j in np.argwhere(libre_d & cerca_pueblo & es_almendro):
        if hsh(i, j, 804) < 0.08:
            defo[(i, j)] = "almendral_abandonado"
    # nunca más de 3 juntas
    mk_ = np.zeros((NI, NJ), bool)
    for c_ in defo:
        mk_[c_] = True
    lab_, nlab_ = ndimage.label(mk_, structure=np.ones((3, 3)))
    if nlab_:
        grupos = {}
        for c_ in defo:
            grupos.setdefault(int(lab_[c_]), []).append(c_)
        for g_ in grupos.values():
            if len(g_) > 3:
                for c_ in sorted(g_, key=lambda c: hsh(c[0], c[1], 805))[3:]:
                    del defo[c_]
    tope = int(0.06 * inside.sum())
    if len(defo) > tope:
        for c_ in sorted(defo, key=lambda c: hsh(c[0], c[1], 806))[tope:]:
            del defo[c_]
    for (i, j), k_ in defo.items():
        names[i, j] = "deforestacion/%s_%d" % (k_, 1 + int(hsh(i, j, 807) * 2))
    log("deforestación", len(defo), "casillas (%.1f %% del terreno)" % (100 * len(defo) / max(1, inside.sum())),
        {k_: sum(1 for v_ in defo.values() if v_ == k_) for k_ in set(defo.values())})

    # --- baldosas animadas (Miguel, 14-12): el mapa lleva la baldosa quieta de su cultivo y la app pinta encima la animada
    # (y el vareo solo en su temporada). Se anima 1 de cada 6-8 casillas de cada cultivo.
    ANIM_INFO = json.load(open(os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", "animadas", "animadas.json")))
    near_t = ndimage.binary_dilation(town_mask, iterations=4 * K) & ~ndimage.binary_dilation(town_mask, iterations=1)
    anim = []
    # primero, los puntos de la leyenda: cada uno en su casilla, o en la libre más cercana (como colocaCeldas de la app)
    usada = np.zeros((NI, NJ), bool)
    celdas_out = {}          # clave -> [i, j]
    libre_celda = inside & ~busy & ~geo_y_hitos
    for p_ in celdas_pts:
        ci_, cj_ = casilla_xy(p_["x"], p_["y"])
        sube_ = SUBE_FIJO.get(clave_punto(p_), 0)
        ci_, cj_ = ci_ - sube_, cj_ - sube_
        best_ = None
        for r_ in range(0, 4 * K + 1):
            bd_ = None
            for di in range(-r_, r_ + 1):
                for dj in range(-r_, r_ + 1):
                    if max(abs(di), abs(dj)) != r_:
                        continue
                    i, j = ci_ + di, cj_ + dj
                    if not (0 <= i < NI and 0 <= j < NJ) or not libre_celda[i, j] or usada[i, j]:
                        continue
                    nm = names[i, j]
                    if not isinstance(nm, str) or nm.startswith(("cuevas/", "carcavas/", "rambla", "nieve")):
                        continue
                    if bd_ is None or di * di + dj * dj < bd_[0]:
                        bd_ = (di * di + dj * dj, i, j)
            if bd_:
                best_ = bd_
                break
        if not best_:
            log("punto de la leyenda sin casilla:", p_["key"], p_["title"])
            continue
        _, i, j = best_
        usada[i, j] = True
        if isinstance(names[i, j], str) and names[i, j].startswith(ALTOS):
            names[i, j] = pick(["prado_1", "prado_2"], i, j, 97)
        anim.append((LEYENDA_ANIMADA[p_["kind"]], int(i), int(j)))
        celdas_out[clave_punto(p_)] = [int(i), int(j)]
    log("puntos de la leyenda en su casilla:", len(celdas_out), "de", len(celdas_pts))
    color_tractor = {}
    SEP_TRACTOR = 2 * K
    for i, j in np.argwhere(inside & ~busy & ~geo_y_hitos & ~usada):
        nm = names[i, j]
        if not isinstance(nm, str):
            continue
        k_ = None
        if nm.startswith(("trigo_maduro", "cebada_madura", "trigo_espigado")):
            k_ = "cereal_segador"
        elif nm.startswith("barbecho_arado_1") and hsh(i, j, 72) < 0.7:
            k_ = "barbecho_tractor"             # Miguel (14-12): más tractores que labradores
        elif nm.startswith("barbecho_arado"):
            k_ = "barbecho_cavando"
        elif nm.startswith("almendro_con_fruto"):
            k_ = "almendro_vareo"
        elif nm.startswith("olivo") and "joven" not in nm:
            k_ = "olivo_vareo_y_recogida"
        elif nm.startswith(("prado_1", "prado_2")) and near_t[i, j]:
            k_ = "redil_ovejas"
        if k_ is None:
            continue
        # Miguel (17-12): menos tractores, sobre todo donde salían varios juntos
        pr = {"redil_ovejas": 0.03, "barbecho_tractor": 1 / 28}.get(k_, 1 / 40)
        h_ = hsh(i, j, 71)
        # Miguel (16-12, v4): en 1 de cada ~30 casillas de olivo adulto o de almendro con fruto, un tractor de colores
        # pasando entre los árboles (fuera de la temporada de vareo)
        if k_ in ("almendro_vareo", "olivo_vareo_y_recogida") and pr <= h_ < pr + 1 / 45:
            k_ = "almendral_tractor" if k_ == "almendro_vareo" else "olivar_tractor"
        elif h_ >= pr:
            continue
        if k_.endswith("_tractor"):
            # ningún otro tractor a menos de SEP_TRACTOR casillas (Miguel, 17-12: no varios juntos en el mismo campo)
            if any((i + a_, j + b_) in color_tractor for a_ in range(-SEP_TRACTOR, SEP_TRACTOR + 1)
                   for b_ in range(-SEP_TRACTOR, SEP_TRACTOR + 1)):
                continue
            # el color, por el sitio de la casilla, sin repetir el de un tractor vecino
            cols_ = ["rojo", "verde", "azul", "naranja", "amarillo"]
            c0_ = int(hsh(i, j, 73) * 5)
            for d_ in range(5):
                c_ = cols_[(c0_ + d_) % 5]
                if not any(color_tractor.get((i + a_, j + b_)) == c_ for a_ in range(-3, 4) for b_ in range(-3, 4)):
                    break
            color_tractor[(i, j)] = c_
            k_ = f"{k_}_{c_}"
        anim.append((k_, int(i), int(j)))
    # cabra montés: una por casilla, en unas pocas casillas de roca de La Sagra, María, Las Estancias y Castril, separadas
    SIERRAS_CABRA = [(37.955, -2.565, 5), (37.69, -2.18, 6), (37.47, -2.20, 7), (37.88, -2.80, 6)]
    cabras = []
    ROCOSAS = ("roca", "pedregal")
    for la_, ln_, rkm in SIERRAS_CABRA:
        p0, q0 = tile_of(la_, ln_)
        R_ = int(rkm * K)
        cand = []
        for i in range(max(0, int(p0) - R_), min(NI, int(p0) + R_)):
            for j in range(max(0, int(q0) - R_), min(NJ, int(q0) + R_)):
                nm = names[i, j]
                if inside[i, j] and not busy[i, j] and not geo_y_hitos[i, j] and isinstance(nm, str) and nm.startswith(ROCOSAS):
                    cand.append((hsh(i, j, 313), i, j))
        cand.sort()
        puestas = []
        for _, i, j in cand:
            if len(puestas) >= 5:
                break
            if all(abs(i - a_) + abs(j - b_) >= 6 * K // 2 for a_, b_ in puestas):
                puestas.append((i, j))
        for n_, (i, j) in enumerate(puestas):
            cabras.append(("cabra_montes_%d" % (1 + (i + j) % 3), int(i), int(j)))
    anim += cabras
    log("cabras", len(cabras))
    log("baldosas animadas", len(anim))
    # Las casillas animadas llevan horneado el fotograma 0 de su tira (con su suelo, sus lados y su escalón), salvo las
    # de temporada (vareo), que llevan la baldosa quieta de su cultivo: fuera de temporada no se anima nada.
    TEMPORADA = {"almendro_vareo": [7, 8], "olivo_vareo_y_recogida": [10, 11, 0]}      # meses (enero = 0), como en la app
    # los tractores entre árboles, el resto del año (en el vareo manda el vareo)
    for c_ in ("rojo", "verde", "azul", "naranja", "amarillo"):
        TEMPORADA[f"almendral_tractor_{c_}"] = [m_ for m_ in range(12) if m_ not in (7, 8)]
        TEMPORADA[f"olivar_tractor_{c_}"] = [m_ for m_ in range(12) if m_ not in (10, 11, 0)]
    anim += [(k_, int(i), int(j)) for (i, j), k_ in tren_anim.items()]
    anim_cel = {(i, j): k_ for k_, i, j in anim}
    mol_cel = {(i, j): (v_, d_) for v_, i, j, d_ in molinos}
    _tiras = {}

    def tira_fotos(path, fw, fh, n):
        if path not in _tiras:
            im_ = Image.open(path).convert("RGBA")
            _tiras[path] = [im_.crop((a_ * fw, 0, (a_ + 1) * fw, fh)) for a_ in range(n)]
        return _tiras[path]
    SPR_DIR = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites")

    def fotos_animada(k_):
        a_ = ANIM_INFO[k_]
        return tira_fotos(os.path.join(SPR_DIR, "animadas", k_ + "_tira.png"), a_["frame_w"], a_["frame_h"], a_["frames"])

    def fotos_molino(v_):
        a_ = MOL["sprites"][v_]
        return tira_fotos(os.path.join(SPR_DIR, a_["archivo"]), a_["frame_w"], a_["frame_h"], a_["frames"])


    # --- piezas ya preparadas
    gen = {}

    def tierra_de(i, j):
        seco = tcls[i, j] in (ARIDO, MATORRAL, CARCAVA, ROCA) or tcrop[i, j] in (CEREAL, CEREAL_V, BARBECHO)
        return "estepa" if seco else "prado"

    def get_tile(i, j):
        if (i, j) in anim_cel and anim_cel[(i, j)] not in TEMPORADA:
            return fotos_animada(anim_cel[(i, j)])[0]
        if (i, j) in mol_cel:
            return fotos_molino(mol_cel[(i, j)][0])[0]
        if (i, j) in tren_pz:
            return piece(tren_pz[(i, j)])
        nm = names[i, j]
        if isinstance(nm, tuple) and nm[0] == "~prol":
            k = nm
            if k not in gen:
                _, cc_, rk_, n_ = nm
                _, sides = mask_of(cc_)
                g_ = "autovia" if rk_ == 3 else ("camino_tierra_estepa" if rk_ == 1 else "carretera")
                via = piece(f"caminos/{g_}_{sides}")
                blanca = white_tile(f"caminos/{g_}_{sides}")
                f_ = 0.12 + 0.6 * (n_ - 1) / max(1, PROL - 1)      # cada vez más blanca
                mz = (np.asarray(via).astype(np.float32) * (1 - f_) + np.asarray(blanca).astype(np.float32) * f_)
                gen[k] = Image.fromarray(np.clip(mz, 0, 255).astype(np.uint8), "RGBA")
            return gen[k]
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
            if cc_:
                # carreteras con las baldosas de caminos de Miguel (máscara NE=1 SE=2 SO=4 NO=8)
                m_, sides = mask_of(cc_)
                rc = int(road_cls[i, j]) or 1
                if (lr or rambla[i, j] or lake[i, j]) and m_ in (5, 10):
                    if road_local[i, j]:
                        return piece("caminos/" + pick(["puente_camino_", "vado_camino_"], i, j, 9) + sides)
                    return piece("caminos/puente_carretera_" + sides)
                if not lr:
                    if glorieta[i, j]:
                        return piece("caminos/glorieta")
                    if rc == 3 and m_ in (3, 5, 6, 9, 10, 12):
                        return piece("caminos/autovia_" + sides)
                    if road_local[i, j]:
                        # Miguel (16-12): los caminos del plano (clase carretera_local), con la baldosa de tierra, no de asfalto
                        return piece(f"caminos/camino_tierra_{tierra_de(i, j)}_{sides}")
                    return piece(f"caminos/carretera_{sides}")
            ct_ = int(conn_t[i, j])
            if ct_ and not cc_:
                m_ = (8 if ct_ & 1 else 0) | (2 if ct_ & 2 else 0) | (1 if ct_ & 4 else 0) | (4 if ct_ & 8 else 0)
                sides = "-".join(n_ for b_, n_ in ((1, "NE"), (2, "SE"), (4, "SO"), (8, "NO")) if m_ & b_)
                if lr:
                    if m_ in (5, 10):
                        return piece("caminos/" + pick(["puente_camino_", "vado_camino_"], i, j, 9) + sides)
                    lc = [b for b in range(4) if ct_ >> b & 1]
                else:
                    # pegado a una carretera y recto: la baldosa que pasa de asfalto a tierra
                    for bit_, side_ in ((1, "NO"), (2, "SE"), (4, "NE"), (8, "SO")):
                        di_, dj_ = {1: (-1, 0), 2: (1, 0), 4: (0, -1), 8: (0, 1)}[bit_]
                        a_, b_ = i + di_, j + dj_
                        if ct_ & bit_ and 0 <= a_ < NI and 0 <= b_ < NJ and conn_c[a_, b_] and m_ in (5, 10):
                            return piece("caminos/asfalto_a_tierra_desde_" + side_)
                    return piece(f"caminos/camino_tierra_{tierra_de(i, j)}_{sides}")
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
    Lmax = max(int(L.max()), LMAX_FIJO)
    RT = Lmax * LP + 260
    W = Wg; H = Hg + RT + 80
    log("lienzo", W, H)
    soil = {}

    def soil_block(i, j):
        nm = names[i, j]
        k = "w" if (nm == "~blanco" or isinstance(nm, tuple)) else ("m" if nm == "~mar" else "t")
        if k not in soil:
            soil[k] = white_tile("tierra_1") if k == "w" else (sea_tile("agua_1") if k == "m" else piece("tierra_1"))
        return soil[k]

    def top_xy(i, j, lv):
        return (i - (j - OJ)) * 80, (i + (j - OJ)) * 40 + RT - lv * LP

    if os.environ.get("MAPA_SOLO_BORDES"):
        import collections
        cnt = collections.Counter(n_ for n_ in names.ravel() if isinstance(n_, str) and n_.startswith(("carcavas/", "cuevas/")))
        log("piezas geoparque", sorted(cnt.items()))
        falta = [n_ for n_ in cnt if not os.path.exists(os.path.join(PZ, n_ + ".png"))]
        log("faltan", falta)
        np.savez_compressed("/tmp/red.npz", geo=geo, canon=canon, oj=OJ, rt=RT, conn_r=conn_r, lake=lake, L=L, conn_c=conn_c, conn_t=conn_t, road_cls=road_cls, glorieta=glorieta, inside=inside, town=town_mask, local=road_local)
        cart_ = carteles_salida(prolongas, inside, L, top_xy, W, H, NI, NJ)
        log("carteles (prueba)", cart_)
        if os.environ.get("MAPA_SOLO_CARTELES"):
            # solo vuelve a colocar los carteles en colocados.json (el resto del dibujo no cambia)
            cp_ = os.path.join(HERE, "..", "..", "data", "mapa", "colocados.json")
            col_ = json.load(open(cp_)); col_["carteles"] = cart_
            json.dump(col_, open(cp_, "w"), separators=(",", ":"))
        json.dump({f"{i_},{j_}": k_ for (i_, j_), k_ in anim_cel.items()}, open("/tmp/anim_cel.json", "w"))
        np.savez_compressed("/tmp/extra.npz", esp=esp_mask, mol=mol_mask, occ=occ, names=np.array([str(n_) for n_ in names.ravel()]).reshape(NI, NJ))
        return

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
    op_de = {}               # ("t", i, j) casilla / ("o", k) objeto -> su dibujo en ops
    for kk, _, typ, a_, b_ in items:
        if typ == 0:
            i, j = a_, b_
            lv = int(L[i, j])
            lo = front_min(i, j)
            sb = soil_block(i, j)
            for l_ in range(max(lo, lv - 200), lv):
                x, y = top_xy(i, j, l_)
                ops.append((sb, x - 80, y, kk))
            t = gen.setdefault(("g", 0), piece("prado_1")) if occ[i, j] else get_tile(i, j)
            x, y = top_xy(i, j, lv)
            op_de[("t", i, j)] = len(ops)
            ops.append((t, x - t.width // 2, y - (t.height - (TH_ + SIDE)), kk))
        else:
            art, i0, j0, na, nb, _ = objs[-a_ - 1]
            lv = int(L[i0, j0])
            ci, cj = i0 + na / 2, j0 + nb / 2
            cx = (ci - (cj - OJ)) * 80; cy = (ci + (cj - OJ)) * 40 + RT - lv * LP
            op_de[("o", -a_)] = len(ops)
            if art.startswith("fijo:"):
                # dibujo de proyecto a ×2: centrado en el bloque y pegado a su borde de abajo (con el canto)
                sp = piece(art)
                tx_, ty_ = top_xy(i0, j0, lv)
                sx = tx_ - sp.width / 2; sy = ty_ + na * 80 + SIDE - sp.height
            elif art.startswith("hito:"):
                # dibujo de hito: su rombo de 2 x 2 casillas (320 x 160) con 24 px de canto, centrado en el bloque
                sp = piece(art)
                sx = cx - sp.width / 2; sy = cy - (sp.height - TH_ - 80)
            else:
                A_, B_, yt = slab(art)
                sp = piece_sin_peana(art) if na * nb > 1 else piece(art)
                sx = cx - (80 * B_ + (A_ - B_) * 40); sy = cy - (yt + (A_ + B_) * 20)
            ops.append((sp, int(round(sx)), int(round(sy)), kk))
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
    zdir = os.path.join(out_dir, "z")
    os.makedirs(zdir, exist_ok=True)
    for f in os.listdir(zdir):
        os.remove(os.path.join(zdir, f))
    amask = {}

    def mask_of_img(im_):
        k_ = id(im_)
        if k_ not in amask:
            amask[k_] = np.asarray(im_)[..., 3] > 127
        return amask[k_]
    over = Image.new("RGBA", (W // OV, (H + OV - 1) // OV), (0, 0, 0, 0))
    alpha4 = np.zeros(((H + 3) // 4, (W + 3) // 4), bool)
    tiles = []
    for y0 in range(0, H, BH):
        bh = min(BH, H - y0)
        band = Image.new("RGBA", (W, bh), (0, 0, 0, 0))
        # profundidad de cada píxel (para que en la app la gente pase por detrás de árboles y casas)
        depth = np.zeros((bh, W), np.uint16)
        sel = np.nonzero((oy < y0 + bh) & (oy + oh > y0) & (ox < W) & (ox + ow > 0))[0]
        for n_ in sel:
            im_, x_, y_, kk_ = ops[n_]
            band.paste(im_, (int(x_), int(y_ - y0)), im_)
            m_ = mask_of_img(im_)
            ya, xa = int(y_ - y0), int(x_)
            sy0, sx0 = max(0, -ya), max(0, -xa)
            sy1, sx1 = min(m_.shape[0], bh - ya), min(m_.shape[1], W - xa)
            if sy1 > sy0 and sx1 > sx0:
                depth[ya + sy0:ya + sy1, xa + sx0:xa + sx1][m_[sy0:sy1, sx0:sx1]] = int(round(kk_ * 4)) + 8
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
                # profundidad de cada 2 x 2 píxeles (Miguel, 16-12: tapado fino de lo que se mueve)
                dz = depth[r * TILE + 1:(r + 1) * TILE:2, c * TILE + 1:(c + 1) * TILE:2]
                if dz.any():
                    zz = np.zeros((TILE // 2, TILE // 2, 3), np.uint8)
                    zz[:dz.shape[0], :dz.shape[1], 0] = dz >> 8
                    zz[:dz.shape[0], :dz.shape[1], 1] = dz & 255
                    Image.fromarray(zz, "RGB").save(os.path.join(zdir, f"{name_}.webp"), "WEBP", lossless=True, quality=100, method=4)
        del arr, band, depth
        log("franja", y0, "de", H, "trozos", len(tiles))
    over.save(os.path.join(out_dir, "mapa.webp"), "WEBP", quality=88, method=6)
    log("trozos", len(tiles))
    hornea_animados(ops, op_de, anim_cel, mol_cel, fijo_objs, objs, TEMPORADA, fotos_animada, fotos_molino, ANIM_INFO, MOL,
                    top_xy, L, out_dir)
    # --- lo que hay en cada casilla, para la vida del mapa (public/art/mapa/suelo.png):
    # R = tipo, G = escalón, B = salidas de carretera (bits bajos) y de camino (bits altos)
    FLAT = ("prado_1", "prado_2", "prado_florido", "tierra_1", "tierra_2", "tierra_roja", "rastrojo_1", "rastrojo_2",
            "barbecho_arado", "cereal_nacido", "siega")
    TREEY = ("pino", "encina", "sabina", "enebro", "coscoja", "matorral", "retama", "roca", "pedregal", "chopo", "nogal",
             "suelo_de_pinar", "espartal", "estepa", "romero", "tomillo", "aromaticas")
    typ = np.zeros((NI, NJ), np.uint8)
    for i in range(NI):
        for j in range(NJ):
            nm = names[i, j]
            if not inside[i, j]:
                t_ = 0
            elif occ[i, j] or esp_mask[i, j] or mol_mask[i, j]:
                t_ = 9
            elif conn_c[i, j]:
                t_ = 13 if glorieta[i, j] else (2 if road_cls[i, j] == 3 else (4 if road_local[i, j] else 3))
            elif tren_m[i, j]:
                t_ = 15
            elif conn_t[i, j]:
                t_ = 5
            elif lake[i, j] or river[i, j]:
                t_ = 1
            elif not isinstance(nm, str):
                t_ = 6
            elif nm.startswith("animadas/"):
                t_ = 12
            elif nm.startswith(("carcavas/", "cuevas/")):
                t_ = 14
            elif nm.startswith("rambla"):
                t_ = 10
            elif nm.startswith("nieve"):
                t_ = 11
            elif nm.startswith(FLAT):
                t_ = 6
            elif nm.startswith(TREEY):
                t_ = 8
            else:
                t_ = 7
            typ[i, j] = t_
    sg = np.zeros((NI, NJ, 4), np.uint8)
    sg[..., 0] = typ; sg[..., 1] = np.clip(L, 0, 255); sg[..., 2] = (conn_c & 15) | ((conn_t & 15) << 4); sg[..., 3] = 255
    Image.fromarray(sg, "RGBA").save(os.path.join(out_dir, "suelo.png"), optimize=True)
    carteles = carteles_salida(prolongas, inside, L, top_xy, W, H, NI, NJ)
    hz = {}
    for id_, (ci, cj, lv_) in hitos_px.items():
        x_, y_ = top_xy(ci, cj, lv_)
        hz[id_] = [int(x_), int(y_)]
    json.dump({"_nota": "Lo escribe scripts/art/mapa_voxel.py. hitos: centro en píxeles del mapa; bloques: [i, j, escalón] de la casilla de arriba de los hitos del territorio de 2 x 2 (por id); fijos: [i, j, escalón, lado] del bloque de cada dibujo de proyecto horneado, por la clave del punto (tipo@lat,lng); celdas: [i, j] de la casilla de cada punto de la leyenda horneado; carteles: [texto, x, y, clase] (centro del cartel de cada salida); tren: casillas en orden [i, j] de cada línea y sus estaciones [i, j, nombre, posición en la lista, x, y del centro de la casilla]. Lo que se mueve está en animados.json.",
               "hitos": hz, "bloques": bloques, "fijos": fijos_out, "celdas": celdas_out, "carteles": carteles,
               "tren": {k_: {**l_, "puntos": puntos_linea(l_["celdas"], L, top_xy), "estaciones": [e_ + [int(top_xy(e_[0], e_[1], int(L[e_[0], e_[1]]))[0]),
                                                         int(top_xy(e_[0], e_[1], int(L[e_[0], e_[1]]))[1]) + 40]
                                                  for e_ in l_["estaciones"]]} for k_, l_ in tren_out.items()}},
              open(os.path.join(HERE, "..", "..", "data", "mapa", "colocados.json"), "w"), separators=(",", ":"))
    comarca_borders(inside, L, tile_of, top_xy, NI, NJ, RT)
    road_paths(conn_c, road_cls, L, top_xy, NI, NJ)
    # zonas del paisaje (natural, agrícola, económica), casilla a casilla, a la medida de la vista de lejos
    zone = np.zeros((NI, NJ), np.uint8)
    nat = np.isin(tcls, [AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, RIBERA]) | lake | river | rambla
    zone[nat] = 1
    zone[np.isin(tcls, [CULTIVO, DEHESA]) & ~river & ~lake & ~rambla] = 2
    zone[((occ > 0) & ~hito_occ) | (tcls == POLIGONO)] = 3
    # Miguel (16-12): el sombreado tiene que caer sobre las baldosas que de verdad son de esa zona. El tipo de suelo
    # (tcls) no basta: en las parcelas de cultivo hay espartales y matorral, y en el monte, parcelas de tierra. Así que
    # manda la baldosa que se ve; solo las que pueden ser de las dos (tierra, prado, caminos, vías) siguen al suelo.
    Z_NAT = ("espartal", "encina", "matorral", "coscoja", "suelo_de_pinar", "pino", "retama", "pedregal", "enebro",
             "aromaticas", "romero", "tomillo", "rambla", "nieve", "sabina", "estepa", "roca", "agua", "chopo", "nogal",
             "carcavas/", "deforestacion/ladera", "deforestacion/tocones", "deforestacion/pinar", "deforestacion/arbol")
    Z_AGR = ("barbecho", "rastrojo", "almendro", "olivo", "vinedo", "cebada", "trigo", "centeno", "avena", "cereal",
             "siega", "deforestacion/almendral")
    for i, j in np.argwhere(inside & (zone != 3)):
        nm = names[i, j]
        if not isinstance(nm, str):
            continue
        if nm.startswith(Z_NAT) or (nm == "~conn" and river[i, j] and not conn_c[i, j]):
            zone[i, j] = 1
        elif nm.startswith(Z_AGR):
            zone[i, j] = 2
        elif nm.startswith("cuevas/"):
            zone[i, j] = 3
    for (i, j), k_ in anim_cel.items():          # las baldosas animadas: la faena del campo es agrícola; la cabra, natural
        if zone[i, j] != 3:
            zone[i, j] = 1 if k_.startswith("cabra") else (2 if k_.startswith(("cereal", "barbecho", "almendr", "olivo", "olivar", "redil")) else zone[i, j])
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
        "casillas": {"oj": int(OJ), "ni": int(NI), "nj": int(NJ)},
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
    # versión de este dibujo: va en las direcciones de los trozos (…?v=) para que el navegador los guarde sin volver a
    # pedirlos y, al redibujar, pida los nuevos
    proj["v"] = format(int(time.time()), "x")
    json.dump(proj, open(proj_path, "w"), separators=(",", ":"))
    log("ok", W, H, "seguro", proj["safe"])
    from mapa_podar_z import podar
    podar(out_dir, proj_path)


# Carteles de las salidas: tamaño en pantalla en el zoom en que aparecen (MapaVivo: CARTEL_FONT, Z1). En el mapa miden
# eso dividido por Z1; es lo más grande que llegan a ser en píxeles del mapa, así que con eso se comprueba que no pisan
# el territorio ni otro cartel.
CARTEL_Z1 = 0.03
CARTEL_PX_LETRA = 7.6         # ancho medio de una letra a 12 px (Pixelify Sans), con holgura
CARTEL_ALTO = 26


def puntos_linea(celdas, L, top_xy):
    """Centros de las casillas de una línea donde gira (y sus dos puntas), en píxeles del mapa: para resaltar su trazado."""
    out = []
    for n, (i, j) in enumerate(celdas):
        if 0 < n < len(celdas) - 1:
            a, b = tuple(celdas[n - 1]), tuple(celdas[n + 1])
            if (b[0] - i, b[1] - j) == (i - a[0], j - a[1]) and L[a] == L[i, j] == L[b]:
                continue
        x, y = top_xy(i, j, int(L[i, j]))
        out.append([int(x), int(y) + 40])
    return out


def hornea_animados(ops, op_de, anim_cel, mol_cel, fijo_objs, objs, TEMPORADA, fotos_animada, fotos_molino, ANIM_INFO,
                    MOL, top_xy, L, out_dir):
    """Lo que la app pinta encima de lo horneado: solo lo que cambia de cada cosa animada (ver mapa_animados.py)."""
    from mapa_animados import Animados, Atlas
    t0 = time.time()
    AN = Animados(ops, log)
    AT = Atlas(out_dir, log)
    LENTO = 1.5              # las baldosas animadas, algo más lentas que su tira (Miguel)

    def meses(k_):
        return sum(1 << m_ for m_ in TEMPORADA.get(k_, []))

    def mete(n, frs, ms, des, mm, zmin, zona=None):
        r_ = AN.elemento(n, frs, zona)
        if r_:
            x_, y_, out = r_
            AT.mete(x_, y_, out, ms, des, mm, zmin, n)
    for (i, j), k_ in anim_cel.items():
        n = op_de.get(("t", i, j))
        if n is None:
            continue
        fr_ = fotos_animada(k_)
        x_, y_ = top_xy(i, j, int(L[i, j]))
        pos = [(f_, x_ - f_.width // 2, y_ - (f_.height - (TH_ + SIDE))) for f_ in fr_]
        mete(n, pos, ANIM_INFO[k_]["ms_por_frame"] * LENTO, int(hsh(i, j, 555) * len(fr_)), meses(k_), 0.2)
    log("animados: baldosas", round(time.time() - t0), "s")
    for (i, j), (v_, d_) in mol_cel.items():
        n = op_de.get(("t", i, j))
        if n is None:
            continue
        fr_ = fotos_molino(v_)
        x_, y_ = top_xy(i, j, int(L[i, j]))
        pos = [(f_, x_ - f_.width // 2, y_ - (f_.height - (TH_ + SIDE))) for f_ in fr_]
        mete(n, pos, MOL["sprites"][v_]["ms_por_frame"], d_, 0, 0.03)
    k_de = {o_[0]: k for k, o_ in enumerate(objs, 1)}
    for ck_, i0, j0, nb_, frs_, ms_ in fijo_objs:
        n = op_de.get(("o", k_de.get("fijo:" + ck_)))
        if n is None or len(frs_) < 2:
            continue
        _, x_, y_ = ops[n][0], ops[n][1], ops[n][2]
        pos = [(f_.resize((f_.width * 2, f_.height * 2), Image.NEAREST), x_, y_) for f_ in frs_]
        mete(n, pos, ms_, 0, 0, 0.03)
    log("animados: molinos y dibujos", round(time.time() - t0), "s")
    PAD = os.path.join(HERE, "..", "..", "public", "art", "mapa", "pueblos_animados")
    PA = json.load(open(os.path.join(PAD, "pueblos_animados.json")))
    for k, o_ in enumerate(objs, 1):
        art = o_[0]
        if art not in PA or ("o", k) not in op_de:
            continue
        n = op_de[("o", k)]
        base, sx, sy = ops[n][0], ops[n][1], ops[n][2]
        pa = PA[art]
        tira = np.asarray(Image.open(os.path.join(PAD, art + "_tira.png")).convert("RGBA"))
        llena = np.asarray(piece(art))
        b_ = np.asarray(base)
        x2, y2, w2, h2 = pa["x"] * 2, pa["y"] * 2, pa["w"] * 2, pa["h"] * 2
        ref = llena[y2:y2 + h2, x2:x2 + w2]
        pos = []
        for f in range(pa["frames"]):
            up = tira[:, f * pa["w"]:(f + 1) * pa["w"]].repeat(2, 0).repeat(2, 1)[:ref.shape[0], :ref.shape[1]]
            m_ = (up != ref).any(-1)
            nuevo = b_.copy()
            zona_ = nuevo[y2:y2 + h2, x2:x2 + w2]
            zona_[m_] = up[m_]
            pos.append((Image.fromarray(nuevo, "RGBA"), sx, sy))
        mete(n, pos, pa["ms_por_frame"], int(hsh(sx, sy, 556) * pa["frames"]), 0, 0.2,
             zona=(sx + x2 - 2, sy + y2 - 2, sx + x2 + w2 + 2, sy + y2 + h2 + 2))
    log("animados: pueblos", round(time.time() - t0), "s")
    AT.guarda(os.path.join(HERE, "..", "..", "data", "mapa", "animados.json"))


def carteles_salida(prolongas, inside, L, top_xy, W, H, NI, NJ):
    """[texto, x, y, clase, ux, uy] del cartel de cada salida (Miguel, 16-12): pegado al final de la vía, justo fuera
    del borde del territorio. (x, y) es el punto donde acaba la vía (el lado de su última casilla) y (ux, uy), ×100,
    hacia dónde sale: la app pone el cartel a continuación, por fuera."""
    VEC = {1: (-2, -1), 2: (2, 1), 4: (2, -1), 8: (-2, 1)}
    CLS = {3: "autovia", 2: "carretera", 1: "carretera_local"}
    D4 = {1: (-1, 0), 2: (1, 0), 4: (0, -1), 8: (0, 1)}
    out = []
    for txt, rk_, o_, fuera_ in prolongas:
        if not fuera_:
            continue
        fi, fj = fuera_[0]
        di, dj = D4[o_]
        i, j = fi - di, fj - dj
        lv = int(L[i, j])
        ax, ay = top_xy(i, j, lv)
        bx, by = top_xy(fi, fj, lv)
        px, py = (ax + bx) / 2, (ay + by) / 2 + 40
        ux, uy = VEC[o_]; n_ = math.hypot(ux, uy)
        out.append([txt, int(px), int(py), CLS[rk_], int(round(100 * ux / n_)), int(round(100 * uy / n_))])
        log("cartel", txt, "en", (int(px), int(py)))
    return out


def comarca_borders(inside, L, tile_of, top_xy, NI, NJ, RT):
    """Bordes de las comarcas siguiendo las casillas del mapa (data/mapa/comarcas-bordes.json):
    el borde de fuera es justo el filo del territorio dibujado; los de dentro, del IGN."""
    path = os.path.join(HERE, "mapa-datos", "comarcas-ign.geojson")
    if not os.path.exists(path):
        log("sin comarcas-ign.geojson: no hay bordes de comarca")
        return
    gj = json.load(open(path))
    lab = np.zeros((NI, NJ), np.uint8)
    SCc = 4
    ids = []
    for n_, f_ in enumerate(gj["features"], 1):
        ids.append(f_["properties"]["id"])
        cim = Image.new("L", (NJ * SCc, NI * SCc), 0); cd = ImageDraw.Draw(cim)
        g_ = f_["geometry"]
        polys = g_["coordinates"] if g_["type"] == "MultiPolygon" else [g_["coordinates"]]
        for poly in polys:
            for r_, ring in enumerate(poly):
                pts = [tile_of(la, ln) for ln, la in ring]
                cd.polygon([(qq * SCc, pp * SCc) for pp, qq in pts], fill=0 if r_ else 255)
        m_ = np.asarray(cim)[SCc // 2::SCc, SCc // 2::SCc][:NI, :NJ] > 0
        lab[m_ & (lab == 0)] = n_
    # casillas del territorio que el IGN no cubre: a la comarca más cercana
    if (inside & (lab == 0)).any() and (lab > 0).any():
        _, (ai, aj) = ndimage.distance_transform_edt(lab == 0, return_indices=True)
        lab = np.where(inside & (lab == 0), lab[ai, aj], lab)
    lab[~inside] = 0
    # trozos de borde entre casillas de distinta comarca (o con el exterior), por esquinas de la rejilla
    segs = {}
    def add(c1, c2, lv):
        k_ = (min(c1, c2), max(c1, c2))
        segs[k_] = max(segs.get(k_, -1), lv)
    for i in range(NI):
        for j in range(NJ):
            a_ = lab[i, j]
            if not a_:
                continue
            for di, dj, c1, c2 in ((1, 0, (i + 1, j), (i + 1, j + 1)), (0, 1, (i + 1, j + 1), (i, j + 1)),
                                   (-1, 0, (i, j + 1), (i, j)), (0, -1, (i, j), (i + 1, j))):
                ni_, nj_ = i + di, j + dj
                b_ = lab[ni_, nj_] if 0 <= ni_ < NI and 0 <= nj_ < NJ else 0
                # Miguel (14-12): el filo del territorio ya se ve (fuera es blanco); con línea, en las sierras nevadas
                # del borde (Guadix con Sierra Nevada) bajaba y subía por los cortados y se veía raro. Solo entre comarcas.
                if b_ == a_ or not b_ or di < 0 or dj < 0:
                    continue
                lv = int(L[i, j]) if not b_ else int(max(L[i, j], L[ni_, nj_]))
                add(c1, c2, lv)
    # cada esquina, a la altura media de sus trozos
    clv = {}
    adj = {}
    for (c1, c2), lv in segs.items():
        for c_ in (c1, c2):
            clv.setdefault(c_, []).append(lv)
        adj.setdefault(c1, []).append(c2); adj.setdefault(c2, []).append(c1)
    def xy(c_):
        lv = sum(clv[c_]) / len(clv[c_])
        x_, y_ = top_xy(c_[0], c_[1], 0)
        return [int(x_), int(round(y_ - lv * LP))]
    used = set()
    lines = []
    def walk(start, nxt):
        line = [start, nxt]; used.add((min(start, nxt), max(start, nxt)))
        while True:
            cur = line[-1]
            if len(adj[cur]) != 2:
                break
            cand = [c_ for c_ in adj[cur] if (min(cur, c_), max(cur, c_)) not in used]
            if not cand:
                break
            used.add((min(cur, cand[0]), max(cur, cand[0]))); line.append(cand[0])
        return line
    for c_ in adj:
        if len(adj[c_]) != 2:
            for n_ in adj[c_]:
                if (min(c_, n_), max(c_, n_)) not in used:
                    lines.append(walk(c_, n_))
    for c_ in adj:
        for n_ in adj[c_]:
            if (min(c_, n_), max(c_, n_)) not in used:
                lines.append(walk(c_, n_))
    def rdp(pts, eps):
        if len(pts) < 3:
            return pts
        a_ = np.array(pts[0], float); b_ = np.array(pts[-1], float); P_ = np.array(pts, float)
        d_ = b_ - a_; n_ = np.hypot(*d_)
        q_ = P_ - a_
        dist = np.abs(d_[0] * q_[:, 1] - d_[1] * q_[:, 0]) / n_ if n_ > 0 else np.hypot(q_[:, 0], q_[:, 1])
        k_ = int(np.argmax(dist))
        if dist[k_] <= eps:
            return [pts[0], pts[-1]]
        return rdp(pts[:k_ + 1], eps)[:-1] + rdp(pts[k_:], eps)
    out = [rdp([xy(c_) for c_ in ln_], 24) for ln_ in lines if len(ln_) > 1]
    cent = {}
    for n_, id_ in enumerate(ids, 1):
        pi_, pj_ = np.nonzero(lab == n_)
        if len(pi_):
            ci, cj = pi_.mean() + 0.5, pj_.mean() + 0.5
            x_, y_ = top_xy(ci, cj, float(np.median(L[pi_, pj_])))
            cent[id_] = [int(x_), int(y_)]
    json.dump({"_nota": "Bordes de comarca en píxeles del mapa, siguiendo sus casillas. Lo escribe scripts/art/mapa_voxel.py.",
               "centros": cent, "lineas": out},
              open(os.path.join(HERE, "..", "..", "data", "mapa", "comarcas-bordes.json"), "w"), separators=(",", ":"))
    log("bordes de comarca", len(out), "líneas", sum(len(o) for o in out), "puntos")


def road_paths(conn_c, road_cls, L, top_xy, NI, NJ):
    """Recorridos por el centro de las casillas de carretera (para los coches que circulan):
    data/mapa/carreteras-casillas.json → [{t, p: "x,y x,y"}]."""
    D = {1: (-1, 0), 2: (1, 0), 4: (0, -1), 8: (0, 1)}
    def nb(c_):
        i, j = c_
        out = []
        for b_, (di, dj) in D.items():
            a_, bb = i + di, j + dj
            if conn_c[i, j] & b_ and 0 <= a_ < NI and 0 <= bb < NJ and conn_c[a_, bb]:
                out.append((a_, bb))
        return out
    cells = [tuple(c_) for c_ in np.argwhere(conn_c > 0)]
    adj = {c_: nb(c_) for c_ in cells}
    used = set()
    lines = []
    def walk(a_, b_):
        ln_ = [a_, b_]; used.add(frozenset((a_, b_)))
        while len(adj[ln_[-1]]) == 2:
            cur = ln_[-1]
            nx = [c_ for c_ in adj[cur] if frozenset((cur, c_)) not in used]
            if not nx:
                break
            used.add(frozenset((cur, nx[0]))); ln_.append(nx[0])
        return ln_
    for c_ in cells:
        if len(adj[c_]) != 2:
            for n_ in adj[c_]:
                if frozenset((c_, n_)) not in used:
                    lines.append(walk(c_, n_))
    for c_ in cells:
        for n_ in adj[c_]:
            if frozenset((c_, n_)) not in used:
                lines.append(walk(c_, n_))
    T = {3: "autovia", 2: "principal", 1: "secundaria"}
    out = []
    for ln_ in lines:
        if len(ln_) < 6:
            continue
        rk = int(max(road_cls[c_] for c_ in ln_)) or 1
        pts = []
        for i, j in ln_:
            x_, y_ = top_xy(i, j, int(L[i, j]))
            pts.append(f"{int(x_)},{int(y_ + 40)}")
        out.append({"t": T[rk], "p": " ".join(pts)})
    json.dump({"_nota": "Recorridos por las casillas de carretera del mapa. Lo escribe scripts/art/mapa_voxel.py.", "vias": out},
              open(os.path.join(HERE, "..", "..", "data", "mapa", "carreteras-casillas.json"), "w"), separators=(",", ":"))
    log("recorridos de carretera", len(out))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
