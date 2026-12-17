"""Lo que se mueve en el mapa, horneado (Miguel, 16-12, «integración de los animados»).

El mapa ya lleva pintado el fotograma 0 de cada cosa animada (baldosas animadas, pueblos con gente, hitos de 2 x 2,
molinos…), con su suelo, sus lados y su escalón de verdad. Aquí se prepara lo único que la app tiene que pintar encima:
para cada elemento y cada fotograma, el trozo del mapa que cambia respecto a lo horneado, ya tapado píxel a píxel por lo
que tenga delante (se vuelve a dibujar ese trozo del mapa con el fotograma cambiado, en el mismo orden que el mapa).

Los trozos van a unos pocos atlas por zona (public/art/mapa/animados/a<n>.webp) y a data/mapa/animados.json, con una
entrada por elemento:
  [atlas, sx, sy, w, h, fotogramas, columnas, ms, mapX, mapY, desfase, meses, zmin, orden]
- sx, sy, w, h: el primer fotograma en el atlas (a la mitad de tamaño: todo el arte va a ×2, así que cada píxel del atlas
  son 2 × 2 del mapa); los demás fotogramas siguen a su derecha, en filas de «columnas».
- mapX, mapY: dónde va en el mapa (píxeles del mapa); se pinta a w*2 × h*2.
- desfase: fotogramas de adelanto, para que no vayan todos a la vez.
- meses: máscara de bits de los meses en que se ve (0 = siempre); fuera de ellos se ve lo horneado.
- zmin: escala mínima de la vista (× 1000) a la que se anima.
- orden: orden de dibujo en el mapa, para cuando dos trozos se pisan.
Así, en la app, cada elemento es un solo drawImage, sin máscaras ni profundidad."""
import hashlib
import json
import os

import numpy as np
from PIL import Image

ESC = 2                 # todo el arte va a ×2: el atlas guarda un píxel por cada 2 × 2 del mapa
ATLAS_W = 2048
ATLAS_H = 2048
ZONA = 12288            # lado (píxeles del mapa) de las zonas con atlas propio


class Animados:
    def __init__(self, ops, log):
        self.ops = ops
        self.log = log
        self.oy = np.array([o[2] for o in ops], np.int64)
        self.ox = np.array([o[1] for o in ops], np.int64)
        self.oh = np.array([o[0].height for o in ops], np.int64)
        self.ow = np.array([o[0].width for o in ops], np.int64)

    def _cerca(self, x0, y0, x1, y1):
        return np.nonzero((self.oy < y1) & (self.oy + self.oh > y0) & (self.ox < x1) & (self.ox + self.ow > x0))[0]

    def _pinta(self, x0, y0, w, h, sel, cambio=None):
        """Vuelve a dibujar ese trozo del mapa (como en mapa_voxel.py: pegar con su alfa, de atrás adelante);
        con cambio=(n, imagen, x, y) la operación n se dibuja con otra imagen."""
        lienzo = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        for n in sel:
            im, x, y = self.ops[n][0], self.ops[n][1], self.ops[n][2]
            if cambio is not None and n == cambio[0]:
                im, x, y = cambio[1], cambio[2], cambio[3]
            lienzo.paste(im, (int(x - x0), int(y - y0)), im)
        return np.asarray(lienzo)

    def elemento(self, n, fotogramas, zona=None):
        """n: índice de la operación del mapa que se anima; fotogramas: lista de (imagen, x, y) en píxeles del mapa
        (el 0 puede ser igual que lo horneado o no). zona: (x0, y0, x1, y1) para limitar el trozo (pueblos).
        Devuelve (x, y, [fotogramas recortados a la mitad]) o None si nada cambia."""
        im0, x0_, y0_ = self.ops[n][0], self.ops[n][1], self.ops[n][2]
        xs = [x0_, x0_ + im0.width] + [f[1] for f in fotogramas] + [f[1] + f[0].width for f in fotogramas]
        ys = [y0_, y0_ + im0.height] + [f[2] for f in fotogramas] + [f[2] + f[0].height for f in fotogramas]
        X0, Y0, X1, Y1 = min(xs), min(ys), max(xs), max(ys)
        if zona:
            X0, Y0, X1, Y1 = max(X0, zona[0]), max(Y0, zona[1]), min(X1, zona[2]), min(Y1, zona[3])
        X0 -= X0 % 2; Y0 -= Y0 % 2; X1 += X1 % 2; Y1 += Y1 % 2
        if X1 <= X0 or Y1 <= Y0:
            return None
        sel = self._cerca(X0, Y0, X1, Y1)
        w, h = int(X1 - X0), int(Y1 - Y0)
        base = self._pinta(X0, Y0, w, h, sel)
        frs, cambia = [], np.zeros((h, w), bool)
        for im, x, y in fotogramas:
            a = self._pinta(X0, Y0, w, h, sel, (n, im, x, y))
            d = (a != base).any(-1)
            cambia |= d
            frs.append((a, d))
        yy, xx = np.nonzero(cambia)
        if not len(yy):
            return None
        a0, a1 = yy.min() & ~1, (yy.max() + 2) & ~1
        b0, b1 = xx.min() & ~1, (xx.max() + 2) & ~1
        out = []
        for a, d in frs:
            f = a[a0:a1, b0:b1].copy()
            # 2 × 2: se ve si cambia cualquiera de sus 4 píxeles
            dd = d[a0:a1, b0:b1]
            d2 = dd[::2, ::2] | dd[1::2, ::2] | dd[::2, 1::2] | dd[1::2, 1::2]
            f2 = f[::2, ::2].copy()
            f2[~d2] = 0
            out.append(f2)
        return int(X0 + b0), int(Y0 + a0), out


class Atlas:
    def __init__(self, out_dir, log):
        self.dir = os.path.join(out_dir, "animados")
        os.makedirs(self.dir, exist_ok=True)
        for f in os.listdir(self.dir):
            os.remove(os.path.join(self.dir, f))
        self.log = log
        self.zonas = {}          # zona -> [lienzos]; cada lienzo: dict(img, x, y, fila_h)
        self.lienzos = []
        self.vistos = {}
        self.entradas = []

    def _sitio(self, zona, bw, bh):
        lz = self.zonas.setdefault(zona, [])
        for L in lz:
            if L["x"] + bw > ATLAS_W:
                L["x"], L["y"], L["fila"] = 0, L["y"] + L["fila"], 0
            if L["y"] + bh <= ATLAS_H:
                return L
        L = {"n": len(self.lienzos), "img": np.zeros((ATLAS_H, ATLAS_W, 4), np.uint8), "x": 0, "y": 0, "fila": 0}
        self.lienzos.append(L)
        lz.append(L)
        return L

    def mete(self, x, y, frames, ms, desfase, meses, zmin, orden):
        h, w = frames[0].shape[:2]
        n = len(frames)
        cols = max(1, min(n, ATLAS_W // w))
        rows = -(-n // cols)
        bw, bh = cols * w, rows * h
        bloque = np.zeros((bh, bw, 4), np.uint8)
        for k, f in enumerate(frames):
            r, c = divmod(k, cols)
            bloque[r * h:(r + 1) * h, c * w:(c + 1) * w] = f
        clave = hashlib.md5(bloque.tobytes() + bytes(str(bloque.shape), "ascii")).hexdigest()
        if clave in self.vistos:
            an, sx, sy = self.vistos[clave]
        else:
            if bh > ATLAS_H or bw > ATLAS_W:
                self.log("AVISO: animado demasiado grande para el atlas", w, h, n)
                return
            L = self._sitio((x // ZONA, y // ZONA), bw, bh)
            sx, sy, an = L["x"], L["y"], L["n"]
            L["img"][sy:sy + bh, sx:sx + bw] = bloque
            L["x"] += bw
            L["fila"] = max(L["fila"], bh)
            self.vistos[clave] = (an, sx, sy)
        self.entradas.append([an, int(sx), int(sy), int(w), int(h), n, cols, int(ms), int(x), int(y), int(desfase) % n,
                              int(meses), int(round(zmin * 1000)), int(orden)])

    def guarda(self, json_path):
        nombres = []
        for L in self.lienzos:
            alto = L["y"] + L["fila"]
            a = L["img"][:max(2, alto)]
            nm = "a%d.webp" % L["n"]
            Image.fromarray(a, "RGBA").save(os.path.join(self.dir, nm), "WEBP", lossless=True, method=4)
            nombres.append(nm)
        self.entradas.sort(key=lambda e: e[13])
        json.dump({"_nota": __doc__.split("\n\n")[1].strip() + " Lo escribe scripts/art/mapa_animados.py.",
                   "atlas": nombres, "e": self.entradas}, open(json_path, "w"), separators=(",", ":"), ensure_ascii=False)
        px = sum(int(L["y"] + L["fila"]) * ATLAS_W for L in self.lienzos)
        self.log("animados:", len(self.entradas), "elementos,", len(self.vistos), "distintos,", len(nombres), "atlas,",
                 round(px / 1e6, 1), "Mpx")
