"""Monumentos de los pueblos para el mapa isométrico (mapa_iso.py).

Cada monumento es un sprite en pixel art con el mismo estilo que las casas:
dos paredes a la vista (luz a la izquierda), contorno oscuro y sombras sencillas.
Se construyen con piezas (cajas, torres redondas, cúpulas, almenas).
"""
import math

import numpy as np
from PIL import Image, ImageDraw


def rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def hsh(*v):
    x = 2166136261
    for k in v:
        x = ((x ^ (int(k) & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    x ^= x >> 13; x = (x * 1274126177) & 0xFFFFFFFF; x ^= x >> 16
    return (x & 0xFFFF) / 65536.0


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


class Lienzo:
    """Lienzo con origen abajo en el centro: (0, 0) es el pie del monumento."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.dr = ImageDraw.Draw(self.im)
        self.ox, self.oy = w // 2, h - 1

    def P(self, x, y):
        return (self.ox + x, self.oy + y)

    def poly(self, pts, c):
        self.dr.polygon([self.P(*p) for p in pts], fill=c)

    def rect(self, x0, y0, x1, y1, c):
        self.dr.rectangle([self.P(x0, y0), self.P(x1, y1)], fill=c)

    def line(self, pts, c):
        self.dr.line([self.P(*p) for p in pts], fill=c)

    def dot(self, x, y, c):
        X, Y = self.P(x, y)
        if 0 <= X < self.w and 0 <= Y < self.h:
            self.im.putpixel((int(X), int(Y)), c + (255,))

    # ---------------------------------------------------------------- piezas
    def _caja(self, x, y, w, d, H, stone, top=None, almenas=False, sillares=True, ventanas=0, seed=0):
        """Caja isométrica con su pie delantero en (x, y). w hacia la derecha, d hacia la izquierda."""
        cl, cr = stone, shade(stone, 0.78)
        B = (x, y); L = (x - 2 * d, y - d); R = (x + 2 * w, y - w); K = (x + 2 * w - 2 * d, y - w - d)
        up = lambda p, k=H: (p[0], p[1] - k)
        self.poly([B, L, up(L), up(B)], cl)
        self.poly([B, R, up(R), up(B)], cr)
        self.poly([up(B), up(L), up(K), up(R)], top or shade(stone, 1.08))
        if sillares:   # hiladas de piedra
            for k in range(3, H, 3):
                for t in range(0, 2 * d, 1):
                    if hsh(t, k, seed) > 0.35:
                        self.dot(x - t, y - t // 2 - k, shade(cl, 0.9))
                for t in range(0, 2 * w, 1):
                    if hsh(t, k, seed + 1) > 0.35:
                        self.dot(x + t, y - t // 2 - k, shade(cr, 0.88))
        for i in range(ventanas):
            t = (i + 1) / (ventanas + 1)
            vx, vy = x + 2 * w * t, y - w * t - H * 0.55
            self.rect(vx, vy - 2, vx + 1, vy, (52, 36, 34))
        if almenas:
            for t in range(0, 2 * d + 1, 3):
                px, py = x - t, y - t // 2 - H
                self.rect(px - 1, py - 2, px, py, cl)
            for t in range(0, 2 * w + 1, 3):
                px, py = x + t, y - t // 2 - H
                self.rect(px, py - 2, px + 1, py, cr)
        return up(B)

    def _tejado(self, x, y, w, d, R, teja, H=0):
        """Tejado a dos aguas sobre una caja (cumbrera paralela a w)."""
        rd, rm, rl = [rgb(c) for c in teja]
        B = (x, y - H); L = (x - 2 * d, y - d - H); Rr = (x + 2 * w, y - w - H)
        mL = ((B[0] + L[0]) / 2, (B[1] + L[1]) / 2 - R)
        mR = (mL[0] + 2 * w, mL[1] - w)
        self.poly([B, Rr, mR, mL], rm)
        self.line([mL, mR], rl)
        for t in range(0, 2 * w, 3):
            self.line([(B[0] + t, B[1] - t / 2), (mL[0] + t, mL[1] - t / 2)], rd)

    def _cupula(self, x, y, r, color, linterna=True):
        c = rgb(color) if isinstance(color, str) else color
        for yy in range(-r, 1):
            half = int(math.sqrt(max(0, r * r - yy * yy)) * 1.1)
            for xx in range(-half, half + 1):
                k = 1.15 if xx < -half * 0.3 else 0.85 if xx > half * 0.4 else 1.0
                self.dot(x + xx, y + yy, shade(c, k))
        for xx in range(-int(r * 1.1), int(r * 1.1) + 1, 3):   # nervios
            self.dot(x + xx, y - 1, shade(c, 0.7))
        if linterna:
            self.rect(x - 1, y - r - 3, x + 1, y - r, (240, 230, 210))
            self.dot(x, y - r - 4, (90, 70, 60))

    def _torre_redonda(self, x, y, r, H, stone, remate="almenas"):
        cl = stone
        for xx in range(-r, r + 1):
            k = 1.1 if xx < -r * 0.3 else 0.75 if xx > r * 0.4 else 0.92
            for yy in range(0, H):
                self.dot(x + xx, y - yy - int((1 - (xx / (r + 0.5)) ** 2) ** 0.5 * 1.5), shade(cl, k))
        top = y - H - 1
        for xx in range(-r, r + 1):
            self.dot(x + xx, top, shade(cl, 1.15))
        if remate == "almenas":
            for xx in range(-r, r + 1, 2):
                self.dot(x + xx, top - 1, shade(cl, 1.05)); self.dot(x + xx, top - 2, shade(cl, 1.05))
        elif remate == "cupula":
            self._cupula(x, top, r, shade(cl, 1.0), linterna=False)

    def _campanario(self, x, y, w, H, stone, remate="chapitel", teja=None):
        """Torre cuadrada de iglesia con vanos de campanas."""
        top = self._caja(x, y, w, w, H, stone, sillares=True, seed=7)
        # vanos de las campanas
        vy = y - H + 4
        self.rect(x + 1, vy - 3, x + 2, vy, (52, 36, 34))
        self.rect(x - 3, vy - 3, x - 2, vy, (52, 36, 34))
        # cornisa
        self.line([(x - 2 * w, y - w - H), (x, y - H), (x + 2 * w, y - w - H)], shade(stone, 1.2))
        cx, cy = x, y - H - w
        if remate == "chapitel":
            c = rgb(teja[1]) if teja else (180, 90, 60)
            self.poly([(cx - 2 * w, cy + w), (cx, cy - 2 * w - 4), (cx + 2 * w, cy + w), (cx, cy + 2 * w)], c)
            self.poly([(cx, cy - 2 * w - 4), (cx + 2 * w, cy + w), (cx, cy + 2 * w)], shade(c, 0.8))
            self.line([(cx, cy - 2 * w - 7), (cx, cy - 2 * w - 4)], (60, 50, 50))
        elif remate == "cupulin":
            self._cupula(cx, cy + w // 2, w + 1, shade(stone, 1.05))
        elif remate == "almenas":
            for t in range(-2 * w, 2 * w + 1, 3):
                self.rect(cx + t, cy + w - abs(t) // 2 - 2, cx + t + 1, cy + w - abs(t) // 2, stone)

    def _roca(self, x, y, w, h, seed=0):
        """Peñasco de piedra gris bajo un castillo."""
        for yy in range(h):
            half = int(w * (0.55 + 0.45 * yy / max(1, h - 1)))
            for xx in range(-half, half + 1):
                if yy < 2 and hsh(xx, seed) > 0.7:
                    continue
                k = 1.12 if xx < 0 and hsh(xx // 2, yy, seed) > 0.3 else 0.8 if xx > half * 0.4 else 0.95
                c = (150, 146, 140) if hsh(xx, yy, seed + 3) > 0.12 else (110, 104, 100)
                self.dot(x + xx, y - h + 1 + yy, shade(c, k))
        for k in range(4):   # matas en la roca
            self.dot(x + int((hsh(k, seed) - 0.5) * w), y - int(hsh(k, seed, 2) * h), (70, 120, 50))

    # ---------------------------------------------------------------- piezas a escala K
    def caja(self, x, y, w, d, H, stone, **kw):
        return self._caja(x * K, y * K, w * K, d * K, H * K, stone, **kw)

    def tejado(self, x, y, w, d, R, teja, H=0):
        return self._tejado(x * K, y * K, w * K, d * K, R * K, teja, H=H * K)

    def cupula(self, x, y, r, color, linterna=True):
        return self._cupula(x * K, y * K, r * K, color, linterna)

    def torre_redonda(self, x, y, r, H, stone, remate="almenas"):
        return self._torre_redonda(x * K, y * K, r * K, H * K, stone, remate)

    def campanario(self, x, y, w, H, stone, remate="chapitel", teja=None):
        return self._campanario(x * K, y * K, w * K, H * K, stone, remate, teja)

    def roca(self, x, y, w, h, seed=0):
        return self._roca(x * K, y * K, w * K, h * K, seed)

    def contorno(self):
        a = np.asarray(self.im).copy()
        sol = a[..., 3] > 0
        p = np.pad(sol, 1)
        ring = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        ring &= ~sol
        # sin borde negro (como las casas)
        # recorta dejando el pie en el centro de abajo
        ys, xs = np.nonzero(a[..., 3])
        half = int(max(self.ox - xs.min(), xs.max() - self.ox)) + 1
        top = int(ys.min())
        return Image.fromarray(a[top:self.oy + 2, self.ox - half:self.ox + half + 1])


K = 2   # escala de los monumentos (el mapa es más grande): se dibujan con más píxeles, no se amplían

PIEDRA = rgb("#E2C48E")       # piedra arenisca clara
OCRE = rgb("#D6A86C")
ROJIZA = rgb("#C98A62")       # arenisca rojiza (catedral de Guadix)
GRIS = rgb("#C8C2B6")
CAL = rgb("#FBF6EC")
TEJA = ("#7A321E", "#B4553A", "#DA8458")


def castillo_velez_blanco():
    """Castillo de los Fajardo: torre del homenaje y palacio sobre el peñón."""
    c = Lienzo(300, 300)
    c.roca(0, 0, 26, 14, seed=1)
    c.caja(-6, -12, 12, 7, 14, PIEDRA, almenas=True, ventanas=3, seed=1)        # palacio
    c.caja(14, -20, 5, 5, 26, PIEDRA, almenas=True, ventanas=1, seed=2)          # torre del homenaje
    c.caja(-20, -14, 4, 4, 18, PIEDRA, almenas=True, seed=3)                     # torre de la izquierda
    return c.contorno()


def castillo_calahorra():
    """Castillo de La Calahorra: un cubo con cuatro torres redondas con cúpula."""
    c = Lienzo(300, 300)
    c.roca(0, 0, 22, 8, seed=2)
    c.torre_redonda(-2, -22, 4, 20, OCRE, "cupula")       # la de atrás
    c.torre_redonda(-20, -13, 4, 20, OCRE, "cupula")
    c.torre_redonda(18, -13, 4, 20, OCRE, "cupula")
    c.caja(0, -6, 9, 9, 16, OCRE, almenas=True, ventanas=2, seed=4)
    c.torre_redonda(0, -4, 4, 20, OCRE, "cupula")         # la de delante
    return c.contorno()


def catedral_guadix():
    """Catedral de Guadix: nave de piedra rojiza, cúpula y torre barroca muy alta."""
    c = Lienzo(300, 300)
    c.caja(-2, 0, 14, 6, 14, ROJIZA, ventanas=3, seed=5)
    c.tejado(-2, 0, 14, 6, 4, TEJA, H=14)
    c.caja(-14, -6, 4, 4, 10, ROJIZA, seed=6)
    c.cupula(10, -26, 7, shade(ROJIZA, 1.05))
    c.campanario(-14, -2, 4, 40, ROJIZA, remate="cupulin")
    # portada barroca
    c.rect(-10 * K, -14 * K, -8 * K, -2 * K, shade(ROJIZA, 1.2))
    return c.contorno()


def colegiata(stone=PIEDRA, torres=1, cupula=False, alto=26, ancho=12):
    c = Lienzo(300, 300)
    c.caja(0, 0, ancho, 5, 12, stone, ventanas=2, seed=8)
    c.tejado(0, 0, ancho, 5, 4, TEJA, H=12)
    if cupula:
        c.cupula(ancho, -20, 5, shade(stone, 1.0))
    c.campanario(-10, -1, 3, alto, stone, remate="chapitel", teja=TEJA)
    if torres == 2:
        c.campanario(2, 4, 3, alto, stone, remate="chapitel", teja=TEJA)
    return c.contorno()


def caravaca():
    """Caravaca: el recinto del castillo con la basílica de la Vera Cruz dentro."""
    c = Lienzo(300, 300)
    c.roca(0, 0, 32, 12, seed=4)
    # muralla del recinto
    c.caja(-28, -12, 26, 2, 9, OCRE, almenas=True, seed=9)
    c.caja(-28, -12, 2, 10, 9, OCRE, almenas=True, seed=10)
    # basílica: fachada de mármol rojizo, dos torres y cúpula
    c.caja(-6, -14, 9, 8, 14, rgb("#D49A78"), ventanas=2, seed=11)
    c.tejado(-6, -14, 9, 8, 4, TEJA, H=14)
    c.cupula(6, -38, 6, rgb("#D8A07A"))
    c.campanario(-10, -14, 3, 22, rgb("#C9845E"), remate="cupulin")
    c.campanario(4, -21, 3, 22, rgb("#C9845E"), remate="cupulin")
    # torreones de la muralla
    c.caja(22, -4, 4, 4, 14, OCRE, almenas=True, seed=12)
    c.caja(-28, -14, 4, 4, 14, OCRE, almenas=True, seed=13)
    return c.contorno()


def torre_castillo(alto=20, roca=True, stone=OCRE):
    """Torre de castillo sobre un cerro (Moratalla, Serón, Purchena, Calasparra…)."""
    c = Lienzo(300, 300)
    if roca:
        c.roca(0, 0, 16, 10, seed=alto)
    c.caja(-10, -9, 6, 2, 7, stone, almenas=True, seed=14)     # lienzo de muralla
    c.caja(2, -8, 5, 5, alto, stone, almenas=True, ventanas=1, seed=15)
    return c.contorno()


def alcazaba(torres=5, stone=OCRE, n=22):
    """Recinto con muchas torres pequeñas (Orce, Baza…)."""
    c = Lienzo(300, 300)
    for k in range(torres):            # torres de atrás hacia delante
        t = (torres - 1 - k) * (2 * n) // max(1, torres - 1)
        if k == torres // 2:
            c.caja(-n, n // 2, n, 2, 8, stone, almenas=True, seed=16)
        c.caja(-n + t, n // 2 - t // 2, 3, 3, 13 + (k % 2) * 4, stone, almenas=True, seed=20 + k)
    return c.contorno()


def santuario(stone=CAL):
    """Santuario encalado en un cerro (Albox, Calasparra…)."""
    c = Lienzo(300, 300)
    c.roca(0, 0, 18, 8, seed=7)
    c.caja(-4, -8, 9, 5, 10, stone, sillares=False, ventanas=2, seed=17)
    c.tejado(-4, -8, 9, 5, 4, TEJA, H=10)
    c.campanario(-10, -10, 3, 18, stone, remate="chapitel", teja=TEJA)
    return c.contorno()


def pena_castril():
    """La Peña de Castril: gran roca gris sobre el pueblo."""
    c = Lienzo(300, 300)
    c.roca(0, 0, 20, 40, seed=11)
    c.caja(-3, -38, 2, 2, 5, GRIS, almenas=True, seed=18)
    return c.contorno()


def canteras():
    """Canteras de mármol de Macael: escalones blancos en la ladera."""
    c = Lienzo(300, 300)
    for k in range(5):
        y = -k * 6
        c.caja(-20 + k * 4, y, 14 - k, 4, 6, rgb("#F4F2EE"), sillares=False, top=rgb("#FFFFFF"), seed=30 + k)
    return c.contorno()


def build():
    return {
        "castillo_velez": castillo_velez_blanco(),
        "castillo_calahorra": castillo_calahorra(),
        "catedral_guadix": catedral_guadix(),
        "colegiata_baza": colegiata(PIEDRA, torres=1, cupula=True, alto=30, ancho=14),
        "colegiata_huescar": colegiata(OCRE, torres=1, cupula=False, alto=28, ancho=13),
        "encarnacion_velez": colegiata(rgb("#E8C898"), torres=2, cupula=True, alto=26, ancho=12),
        "iglesia_puebla": colegiata(PIEDRA, torres=1, alto=24, ancho=11),
        "iglesia_cehegin": colegiata(rgb("#DDB27C"), torres=1, cupula=True, alto=24, ancho=11),
        "caravaca": caravaca(),
        "torre_moratalla": torre_castillo(24, stone=OCRE),
        "torre_seron": torre_castillo(18, stone=rgb("#CDB28A")),
        "torre_purchena": torre_castillo(14, stone=rgb("#CDB28A")),
        "torre_calasparra": torre_castillo(16, stone=OCRE),
        "torre_cullar": torre_castillo(14, stone=OCRE),
        "alcazaba_orce": alcazaba(5, n=14),
        "alcazaba_baza": alcazaba(4, n=16),
        "santuario_albox": santuario(),
        "santuario_calasparra": santuario(),
        "pena_castril": pena_castril(),
        "canteras_macael": canteras(),
    }


# municipio -> lista de (sprite, desplazamiento en km hacia el este, hacia el norte)
MONUMENTOS = {
    "Vélez-Blanco": [("castillo_velez", 0.1, 0.35)],
    "Vélez-Rubio": [("encarnacion_velez", 0, 0)],
    "La Calahorra": [("castillo_calahorra", 0, 0.35)],
    "Guadix": [("catedral_guadix", 0, 0), ("alcazaba_baza", -0.5, 0.3)],
    "Baza": [("colegiata_baza", 0, 0), ("alcazaba_baza", 0.45, 0.35)],
    "Huéscar": [("colegiata_huescar", 0, 0)],
    "Puebla de Don Fadrique": [("iglesia_puebla", 0, 0)],
    "Caravaca de la Cruz": [("caravaca", 0, 0.25)],
    "Cehegín": [("iglesia_cehegin", 0, 0)],
    "Moratalla": [("torre_moratalla", 0, 0.25)],
    "Calasparra": [("torre_calasparra", 0.2, 0.25), ("santuario_calasparra", -1.2, 0.6)],
    "Serón": [("torre_seron", 0, 0.25)],
    "Purchena": [("torre_purchena", 0, 0.25)],
    "Cúllar": [("torre_cullar", 0.2, 0.25)],
    "Orce": [("alcazaba_orce", 0.15, 0.45)],
    "Albox": [("santuario_albox", 0.6, 0.6)],
    "Castril": [("pena_castril", 0.1, 0.3)],
    "Macael": [("canteras_macael", 0.6, 0.6)],
}
