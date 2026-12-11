"""Casas del Altiplano para el mapa isométrico, dibujadas píxel a píxel.

Paredes encaladas con luz a la izquierda y sombra a la derecha, teja árabe pieza a
pieza con su alero, ventanas hundidas con reja, contraventanas y macetas, puertas de
madera con dintel, zócalo, chimeneas encaladas y, a veces, una parra o un balcón.
Sin contorno negro: cada pieza se separa por la luz y la sombra.
"""
import math

import numpy as np
from PIL import Image


def rgb(h):
    if isinstance(h, tuple):
        return h
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def hsh(*v):
    x = 2166136261
    for k in v:
        x = ((x ^ (int(k) & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    x ^= x >> 13; x = (x * 1274126177) & 0xFFFFFFFF; x ^= x >> 16
    return (x & 0xFFFF) / 65536.0


def mul(c, k, add=0):
    return tuple(max(0, min(255, int(v * k + add))) for v in c)


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


ZOCALOS = ["#9AA2AA", "#B89C7C", "#7E9CB8", "#A8786A", "#9AA2AA", "#C4B49A"]


class Pix:
    def __init__(self, w, h):
        self.a = np.zeros((h, w, 4), np.uint8)
        self.w, self.h = w, h

    def put(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.a[y, x, :3] = c
            self.a[y, x, 3] = 255

    def get(self, x, y):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h and self.a[y, x, 3]:
            return tuple(int(v) for v in self.a[y, x, :3])
        return None


def iso_house(w, d, H, R, roof, wall_l, wall_r, seed=0, chimney=True, door=True, win=True,
              campanas=False, parra=None, balcon=None, scale=1.6, espejo=False):
    """Casa isométrica (w: largo hacia la derecha, d: fondo hacia la izquierda, H: alto de pared, R: alto del tejado)."""
    w, d, H, R = int(round(w * scale)), int(round(d * scale)), int(round(H * scale)), max(1, int(round(R * scale)))
    rd, rm, rl = [rgb(c) for c in roof]
    wl, wr = rgb(wall_l), rgb(wall_r)
    if espejo:
        # se dibuja con la luz por la derecha y al final se voltea: queda mirando al otro lado
        # con la luz otra vez por la izquierda
        wl, wr = wr, wl
    shut = rgb(door) if isinstance(door, str) else rgb("#6A4028")
    if parra is None:
        parra = hsh(seed, 31) < 0.22 and H >= 8
    if balcon is None:
        balcon = H >= 12 and hsh(seed, 32) < 0.6
    OV = 2                                   # vuelo del alero
    W = 2 * w + 2 * d + 2 * OV + 4
    Ht = w + d + H + R + 10
    p = Pix(W, Ht)
    bx, by = 2 * d + OV + 2, Ht - 2          # esquina de delante, abajo

    # ---------------- paredes ----------------
    zc = rgb(ZOCALOS[seed % len(ZOCALOS)])
    zh = 2 if H < 10 else 3
    for x in range(W):
        # pared derecha
        if bx <= x <= bx + 2 * w:
            t = (x - bx) / (2 * w)
            yb = by - t * w
            for k in range(H + 1):
                y = int(math.floor(yb - k + 0.5))
                c = wr
                if k <= zh:
                    c = (zc if k < zh else mul(zc, 0.85)) if espejo else (mul(zc, 0.82) if k < zh else mul(zc, 0.7))
                elif k >= H - 1:
                    c = mul(wr, 0.86 if espejo else 0.78)   # sombra del alero
                else:
                    c = mul(wr, 0.97 + 0.03 * k / H)
                    if hsh(x, y, seed, 3) < 0.05:
                        c = mul(c, 0.95)
                p.put(x, y, c)
        # pared izquierda (la de la luz)
        if bx - 2 * d <= x <= bx:
            s = (bx - x) / (2 * d)
            yb = by - s * d
            for k in range(H + 1):
                y = int(math.floor(yb - k + 0.5))
                if k <= zh:
                    c = (mul(zc, 0.82) if k < zh else mul(zc, 0.7)) if espejo else (zc if k < zh else mul(zc, 0.85))
                elif k >= H - 1:
                    c = mul(wl, 0.78 if espejo else 0.86)
                else:
                    c = mul(wl, 0.95 + 0.05 * k / H)
                    if hsh(x, y, seed, 4) < 0.05:
                        c = mul(c, 0.96)
                p.put(x, y, c)
    # arista de la esquina, un poco más clara
    for k in range(zh + 1, H - 1):
        p.put(bx, by - k, mul(wr if espejo else wl, 1.0, 6))

    flat = R <= 2
    if flat:
        # terrao de launa: azotea plana gris con un pretil encalado
        for x in range(bx - 2 * d, bx + 2 * w + 1):
            for y in range(Ht):
                # dentro del rombo de arriba (vértices B, L, K, R a la altura H)
                u = (x - bx) / 2.0
                yB = by - H
                # coordenadas a lo largo de w (a) y de d (b)
                a_ = ((x - bx) / 2 - (y - yB)) / 2 * 2 / 2
                aa = ((x - bx) / 2.0 - (y - yB)) / 1.0
                bb = (-(x - bx) / 2.0 - (y - yB)) / 1.0
                aw, ad = aa / 2.0, bb / 2.0
                if 0 <= aw <= w and 0 <= ad <= d:
                    c = rm if hsh(x // 2, y, seed, 6) > 0.15 else rd
                    if aw < 1 or ad < 1:
                        c = mul(wl, 1.0, 8)          # pretil
                    elif aw < 2 or ad < 2:
                        c = mul(rm, 0.8)
                    p.put(x, y, c)
        apex = (bx - d, by - H - d / 2)
    # ---------------- hastial (triángulo de la pared izquierda) ----------------
    if not flat:
        gL = (bx - 2 * d, by - d - H); gB = (bx, by - H)
        apex = ((gL[0] + gB[0]) / 2, (gL[1] + gB[1]) / 2 - R)
        for y in range(Ht):
            for x in range(int(gL[0]), int(gB[0]) + 1):
                s = (bx - x) / (2 * d)
                ybase = by - s * d - H
                # dentro del triángulo
                half = d                      # semiancho en x del hastial
                cx = apex[0]
                hy = apex[1] + abs(x - cx) * R / max(1, half)
                if hy <= y < ybase:
                    p.put(x, y, mul(wl, 0.93))
        # respiradero del hastial
        p.put(apex[0], apex[1] + R * 0.55, mul(wl, 0.55))

        # ---------------- tejado ----------------
        ridge0 = (apex[0], apex[1])
        # faldón de atrás: se ve detrás de la cumbrera, hacia la izquierda
        nq = max(2, int(d * 1.6))
        for it in range(-OV, 2 * w + OV + 1):
            for iq in range(nq + 1):
                q = iq / nq
                ex, ey = bx - 2 * d - OV + it, by - d - H - it / 2 + 1
                rx, ry = ridge0[0] + it, ridge0[1] - it / 2
                x = ex + (rx - ex) * q; y = ey + (ry - ey) * q
                c = mul(rd, 0.9) if int(it + q * d) % 3 == 0 else mul(rm, 0.8)
                p.put(x, y, c); p.put(x, y + 0.5, c)
        tile_w, tile_h = 3, 3
        # recorremos el faldón en coordenadas (t a lo largo de la cumbrera, q hacia la cumbrera)
        steps_q = max(2, int(d * 1.6 + R))
        for it in range(-OV, 2 * w + OV + 1):
            for iq in range(steps_q + 1):
                q = iq / steps_q
                # punto del alero (con vuelo) y punto de la cumbrera para esta t
                ex, ey = bx + it, by - H - it / 2 + OV * 0.5 + 1
                rx, ry = ridge0[0] + it, ridge0[1] - it / 2
                x = ex + (rx - ex) * q
                y = ey + (ry - ey) * q
                cpos = (it + q * d) / tile_w                # canal
                row = q * steps_q / tile_h                  # hilada
                ci = int(math.floor(cpos)); fc = cpos - ci
                fr = row - math.floor(row)
                if fc < 0.34:
                    c = rd                                  # canal (hondo)
                elif fc < 0.67:
                    c = rm
                else:
                    c = rl                                  # lomo de la teja, con luz
                if fr < 0.22 and iq > 0:
                    c = mul(c, 0.72)                        # sombra de la teja de encima
                if hsh(ci, int(row), seed, 5) < 0.06:
                    c = mul(c, 0.86)                        # alguna teja más oscura
                if iq == 0:
                    c = mul(rd, 0.85) if fc < 0.34 else mul(rm, 1.08)   # bocatejas del alero
                p.put(x, y, c)
                p.put(x, y + 0.5, c)
        # cumbrera: caballetes
        for it in range(-OV, 2 * w + OV + 1):
            x, y = ridge0[0] + it, ridge0[1] - it / 2
            p.put(x, y, rl if it % 3 else rm)
            p.put(x, y - 1, mul(rd, 0.9) if it % 3 == 0 else rm)
        # borde del hastial (tejas del lado)
        gl0 = (gL[0] - OV, gL[1] + 1)
        for i in range(0, 200):
            t = i / 200
            x = gl0[0] + (apex[0] - gl0[0]) * t
            y = gl0[1] + (apex[1] - gl0[1]) * t
            p.put(x, y, rd)
            p.put(x, y - 1, rm)


    # ---------------- ventanas, puerta y detalles ----------------
    def on_right(t, k):
        return bx + 2 * w * t, by - t * w - k

    def on_left(s, k):
        return bx - 2 * d * s, by - s * d - k

    def ventana(side, t, k, big=False):
        ww, hh = (4, 5) if big else (3, 4)
        f = on_right if side == "r" else on_left
        x0, y0 = f(t, k)
        sl = -0.5 if side == "r" else 0.5          # pendiente de la pared
        wallc = wr if side == "r" else wl
        for i in range(ww):
            for j in range(hh):
                x, y = x0 + i, y0 - j + i * sl
                c = rgb("#2C2430") if j < hh - 1 else rgb("#4A3C44")
                if i == ww // 2 and 0 < j < hh - 1:
                    c = rgb("#6E6A70")                   # reja
                if j == hh - 1 and i == 0:
                    c = rgb("#8AA4C0")                   # reflejo
                p.put(x, y, c)
        # dintel y alféizar
        for i in range(-1, ww + 1):
            p.put(x0 + i, y0 + 1 + i * sl, mul(wallc, 1.0, 14))
            p.put(x0 + i, y0 - hh + i * sl, mul(wallc, 0.86))
        # contraventanas abiertas
        for j in range(hh):
            p.put(x0 - 1, y0 - j - sl, shut)
            p.put(x0 + ww, y0 - j + ww * sl, mul(shut, 0.8))
        # macetas con geranios
        if hsh(x0, y0, seed, 7) < 0.5:
            for i in range(ww):
                p.put(x0 + i, y0 + i * sl, rgb("#B4553A"))
                if hsh(i, x0, seed) < 0.7:
                    p.put(x0 + i, y0 - 1 + i * sl, rgb("#E04838") if i % 2 else rgb("#4E9A30"))

    if win:
        nr = max(1, int(w / 5))
        for i in range(nr):
            t = (i + 0.6) / (nr + 0.3)
            if door and abs(t - 0.62) < 0.14:
                continue
            ventana("r", t, H * 0.42 if H < 12 else H * 0.3)
            if H >= 12:
                ventana("r", t, H * 0.68)
        if d >= 5:
            ventana("l", 0.5, H * 0.42 if H < 12 else H * 0.55)
    if door:
        t = 0.62 if w > 8 else 0.55
        x0, y0 = on_right(t, 0)
        dw, dh = 4, min(H - 2, 7)
        for i in range(dw):
            for j in range(1, dh + 1):
                c = shut if (i % 2 == 0) else mul(shut, 0.85)
                if j == dh:
                    c = mul(shut, 0.7)
                p.put(x0 + i, y0 - j - i / 2, c)
        for i in range(-1, dw + 1):
            p.put(x0 + i, y0 - dh - 1 - i / 2, rgb("#C8B89C"))           # dintel de piedra
            p.put(x0 + i, y0 + 1 - i / 2, rgb("#D8D0C0"))                # escalón
        p.put(x0 + dw - 1, y0 - dh // 2 - (dw - 1) / 2, rgb("#E8C048"))  # pomo
        if parra:
            # parra sobre la puerta: hojas con sombra y algún racimo
            for i in range(-3, dw + 4):
                for j in range(0, 4):
                    if hsh(i, j, seed, 9) < 0.75 - j * 0.15:
                        c = rgb("#5A9A34") if j == 0 or hsh(i, j, seed) < 0.4 else rgb("#3E7A2A")
                        p.put(x0 + i, y0 - dh - 2 - j - i / 2, c)
            p.put(x0 + 1, y0 - dh - 1, rgb("#6A2A5A"))
        elif hsh(seed, 33) < 0.5:
            # maceta grande junto a la puerta
            mx, my = x0 - 3, y0 + 1.5
            p.put(mx, my, rgb("#B4553A")); p.put(mx + 1, my - 0.5, rgb("#9C4630"))
            p.put(mx, my - 1, rgb("#4E9A30")); p.put(mx + 1, my - 1.5, rgb("#6CB43C")); p.put(mx, my - 2, rgb("#E888B0"))
    if balcon and H >= 12:
        t = 0.62 if w > 8 else 0.55
        x0, y0 = on_right(t, H * 0.68 - 1)
        for i in range(-1, 6):
            p.put(x0 + i, y0 - i / 2, rgb("#3A3438"))
            if i % 2 == 0:
                p.put(x0 + i, y0 - 1 - i / 2, rgb("#3A3438")); p.put(x0 + i, y0 - 2 - i / 2, rgb("#3A3438"))
            p.put(x0 + i, y0 - 3 - i / 2, rgb("#4A4448"))
    if chimney:
        # chimenea encalada sobre el faldón, con su sombrerete de teja
        r0 = (bx - d, by - H - d / 2) if flat else ridge0
        cx, cy = r0[0] + 2 * w * 0.7, r0[1] - w * 0.7 + (0 if flat else 2)
        for i in range(4):
            for j in range(6):
                c = rgb("#F6F0E4") if (i < 2) != espejo else rgb("#D6CDBE")
                p.put(cx + i, cy - j - i / 2, c)
        for i in range(-1, 5):
            p.put(cx + i, cy - 6 - i / 2, rd); p.put(cx + i, cy - 7 - i / 2, rm)
        p.put(cx + 1, cy - 5, rgb("#3A2A30"))
    if campanas:
        for side, f in (("r", on_right), ("l", on_left)):
            x0, y0 = f(0.5, H - 6)
            sl = -0.5 if side == "r" else 0.5
            for i in range(-1, 2):
                for j in range(4):
                    p.put(x0 + i, y0 - j + i * sl, rgb("#2C2430"))
            p.put(x0, y0 - 1, rgb("#C8A040"))

    a = p.a
    # recorta lo que sobra por arriba
    ys = np.nonzero(a[..., 3].any(1))[0]
    top = int(ys.min()) if len(ys) else 0
    im = Image.fromarray(a[top:])
    if espejo:
        # voltea y deja el pie (la esquina de delante) en el centro, como en las demás
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return im
