"""Texturas de pixel art para las páginas interiores: el degradado verde por escalones
de la cabecera, el grano del fondo y el del papel de las tarjetas."""
import sys
import numpy as np
from common import BAYER4, hex2rgb, save


def bands(w, h, colors, seed):
    """Degradado vertical por franjas, con trama ordenada en el paso de una a otra."""
    img = np.zeros((h, w, 4))
    img[..., 3] = 255
    rng = np.random.default_rng(seed)
    n = len(colors) - 1
    for y in range(h):
        t = y / (h - 1) * n
        i = min(int(t), n - 1)
        f = t - i
        for x in range(w):
            # solo hay trama en la parte final de cada franja: escalones limpios
            mix = max(0.0, (f - 0.55) / 0.45)
            c = colors[i + 1] if mix > BAYER4[y % 4, x % 4] else colors[i]
            img[y, x, :3] = hex2rgb(c)
    # algunas motas sueltas, como hojas lejanas
    for _ in range(w * h // 90):
        x, y = rng.integers(0, w), rng.integers(2, h - 2)
        k = min(int(y / (h - 1) * n + 0.5), n)
        img[y, x, :3] = hex2rgb(colors[max(0, k - 1)] if rng.random() < 0.5 else colors[min(n, k + 1)])
    return img


def grain(w, h, base, dark, light, seed, amount=0.03):
    """Tesela con grano: motas de 1 píxel y alguna de 2, más oscuras o más claras."""
    rng = np.random.default_rng(seed)
    img = np.zeros((h, w, 4))
    img[..., :3] = hex2rgb(base)
    img[..., 3] = 255
    for _ in range(int(w * h * amount)):
        x, y = rng.integers(0, w), rng.integers(0, h)
        c = hex2rgb(dark if rng.random() < 0.7 else light)
        img[y, x, :3] = c
        if rng.random() < 0.25:
            img[y, (x + 1) % w, :3] = c
    return img


def trama(w, h, tones, seed):
    """Tramado muy suave de 3 cremas casi iguales (barra de abajo): trama ordenada en
    franjas diagonales anchas, más algunas motas, como los tablones de la app."""
    rng = np.random.default_rng(seed)
    img = np.zeros((h, w, 4))
    img[..., 3] = 255
    for y in range(h):
        for x in range(w):
            d = ((x + y) % 16) / 16.0  # franja diagonal
            v = 0.5 + 0.5 * np.sin(d * 2 * np.pi)
            c = tones[1] if v * 0.6 > BAYER4[y % 4, x % 4] else tones[0]
            img[y, x, :3] = hex2rgb(c)
    for _ in range(w * h // 40):
        x, y = rng.integers(0, w), rng.integers(0, h)
        img[y, x, :3] = hex2rgb(tones[2])
    return img


def big(img, k):
    """Ya ampliada a píxeles enteros: así el navegador no la emborrona ni hace falta pixelated."""
    return img.repeat(k, 0).repeat(k, 1)


if __name__ == "__main__":
    out = sys.argv[1]
    # Verde de AlVelAl: oscuro arriba, más claro abajo (acaba en el color del borde)
    save(big(bands(64, 46, ["#22371A", "#2A4220", "#324D26", "#3A582C", "#436434", "#4C6F3B"], 31), 4), f"{out}/textura-cabecera.png")
    save(big(grain(48, 48, "#F3EAD6", "#E6D9BC", "#FAF4E6", 32, 0.035), 3), f"{out}/textura-fondo.png")
    save(big(grain(32, 32, "#FFFCF4", "#F4ECDB", "#FFFFFF", 33, 0.025), 3), f"{out}/textura-papel.png")
    # Barra de abajo: crema con tramado muy suave
    save(big(trama(32, 32, ["#F8F1E2", "#F2E9D5", "#EBE0C8"], 34), 3), f"{out}/textura-barra.png")
    print("ok")
