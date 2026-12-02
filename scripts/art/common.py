"""Utilidades para generar el pixel art de Alvelapp (paisaje, nubes, burbujas, iconos).

Estilo buscado: pixel art "suave" (muchos tonos, degradados con tramado,
luz que viene de arriba a la izquierda, contornos de color en vez de negros).
"""
import numpy as np
from PIL import Image

BAYER4 = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16


def hex2rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], dtype=float)


def ramp(colors, t, dither_xy=None):
    """Elige un color de una rampa según t (0..1). Con dither_xy, tramado ordenado entre tonos vecinos."""
    cols = [hex2rgb(c) for c in colors]
    n = len(cols) - 1
    t = np.clip(t, 0, 1) * n
    if dither_xy is not None:
        x, y = dither_xy
        t = t + (BAYER4[y % 4, x % 4] - 0.5)
    i = np.clip(np.rint(t).astype(int), 0, n)
    return np.stack(cols)[i]


def value_noise_1d(n, scale, seed, octaves=3):
    rng = np.random.default_rng(seed)
    out = np.zeros(n)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        pts = rng.random(int(n / scale) + 3)
        xs = np.arange(n) / scale
        i = xs.astype(int)
        f = xs - i
        f = f * f * (3 - 2 * f)
        out += amp * (pts[i] * (1 - f) + pts[i + 1] * f)
        total += amp
        amp *= 0.5
        scale /= 2.0
    return out / total


def value_noise_2d(w, h, scale, seed, octaves=3):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        gw, gh = int(w / scale) + 3, int(h / scale) + 3
        g = rng.random((gh, gw))
        ys, xs = np.mgrid[0:h, 0:w] / scale
        xi, yi = xs.astype(int), ys.astype(int)
        fx, fy = xs - xi, ys - yi
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a = g[yi, xi] * (1 - fx) + g[yi, xi + 1] * fx
        b = g[yi + 1, xi] * (1 - fx) + g[yi + 1, xi + 1] * fx
        out += amp * (a * (1 - fy) + b * fy)
        total += amp
        amp *= 0.5
        scale /= 2.0
    return out / total


def save(arr_rgba, path):
    Image.fromarray(np.clip(arr_rgba, 0, 255).astype(np.uint8), "RGBA").save(path, optimize=True)


def blob_heightmap(w, h, circles):
    """Mapa de alturas de una unión de esferas (x, y, r): sirve para sombrear nubes y frutas."""
    ys, xs = np.mgrid[0:h, 0:w] + 0.5
    hm = np.full((h, w), -1.0)
    for cx, cy, r in circles:
        d2 = (xs - cx) ** 2 + (ys - cy) ** 2
        z = np.where(d2 < r * r, np.sqrt(np.maximum(r * r - d2, 0)), -1)
        hm = np.maximum(hm, z)
    return hm


def shade_heightmap(hm, light=(-0.55, -0.7, 0.45)):
    gy, gx = np.gradient(np.where(hm < 0, 0, hm))
    n = np.stack([-gx, -gy, np.ones_like(hm) * 1.2], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = np.array(light, float)
    L /= np.linalg.norm(L)
    return np.clip((n * L).sum(-1), 0, 1)
