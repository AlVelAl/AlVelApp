"""Animalillos y máquinas del paisaje del inicio: pájaros (dos fotogramas de aleteo)
y un tractor visto de lado, al mismo tamaño de píxel que el paisaje."""
import sys
import numpy as np
from common import save, hex2rgb
from icons import paint, ball, rect, poly, ellipse, TRACTOR, STEEL, GOLD, SKYG

BIRD = {"X": "#3A4A66", "x": "#5B6C8C"}
# Aleteo en 4 fotogramas (arriba, medio, abajo, medio); el cuerpo siempre en la fila 2
BIRD_FRAMES = [
    ["x.....x", ".X...X.", "..XXX..", "......."],
    [".......", "xX...Xx", "..XXX..", "......."],
    [".......", ".......", "xXXXXXx", "......."],
    [".......", ".......", ".XXXXX.", "x.....x"],
]


def birds():
    """Tira con los fotogramas en orden de ida y vuelta: 0 1 2 3 2 1."""
    order = [0, 1, 2, 3, 2, 1]
    h, w = len(BIRD_FRAMES[0]), len(BIRD_FRAMES[0][0])
    img = np.zeros((h, w * len(order), 4))
    for f, k in enumerate(order):
        for y, row in enumerate(BIRD_FRAMES[k]):
            for x, ch in enumerate(row):
                if ch in BIRD:
                    img[y, f * w + x, :3] = hex2rgb(BIRD[ch])
                    img[y, f * w + x, 3] = 255
    return img


# Colores apagados, del mismo tono que el campo, sin contorno oscuro
BODY = ["#4E6436", "#5E7640", "#6F894B", "#839C59", "#97AE69"]
TIRE = ["#4A4238", "#5A5145", "#6B6152", "#7C7160"]
GLASS = ["#8DA9B8", "#A6BFCB", "#BDD2DA", "#D2E2E8"]
HUB = ["#9C8650", "#B49D62", "#C8B275"]


def tractor(k=0.62):
    n = 14
    img = np.zeros((n, n, 4))
    R = lambda x0, y0, x1, y1: rect(x0 * k, y0 * k, x1 * k, y1 * k, n)
    paint(img, R(3, 8, 18, 13), BODY, outline=False)
    paint(img, R(3.5, 1.5, 10, 9), BODY, lift=0.08, outline=False)
    paint(img, R(5, 3, 9, 7.5), GLASS, outline=False)
    paint(img, R(14, 4, 15.6, 8.5), TIRE, outline=False)
    ball(img, 6.5 * k, 13.5 * k, 4.8 * k, TIRE, outline=False)
    ball(img, 6.5 * k, 13.5 * k, 1.9 * k, HUB, outline=False)
    ball(img, 15.2 * k, 15.2 * k, 3.1 * k, TIRE, outline=False)
    ys, xs = np.where(img[..., 3] > 0)
    img = img[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    # sombra suave en el suelo, como la de los almendros
    h, w = img.shape[:2]
    out = np.zeros((h + 1, w + 2, 4))
    out[h - 1 : h + 1, 1 : w + 2] = [60, 50, 30, 70]
    m = img[..., 3] > 0
    out[:h, :w][m] = img[m]
    return out


def marco():
    """Marco de madera para el tablón de avisos del inicio (9 partes, borde de 6 px)."""
    n = 24
    img = np.zeros((n, n, 4))
    WOOD2 = ["#5E3F25", "#74502F", "#8A613A", "#A07447", "#B88A58"]
    CORK2 = ["#A9854F", "#BC9760", "#C9A56E", "#D6B37E"]
    outer = rect(0, 0, n, n, n)
    paint(img, outer, WOOD2, outline=False)
    from common import ramp
    for y in range(6, n - 6):
        for x in range(6, n - 6):
            img[y, x, :3] = ramp(CORK2, 0.5 + ((x * 7 + y * 13) % 5 - 2) * 0.12, (x, y))
    # vetas
    for y in (1, 3, n - 3, n - 2):
        img[y, 2 : n - 2, :3] = img[y, 2 : n - 2, :3] * 0.88
    # borde interior en sombra y exterior con luz
    img[5, 5 : n - 5, :3] = hex2rgb(WOOD2[0])
    img[5 : n - 5, 5, :3] = hex2rgb(WOOD2[0])
    img[0, :, :3] = hex2rgb(WOOD2[4])
    img[:, 0, :3] = hex2rgb(WOOD2[4])
    img[n - 1, :, :3] = hex2rgb(WOOD2[0])
    img[:, n - 1, :3] = hex2rgb(WOOD2[0])
    img[..., 3] = 255
    return img


def chincheta():
    img = np.zeros((5, 5, 4))
    ball(img, 2.5, 2.5, 2.4, ["#7A2318", "#A1342A", "#C44A3A", "#DE6B52", "#F09A7E"], outline=False)
    return img


# Ovejas lejanas: pocas manchas de color, lana apagada (sin blanco puro) y sombra suave
SHEEP = {"W": "#E2DCCB", "w": "#C8BFA8", "h": "#5A4F45", "l": "#7D7060", "S": (60, 50, 30, 60)}
# 0: pastando (cabeza abajo)   1: con la cabeza levantada. Mira a la derecha.
SHEEP_FRAMES = [
    ["......", ".WWW..", "WWWWw.", "wwwwhh", ".l.lh.", ".SSSS."],
    ["....hh", ".WWWh.", "WWWWw.", "wwww..", ".l.l..", ".SSSS."],
]


def sheep():
    h, w = len(SHEEP_FRAMES[0]), len(SHEEP_FRAMES[0][0])
    img = np.zeros((h, w * len(SHEEP_FRAMES), 4))
    for f, fr in enumerate(SHEEP_FRAMES):
        for y, row in enumerate(fr):
            for x, ch in enumerate(row):
                if ch == "S":
                    img[y, f * w + x] = SHEEP["S"]
                elif ch in SHEEP:
                    img[y, f * w + x, :3] = hex2rgb(SHEEP[ch])
                    img[y, f * w + x, 3] = 255
    return img


if __name__ == "__main__":
    out = sys.argv[1]
    save(birds(), f"{out}/pajaro.png")
    t = tractor()
    save(t, f"{out}/tractor.png")
    save(marco(), f"{out}/tablon-marco.png")
    save(chincheta(), f"{out}/chincheta.png")
    save(sheep(), f"{out}/oveja.png")
    print("tractor", t.shape[1], t.shape[0])
