"""Animalillos y máquinas del paisaje del inicio: pájaros (dos fotogramas de aleteo)
y un tractor visto de lado, al mismo tamaño de píxel que el paisaje."""
import sys
import numpy as np
from common import save, hex2rgb
from icons import paint, ball, rect, poly, ellipse, TRACTOR, STEEL, GOLD, SKYG

BIRD = {"X": "#34435E", "x": "#56688A"}
BIRD_FRAMES = [
    [
        "X.....X",
        "xX...Xx",
        "..XXX..",
        "...x...",
    ],
    [
        ".......",
        "..xXx..",
        ".XXXXX.",
        "X..x..X",
    ],
]


def birds():
    h, w = len(BIRD_FRAMES[0]), len(BIRD_FRAMES[0][0])
    img = np.zeros((h, w * 2, 4))
    for f, rows in enumerate(BIRD_FRAMES):
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in BIRD:
                    img[y, f * w + x, :3] = hex2rgb(BIRD[ch])
                    img[y, f * w + x, 3] = 255
    return img


def tractor(k=0.62):
    n = 14
    img = np.zeros((n, n, 4))
    R = lambda x0, y0, x1, y1: rect(x0 * k, y0 * k, x1 * k, y1 * k, n)
    # cuerpo y capó (mira a la derecha), cabina y escape
    paint(img, R(3, 8, 18, 13), TRACTOR)
    paint(img, R(3.5, 1.5, 10, 9), TRACTOR, lift=0.05)
    paint(img, R(5, 3, 9, 7.5), SKYG, outline=False)
    paint(img, R(14, 4, 15.6, 8.5), STEEL, outline=False)
    # ruedas: grande detrás, pequeña delante
    ball(img, 6.5 * k, 13.5 * k, 4.8 * k, STEEL)
    ball(img, 6.5 * k, 13.5 * k, 1.9 * k, GOLD, outline=False)
    ball(img, 15.2 * k, 15.2 * k, 3.1 * k, STEEL)
    ys, xs = np.where(img[..., 3] > 0)
    return img[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


if __name__ == "__main__":
    out = sys.argv[1]
    save(birds(), f"{out}/pajaro.png")
    t = tractor()
    save(t, f"{out}/tractor.png")
    print("tractor", t.shape[1], t.shape[0])
