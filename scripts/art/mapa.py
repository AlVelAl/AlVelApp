"""Mapa vivo del territorio AlVelAl (Fase 4): ilustración isométrica en pixel art.

Dibuja el territorio como una «isla» de tierra vista en perspectiva isométrica,
con el relieve real (modelo de elevación libre de AWS Terrain Tiles), los
espacios protegidos (pinar), embalses, campos de cultivo, almendros, pueblos y
carreteras principales. Los cortes del borde enseñan las capas del suelo.

Entradas: las capas de mapa-datos/ (sacadas con mapa_prep.py) y las cotas.
Salidas:
  public/art/mapa/mapa-base.webp     la ilustración (fondo transparente)
  src/lib/mapa/proyeccion.json        datos para colocar puntos encima

Uso: python3 mapa.py <carpeta public/art/mapa> <archivo proyeccion.json>
"""
import io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image
from common import BAYER4, hex2rgb, value_noise_2d

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "mapa-datos")
GRID = json.load(open(os.path.join(DATA, "puntos-mapa-resumen.json")))["grid"]
MUNIS = json.load(open(os.path.join(HERE, "..", "..", "src", "lib", "mapa", "municipios.json")))

# ---- Proyección isométrica (la misma que src/lib/mapa/projection.ts) ----
LAT_O, LNG_O = 37.70, -2.50
KX = 111.32 * math.cos(math.radians(LAT_O))  # km por grado de longitud
KY = 110.95                                  # km por grado de latitud
S = 13.5         # píxeles por km
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))
EXAG = 4.2       # exageración del relieve
H0 = 900.0       # cota (m) que queda «a ras» del papel
BASE = 250.0     # cota del fondo de la isla (donde acaba el corte de tierra)


def to_uv(lat, lng):
    return (lng - LNG_O) * KX, (lat - LAT_O) * KY


def iso(u, v, h):
    x = (u + v) * C30 * S
    y = (u - v) * S30 * S - (h - H0) / 1000.0 * EXAG * S
    return x, y


# ---- Cotas (AWS Terrain Tiles, formato «terrarium») ----
Z = 10


def mercator(lat, lng):
    n = 2 ** Z
    x = (lng + 180) / 360 * n
    y = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n
    return x, y


def load_dem():
    cache = os.path.expanduser("~/.cache/alvelapp-dem")
    os.makedirs(cache, exist_ok=True)
    x0, y0 = mercator(GRID["lat1"] + 0.05, GRID["lng0"] - 0.05)
    x1, y1 = mercator(GRID["lat0"] - 0.05, GRID["lng1"] + 0.05)
    tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
    big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            f = os.path.join(cache, f"{Z}-{tx}-{ty}.png")
            if not os.path.exists(f):
                url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png"
                for intento in range(5):
                    try:
                        data = urllib.request.urlopen(url, timeout=60).read()
                        break
                    except OSError:
                        if intento == 4:
                            raise
                open(f, "wb").write(data)
            a = np.array(Image.open(f).convert("RGB")).astype(np.float32)
            big[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return big, tx0, ty0


def bilinear(img, x, y):
    x = np.clip(x, 0, img.shape[1] - 1.001); y = np.clip(y, 0, img.shape[0] - 1.001)
    xi, yi = x.astype(int), y.astype(int)
    fx, fy = x - xi, y - yi
    return (img[yi, xi] * (1 - fx) * (1 - fy) + img[yi, xi + 1] * fx * (1 - fy)
            + img[yi + 1, xi] * (1 - fx) * fy + img[yi + 1, xi + 1] * fx * fy)


def mask(name):
    return np.array(Image.open(os.path.join(DATA, f"{name}.png")).convert("L")) > 127


def hexs(*cs):
    return np.stack([hex2rgb(c) for c in cs])


def main(out_dir, proj_path):
    rng = np.random.default_rng(7)
    terr = mask("territorio")
    prot = mask("protegido")
    agua = mask("agua")
    H, W = terr.shape
    lats = GRID["lat1"] - np.arange(H) * GRID["step"]
    lngs = GRID["lng0"] + np.arange(W) * GRID["step"]
    LN, LA = np.meshgrid(lngs, lats)
    U, V = to_uv(LA, LN)

    dem, tx0, ty0 = load_dem()
    mx, my = mercator(LA, LN)
    elev = bilinear(dem, (mx - tx0) * 256, (my - ty0) * 256)
    # agua: el embalse queda plano a su cota
    if agua.any():  # el agua queda plana a la cota de su orilla (sin pozos)
        k = 10
        cs = np.cumsum(np.cumsum(np.pad(elev.astype(np.float64), ((1, 0), (1, 0))), 0), 1)
        Hh, Ww = elev.shape
        y0 = np.clip(np.arange(Hh) - k, 0, Hh); y1 = np.clip(np.arange(Hh) + k + 1, 0, Hh)
        x0 = np.clip(np.arange(Ww) - k, 0, Ww); x1 = np.clip(np.arange(Ww) + k + 1, 0, Ww)
        mean = (cs[y1][:, x1] - cs[y0][:, x1] - cs[y1][:, x0] + cs[y0][:, x0]) / ((y1 - y0)[:, None] * (x1 - x0)[None, :])
        elev = np.where(agua, np.minimum(elev, mean) - 4, elev)

    # ---- Iluminación: luz desde el oeste-noroeste y arriba ----
    du = GRID["step"] * KX * 1000; dv = GRID["step"] * KY * 1000
    gx = (np.roll(elev, -1, 1) - np.roll(elev, 1, 1)) / (2 * du)   # hacia el este
    gy = (np.roll(elev, 1, 0) - np.roll(elev, -1, 0)) / (2 * dv)   # hacia el norte
    gx *= EXAG * 0.8; gy *= EXAG * 0.8
    n = np.stack([-gx, -gy, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = np.array([-0.62, 0.38, 0.69]); L /= np.linalg.norm(L)
    light = np.clip(n @ L, 0, 1)
    flat = L[2]
    shade = 1 + (light - flat) * 1.25   # 1 = llano
    slope = np.hypot(gx, gy) / (EXAG * 0.8)

    # ---- Usos del suelo y las tres zonas del paisaje (natural, mixta, económica) ----
    # parcelas: Voronoi alargado de ~0,9 km
    cell = 0.9
    cu, cv = np.floor(U / cell).astype(int), np.floor(V / cell).astype(int)
    best = np.full(U.shape, 1e9); bid = np.zeros(U.shape, np.int64); second = np.full(U.shape, 1e9)
    pang = np.zeros(U.shape)

    def h32(a, b, k):
        x = (a * 73856093) ^ (b * 19349663) ^ (k * 83492791)
        x = (x ^ (x >> 13)) * 1274126177
        return ((x ^ (x >> 16)) & 0xFFFF) / 65535.0

    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            a, b = cu + dx, cv + dy
            px = (a + 0.15 + 0.7 * h32(a, b, 1)) * cell
            py = (b + 0.15 + 0.7 * h32(a, b, 2)) * cell
            ang = h32(a, b, 3) * math.pi
            ddx, ddy = U - px, V - py
            r1 = ddx * np.cos(ang) + ddy * np.sin(ang)
            r2 = -ddx * np.sin(ang) + ddy * np.cos(ang)
            d = r1 * r1 + (r2 * 1.8) ** 2
            upd = d < best
            second = np.where(upd, best, np.minimum(second, d))
            best = np.where(upd, d, best)
            bid = np.where(upd, a * 100003 + b, bid)
            pang = np.where(upd, ang, pang)
    margin = (np.sqrt(second) - np.sqrt(best)) < 0.05
    pr = h32(bid, bid // 7, 5)   # tipo de parcela
    pr2 = h32(bid, bid // 3, 9)  # matiz

    nz = value_noise_2d(W, H, 40, 3, 3)
    nz2 = value_noise_2d(W, H, 9, 11, 2)
    nzr = value_noise_2d(W, H, 70, 21, 2)   # variación regional
    west = LN < -2.85

    def pick(pal, t):
        return pal[np.clip((t * len(pal)).astype(int), 0, len(pal) - 1)]

    ALMENDRO_SUELO = hexs("#C9A46E", "#D2AE78", "#BE9762")
    OLIVAR_SUELO = hexs("#C7A57A", "#BD9B70", "#D0B088")
    VINA_SUELO = hexs("#B98E66", "#AF845C", "#C39A70")
    CEREAL = hexs("#E3C47C", "#DDB866", "#E8CF90", "#D6AE5C")
    CEREAL_VERDE = hexs("#A9B865", "#9BAE58", "#B6C276")
    REGADIO = hexs("#7FA24C", "#8BAE55", "#729644")
    LABRADO = hexs("#B9875C", "#AE7A50", "#C39468")
    ROJO = hexs("#C47A52", "#B86B45", "#CF8A60")
    LAVANDA = hexs("#9C86C4", "#8A73B6", "#AE9AD2")
    PASTO = hexs("#B4B172", "#A9A866", "#BDB97E", "#A2A05E")
    PINAR = hexs("#3E5C2F", "#4C6F3B", "#456838", "#355128")
    MATORRAL = hexs("#8E9358", "#9B9C62", "#7F8750", "#A7A36C")
    ROCA = hexs("#B8AF9C", "#A79E8A", "#C8C0AE")
    NIEVE = hexs("#F4F3EE", "#E6E8EC")
    AGUA = hexs("#5FA8DC", "#74C0FC", "#4E95CB")
    CARCAVA = hexs("#D2A274", "#BE855B", "#DDB287", "#B07650")
    ARIDO = hexs("#DCC69A", "#D2B98A", "#E3D0A8")

    # --- zona natural: espacios protegidos, sierras altas y laderas fuertes ---
    rock = (elev > 1950) | ((slope > 0.6) & (elev > 1300))
    snow = elev > 2750
    forest = ((prot & (elev < 1950)) | ((slope > 0.30) & (elev > 1150) & (nz > 0.42))) & ~rock
    natural = forest | rock | snow | (prot & ~agua) | ((elev > 1700) & ~agua)
    # --- zona mixta: franja de transición junto a lo natural y laderas suaves ---
    def grow(m, k):
        c = np.cumsum(np.cumsum(np.pad(m.astype(np.float64), ((1, 0), (1, 0))), 0), 1)
        y0 = np.clip(np.arange(H) - k, 0, H); y1 = np.clip(np.arange(H) + k + 1, 0, H)
        x0 = np.clip(np.arange(W) - k, 0, W); x1 = np.clip(np.arange(W) + k + 1, 0, W)
        return (c[y1][:, x1] - c[y0][:, x1] - c[y1][:, x0] + c[y0][:, x0]) > 0
    near_nat = grow(natural, 9) & ~natural            # ~1,3 km alrededor
    badl = west & (slope > 0.10) & (elev < 1250) & ~natural   # cárcavas de Guadix-Gorafe
    arid = (elev < 650) & (LN > -2.35) & ~natural & (nz2 > 0.35)  # bajo Almanzora, seco
    mixed = (near_nat | (slope > 0.13) | badl | ((elev > 1350) & ~natural)) & ~natural & ~agua
    economic = ~natural & ~mixed & ~agua
    # por parcelas: una parcela no se reparte entre zonas (salvo bordes naturales)
    zone = np.zeros((H, W), np.int8)       # 1 natural, 2 mixta, 3 económica
    zone[natural] = 1; zone[mixed] = 2; zone[economic] = 3

    col = np.zeros((H, W, 3))
    kind = np.zeros((H, W), np.int8)
    # 1 almendro, 2 pinar, 3 matorral, 4 olivo, 5 viña, 6 lavanda, 7 dehesa (encinas sueltas), 8 almendrehesa
    t = pr2
    # --- económica: según la comarca y la cota ---
    nordeste = (LA > 37.93) & (LN > -2.05)          # Noroeste de Murcia: viña
    bajo = elev < 850
    p = pr + (nzr - 0.5) * 0.25
    eco_vina = economic & ((nordeste & (p < 0.30)) | (~nordeste & (p > 0.965)))
    eco_olivo = economic & ~eco_vina & ((bajo & (p < 0.40)) | (~bajo & (p > 0.90) & (p <= 0.965)))
    eco_lav = economic & ~eco_vina & ~eco_olivo & (elev > 900) & (p > 0.86) & (p <= 0.895)
    eco_alm = economic & ~eco_vina & ~eco_olivo & ~eco_lav & (p < 0.62)
    eco_cer = economic & ~eco_vina & ~eco_olivo & ~eco_lav & ~eco_alm & (p < 0.78)
    eco_reg = economic & bajo & (slope < 0.03) & (pr2 > 0.72) & ~eco_vina
    eco_rest = economic & ~(eco_vina | eco_olivo | eco_lav | eco_alm | eco_cer | eco_reg)
    col[:] = pick(CEREAL, t)
    col[eco_alm] = pick(ALMENDRO_SUELO, t)[eco_alm]; kind[eco_alm] = 1
    col[eco_olivo] = pick(OLIVAR_SUELO, t)[eco_olivo]; kind[eco_olivo] = 4
    col[eco_vina] = pick(VINA_SUELO, t)[eco_vina]; kind[eco_vina] = 5
    col[eco_lav] = pick(CEREAL_VERDE, t)[eco_lav]; kind[eco_lav] = 6
    verde = eco_cer & (pr2 > 0.6)
    col[eco_cer & ~verde] = pick(CEREAL, t)[eco_cer & ~verde]
    col[verde] = pick(CEREAL_VERDE, t)[verde]
    col[eco_reg] = pick(REGADIO, t)[eco_reg]
    col[eco_rest] = np.where(west[..., None], pick(ROJO, t), pick(LABRADO, t))[eco_rest]
    # surcos según la orientación de cada parcela
    along = U * np.cos(pang) + V * np.sin(pang)
    across = -U * np.sin(pang) + V * np.cos(pang)
    stripes = (np.floor(across * 9) % 2) == 0
    sel = (eco_cer | eco_rest | eco_reg) & stripes
    col[sel] *= 0.94
    lav_rows = eco_lav & ((np.floor(across * 7) % 2) == 0)
    col[lav_rows] = pick(LAVANDA, nz2)[lav_rows]
    vine_rows = eco_vina & ((np.floor(across * 8) % 2) == 0)
    col[vine_rows] = col[vine_rows] * 0.55 + hex2rgb("#4F6B2E") * 0.45
    # --- mixta: dehesa y pastos con encinas, almendrehesa, aromáticas, setos ---
    m_alm = mixed & (pr < 0.35) & ~badl
    m_lav = mixed & (pr >= 0.35) & (pr < 0.39) & ~badl
    m_dehesa = mixed & ~m_alm & ~m_lav & ~badl
    col[m_dehesa] = pick(PASTO, nz2)[m_dehesa]; kind[m_dehesa] = 7
    col[m_alm] = pick(PASTO, t)[m_alm] * 0.6 + pick(ALMENDRO_SUELO, t)[m_alm] * 0.4; kind[m_alm] = 8
    col[m_lav] = pick(PASTO, t)[m_lav]; kind[m_lav] = 6
    lav2 = m_lav & ((np.floor(across * 7) % 2) == 0)
    col[lav2] = pick(LAVANDA, nz2)[lav2]
    # tierras castigadas: cárcavas y secanos áridos (se ven más pálidas y peladas)
    gully = (np.floor((U * 0.7 + V * 2.3 + nz2 * 2.5) * 6) % 3) == 0
    col[badl] = pick(CARCAVA, nz2)[badl]
    col[badl & gully] *= 0.86
    kind[badl] = 0
    col[arid] = col[arid] * 0.35 + pick(ARIDO, nz2)[arid] * 0.65
    # lindes de hierba en todas las parcelas cultivadas
    farm = economic | (mixed & ~badl)
    col[margin & farm] = col[margin & farm] * 0.80 + hex2rgb("#6F7E3E") * 0.20
    # --- natural ---
    col[natural & ~forest & ~rock] = pick(MATORRAL, nz2)[natural & ~forest & ~rock]; kind[natural & ~forest & ~rock] = 3
    col[forest] = pick(PINAR, nz2)[forest]; kind[forest] = 2
    col[rock] = pick(ROCA, nz2)[rock]; kind[rock] = 0
    col[snow] = pick(NIEVE, nz2)[snow]; kind[snow] = 0
    col[agua] = pick(AGUA, nz2 * 0.4)[agua]; kind[agua] = 0; zone[agua] = 1

    # sombreado del relieve con tramado ordenado
    yy, xx = np.mgrid[0:H, 0:W]
    q = np.clip(shade, 0.55, 1.3)
    qd = np.round((q - 1) * 7 + (BAYER4[yy % 4, xx % 4] - 0.5)) / 7 + 1
    qd = np.where(agua, 1.0, qd)
    top = np.clip(col * qd[..., None], 0, 255)

    # ---- Dibujo en isométrico (de delante hacia atrás, columna a columna) ----
    inside = terr
    Ui, Vi = U[inside], V[inside]
    ai = Ui + Vi; ti = Ui - Vi
    xs_all, ys_all = iso(Ui, Vi, elev[inside])
    xmin, xmax = xs_all.min() - 4, xs_all.max() + 4
    ymin_scr = ys_all.min() - 30
    ybase_all = iso(Ui, Vi, np.full_like(Ui, BASE))[1]
    ymax_scr = ybase_all.max() + 4
    OXS, OYS = -xmin, -ymin_scr
    WS, HS = int(math.ceil(xmax - xmin)), int(math.ceil(ymax_scr - ymin_scr))
    print("lienzo", WS, HS)

    img = np.zeros((HS, WS, 4), np.float32)
    depth = np.full((HS, WS), -1e9, np.float32)  # t del suelo dibujado (para tapar árboles)
    zimg = np.zeros((HS, WS), np.uint8)              # zona de cada píxel (1 natural, 2 mixta, 3 económica)
    ycur = np.full(WS, HS, np.float32)
    X = np.arange(WS) - OXS
    a_col = X / (C30 * S)                 # u+v de cada columna
    tmax, tmin = ti.max() + 0.5, ti.min() - 0.5
    dt = 0.45 / (S30 * S)
    rows = np.arange(HS)[:, None]
    # estratos del corte: por cota
    STRATA = hexs("#8B5E3A", "#9A6A42", "#7D5233", "#A57650", "#6E4A2E")
    lat_of = lambda v: LAT_O + v / KY
    lng_of = lambda u: LNG_O + u / KX
    step = GRID["step"]
    front_out = np.zeros_like(terr)
    front_out[:-1] |= ~terr[1:]       # al sur, fuera
    front_out[:, :-1] |= ~terr[:, 1:]  # al este, fuera
    front_out &= terr
    tt = tmax
    while tt > tmin:
        u = (a_col + tt) / 2; v = (a_col - tt) / 2
        la, ln = lat_of(v), lng_of(u)
        r = np.rint((GRID["lat1"] - la) / step).astype(int)
        c = np.rint((ln - GRID["lng0"]) / step).astype(int)
        ok = (r >= 0) & (r < H) & (c >= 0) & (c < W)
        r = np.clip(r, 0, H - 1); c = np.clip(c, 0, W - 1)
        ok &= terr[r, c]
        if ok.any():
            # cota con interpolación suave
            fr = (GRID["lat1"] - la) / step; fc = (ln - GRID["lng0"]) / step
            h = bilinear(elev, fc, fr)
            ytop = (u - v) * S30 * S - (h - H0) / 1000 * EXAG * S + OYS
            ybot = (u - v) * S30 * S - (BASE - H0) / 1000 * EXAG * S + OYS
            lim = np.minimum(ycur, ybot)
            y0 = np.floor(ytop).astype(int)
            draw = ok & (y0 < lim)
            if draw.any():
                cols = np.where(draw)[0]
                m = (rows >= y0[cols][None, :]) & (rows < lim[cols][None, :])
                # color: cara de arriba (2 px) y laterales
                tc = top[r[cols], c[cols]]
                # ¿borde de la isla? mira un poco más hacia delante
                uf = (a_col[cols] + tt + 0.35) / 2; vf = (a_col[cols] - tt - 0.35) / 2
                rf = np.rint((GRID["lat1"] - lat_of(vf)) / step).astype(int)
                cf = np.rint((lng_of(uf) - GRID["lng0"]) / step).astype(int)
                inb = (rf >= 0) & (rf < H) & (cf >= 0) & (cf < W)
                is_edge = ~(inb & terr[np.clip(rf, 0, H - 1), np.clip(cf, 0, W - 1)])
                dpx = rows - y0[cols][None, :]
                ctop = np.broadcast_to(tc[None], (HS, len(cols), 3))
                side_terr = tc[None] * 0.74
                # estratos: cota de cada píxel
                e = H0 + ((u[cols] - v[cols])[None, :] * S30 * S + OYS - rows) / (EXAG * S) * 1000
                band = np.clip(((e - BASE) / 140).astype(int), 0, 50) % len(STRATA)
                strata = STRATA[band]
                bay = BAYER4[rows % 4, cols[None, :] % 4]
                strata = strata * (0.92 + 0.1 * (bay > 0.5))[..., None]
                topsoil = hexs("#5D6B35")[0]
                side = np.where(is_edge[None, :, None],
                                np.where((dpx < 3)[..., None], topsoil, strata),
                                side_terr)
                # cara iluminada a la izquierda del corte: un poco más clara
                colr = np.where((dpx < 2)[..., None], ctop, side)
                sub = img[:, cols]
                sub[m] = np.concatenate([colr[m], np.full((m.sum(), 1), 255)], 1)
                img[:, cols] = sub
                dsub = depth[:, cols]; dsub[m] = tt; depth[:, cols] = dsub
                zc = np.broadcast_to(zone[r[cols], c[cols]][None, :], m.shape)
                soil = is_edge[None, :] & (dpx >= 2)
                zsub = zimg[:, cols]; zsub[m] = np.where(soil, 0, zc)[m]; zimg[:, cols] = zsub
                ycur[cols] = np.where(draw[cols], np.minimum(ycur[cols], y0[cols]), ycur[cols])
        tt -= dt

    # ---- Objetos: árboles, almendros, pueblos, carreteras ----
    def proj(lat, lng, h=None):
        u, v = to_uv(lat, lng)
        if h is None:
            fr = (GRID["lat1"] - lat) / step; fc = (lng - GRID["lng0"]) / step
            h = bilinear(elev, np.asarray(fc, float), np.asarray(fr, float))
        x, y = iso(u, v, h)
        return x + OXS, y + OYS, u - v

    def put(spr, x, y, t):
        """Pega un sprite (RGBA) con su «pie» en (x, y), respetando lo que lo tapa."""
        hgt, wid = spr.shape[:2]
        x0 = int(round(x)) - wid // 2; y0 = int(round(y)) - hgt + 1
        if x0 < 0 or y0 < 0 or x0 + wid > WS or y0 + hgt > HS:
            return
        a = spr[..., 3] > 0
        reg = img[y0:y0 + hgt, x0:x0 + wid]; dreg = depth[y0:y0 + hgt, x0:x0 + wid]
        vis = a & (dreg <= t + 0.35)
        reg[vis] = spr[vis]
        dreg[vis] = t

    def sprite(rows_, pal):
        h_ = len(rows_); w_ = max(len(r_) for r_ in rows_)
        s_ = np.zeros((h_, w_, 4), np.float32)
        for j, r_ in enumerate(rows_):
            for i, ch in enumerate(r_):
                if ch != ".":
                    s_[j, i, :3] = hex2rgb(pal[ch]); s_[j, i, 3] = 255
        return s_

    PINO = [
        sprite(["..a..", ".abb.", ".abbc", "aabbc", ".abc.", "abbbc", "..t.."], {"a": "#5E8A45", "b": "#3E6431", "c": "#2B4722", "t": "#5A3D25"}),
        sprite(["..a..", ".abc.", "aabbc", ".abc.", "..t.."], {"a": "#6A9550", "b": "#466F37", "c": "#2F4D25", "t": "#5A3D25"}),
        sprite([".a.", "abc", "abc", ".t."], {"a": "#5E8A45", "b": "#3E6431", "c": "#2B4722", "t": "#5A3D25"}),
    ]
    ENCINA = sprite([".ab.", "abbc", "bbcc", ".t.."], {"a": "#7F9C4E", "b": "#5C7A3A", "c": "#41592B", "t": "#5A3D25"})
    ALMENDRO = [
        sprite(["ab", "bc"], {"a": "#8FAE5A", "b": "#62813D", "c": "#4A6430"}),
        sprite([".a.", "abc", ".c."], {"a": "#97B462", "b": "#6A8A42", "c": "#4D6932"}),
    ]
    MATA = sprite(["ab"], {"a": "#7C8A4A", "b": "#5F6C38"})
    OLIVO = [
        sprite([".ab.", "abbc", ".bc.", "..t."], {"a": "#A7B585", "b": "#7F9160", "c": "#5E6E45", "t": "#6B5236"}),
        sprite(["ab.", "bbc", ".t."], {"a": "#A2B07F", "b": "#7A8C5B", "c": "#5A6A42", "t": "#6B5236"}),
    ]
    CORTIJO = [
        sprite(["..rrrR.", ".rrrRRR", "wwwwwWW", "wdwwdWW", "wwwwwWW"], {"r": "#C8643E", "R": "#A44E30", "w": "#FBF6EA", "W": "#D9D0BE", "d": "#6E5038"}),
        sprite([".rrR...", "rrRR...", "wwWWrrR", "wdWWwwW", "wwWWwdW"], {"r": "#C8643E", "R": "#A44E30", "w": "#FBF6EA", "W": "#D9D0BE", "d": "#6E5038"}),
    ]

    # pinares y matorral
    fr_, fc_ = np.where((kind == 2) & terr)
    edge_f = ~grow(~forest, 3)[fr_, fc_]  # dentro del pinar, lejos del borde
    sel = rng.random(len(fr_)) < np.where(edge_f, 0.16, 0.07)
    order = []
    for r_, c_ in zip(fr_[sel], fc_[sel]):
        order.append((lats[r_] + rng.uniform(-step / 2, step / 2), lngs[c_] + rng.uniform(-step / 2, step / 2), "pino"))
    sr_, sc_ = np.where((kind == 3) & terr)
    sel = rng.random(len(sr_)) < 0.05
    for r_, c_ in zip(sr_[sel], sc_[sel]):
        order.append((lats[r_], lngs[c_], "mata" if rng.random() < 0.7 else "encina"))
    # dehesa: encinas sueltas sobre pasto
    dr_, dc_ = np.where((kind == 7) & terr)
    sel = rng.random(len(dr_)) < 0.018
    for r_, c_ in zip(dr_[sel], dc_[sel]):
        order.append((lats[r_], lngs[c_], "encina" if rng.random() < 0.8 else "mata"))
    # cárcavas y secanos: alguna mata suelta
    br_, bc_ = np.where((kind == 0) & (zone == 2) & terr)
    sel = rng.random(len(br_)) < 0.006
    for r_, c_ in zip(br_[sel], bc_[sel]):
        order.append((lats[r_], lngs[c_], "mata"))
    # cortijos sueltos en el campo
    fr2, fc2 = np.where(((zone == 3) | (zone == 2)) & terr & ~margin)
    sel = rng.random(len(fr2)) < 0.0007
    for r_, c_ in zip(fr2[sel], fc2[sel]):
        order.append((lats[r_], lngs[c_], "cortijo"))
    # almendros en hileras dentro de sus parcelas
    sp = 0.33  # km entre árboles
    gu = np.arange(U[terr].min(), U[terr].max(), sp)
    gv = np.arange(V[terr].min(), V[terr].max(), sp)
    GU, GV = np.meshgrid(gu, gv)
    GU = GU.ravel(); GV = GV.ravel()
    gla, gln = lat_of(GV), lng_of(GU)
    rr = np.clip(np.rint((GRID["lat1"] - gla) / step).astype(int), 0, H - 1)
    cc = np.clip(np.rint((gln - GRID["lng0"]) / step).astype(int), 0, W - 1)
    kk = kind[rr, cc]
    keep = terr[rr, cc] & (kk == 1) & ~margin[rr, cc]
    for la_, ln_ in zip(gla[keep], gln[keep]):
        order.append((la_, ln_, "almendro"))
    keep = terr[rr, cc] & (kk == 4) & ~margin[rr, cc]
    for la_, ln_ in zip(gla[keep], gln[keep]):
        order.append((la_, ln_, "olivo"))
    # almendrehesa: almendros más espaciados (uno de cada dos)
    keep = terr[rr, cc] & (kk == 8) & ~margin[rr, cc] & (((np.arange(len(rr)) // 1) % 2) == 0)
    for la_, ln_ in zip(gla[keep], gln[keep]):
        order.append((la_, ln_, "almendro"))

    # carreteras (trazado aproximado)
    ROADS = [
        [(37.30, -3.13), (37.34, -3.05), (37.40, -2.93), (37.45, -2.85), (37.49, -2.77), (37.53, -2.70), (37.575, -2.60), (37.59, -2.50), (37.60, -2.40), (37.60, -2.27), (37.62, -2.18), (37.645, -2.08), (37.63, -1.97), (37.60, -1.85)],
        [(37.30, -3.13), (37.33, -3.22), (37.33, -3.34)],
        [(37.49, -2.77), (37.44, -2.70), (37.40, -2.62), (37.36, -2.52), (37.345, -2.44), (37.35, -2.36), (37.356, -2.30), (37.37, -2.22), (37.39, -2.15), (37.38, -2.05)],
        [(37.809, -2.54), (37.75, -2.56), (37.65, -2.58), (37.585, -2.57)],
        [(37.809, -2.54), (37.88, -2.48), (37.958, -2.437), (38.03, -2.20), (38.08, -1.98), (38.106, -1.861), (38.093, -1.798), (38.06, -1.72), (38.047, -1.67)],
        [(38.106, -1.861), (38.189, -1.892)],
        [(38.093, -1.798), (38.17, -1.75), (38.23, -1.70)],
        [(37.648, -2.072), (37.692, -2.097), (37.71, -2.165)],
    ]
    road_px = []
    for line in ROADS:
        for (la1, ln1), (la2, ln2) in zip(line[:-1], line[1:]):
            n_ = int(max(abs(la2 - la1), abs(ln2 - ln1)) / 0.0007) + 1
            for k in range(n_):
                f = k / n_
                road_px.append((la1 + (la2 - la1) * f, ln1 + (ln2 - ln1) * f))
    for la_, ln_ in road_px:
        x, y, t_ = proj(la_, ln_)
        xi, yi = int(round(x)), int(round(y))
        if 0 <= yi < HS - 1 and 0 <= xi < WS - 1 and depth[yi, xi] <= t_ + 0.35 and img[yi, xi, 3] > 0:
            img[yi, xi, :3] = hex2rgb("#EFE2C2")
            img[yi + 1, xi, :3] = img[yi + 1, xi, :3] * 0.85

    # pueblos
    CASA = [
        sprite([".rr.", "rrRR", "wwWW", "wdWW"], {"r": "#C8643E", "R": "#A44E30", "w": "#FBF6EA", "W": "#D9D0BE", "d": "#7A5634"}),
        sprite(["rrR", "wwW", "wdW"], {"r": "#C8643E", "R": "#A44E30", "w": "#FBF6EA", "W": "#D9D0BE", "d": "#7A5634"}),
        sprite(["..rrR", ".rrRR", "wwwWW", "wwdWW"], {"r": "#B85A38", "R": "#94462B", "w": "#F7F1E2", "W": "#D2C8B4", "d": "#7A5634"}),
    ]
    IGLESIA = sprite([".c..", ".w..", "rwrR", "wwWW", "wdWW", "wdWW"], {"c": "#6B6654", "r": "#C8643E", "R": "#A44E30", "w": "#FBF6EA", "W": "#D9D0BE", "d": "#7A5634"})
    for m_ in MUNIS:
        size = m_.get("size", 1)
        nh = {1: 12, 2: 30, 3: 60}[size]
        rad = {1: 0.5, 2: 0.9, 3: 1.4}[size]
        for k in range(nh):
            ang = rng.uniform(0, 2 * math.pi); d_ = rad * math.sqrt(rng.random())
            la_ = m_["lat"] + d_ * math.sin(ang) / KY; ln_ = m_["lng"] + d_ * math.cos(ang) / KX
            order.append((la_, ln_, "casa"))
        if size >= 2:
            order.append((m_["lat"], m_["lng"], "iglesia"))

    # de atrás hacia delante
    tvals = []
    for la_, ln_, kd in order:
        u_, v_ = to_uv(la_, ln_)
        tvals.append(u_ - v_)
    idx = np.argsort(tvals)
    las = np.array([o[0] for o in order]); lns = np.array([o[1] for o in order])
    xs_, ys_, ts_ = proj(las, lns)
    rr_o = np.clip(np.rint((GRID["lat1"] - las) / step).astype(int), 0, H - 1)
    cc_o = np.clip(np.rint((lns - GRID["lng0"]) / step).astype(int), 0, W - 1)
    dentro = terr[rr_o, cc_o]
    for i in idx:
        if not dentro[i]:
            continue
        kd = order[i][2]
        if kd == "pino":
            spr = PINO[rng.integers(0, 3)]
        elif kd == "encina":
            spr = ENCINA
        elif kd == "mata":
            spr = MATA
        elif kd == "almendro":
            spr = ALMENDRO[rng.integers(0, 2)]
        elif kd == "olivo":
            spr = OLIVO[rng.integers(0, 2)]
        elif kd == "cortijo":
            spr = CORTIJO[rng.integers(0, 2)]
        elif kd == "casa":
            spr = CASA[rng.integers(0, 3)]
        else:
            spr = IGLESIA
        put(spr, xs_[i], ys_[i] + 1, ts_[i])

    out = np.clip(img, 0, 255).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    os.makedirs(out_dir, exist_ok=True)
    im.save(os.path.join(out_dir, "mapa-base.webp"), "WEBP", lossless=True, method=6)
    # capa de zonas (para resaltarlas desde la leyenda): un color por zona
    ZC = {1: (46, 125, 50), 2: (217, 164, 65), 3: (154, 65, 36)}
    for zid, name in ((1, "natural"), (2, "mixta"), (3, "economica")):
        zm = np.zeros((HS, WS, 4), np.uint8)
        zm[zimg == zid] = (*ZC[zid], 255)
        Image.fromarray(zm, "RGBA").save(os.path.join(out_dir, f"zona-{name}.png"), optimize=True)

    # rejilla gruesa de cotas para colocar los puntos encima (cada 6 celdas)
    k = 6
    coarse = np.round(elev[::k, ::k]).astype(int)
    tcoarse = terr[::k, ::k]
    proj_data = {
        "latO": LAT_O, "lngO": LNG_O, "kx": KX, "ky": KY, "s": S, "exag": EXAG, "h0": H0,
        "ox": OXS, "oy": OYS, "width": WS, "height": HS,
        "grid": {"lat1": GRID["lat1"], "lng0": GRID["lng0"], "step": GRID["step"] * k,
                 "rows": int(coarse.shape[0]), "cols": int(coarse.shape[1]),
                 "h": coarse.ravel().tolist(), "inside": "".join("1" if b else "0" for b in tcoarse.ravel())},
    }
    json.dump(proj_data, open(proj_path, "w"), separators=(",", ":"))
    print("ok", im.size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
