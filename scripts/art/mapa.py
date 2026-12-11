"""Mapa vivo del territorio AlVelAl: ilustración en pixel art con relieve.

Vista desde el sur, con el norte arriba, en perspectiva caballera (el suelo se
ve inclinado y las montañas se levantan hacia arriba). El relieve es real
(modelo de elevación libre de AWS Terrain Tiles) y los ríos salen de él.

El terreno se divide en las tres zonas de la filosofía de AlVelAl:
  - natural: lo no cultivado (sierras, bosque, matorral, cárcavas, riberas,
    zonas degradadas que restaurar),
  - agrícola: lo cultivado (almendro, olivo, viña, cereal, aromáticas,
    regadío) y los pastos con encinas donde pasta el ganado,
  - económica: los pueblos, polígonos y servicios.

Se dibuja a mucho detalle (S píxeles por km) y se trocea en baldosas para
que la app solo cargue lo que se ve:
  public/art/mapa/mapa-base.webp          todo el mapa a 1/4 (siempre se carga)
  public/art/mapa/t/<f>/<col>_<fila>.webp baldosas a 1/1 y 1/2
  public/art/mapa/zona-*.png              las tres zonas a 1/4
  src/lib/mapa/proyeccion.json            datos para colocar puntos encima

Uso: python3 mapa.py <carpeta de trabajo> <carpeta de trabajo>/proy.json [S]

Hoy la app no usa estas baldosas: este guion sirve para sacar los datos finos
del terreno (carpeta d/ y meta.json) que luego dibuja mapa_iso.py.
"""
import heapq, json, math, os, shutil, sys, time, urllib.request
import numpy as np
from PIL import Image
from common import BAYER4, hex2rgb

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "mapa-datos")
GRID = json.load(open(os.path.join(DATA, "puntos-mapa-resumen.json")))["grid"]
MUNIS = json.load(open(os.path.join(HERE, "..", "..", "src", "lib", "mapa", "municipios.json")))

LAT_O, LNG_O = 37.70, -2.50
KX = 111.32 * math.cos(math.radians(LAT_O))  # km por grado de longitud
KY = 110.95                                  # km por grado de latitud
S = 64.0         # píxeles por km (en horizontal)
TER = 35.0       # altura de cada bancal (m): el relieve se dibuja en escalones
K = 0.62         # cuánto se «aplasta» el suelo al verlo inclinado
EXAG = 3.6       # exageración del relieve
H0 = 900.0       # cota (m) que queda «a ras» del papel
BASE = 300.0     # cota del fondo de la isla (donde acaba el corte de tierra)
TILE = 512
T0 = time.time()


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


# ------------------------------------------------------------------ utilidades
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
    xi, yi = x.astype(np.int32), y.astype(np.int32)
    fx, fy = x - xi, y - yi
    return (img[yi, xi] * (1 - fx) * (1 - fy) + img[yi, xi + 1] * fx * (1 - fy)
            + img[yi + 1, xi] * (1 - fx) * fy + img[yi + 1, xi + 1] * fx * fy)


def mask(name):
    return np.array(Image.open(os.path.join(DATA, f"{name}.png")).convert("L")) > 127


def hexs(*cs):
    return np.stack([hex2rgb(c) for c in cs]).astype(np.float32)


def h32(a, b, k):
    a = np.asarray(a, np.int64); b = np.asarray(b, np.int64)
    x = (a * 73856093) ^ (b * 19349663) ^ (k * 83492791)
    x = (x ^ (x >> 13)) * 1274126177
    return ((x ^ (x >> 16)) & 0xFFFF) / 65535.0


def vnoise(x, y, seed):
    """Ruido de valor suave en coordenadas cualesquiera (escala 1 = una celda)."""
    xi = np.floor(x).astype(np.int64); yi = np.floor(y).astype(np.int64)
    fx = x - xi; fy = y - yi
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a = h32(xi, yi, seed); b = h32(xi + 1, yi, seed)
    c = h32(xi, yi + 1, seed); d = h32(xi + 1, yi + 1, seed)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(x, y, seed, oct_=3):
    t = 0.0; amp = 1.0; tot = 0.0
    for o in range(oct_):
        t = t + vnoise(x * 2 ** o, y * 2 ** o, seed + o * 17) * amp
        tot += amp; amp *= 0.5
    return t / tot


def box(m, k):
    """Media en una ventana (2k+1)² (para «crecer» máscaras)."""
    H, W = m.shape
    c = np.cumsum(np.cumsum(np.pad(m.astype(np.float64), ((1, 0), (1, 0))), 0), 1)
    y0 = np.clip(np.arange(H) - k, 0, H); y1 = np.clip(np.arange(H) + k + 1, 0, H)
    x0 = np.clip(np.arange(W) - k, 0, W); x1 = np.clip(np.arange(W) + k + 1, 0, W)
    s = c[y1][:, x1] - c[y0][:, x1] - c[y1][:, x0] + c[y0][:, x0]
    return s / ((y1 - y0)[:, None] * (x1 - x0)[None, :])


def pick(pal, t):
    return pal[np.clip((t * len(pal)).astype(np.int32), 0, len(pal) - 1)]


def sprite(rows_, pal):
    h_ = len(rows_); w_ = max(len(r_) for r_ in rows_)
    s_ = np.zeros((h_, w_, 4), np.uint8)
    for j, r_ in enumerate(rows_):
        for i, ch in enumerate(r_):
            if ch != ".":
                s_[j, i, :3] = hex2rgb(pal[ch]); s_[j, i, 3] = 255
    return s_


# Clases del suelo
OUT, AGUA, ROCA, NIEVE, BOSQUE, MATORRAL, CARCAVA, ARIDO, CULTIVO, DEHESA, PUEBLO, RIBERA, POLIGONO, RIO, CARRETERA, RAMBLA = range(16)
ZONE_OF = np.array([0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 1, 3, 1, 3, 1], np.uint8)   # 1 natural, 2 agrícola, 3 económica

# Cultivos
ALMENDRO, OLIVO, VINA, CEREAL, CEREAL_V, BARBECHO, LAVANDA, REGADIO = range(1, 9)


def main(out_dir, proj_path):
    rng = np.random.default_rng(7)
    terr = mask("territorio")
    prot = mask("protegido")
    agua = mask("agua")
    H, W = terr.shape
    step = GRID["step"]
    lats = GRID["lat1"] - np.arange(H) * step
    lngs = GRID["lng0"] + np.arange(W) * step
    LN, LA = np.meshgrid(lngs, lats)

    dem, tx0, ty0 = load_dem()
    mx, my = mercator(LA, LN)
    elev = np.clip(bilinear(dem, (mx - tx0) * 256, (my - ty0) * 256).astype(np.float64), 200, 3500)
    if agua.any():  # el agua queda plana a la cota de su orilla
        mean = box(elev, 10)
        elev = np.where(agua, np.minimum(elev, mean) - 4, elev)
    log("cotas", elev.min(), elev.max())

    # ---------------- relieve: pendiente e iluminación (luz del noroeste) -----
    du = step * KX * 1000; dv = step * KY * 1000
    gx = (np.roll(elev, -1, 1) - np.roll(elev, 1, 1)) / (2 * du)   # hacia el este
    gy = (np.roll(elev, 1, 0) - np.roll(elev, -1, 0)) / (2 * dv)   # hacia el norte
    slope = np.hypot(gx, gy)
    ex = EXAG * 0.7
    n = np.stack([-gx * ex, -gy * ex, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = np.array([-0.55, 0.35, 0.76]); L /= np.linalg.norm(L)
    light = np.clip(n @ L, 0, 1)
    shade = (1 + (light - L[2]) * 1.35).astype(np.float32)
    # las caras que miran al sur (hacia nosotros) un poco más claras
    shade *= (1 + np.clip(-gy * ex, -0.3, 0.3) * 0.25).astype(np.float32)

    # ---------------- ríos: acumulación de flujo sobre el relieve -------------
    log("ríos")
    filled = elev.copy()
    seen = np.zeros((H, W), bool)
    hp = []
    for r_ in range(H):
        for c_ in (0, W - 1):
            heapq.heappush(hp, (filled[r_, c_], r_, c_)); seen[r_, c_] = True
    for c_ in range(1, W - 1):
        for r_ in (0, H - 1):
            heapq.heappush(hp, (filled[r_, c_], r_, c_)); seen[r_, c_] = True
    order = []
    NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    while hp:
        e_, r_, c_ = heapq.heappop(hp)
        order.append(r_ * W + c_)
        for dr, dc in NB:
            rr, cc = r_ + dr, c_ + dc
            if 0 <= rr < H and 0 <= cc < W and not seen[rr, cc]:
                seen[rr, cc] = True
                if filled[rr, cc] <= e_:
                    filled[rr, cc] = e_ + 0.01
                heapq.heappush(hp, (filled[rr, cc], rr, cc))
    order = np.array(order[::-1])          # de lo más alto a lo más bajo
    fl = filled.ravel()
    best = np.full(H * W, -1, np.int64); bdrop = np.zeros(H * W)
    idx = np.arange(H * W); rr0, cc0 = idx // W, idx % W
    for dr, dc in NB:
        rr, cc = rr0 + dr, cc0 + dc
        ok = (rr >= 0) & (rr < H) & (cc >= 0) & (cc < W)
        j = np.where(ok, rr * W + cc, 0)
        drop = np.where(ok, (fl - fl[j]) / math.hypot(dr * dv, dc * du), -1)
        upd = drop > bdrop
        best = np.where(upd, j, best); bdrop = np.where(upd, drop, bdrop)
    acc = np.ones(H * W)
    for i in order:
        j = best[i]
        if j >= 0:
            acc[j] += acc[i]
    acc = acc.reshape(H, W) * (step * KX) * (step * KY)   # km² de cuenca
    river = np.clip((np.log10(acc + 1e-9) - 1.6) / 1.6, 0, 1)   # 40 km² → 0, 1600 km² → 1
    river[agua] = 0
    log("ríos listos", int((river > 0).sum()))

    # ---------------- clases gruesas del suelo --------------------------------
    nzA = fbm(LN * 60, LA * 60, 3)
    nzB = fbm(LN * 140, LA * 140, 11)
    west = LN < -2.85
    cls = np.full((H, W), CULTIVO, np.uint8)
    badl = west & (slope > 0.09) & (elev < 1250) & ~prot
    natural = prot | (elev > 1650) | (slope > 0.24) | ((slope > 0.16) & (nzA > 0.5)) | badl
    natural &= ~agua
    # limpia motas sueltas: una celda natural aislada en el campo se cultiva
    natural = np.where(box(natural, 2) > 0.35, natural, False) | prot | (elev > 1650)
    rock = natural & ((elev > 2000) | (slope > 0.75))
    snow = (elev > 2700) | ((elev > 2150) & (nzB > 0.45))
    forest = natural & ~rock & ~badl & (((prot | (elev > 1350)) & (nzA > 0.42) & (elev < 1900)) | ((slope > 0.28) & (nzB > 0.5)))
    arid = ~natural & (elev < 720) & (LN > -2.40) & (nzB > 0.62)
    cls[natural] = MATORRAL
    cls[forest] = BOSQUE
    cls[badl] = CARCAVA
    cls[arid] = ARIDO
    cls[rock] = ROCA
    cls[snow] = NIEVE
    near_nat = (box(natural, 6) > 0.02) & ~natural & ~arid
    dehesa = near_nat & ((nzB > 0.55) | (slope > 0.10))
    cls[dehesa] = DEHESA
    cls[agua] = AGUA
    cls[~terr] = OUT
    log("clases", {k: int((cls == k).sum()) for k in range(14)})

    # ---------------- lienzo ---------------------------------------------------
    U = (LN - LNG_O) * KX; V = (LA - LAT_O) * KY
    Ui, Vi = U[terr], V[terr]
    u0, u1 = Ui.min() - 0.3, Ui.max() + 0.3
    v0, v1 = Vi.min() - 0.3, Vi.max() + 0.3
    hmax = elev[terr].max()
    OX = -u0 * S
    ytop_min = -v1 * S * K - (hmax - H0) / 1000 * EXAG * S
    OY = -ytop_min + 40
    WS = int(math.ceil((u1 - u0) * S))
    HS = int(math.ceil(-v0 * S * K - (elev[terr].min() - 450 - H0) / 1000 * EXAG * S + OY + 4))
    log("lienzo", WS, HS)

    def toscreen(u, v, h):
        return u * S + OX, -v * S * K - (h - H0) / 1000 * EXAG * S + OY

    # ---------------- textura fina del suelo (vista desde arriba) -------------
    TU = S; TV = S
    TW = int(math.ceil((u1 - u0) * TU)); TH = int(math.ceil((v1 - v0) * TV))
    log("textura", TW, TH)
    tex = np.zeros((TH, TW, 3), np.uint8)
    tzone = np.zeros((TH, TW), np.uint8)
    tcls = np.zeros((TH, TW), np.uint8)
    # datos para pintar de cerca en la app: cultivo, parcela y bancal de cada celda
    tcrop = np.zeros((TH, TW), np.uint8)
    thash = np.zeros((TH, TW), np.uint8)
    tlev = np.zeros((TH, TW), np.uint8)
    spr_u, spr_v, spr_k = [], [], []     # objetos (árboles, casas…) en km

    PAL = {   # colores de las hojas de referencia (vivos, como en la vista de cerca)
        "alm": hexs("#D09058", "#C88850", "#D89A62"),
        "oli": hexs("#C88850", "#BC7C48", "#D09058"),
        "vin": hexs("#B47040", "#A86838", "#BC7848"),
        "cer": hexs("#E8B844", "#F0C450", "#FCD864", "#DCAC3C"),
        "cerv": hexs("#84D048", "#74C040", "#94D850"),
        "bar": hexs("#D09058", "#C88850", "#D89A62"),
        "rojo": hexs("#C87850", "#BC6C46", "#D0845A"),
        "lav": hexs("#9860D8", "#8450C4", "#B080E8"),
        "reg": hexs("#6CB83C", "#84D048", "#58A43A"),
        "pasto": hexs("#8CC048", "#A4CC5A", "#78B040", "#B4C870"),
        "bosque": hexs("#2E6A48", "#3C8136", "#22633C", "#336E3E"),
        "mat": hexs("#9AA45E", "#8D9A55", "#A8AE6A", "#86944E"),
        "roca": hexs("#A8A8B4", "#9898A6", "#B8B8C4", "#8A8A96"),
        "nieve": hexs("#F6F8FC", "#E6EEF8"),
        "agua": hexs("#3C7CC8", "#4488D0", "#3672BC"),
        "carcava": hexs("#E2B98E", "#D9A87A", "#ECC8A0", "#C99064"),
        "arido": hexs("#E6D5AE", "#DECBA0", "#EADCB8"),
        "pueblo": hexs("#E8DCC2", "#E0D2B4", "#EEE4CE"),
        "poli": hexs("#A8A8B0", "#9C9CA6"),
        "ribera": hexs("#6CB83C", "#58A43A", "#84D048"),
    }

    towns = []
    for m_ in MUNIS:
        tu_, tv_ = (m_["lng"] - LNG_O) * KX, (m_["lat"] - LAT_O) * KY
        size = m_.get("size", 1)
        towns.append((tu_, tv_, {1: 0.42, 2: 0.72, 3: 1.2}[size], size, m_["name"]))
    # polígonos: al lado de los pueblos grandes, hacia la carretera
    polis = []
    for tu_, tv_, rad, size, name in towns:
        if size >= 2:
            a = h32(int(tu_ * 100), int(tv_ * 100), 41) * 2 * math.pi
            polis.append((tu_ + math.cos(a) * (rad + 0.45), tv_ + math.sin(a) * (rad + 0.45), 0.35 if size == 3 else 0.22))

    CH = 192
    cell = 0.55   # km: tamaño medio de las parcelas
    for r0 in range(0, TH, CH):
        r1 = min(TH, r0 + CH)
        tvv = np.arange(r0, r1)[:, None]; tuu = np.arange(TW)[None, :]
        Vf = v1 - (tvv + 0.5) / TV          # fila 0 = norte
        Uf = u0 + (tuu + 0.5) / TU
        Vf = np.broadcast_to(Vf, (r1 - r0, TW)); Uf = np.broadcast_to(Uf, (r1 - r0, TW))
        lat = LAT_O + Vf / KY; lng = LNG_O + Uf / KX
        fr = (GRID["lat1"] - lat) / step; fc = (lng - GRID["lng0"]) / step
        # bordes orgánicos: se desplaza un poco la consulta a la rejilla gruesa
        jr = (fbm(Uf * 3.1, Vf * 3.1, 5) - 0.5) * 2.6
        jc = (fbm(Uf * 3.1, Vf * 3.1, 9) - 0.5) * 2.6
        ri = np.clip(np.rint(fr + jr).astype(np.int32), 0, H - 1)
        ci = np.clip(np.rint(fc + jc).astype(np.int32), 0, W - 1)
        c = cls[ri, ci].copy()
        inside = terr[np.clip(np.rint(fr).astype(np.int32), 0, H - 1), np.clip(np.rint(fc).astype(np.int32), 0, W - 1)]
        c[~inside] = OUT
        c[inside & (c == OUT)] = CULTIVO
        e = bilinear(elev, fc, fr)
        sh = bilinear(shade, fc, fr)
        rv = bilinear(river, fc + jc * 0.7, fr + jr * 0.7)
        lnr = lng
        # ríos (el agua de verdad solo en los grandes; ramblas secas en los pequeños)
        rv_n = rv * (0.85 + 0.3 * vnoise(Uf * 9, Vf * 9, 77))
        is_river = (rv_n > 0.42) & (c != AGUA) & (c != OUT)
        rambla = (rv_n > 0.30) & ~is_river & (c != AGUA) & (c != OUT)
        riber = (rv > 0.22) & ~is_river & ~rambla & (c != AGUA) & (c != OUT) & (c != PUEBLO)
        # pueblos y polígonos
        urban = np.zeros_like(inside); udist = np.full(Uf.shape, 9.0)
        for tu_, tv_, rad, size, name in towns:
            if not (Vf[-1, 0] - 1.5 < tv_ < Vf[0, 0] + 1.5):
                continue
            d = np.hypot(Uf - tu_, (Vf - tv_) * 1.0)
            wob = 1 + 0.35 * (vnoise(Uf * 6 + tu_, Vf * 6, 13) - 0.5)
            urban |= d < rad * wob
            udist = np.minimum(udist, d / rad)
        poli = np.zeros_like(inside)
        for pu, pv, pr_ in polis:
            poli |= (np.abs(Uf - pu) < pr_) & (np.abs(Vf - pv) < pr_ * 0.6)
        # parcelas: Voronoi alargado
        cu = np.floor(Uf / cell).astype(np.int64); cv = np.floor(Vf / cell).astype(np.int64)
        bestd = np.full(Uf.shape, 1e9); second = np.full(Uf.shape, 1e9)
        bid = np.zeros(Uf.shape, np.int64); pang = np.zeros(Uf.shape)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                a, b = cu + dx, cv + dy
                px = (a + 0.1 + 0.8 * h32(a, b, 1)) * cell
                py = (b + 0.1 + 0.8 * h32(a, b, 2)) * cell
                ang = h32(a, b, 3) * math.pi
                ddx, ddy = Uf - px, Vf - py
                q1 = ddx * np.cos(ang) + ddy * np.sin(ang)
                q2 = -ddx * np.sin(ang) + ddy * np.cos(ang)
                d = q1 * q1 + (q2 * 2.0) ** 2
                upd = d < bestd
                second = np.where(upd, bestd, np.minimum(second, d))
                bestd = np.where(upd, d, bestd)
                bid = np.where(upd, a * 100003 + b, bid)
                pang = np.where(upd, ang, pang)
        edge_w = np.sqrt(second) - np.sqrt(bestd)
        q1_side = (bid % 2) * 2 - 1
        margin = edge_w < 1.2 / TU
        pr = h32(bid, bid // 7, 5); pr2 = h32(bid, bid // 3, 9); pr3 = h32(bid, bid // 11, 21)
        along = Uf * np.cos(pang) + Vf * np.sin(pang)
        across = -Uf * np.sin(pang) + Vf * np.cos(pang)
        camino = (edge_w < 2.2 / TU) & (h32(bid, bid // 5, 31) > 0.84)
        # cultivo de cada parcela según la comarca y la cota
        nordeste = (lat > 37.93) & (lnr > -2.05)
        bajo = e < 850
        p = pr + (fbm(Uf * 0.08, Vf * 0.08, 55) - 0.5) * 0.35
        crop = np.full(Uf.shape, CEREAL, np.uint8)
        crop[p < 0.50] = ALMENDRO
        crop[(p >= 0.50) & (p < 0.64)] = CEREAL
        crop[(p >= 0.64) & (p < 0.74)] = CEREAL_V
        crop[(p >= 0.74) & (p < 0.86)] = BARBECHO
        crop[(p >= 0.86) & (p < 0.90) & (e > 900)] = LAVANDA
        crop[bajo & (p < 0.42)] = OLIVO
        crop[(p > 0.93)] = OLIVO
        crop[nordeste & (pr2 < 0.40)] = VINA
        crop[(~nordeste) & (pr2 > 0.975)] = VINA
        crop[bajo & (rv > 0.12) & (pr2 > 0.35)] = REGADIO
        # colores
        t = pr2
        col = np.zeros(Uf.shape + (3,), np.float32)
        nz_f = vnoise(Uf * 22, Vf * 22, 3)
        speck = h32((Uf * TU).astype(np.int64), (Vf * TV).astype(np.int64), 61)
        cul = c == CULTIVO
        for cid, pal in ((ALMENDRO, "alm"), (OLIVO, "oli"), (VINA, "vin"), (CEREAL, "cer"), (CEREAL_V, "cerv"),
                         (BARBECHO, "bar"), (LAVANDA, "cerv"), (REGADIO, "reg")):
            m = cul & (crop == cid)
            if m.any():
                col[m] = pick(PAL[pal], t)[m]
        m = cul & (crop == BARBECHO) & (lnr < -2.85)
        col[m] = pick(PAL["rojo"], t)[m]
        rowp = (across * TU)  # en píxeles
        rows3 = (np.floor(rowp) % 3) == 0
        rows2 = (np.floor(rowp) % 2) == 0
        m = cul & np.isin(crop, (CEREAL, CEREAL_V, REGADIO)) & rows2
        col[m] *= 0.92
        m = cul & (crop == BARBECHO) & rows2
        col[m] *= 0.86
        m = cul & (crop == LAVANDA) & ~rows3
        col[m] = pick(PAL["lav"], nz_f)[m]
        m = cul & (crop == VINA) & rows3 & ((np.floor(along * TU) % 2) == 0)
        col[m] = hex2rgb("#50AC48")
        m = cul & (crop == REGADIO) & rows3
        col[m] = col[m] * 0.85 + np.array(hex2rgb("#4F7F2E")) * 0.15
        # árboles de cultivo en marco real, alineados con la parcela
        sp = {ALMENDRO: 0.10, OLIVO: 0.12}
        for cid, kname in ((ALMENDRO, 1), (OLIVO, 2)):
            spc = sp[cid]
            m = cul & (crop == cid) & ~margin & (edge_w > 2.2 / TU)
            if m.any():
                fa = np.mod(along, spc) < 1.0 / TU
                fb = np.mod(across, spc) < 1.0 / TV
                tr = m & fa & fb
                if tr.any():
                    kk = np.where(pr3[tr] > 0.88, 3 if cid == ALMENDRO else kname, kname)  # 3 = almendro en flor
                    spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(kk.astype(np.uint8))
        # balas de paja en algún cereal
        m = cul & (crop == CEREAL) & (pr3 > 0.8) & (speck > 0.985) & ~margin
        spr_u.append(Uf[m]); spr_v.append(Vf[m]); spr_k.append(np.full(m.sum(), 20, np.uint8))
        # lindes y caminos
        m = cul & margin
        col[m] = col[m] * 0.45 + np.array(hex2rgb("#8A4A34"), np.float32) * 0.55
        # el otro lado de la linde, un poco más claro (efecto de bancal)
        m2 = cul & ~margin & (edge_w < 2.2 / TU) & (q1_side > 0)
        col[m2] = np.clip(col[m2] * 1.07, 0, 255)
        col[camino & cul] = pick(hexs("#B48050", "#A87040", "#C49060"), speck)[camino & cul]
        # setos y lindes arboladas en algunas parcelas (biodiversidad)
        seto = cul & margin & ~camino & (h32(bid, bid // 13, 47) > 0.80) & (speck > 0.80)
        spr_u.append(Uf[seto]); spr_v.append(Vf[seto]); spr_k.append(np.where(speck[seto] > 0.93, 9, 6).astype(np.uint8))
        # dehesa y pastos con encinas
        m = c == DEHESA
        col[m] = pick(PAL["pasto"], nz_f)[m]
        tr = m & (speck > 0.978)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.where(speck[tr] > 0.992, 5, 9).astype(np.uint8))
        # monte
        m = c == BOSQUE
        col[m] = pick(PAL["bosque"], nz_f)[m]
        tr = m & (speck > 0.87)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.where(h32((Uf[tr] * 977).astype(np.int64), 3, 3) > 0.3, 4, 5).astype(np.uint8))
        m = c == MATORRAL
        col[m] = pick(PAL["mat"], nz_f)[m]
        col[m & (speck > 0.80)] *= 0.82
        tr = m & (speck > 0.955)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.where(speck[tr] > 0.985, 4, np.where(speck[tr] > 0.975, 5, 6)).astype(np.uint8))
        tr = m & (speck < 0.004)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 7, np.uint8))
        m = c == ROCA
        col[m] = pick(PAL["roca"], nz_f)[m]
        strata_r = (np.floor(e / 22 + vnoise(Uf * 30, Vf * 30, 19) * 1.5) % 3) == 0
        col[m & strata_r] *= 0.82
        col[m & (speck > 0.9)] *= 0.75
        col[m & (speck < 0.06)] = col[m & (speck < 0.06)] * 0.7 + 70
        m = c == NIEVE
        col[m] = pick(PAL["nieve"], nz_f)[m]
        m = c == CARCAVA
        gully = vnoise(Uf * 14 + 3 * vnoise(Uf * 4, Vf * 4, 8), Vf * 3, 12)
        col[m] = pick(PAL["carcava"], gully)[m]
        col[m & (gully < 0.3)] *= 0.84
        col[m & (gully > 0.78)] = col[m & (gully > 0.78)] * 0.8 + 32
        tr = m & (speck > 0.993)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 6, np.uint8))
        # cuevas de Guadix: chimeneas blancas en las cárcavas junto a los pueblos
        tr = m & (udist < 2.6) & (speck < 0.02) & (lnr < -2.9)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 21, np.uint8))
        m = c == ARIDO
        col[m] = pick(PAL["arido"], nz_f)[m]
        col[m & (speck > 0.9)] *= 0.86
        tr = m & (speck > 0.992)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 6, np.uint8))
        # agua
        m = c == AGUA
        col[m] = pick(PAL["agua"], nz_f * 0.5)[m]
        rip = m & ((np.floor(Uf * TU + np.floor(Vf * TV) * 3) % 11) == 0) & (speck > 0.6)
        col[rip] = hex2rgb("#74ACE8")
        # ríos, ramblas y riberas
        col[riber] = pick(PAL["ribera"], nz_f)[riber]
        tr = riber & (speck > 0.93)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 8, np.uint8))
        col[rambla] = pick(hexs("#E4D6B6", "#D8C8A4", "#EADFC4"), speck)[rambla]
        col[is_river] = pick(PAL["agua"], nz_f)[is_river]
        col[is_river & (speck > 0.9)] = hex2rgb("#74ACE8")
        # orillas: borde oscuro en la tierra y espuma clara en el agua
        wat = (c == AGUA) | is_river
        nb = np.zeros_like(wat)
        for sh_ in ((0, 1), (0, -1), (1, 1), (1, -1)):
            nb |= np.roll(wat, sh_[1], axis=sh_[0])
        allw = wat.copy()
        for sh_ in ((0, 1), (0, -1), (1, 1), (1, -1)):
            allw &= np.roll(wat, sh_[1], axis=sh_[0])
        bank = nb & ~wat & inside
        col[bank] = col[bank] * 0.45 + np.array(hex2rgb("#3E3220"), np.float32) * 0.55
        foam = wat & ~allw
        col[foam] = hex2rgb("#A8DBF7")
        # pueblos y polígonos
        urb = urban & inside & (c != AGUA)
        col[urb] = pick(PAL["pueblo"], speck)[urb]
        pol = poli & inside & ~urb & (c != AGUA)
        col[pol] = pick(PAL["poli"], speck)[pol]
        # casas: rejilla de manzanas con calles
        hs = 0.17
        gx_ = np.mod(Uf + 0.5 * np.floor(Vf / hs) * hs, hs) < 1.0 / TU
        gy_ = np.mod(Vf, hs) < 1.0 / TV
        tr = urb & gx_ & gy_ & (speck < 0.92)
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 10, np.uint8))
        gx2 = np.mod(Uf, 0.16) < 1.0 / TU; gy2 = np.mod(Vf, 0.11) < 1.0 / TV
        tr = pol & gx2 & gy2
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 12, np.uint8))
        # cortijos sueltos por el campo
        tr = (cul | (c == DEHESA)) & (speck > 0.99994) & ~margin
        spr_u.append(Uf[tr]); spr_v.append(Vf[tr]); spr_k.append(np.full(tr.sum(), 11, np.uint8))

        # clases finas
        cc = c.copy()
        cc[riber] = RIBERA; cc[is_river] = RIO; cc[rambla] = RAMBLA
        cc[urb] = PUEBLO; cc[pol] = POLIGONO
        cc[~inside] = OUT
        # sombreado del relieve con tramado ordenado
        yy = np.arange(r0, r1)[:, None] % 4; xx = np.arange(TW)[None, :] % 4
        q = np.clip(sh, 0.55, 1.35)
        qd = np.round((q - 1) * 6 + (BAYER4[yy, xx] - 0.5) * 0.2) / 6 + 1   # bandas planas, tramado solo en el borde
        qd = np.where((cc == AGUA) | (cc == RIO) | (cc == RAMBLA), 1.0, qd)
        col = np.clip(col * qd[..., None], 0, 255)
        tex[r0:r1] = col.astype(np.uint8)
        tcls[r0:r1] = cc
        cv_ = np.where(cul & ~urb & ~pol, crop, 0).astype(np.uint8)
        # variantes de cultivo para la vista de cerca (aromáticas, huerta…)
        arom = cul & (crop == LAVANDA)
        cv_[arom & (pr3 < 0.25)] = 9      # salvia
        cv_[arom & (pr3 >= 0.25) & (pr3 < 0.5)] = 10   # tomillo
        cv_[arom & (pr3 >= 0.5) & (pr3 < 0.7)] = 11    # romero
        cv_[cul & (crop == CEREAL_V) & (pr3 > 0.85) & ~urb] = 12   # azafrán
        tcrop[r0:r1] = cv_
        thash[r0:r1] = ((h32(bid, bid // 17, 71) * 127).astype(np.uint8)) | (camino & cul).astype(np.uint8) * 128
        tlev[r0:r1] = np.clip(np.floor(e / TER), 0, 255).astype(np.uint8)
        tzone[r0:r1] = ZONE_OF[cc]
        if r0 % (CH * 8) == 0:
            log("textura fila", r0, "/", TH)
    su = np.concatenate(spr_u); sv = np.concatenate(spr_v); sk = np.concatenate(spr_k)
    log("objetos", len(su))

    # iglesias en el centro de los pueblos medianos y grandes
    extra = [(tu_, tv_ + 0.02, 13) for tu_, tv_, rad, size, name in towns if size >= 2]
    if extra:
        su = np.concatenate([su, [e_[0] for e_ in extra]]); sv = np.concatenate([sv, [e_[1] for e_ in extra]])
        sk = np.concatenate([sk, np.array([e_[2] for e_ in extra], np.uint8)])
    # carreteras (trazado aproximado) en la textura
    from mapa_vias import ROADS
    for line in ROADS:
        for (la1, ln1), (la2, ln2) in zip(line[:-1], line[1:]):
            ua, va = (ln1 - LNG_O) * KX, (la1 - LAT_O) * KY
            ub, vb = (ln2 - LNG_O) * KX, (la2 - LAT_O) * KY
            n_ = int(max(abs(ub - ua) * TU, abs(vb - va) * TV) * 2) + 1
            f = np.linspace(0, 1, n_)
            uu = ua + (ub - ua) * f + (vnoise(f * 8, ua, 4) - 0.5) * 0.15
            vv = va + (vb - va) * f + (vnoise(f * 8, va, 6) - 0.5) * 0.15
            ci = np.clip(((uu - u0) * TU).astype(int), 1, TW - 2)
            ri = np.clip(((v1 - vv) * TV).astype(int), 1, TH - 2)
            for dr, dc, colr in ((1, 0, "#8E8A7C"), (0, 1, "#8E8A7C"), (0, 0, "#E9E3D2")):
                ok = tcls[ri + dr, ci + dc] != OUT
                tex[ri[ok] + dr, ci[ok] + dc] = hex2rgb(colr)
            ok = tcls[ri, ci] != OUT
            tcls[ri[ok], ci[ok]] = RIO + 1  # 14 = carretera (para los coches no hace falta)
            # quita objetos encima de la carretera
    road_mask = tcls == RIO + 1
    tcls[road_mask] = CULTIVO
    dcls = tcls.copy(); dcls[road_mask] = CARRETERA
    if len(su):
        ti = np.clip(((v1 - sv) * TV).astype(int), 0, TH - 1); tj = np.clip(((su - u0) * TU).astype(int), 0, TW - 1)
        near_road = road_mask[ti, tj] | road_mask[np.clip(ti + 1, 0, TH - 1), tj] | road_mask[np.clip(ti - 1, 0, TH - 1), tj]
        keep = ~near_road | (sk == 13)
        su, sv, sk = su[keep], sv[keep], sk[keep]
    del road_mask

    # ---------------- sprites (pixel art con contorno oscuro) ----------------
    SPR = {}
    O = "#1E2A14"   # contorno de la vegetación
    TR = "#5A3D25"  # tronco
    PINO_P = {"o": O, "a": "#6CAE5C", "b": "#448A50", "c": "#1E5040", "t": TR}
    SPR[4] = [  # pinos
        sprite(["...o...", "..oao..", "..oabo.", ".oaabo.", ".oabcco", "oaabcco", ".obbco.", "oabbcco", "ooooooo", "...t..."], PINO_P),
        sprite(["..o..", ".oao.", ".oabo", "oaabo", "oabco", ".obo.", "oabco", "ooooo", "..t.."], PINO_P),
        sprite([".ooooo.", "oaabbo.", "oabbbco", "obbbcco", "obcccco", ".ooooo.", "...t..."], PINO_P),
    ]
    ENC = {"o": O, "a": "#88D078", "b": "#4CA868", "c": "#206450", "t": TR}
    SPR[5] = [  # encinas y árboles de copa redonda
        sprite(["..ooooo..", ".oaaabbo.", "oaaabbbco", "oaabbbbco", "obbbbbcco", "obbbbccco", ".occccco.", "..ooooo..", "....t....", "....t...."], ENC),
        sprite([".oooo.", "oaabbo", "oabbco", "obbcco", ".oooo.", "..t..."], ENC),
        sprite(["..oooo.", ".oaabbo", "oaabbco", "oabbcco", "obbccco", ".ooooo.", "...t..."], ENC),
    ]
    SPR[9] = [SPR[5][1], SPR[5][2]]   # árboles pequeños de linde y de pasto
    ALM = {"o": "#2C3A1C", "a": "#C4EE6C", "b": "#84D048", "c": "#3C8136", "t": TR}
    SPR[1] = [sprite([".ooo.", "oabbo", "obbco", ".ooo.", "..t.."], ALM),
              sprite(["ooo.", "oabo", "obco", "ooo.", ".t.."], ALM)]   # almendro
    FLOR = {"o": "#A84880", "a": "#FFF0F6", "b": "#FFC4DC", "c": "#D870A0", "t": TR}
    SPR[3] = [sprite([".ooo.", "oabbo", "obbco", ".ooo.", "..t.."], FLOR),
              sprite(["ooo.", "oabo", "obco", "ooo.", ".t.."], FLOR)]   # almendro en flor
    OLI = {"o": "#2C5038", "a": "#ACCCA8", "b": "#84AC90", "c": "#3C6460", "t": "#6B5236"}
    SPR[2] = [sprite([".ooo.", "oaabo", "obbco", ".ooo.", "..t.."], OLI),
              sprite([".oo.", "oabo", "obco", ".tt."], OLI)]  # olivo
    MATA = {"o": "#2E3A1E", "a": "#94A158", "b": "#6E7A3E"}
    SPR[6] = [sprite([".oo.", "oabo", "oooo"], MATA), sprite(["oo.", "abo", "ooo"], MATA)]  # mata
    SPR[7] = [sprite([".ooo.", "oaabo", "oabbo", "ooooo"], {"o": "#3A352E", "a": "#D8D2C4", "b": "#A39B8B"})]  # roca
    CHO = {"o": O, "a": "#BFD46A", "b": "#8DAA45", "t": TR}
    SPR[8] = [sprite([".o.", "oao", "oao", "oabo"[:3], "obo", "obo", "ooo", ".t."], CHO),
              sprite([".oo.", "oaao", "oabo", "oabo", "obbo", ".oo.", "..t."], CHO)]  # chopo
    HOUSE = {"o": "#3A2418", "r": "#D9724A", "R": "#B0553A", "s": "#7E3A22", "w": "#FFFBF0", "W": "#D9CFBC", "d": "#6E5038", "v": "#4F78A0"}
    SPR[10] = [
        sprite(["..oooooo..", ".orrrrrRo.", "orrrrrrRRo", "osssssssso", "owwwwwwWWo", "owvwwdwWWo", "owwwwdwWWo", "oooooooooo"], HOUSE),
        sprite([".oooooo.", "orrrrrRo", "orrrrRRo", "ossssssso"[:8], "owwwwWWo", "owvwdwWo", "oooooooo"], HOUSE),
        sprite(["...oooooooo..", "..orrrrrrrRo.", ".orrrrrrrrRRo", "osssssssssss" + "o", "owwvwwwvwwWWo", "owwwwwdwwwWWo", "ooooooooooooo"], HOUSE),
        sprite([".oooo.", "orrrRo", "ossss" + "o", "owwWWo", "owdWWo", "oooooo"], HOUSE),
    ]
    SPR[11] = [  # cortijos con corral
        sprite(["..oooooooo.....", ".orrrrrrrRo....", "orrrrrrrrRRoooo", "osssssssssssrRo", "owwvwwdwwvWWwWo", "owwwwwdwwwWWwWo", "ooooooooooooooo"], HOUSE),
        sprite(["....oooooo", "...orrrrRo", "oooorrrRRo", "orRosssss" + "o", "owWowvwdWo", "owWowwwdWo", "oooooooooo"], HOUSE),
    ]
    NAVE = {"o": "#2E3238", "g": "#A9B8C6", "G": "#8394A4", "h": "#5E6B78", "k": "#E2DED4", "K": "#BDB8AC", "d": "#596470"}
    SPR[12] = [sprite(["oooooooooooooo", "ogggggggggggGo", "ogggggggggggGo", "ohhhhhhhhhhhho", "okkkkkkkkkkkKo", "okddkkkkkddkKo", "oooooooooooooo"], NAVE)]
    SPR[13] = [sprite(["....oo....", "...oco....", "..orRRo...", "..owwWo...", "..owvWo...", "..owwWoooo", ".orrRRrrRo", "orrrrrrrRRo"[:10], "ossssssss" + "o", "owwvwdwvWo", "owwwwdwwWo", "oooooooooo"],
                      {**HOUSE, "c": "#E0C45A"})]   # iglesia con campanario
    SPR[20] = [sprite(["ooo", "oab", "ooo"], {"o": "#5A4320", "a": "#F2D57E", "b": "#C9A54E"})]   # bala de paja
    SPR[21] = [sprite(["oo", "ao", "bo"], {"o": "#5A5045", "a": "#FFFFFF", "b": "#D6CFC2"})]  # chimenea de cueva

    # ---------------- dibujo: columnas, de delante (sur) hacia atrás ----------
    img = np.zeros((HS, WS, 4), np.uint8)
    zimg = np.zeros((HS, WS), np.uint8)
    STRATA = hexs("#8B5E3A", "#9A6A42", "#7D5233", "#A57650", "#6E4A2E")
    TOPSOIL = np.array(hex2rgb("#5D6B35"), np.float32)
    TIERRAW = hexs("#9C6B44", "#93633F", "#A6754C", "#8C5E3A", "#9C6B44", "#A06E47", "#8A5B38")
    ROCAW = hexs("#8E8070", "#7E7062", "#9A8C7B", "#74685A", "#887A6A")
    CLIFF = 0.45 * EXAG * S   # 450 m de corte de tierra
    dvs = 0.5 / (S * K)
    vsteps = np.arange(v0, v1, dvs)
    sx_all = su * S + OX
    STRIP = 1024
    for c0 in range(0, WS, STRIP):
        c1 = min(WS, c0 + STRIP)
        nc = c1 - c0
        xs = np.arange(c0, c1)
        uc = (xs + 0.5 - OX) / S
        fc = (LNG_O + uc / KX - GRID["lng0"]) / step
        tj = np.clip(((uc - u0) * TU).astype(int), 0, TW - 1)
        ycur = np.full(nc, HS, np.int32)
        depth = np.full((HS, nc), 1e9, np.float32)   # v del suelo dibujado (menor = más cerca)
        simg = img[:, c0:c1]
        szim = zimg[:, c0:c1]
        for vv in vsteps:
            ti = int((v1 - vv) * TV)
            if ti < 0 or ti >= TH:
                continue
            row_cls = tcls[ti, tj]
            ok = row_cls != OUT
            if not ok.any():
                continue
            fr = (GRID["lat1"] - (LAT_O + vv / KY)) / step
            h = np.floor(bilinear(elev, fc, np.full(nc, fr)) / TER) * TER
            ytop = -vv * S * K - (h - H0) / 1000 * EXAG * S + OY
            yb = np.floor(ytop + CLIFF).astype(np.int32)   # el corte del borde, de alto fijo
            lim = np.minimum(ycur, yb)
            y0 = np.floor(ytop).astype(np.int32)
            draw = ok & (y0 < lim)
            if not draw.any():
                continue
            cols = np.where(draw)[0]
            y0c = y0[cols]; limc = lim[cols]
            tc = tex[ti, tj[cols]].astype(np.float32)
            # ¿borde de la isla? mira un poco hacia el sur
            tif = min(TH - 1, ti + int(0.25 * TV))
            is_edge = tcls[tif, tj[cols]] == OUT
            zc = tzone[ti, tj[cols]]
            span = limc - y0c
            maxspan = int(span.max())
            for d in range(maxspan):
                sel = span > d
                if not sel.any():
                    break
                cs = cols[sel]; yy = y0c[sel] + d
                if d < 2:
                    colr = tc[sel]
                    zz = zc[sel]
                else:
                    band = np.clip(((yy - y0c[sel]) / (0.09 * EXAG * S)).astype(int), 0, 60) % len(STRATA)
                    st = STRATA[band] * (0.92 + 0.1 * (BAYER4[yy % 4, (cs + c0) % 4] > 0.5))[:, None]
                    edge = is_edge[sel]
                    # corte de cada bancal: un labio oscuro y la pared de tierra o roca
                    zs = zc[sel]
                    wall = np.where((zs == 1)[:, None], ROCAW[(cs + c0 + d // 3) % len(ROCAW)], TIERRAW[(cs + c0) % len(TIERRAW)])
                    wall = wall * (0.92 + 0.1 * (BAYER4[yy % 4, (cs + c0) % 4] > 0.5))[:, None]
                    face = np.where(d == 2, tc[sel] * 0.42, wall)
                    colr = np.where(edge[:, None], np.where(d < 4, TOPSOIL, st), face)
                    zz = np.where(edge, 0, zc[sel])
                simg[yy, cs, :3] = np.clip(colr, 0, 255).astype(np.uint8)
                simg[yy, cs, 3] = 255
                depth[yy, cs] = vv
                szim[yy, cs] = zz
            ycur[cols] = np.minimum(ycur[cols], y0c)
        # objetos de esta franja, de atrás (norte) hacia delante (sur)
        selo = np.where((sx_all > c0 - 12) & (sx_all < c1 + 12))[0]
        if len(selo):
            uo, vo, ko = su[selo], sv[selo], sk[selo]
            fro = (GRID["lat1"] - (LAT_O + vo / KY)) / step
            fco = (LNG_O + uo / KX - GRID["lng0"]) / step
            ho = np.floor(bilinear(elev, fco, fro) / TER) * TER
            xo = uo * S + OX - c0
            yo = -vo * S * K - (ho - H0) / 1000 * EXAG * S + OY
            ordn = np.argsort(-vo)
            rsel = rng.integers(0, 1000, len(selo))
            for i in ordn:
                lst = SPR[int(ko[i])]
                spr = lst[rsel[i] % len(lst)]
                hh, ww = spr.shape[:2]
                x0 = int(round(xo[i])) - ww // 2; yb0 = int(round(yo[i])) + 1
                y0_ = yb0 - hh
                xa, xb = max(0, x0), min(nc, x0 + ww)
                ya, yb_ = max(0, y0_), min(HS, yb0)
                if xa >= xb or ya >= yb_:
                    continue
                sp_ = spr[ya - y0_:yb_ - y0_, xa - x0:xb - x0]
                a = sp_[..., 3] > 0
                dreg = depth[ya:yb_, xa:xb]
                vis = a & (dreg >= vo[i] - 0.03)
                reg = simg[ya:yb_, xa:xb]
                reg[vis] = sp_[vis]
                dreg[vis] = vo[i]
        log("franja", c0, "/", WS)

    # ---------------- salida --------------------------------------------------
    os.makedirs(out_dir, exist_ok=True)
    full = Image.fromarray(img, "RGBA")
    tdir = os.path.join(out_dir, "t")
    if os.path.isdir(tdir):
        shutil.rmtree(tdir)
    levels = []
    for f in (1, 2, 4):
        im = full if f == 1 else full.reduce(f)
        os.makedirs(os.path.join(tdir, str(f)), exist_ok=True)
        cols_ = math.ceil(im.width / TILE); rows_ = math.ceil(im.height / TILE)
        have = []
        for ty in range(rows_):
            for tx in range(cols_):
                tile = im.crop((tx * TILE, ty * TILE, min(im.width, (tx + 1) * TILE), min(im.height, (ty + 1) * TILE)))
                if tile.getchannel("A").getbbox() is None:
                    continue
                tile.save(os.path.join(tdir, str(f), f"{tx}_{ty}.webp"), "WEBP", lossless=True, method=4)
                have.append(f"{tx}_{ty}")
        levels.append({"f": f, "cols": cols_, "rows": rows_, "w": im.width, "h": im.height, "tiles": have})
        log("nivel", f, cols_, rows_, len(have))
    base = full.reduce(8)
    base.save(os.path.join(out_dir, "mapa-base.webp"), "WEBP", lossless=True, method=6)
    # zonas a 1/4
    zq = zimg[::8, ::8]
    ZC = {1: (46, 125, 50), 2: (217, 164, 65), 3: (154, 65, 36)}
    for old in ("zona-mixta.png",):
        if os.path.exists(os.path.join(out_dir, old)):
            os.remove(os.path.join(out_dir, old))
    for zid, name in ((1, "natural"), (2, "agricola"), (3, "economica")):
        zm = np.zeros(zq.shape + (4,), np.uint8)
        zm[zq == zid] = (*ZC[zid], 255)
        Image.fromarray(zm, "RGBA").save(os.path.join(out_dir, f"zona-{name}.png"), optimize=True)

    # datos de cerca: baldosas de DT×DT celdas (R = clase + 16·cultivo, G = parcela, B = bancal)
    DT = 256
    ddir = os.path.join(out_dir, "d")
    if os.path.isdir(ddir):
        shutil.rmtree(ddir)
    os.makedirs(ddir)
    dhave = []
    for ty in range(math.ceil(TH / DT)):
        for tx in range(math.ceil(TW / DT)):
            sl = (slice(ty * DT, (ty + 1) * DT), slice(tx * DT, (tx + 1) * DT))
            c_ = dcls[sl]
            if not (c_ != OUT).any():
                continue
            rgb = np.stack([c_ | (tcrop[sl] << 4), thash[sl], tlev[sl]], -1).astype(np.uint8)
            Image.fromarray(rgb, "RGB").save(os.path.join(ddir, f"{tx}_{ty}.png"), optimize=True)
            dhave.append(f"{tx}_{ty}")
    log("datos de cerca", len(dhave))

    k = 6
    coarse = np.round(elev[::k, ::k]).astype(int)
    tcoarse = terr[::k, ::k]
    proj_data = {
        "latO": LAT_O, "lngO": LNG_O, "kx": KX, "ky": KY, "s": S, "k": K, "exag": EXAG, "h0": H0,
        "ox": OX, "oy": OY, "width": WS, "height": HS, "tile": TILE, "base": 8,
        "levels": levels,
        "detail": {"u0": u0, "v1": v1, "tu": TU, "tw": TW, "th": TH, "tile": DT, "ter": TER, "tiles": dhave},
        "grid": {"lat1": GRID["lat1"], "lng0": GRID["lng0"], "step": GRID["step"] * k,
                 "rows": int(coarse.shape[0]), "cols": int(coarse.shape[1]),
                 "h": coarse.ravel().tolist(), "inside": "".join("1" if b else "0" for b in tcoarse.ravel())},
    }
    json.dump(proj_data, open(proj_path, "w"), separators=(",", ":"))
    # lo que necesita mapa_iso.py (el mapa que se publica)
    json.dump({k: proj_data[k] for k in ("latO", "lngO", "kx", "ky", "detail")}, open(os.path.join(out_dir, "meta.json"), "w"))
    log("ok", WS, HS)


if __name__ == "__main__":
    if len(sys.argv) > 3:
        S = float(sys.argv[3])
    main(sys.argv[1], sys.argv[2])
