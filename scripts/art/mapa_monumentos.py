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
    def _caja(self, x, y, w, d, H, stone, top=None, almenas=False, sillares=True, ventanas=0, seed=0,
              matacanes=False, saeteras=0, ventanas_l=0, grandes=False):
        """Caja isométrica con su pie delantero en (x, y). w hacia la derecha, d hacia la izquierda."""
        x, y, w, d, H = int(round(x)), int(round(y)), max(1, int(round(w))), max(1, int(round(d))), max(1, int(round(H)))
        cl, cr = stone, shade(stone, 0.76)
        B = (x, y); L = (x - 2 * d, y - d); R = (x + 2 * w, y - w); K = (x + 2 * w - 2 * d, y - w - d)
        up = lambda p, k=H: (p[0], p[1] - k)
        self.poly([B, L, up(L), up(B)], cl)
        self.poly([B, R, up(R), up(B)], cr)
        self.poly([up(B), up(L), up(K), up(R)], top or shade(stone, 1.1))
        if sillares:   # sillares a soga, con juntas desplazadas en cada hilada
            for k in range(2, H, 3):
                off = (k // 3) % 2 * 3
                for t in range(0, 2 * d):
                    self.dot(x - t, y - t // 2 - k, shade(cl, 0.9))
                    if (t + off) % 6 == 0:
                        self.dot(x - t, y - t // 2 - k + 1, shade(cl, 0.9))
                        self.dot(x - t, y - t // 2 - k + 2, shade(cl, 0.94))
                for t in range(0, 2 * w):
                    self.dot(x + t, y - t // 2 - k, shade(cr, 0.88))
                    if (t + off) % 6 == 0:
                        self.dot(x + t, y - t // 2 - k + 1, shade(cr, 0.9))
                        self.dot(x + t, y - t // 2 - k + 2, shade(cr, 0.93))
            for t in range(0, 2 * d):     # alguna piedra más clara u oscura
                for k in range(0, H):
                    r = hsh(x - t, k, seed)
                    if r < 0.03:
                        self.dot(x - t, y - t // 2 - k, shade(cl, 1.07))
                    elif r > 0.975:
                        self.dot(x - t, y - t // 2 - k, shade(cl, 0.85))
            for t in range(0, 2 * w):
                for k in range(0, H):
                    r = hsh(x + t, k, seed + 1)
                    if r < 0.03:
                        self.dot(x + t, y - t // 2 - k, shade(cr, 1.08))
                    elif r > 0.975:
                        self.dot(x + t, y - t // 2 - k, shade(cr, 0.85))
        # luz en la arista y sombra al pie
        for k in range(H):
            self.dot(x, y - k, shade(cl, 1.08))
        for t in range(0, 2 * w):
            self.dot(x + t, y - t // 2, shade(cr, 0.8))
        for t in range(0, 2 * d):
            self.dot(x - t, y - t // 2, shade(cl, 0.82))

        def win(px, py, side, big):
            ww, hh = (3, 6) if big else (2, 4)
            sl = -0.5 if side == "r" else 0.5
            for i in range(ww):
                for j in range(hh):
                    c = (44, 34, 40) if j < hh - 1 else (70, 58, 62)
                    if big and j == hh - 1 - (hh // 2) and i == 1:
                        c = (120, 110, 100)
                    self.dot(px + i, py - j + i * sl, c)
            wall = cr if side == "r" else cl
            for i in range(-1, ww + 1):
                self.dot(px + i, py + 1 + i * sl, shade(wall, 1.18))          # alféizar
                self.dot(px + i, py - hh + i * sl, shade(wall, 1.15))         # dintel
            if big:
                self.dot(px + ww // 2, py - hh - 1 + ww // 2 * sl, shade(wall, 1.15))   # frontón
        for i in range(ventanas):
            t = (i + 1) / (ventanas + 1)
            win(x + 2 * w * t, y - w * t - H * 0.4, "r", grandes)
        for i in range(ventanas_l):
            t = (i + 1) / (ventanas_l + 1)
            win(x - 2 * d * t - 2, y - d * t - H * 0.4, "l", grandes)
        for i in range(saeteras):
            t = (i + 1) / (saeteras + 1)
            px, py = x + 2 * w * t, y - w * t - H * 0.55
            for j in range(4):
                self.dot(px, py - j, (50, 40, 40))
        if matacanes:
            # cornisa volada con ménsulas bajo el parapeto
            for t in range(0, 2 * d + 1):
                self.dot(x - t, y - t // 2 - H + 2, shade(cl, 1.15))
                self.dot(x - t, y - t // 2 - H + 3, shade(cl, 0.7) if t % 3 else shade(cl, 1.0))
            for t in range(0, 2 * w + 1):
                self.dot(x + t, y - t // 2 - H + 2, shade(cr, 1.15))
                self.dot(x + t, y - t // 2 - H + 3, shade(cr, 0.65) if t % 3 else shade(cr, 0.95))
        if almenas:
            for t in range(0, 2 * d + 1, 4):
                px, py = x - t, y - t // 2 - H
                self.rect(px - 2, py - 3, px, py, cl)
                self.dot(px - 2, py - 3, shade(cl, 1.12)); self.dot(px - 1, py - 3, shade(cl, 1.12))
            for t in range(0, 2 * w + 1, 4):
                px, py = x + t, y - t // 2 - H
                self.rect(px, py - 3, px + 2, py, cr)
                self.dot(px, py - 3, shade(cr, 1.2)); self.dot(px + 1, py - 3, shade(cr, 1.2))
            # adarve: el suelo de arriba algo más oscuro junto al parapeto
        return up(B)

    def _tejado(self, x, y, w, d, R, teja, H=0, pared=None):
        """Tejado a dos aguas de teja árabe, pieza a pieza (cumbrera paralela a w)."""
        x, y, w, d, R, H = [int(round(v)) for v in (x, y, w, d, R, H)]
        rd, rm, rl = [rgb(c) for c in teja]
        ex0, ey0 = x, y - H + 1
        rx0, ry0 = x - d, y - H - d / 2 - R
        nq = max(2, int(d * 1.6 + R))
        for it in range(-1, 2 * w + 2):
            for iq in range(nq + 1):
                q = iq / nq
                px = ex0 + it + (rx0 - ex0) * q
                py = ey0 - it / 2 + (ry0 - ey0) * q
                cpos = (it + q * d) / 3; fc = cpos - math.floor(cpos)
                row = q * nq / 3; fr = row - math.floor(row)
                c = rd if fc < 0.34 else rm if fc < 0.67 else rl
                if fr < 0.22 and iq > 0:
                    c = shade(c, 0.74)
                self.dot(px, py, c); self.dot(px, py + 0.5, c)
        for it in range(-1, 2 * w + 2):
            self.dot(rx0 + it, ry0 - it / 2, rl if it % 3 else rm)
            self.dot(rx0 + it, ry0 - it / 2 - 1, shade(rd, 0.9))
        # hastial: el triángulo de pared bajo el tejado en la cara izquierda, con el alero de teja encima
        if pared is not None:
            gx, gy = x - 2 * d, y - d - H
            self.poly([(x, y - H), (gx, gy), (rx0, ry0)], pared)
            for i in range(0, 61):
                t = i / 60
                self.dot(gx + (rx0 - gx) * t, gy + (ry0 - gy) * t - 1, rd)
                self.dot(gx + (rx0 - gx) * t, gy + (ry0 - gy) * t - 2, rm)

    def _cupula(self, x, y, r, color, linterna=True, tejas=False):
        x, y, r = int(round(x)), int(round(y)), max(2, int(round(r)))
        c = rgb(color) if isinstance(color, str) else color
        # tambor
        for xx in range(-r, r + 1):
            for yy in range(0, max(2, r // 2)):
                k = 1.1 if xx < -r * 0.3 else 0.78 if xx > r * 0.4 else 0.95
                self.dot(x + xx, y + yy, shade((226, 200, 150), k))
        for xx in range(-r + 1, r, 3):
            self.dot(x + xx, y + 1, (60, 46, 44))
        for yy in range(-r, 1):
            half = int(math.sqrt(max(0, r * r - yy * yy)) * 1.05)
            for xx in range(-half, half + 1):
                t = (-xx * 0.6 - yy * 0.8) / r
                k = 1.18 if t > 0.55 else 1.0 if t > 0.0 else 0.84 if t > -0.5 else 0.72
                cc = shade(c, k)
                if tejas and (yy % 3 == 0):
                    cc = shade(cc, 0.85)
                self.dot(x + xx, y + yy, cc)
        for a in (-0.6, -0.2, 0.2, 0.6):            # nervios
            for yy in range(-r, 1):
                half = math.sqrt(max(0, r * r - yy * yy)) * 1.05
                self.dot(x + a * half, y + yy, shade(c, 0.7))
        if linterna:
            self.rect(x - 1, y - r - 4, x + 1, y - r, (244, 236, 216))
            self.dot(x + 1, y - r - 2, (200, 190, 170))
            self.dot(x, y - r - 5, (120, 100, 70)); self.dot(x, y - r - 6, (200, 170, 60))

    def _torre_redonda(self, x, y, r, H, stone, remate="almenas"):
        x, y, r, H = [int(round(v)) for v in (x, y, r, H)]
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
        x, y, w, H = [int(round(v)) for v in (x, y, w, H)]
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

    def _roca(self, x, y, w, h, seed=0, bloque=False):
        """Peñasco de caliza con estratos, luz a la izquierda y matas."""
        self.rocoso = True
        x, y, w, h = int(round(x)), int(round(y)), max(2, int(round(w))), max(2, int(round(h)))
        for yy in range(h):
            f = yy / max(1, h - 1)
            half = int(w * ((0.8 + 0.2 * f) if bloque else (0.5 + 0.5 * f)))
            jag = int((hsh(yy // 3, seed) - 0.5) * 3)
            for xx in range(-half + jag, half + 1 + jag):
                if yy < 2 and hsh(xx, seed) > 0.6:
                    continue
                side = (xx - jag) / max(1, half)
                k = 1.14 if side < -0.25 else 0.78 if side > 0.4 else 0.95
                base = (176, 168, 156) if (yy + int(hsh(xx // 5, seed) * 3)) // 4 % 2 else (160, 152, 142)
                if hsh(xx, yy, seed + 3) < 0.06:
                    base = (120, 112, 106)
                self.dot(x + xx, y - h + 1 + yy, shade(base, k))
        for k in range(max(4, w // 3)):   # matas en la roca
            mx, my = x + int((hsh(k, seed) - 0.5) * w * 1.4), y - int(hsh(k, seed, 2) * h * 0.9)
            self.dot(mx, my, (70, 120, 50)); self.dot(mx + 1, my, (92, 146, 60)); self.dot(mx, my - 1, (92, 146, 60))

    # ---------------------------------------------------------------- detalles de fachada
    def cara(self, x, y, lado, t, k, c):
        """Punto de una cara de caja (pie en x, y): lado 'l' (izquierda) o 'r' (derecha), t a lo largo, k de alto."""
        if lado == "l":
            self.dot(x - t, y - t // 2 - k, c)
        else:
            self.dot(x + t, y - t // 2 - k, c)

    def portada(self, x, y, d, H, stone, lado="l", oculo=True):
        """Portada de iglesia en medio de una cara: arco, jambas, frontón y óculo."""
        x, y, d, H = [int(round(v * K)) for v in (x, y, d, H)]
        mid = d                     # centro de la cara (la cara mide 2·d a lo largo)
        aw = max(3, int(K * 1.6)); ah = int(H * 0.42)
        light, dark = shade(stone, 1.18), (46, 32, 30)
        # marco claro con pilastras y frontón
        for t in range(mid - aw - 3, mid + aw + 4):
            for k in range(0, ah + 6):
                if abs(t - mid) > aw + 1 or k > ah + 2:
                    self.cara(x, y, lado, t, k, light)
        for t in range(mid - aw - 4, mid + aw + 5):
            self.cara(x, y, lado, t, ah + 6, shade(stone, 0.8))
        for t in range(mid - aw, mid + aw + 1):     # frontón
            self.cara(x, y, lado, t, ah + 7 + (aw - abs(t - mid)) // 2, light)
        # hueco con arco de medio punto y puerta de madera
        for t in range(mid - aw, mid + aw + 1):
            top = ah - int(aw - (aw * aw - (t - mid) ** 2) ** 0.5)
            for k in range(0, top + 1):
                self.cara(x, y, lado, t, k, dark if k > ah - aw else (104, 62, 36) if (t - mid) % 3 else (84, 48, 28))
        for t in range(mid - aw - 4, mid + aw + 5):  # escalón
            self.cara(x, y, lado, t, 0, shade(stone, 0.7))
        if oculo:
            r = max(2, int(K * 1.1)); ky = ah + 14 + r
            for t in range(mid - r - 1, mid + r + 2):
                for k in range(ky - r - 1, ky + r + 2):
                    dd = ((t - mid) ** 2 + (k - ky) ** 2) ** 0.5
                    if dd <= r - 0.5:
                        self.cara(x, y, lado, t, k, dark)
                    elif dd <= r + 1:
                        self.cara(x, y, lado, t, k, light)

    def contrafuertes(self, x, y, w, H, stone, n=4):
        """Contrafuertes en la cara derecha de una nave (pie en x, y, largo w)."""
        for i in range(1, n + 1):
            t = w * i / (n + 1)
            self.caja(x + 2 * t + 1, y - t + 0.5, 0.8, 0.5, H * 0.8, shade(stone, 0.98), sillares=False)

    def zocalo(self, x, y, w, d, stone):
        """Escalinata o plataforma baja que asienta el edificio en el suelo."""
        self.caja(x + 1, y + 1, w + 1, d + 1, 1.2, shade(stone, 0.82), sillares=False)

    # ---------------------------------------------------------------- piezas a escala K
    def caja(self, x, y, w, d, H, stone, **kw):
        return self._caja(x * K, y * K, w * K, d * K, H * K, stone, **kw)

    def tejado(self, x, y, w, d, R, teja, H=0, pared=None):
        return self._tejado(x * K, y * K, w * K, d * K, R * K, teja, H=H * K, pared=pared)

    def cupula(self, x, y, r, color, linterna=True, tejas=False):
        return self._cupula(x * K, y * K, r * K, color, linterna, tejas)

    def torre_redonda(self, x, y, r, H, stone, remate="almenas"):
        return self._torre_redonda(x * K, y * K, r * K, H * K, stone, remate)

    def campanario(self, x, y, w, H, stone, remate="chapitel", teja=None):
        return self._campanario(x * K, y * K, w * K, H * K, stone, remate, teja)

    def roca(self, x, y, w, h, seed=0, bloque=False):
        return self._roca(x * K, y * K, w * K, h * K, seed, bloque)

    def contorno(self):
        a = np.asarray(self.im).copy()
        sol = a[..., 3] > 0
        p = np.pad(sol, 1)
        ring = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        ring &= ~sol
        # sobre un peñasco: la roca sube hasta el pie de cada muro, para que nada quede volando
        if getattr(self, "rocoso", False):
            ys_, xs_ = np.nonzero(a[..., 3])
            x0_, x1_ = xs_.min(), xs_.max()
            for X in range(x0_, x1_ + 1):
                col = np.nonzero(a[:self.oy + 1, X, 3])[0]
                if not len(col):
                    continue
                side = (X - self.ox) / max(1, (x1_ - x0_) / 2)
                k = 1.14 if side < -0.3 else 0.78 if side > 0.35 else 0.95
                for Y in range(col.min() + 1, self.oy + 1):
                    if a[Y, X, 3] == 0:
                        base = (176, 168, 156) if (Y + int(hsh(X // 5, 3) * 3)) // 4 % 2 else (160, 152, 142)
                        if hsh(X, Y, 9) < 0.06:
                            base = (120, 112, 106)
                        if hsh(X, Y, 11) < 0.02:
                            base = (80, 128, 56)
                        a[Y, X, :3] = shade(base, k); a[Y, X, 3] = 255
                # hueco entre el muro y la roca (si la roca está por debajo con aire en medio)
        # sin borde negro (como las casas)
        # recorta dejando el pie en el centro de abajo
        ys, xs = np.nonzero(a[..., 3])
        half = int(max(self.ox - xs.min(), xs.max() - self.ox)) + 1
        top = int(ys.min())
        return Image.fromarray(a[top:self.oy + 2, self.ox - half:self.ox + half + 1])


K = 2.5   # escala de los monumentos (el mapa es más grande): se dibujan con más píxeles, no se amplían

PIEDRA = rgb("#E2C48E")       # piedra arenisca clara
OCRE = rgb("#D6A86C")
ROJIZA = rgb("#C98A62")       # arenisca rojiza (catedral de Guadix)
GRIS = rgb("#C8C2B6")
CAL = rgb("#FBF6EC")
TEJA = ("#7A321E", "#B4553A", "#DA8458")


def castillo_velez_blanco():
    """Castillo de los Fajardo (Vélez Blanco): sobre un espolón de roca, el palacio renacentista
    alargado y la enorme torre del Homenaje, unidos; delante, el recinto bajo de la Alcazaba."""
    c = Lienzo(360, 360)
    c.roca(0, 0, 34, 16, seed=1, bloque=True)
    # recinto bajo de delante (la Alcazaba), con un cubo
    c.caja(-30, -12, 14, 2, 6, PIEDRA, almenas=True, saeteras=2, seed=31)
    # palacio: dos plantas, ventanas grandes, cornisa con matacanes
    c.caja(-14, -14, 16, 9, 16, PIEDRA, almenas=True, matacanes=True, ventanas=4, ventanas_l=2, grandes=True, seed=1)
    # torre del Homenaje: muy alta y maciza, al este
    c.caja(14, -26, 7, 7, 34, PIEDRA, almenas=True, matacanes=True, ventanas=1, ventanas_l=1, saeteras=1, seed=2)
    # torreón de la esquina oeste
    c.caja(-22, -18, 4, 4, 22, PIEDRA, almenas=True, matacanes=True, saeteras=1, seed=3)
    return c.contorno()


def castillo_calahorra():
    """Castillo de La Calahorra: un cubo cerrado y liso con cuatro torres redondas rematadas en cúpula."""
    c = Lienzo(360, 360)
    c.roca(0, 0, 26, 10, seed=2)
    c.torre_redonda(-2, -26, 5, 22, OCRE, "cupula")       # la de atrás
    c.torre_redonda(-22, -15, 5, 22, OCRE, "cupula")
    c.torre_redonda(20, -15, 5, 22, OCRE, "cupula")
    c.caja(0, -8, 10, 10, 18, OCRE, almenas=False, saeteras=2, seed=4)
    c.torre_redonda(0, -6, 5, 22, OCRE, "cupula")         # la de delante
    return c.contorno()


def catedral_guadix():
    """Catedral de Guadix: arenisca rojiza, nave alta, crucero con cúpula y torre barroca de tres cuerpos."""
    c = Lienzo(360, 360)
    c.caja(-2, 0, 16, 7, 16, ROJIZA, ventanas=3, ventanas_l=1, grandes=True, seed=5)
    c.contrafuertes(-2, 0, 16, 16, ROJIZA, n=5)
    c.tejado(-2, 0, 16, 7, 5, TEJA, H=16, pared=ROJIZA)
    c.portada(-2, 0, 7, 16, ROJIZA, lado="l")
    c.caja(8, -4, 4, 9, 14, ROJIZA, seed=6)                     # brazo del crucero
    c.cupula(12, -31, 7, shade(ROJIZA, 1.05))
    # torre: cuerpo bajo macizo, cuerpo de campanas y remate octogonal con cupulín
    c.caja(-16, -4, 5, 5, 30, ROJIZA, ventanas=1, seed=7)
    c.campanario(-16, -34, 4, 12, shade(ROJIZA, 1.05), remate="cupulin")
    # portada barroca en la pared de los pies
    c.rect(-10 * K, -18 * K, -7 * K, -3 * K, shade(ROJIZA, 1.18))
    c.rect(-9 * K, -9 * K, -8 * K, -3 * K, (60, 40, 36))
    return c.contorno()


def colegiata(stone=PIEDRA, torres=1, cupula=False, alto=26, ancho=12, remate="chapitel", fondo=5):
    """Iglesia mayor: nave con contrafuertes, portada con óculo en la fachada y torre a los pies."""
    c = Lienzo(360, 360)
    if torres == 2:
        # dos torres en la fachada, como la Encarnación de Vélez Rubio (detrás y delante de la fachada)
        c.campanario(-2 * fondo - 1, -fondo + 1.5, 3, alto, stone, remate=remate, teja=TEJA)
    else:
        # la torre en la esquina de atrás de la fachada, sin tapar la portada
        c.campanario(-2 * fondo + 1, -fondo - 1.5, 4, alto, stone, remate=remate, teja=TEJA)
    c.zocalo(0, 0, ancho, fondo, stone)
    c.caja(0, 0, ancho, fondo, 13, stone, ventanas=3, ventanas_l=0, grandes=True, seed=8)
    c.contrafuertes(0, 0, ancho, 13, stone, n=4)
    c.tejado(0, 0, ancho, fondo, 4, TEJA, H=13, pared=stone)
    c.portada(0, 0, fondo, 13, stone, lado="l")
    if cupula:
        c.cupula(ancho, -22, 5, shade(stone, 1.0))
    if torres == 2:
        c.campanario(2, 1, 3, alto, stone, remate=remate, teja=TEJA)
    return c.contorno()


def caravaca():
    """Caravaca: en lo alto del cerro, el recinto amurallado con torreones y, dentro, la basílica
    de la Vera Cruz con su fachada de mármol rojo, dos torres y cúpula."""
    c = Lienzo(360, 360)
    c.roca(0, 0, 46, 15, seed=4, bloque=True)
    c.caja(-32, -14, 28, 2, 10, OCRE, almenas=True, saeteras=3, seed=9)     # muralla de atrás
    c.caja(-32, -14, 2, 12, 10, OCRE, almenas=True, seed=10)
    c.caja(-34, -16, 5, 5, 16, OCRE, almenas=True, matacanes=True, seed=13)  # torreón oeste
    c.caja(-6, -16, 10, 9, 15, rgb("#D49A78"), ventanas=2, ventanas_l=1, grandes=True, seed=11)
    c.tejado(-6, -16, 10, 9, 4, TEJA, H=15, pared=rgb("#D49A78"))
    c.cupula(8, -42, 7, rgb("#C8804E"), tejas=True)
    c.campanario(-11, -16, 3, 22, rgb("#C07A56"), remate="cupulin")
    c.campanario(5, -24, 3, 22, rgb("#C07A56"), remate="cupulin")
    c.caja(24, -6, 5, 5, 16, OCRE, almenas=True, matacanes=True, seed=12)    # torreón este
    c.caja(-28, -4, 22, 2, 8, OCRE, almenas=True, seed=14)                    # muralla de delante
    return c.contorno()


def torre_castillo(alto=20, roca=True, stone=OCRE, ruina=False):
    """Torre del homenaje sobre un cerro (Moratalla, Serón, Purchena, Calasparra…)."""
    c = Lienzo(360, 360)
    if roca:
        c.roca(0, 0, 18, 12, seed=alto)
    c.caja(-12, -11, 8, 2, 8, stone, almenas=not ruina, saeteras=1, seed=14)     # lienzo de muralla
    c.caja(4, -10, 6, 6, alto, stone, almenas=not ruina, matacanes=not ruina, saeteras=2, seed=15)
    return c.contorno()


def alcazaba(torres=5, stone=OCRE, n=22):
    """Recinto con muchas torres pequeñas (Orce, Baza…)."""
    c = Lienzo(360, 360)
    for k in range(torres):            # torres de atrás hacia delante
        t = (torres - 1 - k) * (2 * n) // max(1, torres - 1)
        if k == torres // 2:
            c.caja(-n, n // 2, n, 2, 8, stone, almenas=True, saeteras=3, seed=16)
        c.caja(-n + t, n // 2 - t // 2, 3, 3, 13 + (k % 2) * 4, stone, almenas=True, seed=20 + k)
    return c.contorno()


def santuario(stone=CAL):
    """Santuario encalado en un cerro (Albox, Calasparra…)."""
    c = Lienzo(360, 360)
    c.roca(0, 0, 24, 10, seed=7, bloque=True)
    c.caja(-4, -9, 10, 6, 11, stone, sillares=False, ventanas=2, seed=17)
    c.tejado(-4, -9, 10, 6, 4, TEJA, H=11, pared=stone)
    c.campanario(-11, -10, 3, 19, stone, remate="chapitel", teja=TEJA)
    return c.contorno()


def iglesia_mudejar(stone=rgb("#C88A5E")):
    """Iglesia mudéjar con torre de ladrillo (Galera, Orce…)."""
    c = Lienzo(360, 360)
    c.caja(0, 0, 11, 5, 11, CAL, sillares=False, ventanas=2, seed=18)
    c.tejado(0, 0, 11, 5, 4, TEJA, H=11, pared=CAL)
    c.portada(0, 0, 5, 11, CAL, lado="l", oculo=False)
    c.campanario(-9, -1, 3, 22, stone, remate="chapitel", teja=TEJA)
    return c.contorno()


def pena_castril():
    """La Peña de Castril: un peñón de caliza de paredes verticales junto al pueblo, con un mirador arriba."""
    c = Lienzo(360, 360)
    c.roca(0, 0, 18, 34, seed=11, bloque=True)
    c.caja(-2, -33, 2, 2, 4, GRIS, almenas=True, seed=19)
    return c.contorno()


def canteras():
    """Canteras de mármol de Macael: escalones blancos en la ladera."""
    c = Lienzo(360, 360)
    for k in range(5):
        y = -k * 6
        c.caja(-20 + k * 4, y, 14 - k, 4, 6, rgb("#F4F2EE"), sillares=False, top=rgb("#FFFFFF"), seed=30 + k)
    return c.contorno()


def build():
    return {
        "castillo_velez": castillo_velez_blanco(),
        "castillo_calahorra": castillo_calahorra(),
        "catedral_guadix": catedral_guadix(),
        "colegiata_baza": colegiata(PIEDRA, torres=1, cupula=False, alto=32, ancho=16, remate="cupulin", fondo=7),
        "colegiata_huescar": colegiata(OCRE, torres=1, cupula=False, alto=28, ancho=15, remate="almenas", fondo=7),
        "encarnacion_velez": colegiata(rgb("#E8C898"), torres=2, cupula=True, alto=26, ancho=12, remate="cupulin", fondo=8),
        "iglesia_galera": iglesia_mudejar(),
        "alcazaba_guadix": alcazaba(4, stone=rgb("#B88A60"), n=16),
        "iglesia_puebla": colegiata(PIEDRA, torres=1, alto=24, ancho=11),
        "iglesia_cehegin": colegiata(rgb("#DDB27C"), torres=1, cupula=True, alto=24, ancho=11),
        "caravaca": caravaca(),
        "torre_moratalla": torre_castillo(24, stone=OCRE),
        "torre_seron": torre_castillo(18, stone=rgb("#CDB28A"), ruina=True),
        "torre_purchena": torre_castillo(14, stone=rgb("#CDB28A"), ruina=True),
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
    "Guadix": [("catedral_guadix", 0, 0), ("alcazaba_guadix", -0.5, 0.35)],
    "Galera": [("iglesia_galera", 0, 0)],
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
