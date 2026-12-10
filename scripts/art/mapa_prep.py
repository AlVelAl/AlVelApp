"""Prepara las capas del mapa (Fase 4) a partir del mapa resumen «ALVELAL 2026» (JPG).

Saca del JPG, por colores:
  - el contorno del territorio AlVelAl (línea gris) -> territorio.png
  - los espacios protegidos (rayado verde)          -> protegido.png
  - embalses (azul)                                  -> agua.png
  - posiciones de los iconos de fincas y empresas    -> puntos-mapa-resumen.json
Todo se guarda en una rejilla de latitud/longitud (ver GRID), para que el
dibujo isométrico (mapa.py) no dependa del JPG.

Uso: python3 mapa_prep.py ruta/al/MAPA_RESUMEN_ALVELA_2026.jpg
"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw

# Rejilla geográfica común a todos los scripts del mapa
GRID = dict(lng0=-3.42, lng1=-1.55, lat0=37.05, lat1=38.40, step=0.0015)

# Puntos de referencia (píxel en el JPG original 2480x1748 -> lat, lng) para encajarlo
REFS = {
    "Caravaca de la Cruz": ((1208, 432), (38.106, -1.861)),
    "Baza": ((598, 958), (37.490, -2.773)),
    "Guadix": ((350, 1110), (37.300, -3.139)),
    "Huéscar": ((755, 678), (37.809, -2.540)),
    "Vélez-Rubio": ((1100, 800), (37.648, -2.072)),
    "Olula del Río": ((918, 1075), (37.355, -2.296)),
}
OX, OY, FW, FH = 85, 180, 1795, 1510  # recuadro del mapa dentro del JPG


def georef():
    A, B = [], []
    for (x, y), (la, ln) in REFS.values():
        A.append([ln, la, 1])
        B.append([x * 1.24, y * 1.24])  # las referencias se midieron a escala 2000 px
    M, *_ = np.linalg.lstsq(np.array(A), np.array(B), rcond=None)
    return M


def box(m, k):
    c = np.cumsum(np.cumsum(np.pad(m.astype(np.float64), ((1, 0), (1, 0))), 0), 1)
    H, W = m.shape
    y0 = np.clip(np.arange(H) - k, 0, H); y1 = np.clip(np.arange(H) + k + 1, 0, H)
    x0 = np.clip(np.arange(W) - k, 0, W); x1 = np.clip(np.arange(W) + k + 1, 0, W)
    s = c[y1][:, x1] - c[y0][:, x1] - c[y1][:, x0] + c[y0][:, x0]
    return s / ((y1 - y0)[:, None] * (x1 - x0)[None, :])


def dil(m, k):
    return box(m, k) > 1e-6


def sh(m, dy, dx):
    return np.roll(np.roll(m, dy, 0), dx, 1)


def territory(im):
    mx, mn = im.max(-1), im.min(-1)
    m = dil((mx < 150) & (mx - mn < 35), 3)
    img = Image.fromarray(np.where(m, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    # tramos donde el contorno coincide con el de un parque (verde) y no se ve gris
    bridges = [
        [(548, 762), (552, 735), (575, 700), (600, 650), (615, 610), (640, 580), (680, 545), (700, 520), (745, 515), (770, 470), (800, 420), (830, 390), (900, 410), (960, 440), (1015, 452)],
        [(1325, 605), (1305, 640), (1308, 700)],
        [(575, 1245), (600, 1232), (640, 1240), (660, 1280), (700, 1295), (760, 1300), (762, 1278)],
        [(140, 1160), (150, 1240), (160, 1260)],
        [(300, 1415), (420, 1422), (510, 1420), (525, 1350), (530, 1300), (575, 1250)],
    ]
    for b in bridges:
        d.line([(x + OX, y + OY) for x, y in b], fill=0, width=7)
    d.rectangle([OX, OY, OX + FW, OY + FH], outline=0, width=5)
    ImageDraw.floodfill(img, (992, 1190), 128)
    t = dil(np.array(img) == 128, 4)
    # rellena los huecos que dejan los iconos y rótulos dentro del territorio
    out = Image.fromarray(np.where(t, 0, 255).astype(np.uint8)).copy()
    ImageDraw.floodfill(out, (2, 2), 128)
    return np.array(out) != 128


def protected(im):
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    green = (g > r + 20) & (g > b + 15)
    G = dil(green, 1)
    line = green.copy()
    for d in (3, 6):  # rayas finas en diagonal «/»
        line &= sh(G, d, -d) & sh(G, -d, d)
    line &= ~sh(green, 4, 4) & ~sh(green, -4, -4) & ~sh(green, 0, 4) & ~sh(green, 4, 0)
    p = box(line, 12) > 0.012
    p = box(p, 10) > 0.5
    return box(p, 6) > 0.35


def water(im):
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    return box((b > r + 40) & (b > g + 5) & (r < 170), 2) > 0.3


def icons(im, terr):
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    classes = {
        "finca": ((g > 130) & (r > 80) & (r < 170) & (b < 60) & (g > r + 30), 25),
        "ganadera": ((r > 100) & (r < 175) & (g < 60) & (b < 60), 18),
        "empresa": ((r > 200) & (g < 60) & (b < 60), 5),
    }
    C = 12
    res = {}
    for k, (m, thr) in classes.items():
        m = m.copy(); m[:OY] = 0; m[:, OX + FW:] = 0; m[OY + FH - 5:] = 0
        H, W = m.shape
        cnt = np.add.reduceat(np.add.reduceat(m, np.arange(0, H, C), 0), np.arange(0, W, C), 1)
        used = np.zeros_like(cnt, bool)
        pts = []
        for cy, cx in np.dstack(np.unravel_index(np.argsort(-cnt, axis=None), cnt.shape))[0]:
            if cnt[cy, cx] < thr:
                break
            if used[max(cy - 1, 0):cy + 2, max(cx - 1, 0):cx + 2].any():
                continue
            used[cy, cx] = True
            y, x = cy * C + C // 2, cx * C + C // 2
            if terr[min(y, H - 1), min(x, W - 1)]:
                pts.append((int(x), int(y)))
        res[k] = pts
    return res


def to_grid(mask, M):
    """Remuestrea una máscara del JPG a la rejilla geográfica."""
    lngs = np.arange(GRID["lng0"], GRID["lng1"], GRID["step"])
    lats = np.arange(GRID["lat1"], GRID["lat0"], -GRID["step"])
    LN, LA = np.meshgrid(lngs, lats)
    P = np.stack([LN, LA, np.ones_like(LN)], -1) @ M
    x = np.clip(np.rint(P[..., 0]).astype(int), 0, mask.shape[1] - 1)
    y = np.clip(np.rint(P[..., 1]).astype(int), 0, mask.shape[0] - 1)
    return mask[y, x]


if __name__ == "__main__":
    src = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "mapa-datos"
    im = np.array(Image.open(src).convert("RGB")).astype(np.int32)
    M = georef()
    frame = np.zeros(im.shape[:2], bool); frame[OY + 4:OY + FH - 4, OX + 4:OX + FW - 4] = True
    terr = territory(im)
    layers = {"territorio": terr, "protegido": protected(im) & frame, "agua": water(im)}
    for name, m in layers.items():
        g = to_grid(m, M)
        if name == "territorio":  # quita pelillos de los rótulos pegados al borde
            g = dil(box(g, 8) > 0.999, 8)
            # y las rayas horizontales que dejan los rótulos (apertura vertical)
            k = 13
            c = np.cumsum(np.pad(g.astype(np.int32), ((k + 1, k), (0, 0))), 0)
            er = (c[2 * k + 1:] - c[:-2 * k - 1]) == 2 * k + 1
            c2 = np.cumsum(np.pad(er.astype(np.int32), ((k + 1, k), (0, 0))), 0)
            g = (c2[2 * k + 1:] - c2[:-2 * k - 1]) > 0
            # cierre: tapa muescas finas hacia dentro
            g = box(dil(g, 7), 7) > 0.999
        Image.fromarray((g * 255).astype(np.uint8)).convert("1").save(f"{out}/{name}.png", optimize=True)
    inv = np.linalg.inv(M[:2]); c = M[2]
    pts = icons(im, terr)
    geo = {k: [[round(float(v[1]), 4), round(float(v[0]), 4)] for v in ((np.array(p, float) - c) @ inv for p in ps)] for k, ps in pts.items()}
    json.dump({"grid": GRID, "puntos": geo}, open(f"{out}/puntos-mapa-resumen.json", "w"), ensure_ascii=False)
    print({k: len(v) for k, v in geo.items()})
