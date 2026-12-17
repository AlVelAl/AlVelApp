"""Escenas animadas de las tres zonas del mapa (Miguel, 17-12): una tira ancha en pixel art, con el estilo del paisaje
del inicio (landscape.py), que sale debajo del texto de la zona al pulsarla.
  - natural: sierra con pinos y roca, una cabra montés y, de vez en cuando, una bandada de pájaros y un buitre.
  - combinada: finca de almendros en hileras con un tractor que la cruza y unas ovejas pastando.
  - economica: un pueblo encalado con su iglesia y un almacén; una furgoneta descarga cajas y alguien las mete dentro.
Escribe public/art/mapa/zonas/<zona>.gif (200 x 56 px; la app los pinta a x2, pixelados).
Uso: python3 zonas_escenas.py [carpeta de salida]"""
import os
import sys
import numpy as np
from PIL import Image
from common import BAYER4, hex2rgb, ramp, value_noise_1d, value_noise_2d
from landscape import SKY, FAR, MID, ROCK, SLOPE, SOIL, TREE, ENCINA, draw_tree, draw_encina

W, H = 200, 56
N = 60                  # fotogramas
MS = 100                # ms por fotograma (6 s el ciclo)


def cielo(img, hz, seed):
    ys, xs = np.mgrid[0:H, 0:W]
    for y in range(H):
        for x in range(W):
            img[y, x] = ramp(SKY[2:], (y / hz) ** 1.1, (x, y))
    cir = value_noise_2d(W, H, 18, seed, 3)
    wisp = np.clip(cir - 0.62, 0, 1) * 5 * np.clip((hz * 0.8 - ys) / (hz * 0.4), 0, 1)
    lv = np.clip(np.floor(wisp * 3 + BAYER4[ys % 4, xs % 4] * 0.6) / 3, 0, 0.66)
    img[:] = img * (1 - lv[..., None] * 0.6) + np.array([246, 250, 253]) * (lv[..., None] * 0.6)


def sierra(img, base, amp, scale, seed, cols, lo=0.9, hi=0.3):
    r = base - value_noise_1d(W, scale, seed, 4) * amp
    for x in range(W):
        for y in range(max(0, int(r[x])), H):
            t = (y - r[x]) / max(1, H - r[x])
            img[y, x] = ramp(cols, lo - t * (lo - hi), (x, y))
    return r


def pinta(img, spr, pal, x0, y0, flip=False):
    """Dibuja un sprite de texto ('.' = transparente) con su paleta en (x0, y0) (esquina de arriba a la izquierda)."""
    filas = [r[::-1] if flip else r for r in spr]
    for dy, fila in enumerate(filas):
        for dx, c in enumerate(fila):
            if c == ".":
                continue
            x, y = int(x0) + dx, int(y0) + dy
            if 0 <= x < W and 0 <= y < H:
                img[y, x] = hex2rgb(pal[c])


def sombra(img, x0, y0, w):
    for dx in range(w):
        x = int(x0) + dx
        if 0 <= x < W and 0 <= int(y0) < H:
            img[int(y0), x] = img[int(y0), x] * 0.72


# ---------------------------------------------------------------- sprites
PAJARO = [["v.v", ".v."], ["...", "vvv"]]           # dos aleteos
PAL_PAJ = {"v": "#2B2A33"}
BUITRE = [["bb.....bb", "..bbbbb..", "....b...."], [".........", "bbbbbbbbb", "....b...."]]
PAL_BUI = {"b": "#4A3A2C"}
CABRA = [[
    "..hh....",
    ".hc.....",
    ".cce....",
    "..cccccc",
    "..cCCCCc",
    "..l.l.l.",
    "..l.l.l.",
], [
    "........",
    "...hh...",
    "..hc....",
    "..cceccc",
    "..cCCCCc",
    "..l.l.l.",
    "..l.l.l.",
]]
PAL_CABRA = {"h": "#5B4A38", "c": "#9C7448", "C": "#7A5636", "e": "#2A2018", "l": "#4A3828"}
TRACTOR = [
    "....gggg....",
    "....g..g....",
    "....g..g....",
    ".RRRRRRRRRr.",
    ".RRRRRRRRRRe",
    ".RrrrrRRRRR.",
    "KKKK...KKK..",
    "KkkK...KkK..",
    "KKKK...KKK..",
]
TRACTOR_B = [r.replace("kk", "Kk") if i == 7 else r for i, r in enumerate(TRACTOR)]
PAL_TR = {"g": "#3A3A3A", "R": "#C0392B", "r": "#8E2A20", "e": "#F2E27A", "K": "#2A2A2A", "k": "#6B6B6B"}
OVEJA = [[".www..", "wwwwwk", "wwwwwk", ".l..l."], [".www..", "wwwww.", "wwwwwk", ".l..lk"]]
PAL_OV = {"w": "#F1EEE4", "k": "#2E2A26", "l": "#4A4038"}
FURGO = [
    "..wwwwwwwww...",
    ".wbbwwwwwwww..",
    "wwbbwwwwwwwwwd",
    "wwwwwwwwwwwwwd",
    "gwwwwwwwwwwwgd",
    ".KK.......KK..",
    ".kK.......kK..",
]
PAL_FU = {"w": "#EDEDE8", "b": "#6FA3C8", "g": "#B8B8B0", "d": "#6A6A66", "K": "#2A2A2A", "k": "#7A7A7A"}
PERSONA = [[".p.", "ttt", "ttt", "jjj", "j.j"], [".p.", "ttt", "ttt", "jjj", ".j."]]
PAL_PE = {"p": "#E2B48C", "t": "#3E6FA8", "j": "#3A3A44"}
CAJA = ["oo", "oo"]
PAL_CA = {"o": "#B98A4E"}


def pajaros(f, img, t0, t1, y, n=4, dx=-1):
    """Bandada que cruza el cielo entre los fotogramas t0 y t1."""
    if not (t0 <= f < t1):
        return
    u = (f - t0) / (t1 - t0)
    x = W + 8 - u * (W + 30) if dx < 0 else -20 + u * (W + 30)
    for k in range(n):
        pinta(img, PAJARO[(f + k) % 2], PAL_PAJ, x + k * 5 - (k % 2) * 2, y + (k % 2) * 2 + (k // 2))


# ---------------------------------------------------------------- escenas
def natural():
    bg = np.zeros((H, W, 3))
    cielo(bg, 40, 3)
    sierra(bg, 30, 12, 30, 5, FAR)
    # la sierra: picos de caliza con la cara de la izquierda al sol
    picos = [(30, 12), (78, 6), (120, 16), (170, 8)]
    r = np.full(W, 99.0)
    for px_, py_ in picos:
        r = np.minimum(r, py_ + np.abs(np.arange(W) - px_) * 0.62)
    r += value_noise_1d(W, 6, 7, 3) * 4
    for x in range(W):
        for y in range(max(0, int(r[x])), H):
            pk = min(picos, key=lambda p: abs(x - p[0]) + abs(p[1] - r[x]))
            sol = 0.75 if x < pk[0] else 0.4
            img_t = sol - (y - r[x]) / 60
            bg[y, x] = ramp(ROCK, img_t, (x, y))
            if y - r[x] < 3 and r[x] < 18 and BAYER4[y % 4, x % 4] < 0.75:
                bg[y, x] = hex2rgb("#F4F6F8")
    r2 = sierra(bg, 48, 7, 22, 9, SLOPE, 0.8, 0.25)
    rng = np.random.default_rng(4)
    for k in range(55):
        x = rng.uniform(0, W)
        y = r2[min(W - 1, int(x))] + rng.uniform(2, 14)
        if y < H + 2:
            draw_tree(bg, x, y, 1.6 + (y - 40) * 0.12, rng, 1)
    # roca de la cabra
    for y in range(44, 52):
        for x in range(132 + (52 - y) // 2, 152 - (52 - y) // 3):
            bg[y, x] = ramp(ROCK, 0.85 - (y - 44) * 0.06 - (x - 132) * 0.01, (x, y))
    frames = []
    for f in range(N):
        img = bg.copy()
        pajaros(f, img, 8, 40, 9, 5)
        # buitre planeando despacio en círculo
        a = f / N * 2 * np.pi
        pinta(img, BUITRE[(f // 4) % 2], PAL_BUI, 40 + 14 * np.cos(a), 12 + 4 * np.sin(a))
        # cabra montés: mira a un lado y baja la cabeza a ratos
        pinta(img, CABRA[1 if (f // 12) % 3 == 1 else 0], PAL_CABRA, 137, 37, flip=(f // 30) % 2 == 1)
        frames.append(img)
    return frames


def combinada():
    bg = np.zeros((H, W, 3))
    cielo(bg, 24, 11)
    sierra(bg, 22, 7, 30, 13, FAR)
    sierra(bg, 25, 5, 25, 15, MID)
    hz = 25
    ys, xs = np.mgrid[0:H, 0:W]
    for y in range(hz, H):
        for x in range(W):
            bg[y, x] = ramp(SOIL, 0.35 + (y - hz) / (H - hz) * 0.5, (x, y))
    # hileras de almendros, cada vez más separadas hacia delante
    filas, y, step = [], hz + 2.0, 2.0
    while y < H + 4:
        filas.append(y); step *= 1.28; y += step
    rng = np.random.default_rng(6)
    for i, fy in enumerate(filas):
        size = 0.8 + (fy - hz) * 0.11
        sep = 3 + size * 3.2
        x = (i * 1.7) % sep
        while x < W + 4:
            draw_tree(bg, x, fy, size, rng, 1)
            x += sep
    # encinas a la izquierda, al fondo
    for k in range(6):
        draw_encina(bg, 6 + k * 4, hz + 1 + (k % 2), 1.6)
    # calle del tractor y ovejas: entre dos hileras de delante
    ia = max(i for i, fy in enumerate(filas) if fy < H - 12)
    calle = (filas[ia] + filas[ia + 1]) / 2 if ia + 1 < len(filas) else H - 6
    frames = []
    ovejas = [(18, -3), (26, -2), (31, -4), (40, -2), (47, -3)]
    for f in range(N):
        img = bg.copy()
        # tractor: cruza de izquierda a derecha en un ciclo, a píxeles enteros
        x = -14 + (f / N) * (W + 28)
        sombra(img, x + 1, calle + 3, 11)
        pinta(img, TRACTOR if f % 2 == 0 else TRACTOR_B, PAL_TR, x, calle - 6)
        # polvo detrás
        if f % 3 == 0:
            for dx in (2, 4):
                xx, yy = int(x) - dx, int(calle) + 1
                if 0 <= xx < W and 0 <= yy < H:
                    img[yy, xx] = hex2rgb("#E8D7B0")
        # ovejas pastando al fondo, más atrás que el tractor
        for k, (ox, oy) in enumerate(ovejas):
            fr = 1 if ((f + k * 7) // 9) % 3 == 0 else 0
            pinta(img, OVEJA[fr], PAL_OV, 120 + ox + (((f + k * 13) // 20) % 2), filas[ia - 1] + oy, flip=k % 2 == 1)
        frames.append(img)
    return frames


def casa(img, x0, y0, w, h, techo="#B5523B", pared="#F1ECE0"):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            img[y, x] = hex2rgb(pared if x < x0 + w - 2 else "#D9D2C2")
    for k in range(3):                        # tejado a dos aguas visto de frente
        for x in range(x0 - 1 + k, x0 + w + 1 - k):
            img[y0 - 1 - k, x] = hex2rgb(techo if (x + k) % 3 else "#8F3E2C")
    img[y0 + h - 4:y0 + h, x0 + 2] = hex2rgb("#6B4A30")        # puerta
    if w > 7:
        img[y0 + 2, x0 + w - 4] = hex2rgb("#3E5A78")           # ventana


def economica():
    bg = np.zeros((H, W, 3))
    cielo(bg, 30, 21)
    sierra(bg, 26, 8, 30, 23, FAR)
    sierra(bg, 32, 6, 22, 25, MID)
    for y in range(32, H):
        for x in range(W):
            bg[y, x] = ramp(["#B9A57E", "#C9B78E", "#D6C69E", "#E1D3AE"], 0.3 + (y - 32) / 24 * 0.6, (x, y))
    # pueblo al fondo: casas en filas, iglesia con torre
    rng = np.random.default_rng(8)
    x = 4
    while x < 110:
        w = int(rng.integers(6, 11)); h = int(rng.integers(5, 8))
        casa(bg, x, 37 - h + int(rng.integers(0, 2)), w, h)
        x += w + int(rng.integers(1, 3))
    for y in range(17, 37):                    # torre
        for xx in range(60, 66):
            bg[y, xx] = hex2rgb("#D8C9A8" if xx < 64 else "#BCAE8E")
    for k in range(3):
        for xx in range(60 + k, 66 - k):
            bg[16 - k, xx] = hex2rgb("#9A4A34")
    bg[20:23, 62] = hex2rgb("#3A3026")
    # calle delante del pueblo
    for y in range(40, 46):
        for xx in range(W):
            bg[y, xx] = ramp(["#8C8C88", "#9E9E9A", "#B0B0AA"], 0.4 + (y - 40) * 0.08, (xx, y))
    # almacén (nave) a la derecha con la puerta abierta
    for y in range(24, 44):
        for xx in range(128, 176):
            bg[y, xx] = hex2rgb("#A7B1A2" if (xx // 3) % 2 else "#98A394")
    for xx in range(126, 178):
        bg[23, xx] = hex2rgb("#6E7A6B"); bg[22, xx + 0 if xx < 177 else xx] = hex2rgb("#7E8A7B")
    for y in range(30, 44):
        for xx in range(140, 156):
            bg[y, xx] = hex2rgb("#3B342C")
    for yy, xx in [(33, 143), (33, 146), (36, 144)]:            # cajas dentro
        pinta(bg, CAJA, PAL_CA, xx, yy + 5)
    # letrero
    bg[26:28, 150:166] = hex2rgb("#F2E27A")
    # encinas sueltas
    for k, xx in enumerate((118, 186, 194)):
        draw_encina(bg, xx, 40, 2.4)
    frames = []
    for f in range(N):
        img = bg.copy()
        # furgoneta aparcada con el portón abierto, frente al almacén
        pinta(img, FURGO, PAL_FU, 110, 38)
        # quien descarga: de la furgoneta a la puerta y vuelta (con caja a la ida)
        u = (f % 30) / 30
        ida = u < 0.5
        t = u * 2 if ida else (1 - u) * 2
        px = 124 + t * 20
        pinta(img, PERSONA[(f // 3) % 2], PAL_PE, px, 40, flip=not ida)
        if ida:
            pinta(img, CAJA, PAL_CA, px + (2 if ida else -1), 41)
        # alguna paloma sobre el pueblo
        pajaros(f, img, 20, 50, 8, 3, dx=1)
        frames.append(img)
    return frames


def guarda(frames, path):
    ims = [Image.fromarray(np.clip(fr, 0, 255).astype(np.uint8), "RGB") for fr in frames]
    # una sola paleta para todos los fotogramas (sin parpadeos)
    todo = Image.new("RGB", (W, H * len(ims)))
    for k, im in enumerate(ims):
        todo.paste(im, (0, k * H))
    pal = todo.quantize(colors=255, method=Image.Quantize.MAXCOVERAGE)
    q = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in ims]
    q[0].save(path, save_all=True, append_images=q[1:], duration=MS, loop=0, disposal=1, optimize=False)
    print(path, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "../../public/art/mapa/zonas")
    os.makedirs(out, exist_ok=True)
    guarda(natural(), os.path.join(out, "natural.gif"))
    guarda(combinada(), os.path.join(out, "combinada.gif"))
    guarda(economica(), os.path.join(out, "economica.gif"))
