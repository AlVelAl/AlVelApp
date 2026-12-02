"""Nubes pixel art, todas distintas: cúmulos altos, alargadas, pequeñas...
Sombreado suave con luz desde arriba a la izquierda y base lavanda."""
import sys
import numpy as np
from common import BAYER4, ramp, save, blob_heightmap, shade_heightmap

TONES = ["#8C9DBA", "#A4B3CC", "#BCC8DB", "#D3DCE9", "#E7EDF5", "#F7FAFD", "#FFFFFF"]
OUTLINE = np.array([122, 140, 172])


def cloud(seed, w, h, n, flat=0.72, tall=1.0):
    rng = np.random.default_rng(seed)
    circles = []
    base = h * flat
    for i in range(n):
        cx = w * (0.12 + 0.76 * (i + rng.random() * 0.8) / n)
        # más altas en el centro, como un cúmulo
        mid = 1 - abs(cx / w - 0.5) * 2
        r = h * (0.18 + 0.32 * mid * tall + rng.random() * 0.12)
        cy = base - r * (0.35 + rng.random() * 0.35)
        circles.append((cx, cy, r))
    # bultitos pequeños en el borde de arriba
    for (cx, cy, r) in list(circles):
        for k in range(2):
            a = rng.uniform(-2.6, -0.5)
            rr = r * rng.uniform(0.3, 0.5)
            circles.append((cx + np.cos(a) * r * 0.75, cy + np.sin(a) * r * 0.75, rr))
    # base alargada
    for i in range(4):
        cx = w * (0.15 + 0.7 * i / 3)
        circles.append((cx, base - h * 0.08, h * 0.16))
    pad = int(max(0, -min(cy - r for cx, cy, r in circles)) + 2)
    xpad = int(max(0, -min(cx - r for cx, cy, r in circles)) + 2)
    right = int(max(cx + r for cx, cy, r in circles)) + xpad + 2
    circles = [(cx + xpad, cy + pad, r) for cx, cy, r in circles]
    base += pad
    h += pad
    w = max(w + xpad, right)
    hm = blob_heightmap(w, h, circles)
    hm[int(base) + 1 :, :] = -1  # base plana
    inside = hm >= 0
    soft = np.where(inside, hm, 0.0)
    for _ in range(4):  # suaviza las uniones entre bultos
        soft = (soft + np.roll(soft, 1, 0) + np.roll(soft, -1, 0) + np.roll(soft, 1, 1) + np.roll(soft, -1, 1)) / 5
    lit = shade_heightmap(np.where(inside, soft, -1))
    ys, xs = np.mgrid[0:h, 0:w]
    # oscurece hacia la base
    t = lit * 0.95 + (1 - ys / max(1, base)) * 0.25 - 0.05
    img = np.zeros((h, w, 4))
    for y in range(h):
        for x in range(w):
            if inside[y, x]:
                img[y, x, :3] = ramp(TONES, t[y, x], (x, y))
                img[y, x, 3] = 255
    # contorno suave solo en la parte de abajo y a la derecha
    edge = inside & ~(np.roll(inside, -1, 0) & np.roll(inside, -1, 1))
    for y, x in zip(*np.where(edge)):
        if y > base * 0.55:
            img[y, x, :3] = img[y, x, :3] * 0.5 + OUTLINE * 0.5
    # recorta
    ys_, xs_ = np.where(inside)
    return img[: ys_.max() + 1, xs_.min() : xs_.max() + 1]


SPECS = [
    (11, 110, 54, 6, 0.80, 1.1),  # cúmulo grande
    (23, 130, 40, 8, 0.82, 0.6),  # alargada
    (37, 70, 40, 4, 0.80, 1.2),  # pequeña alta
    (41, 96, 46, 5, 0.78, 0.9),
    (59, 150, 44, 9, 0.84, 0.7),  # muy larga
    (73, 60, 30, 3, 0.80, 1.0),  # nubecilla
    (89, 120, 60, 6, 0.78, 1.3),  # torreón
    (97, 84, 34, 5, 0.82, 0.7),
]

if __name__ == "__main__":
    out = sys.argv[1]
    for i, (seed, w, h, n, flat, tall) in enumerate(SPECS):
        im = cloud(seed, w, h, n, flat, tall)
        save(im, f"{out}/nube-{i + 1}.png")
        print(i + 1, im.shape[1], im.shape[0])
