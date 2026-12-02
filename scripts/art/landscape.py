"""Paisaje del altiplano en pixel art: cielo, sierras lejanas, la sierra caliza
a la derecha y campos de almendros en hileras. Inspirado en la foto de Miguel."""
import sys
import numpy as np
from common import BAYER4, hex2rgb, ramp, save, value_noise_1d, value_noise_2d

SKY = ["#2F63B0", "#3A71BE", "#4880C9", "#5890D2", "#6AA0DA", "#7DB0E1", "#93C0E8", "#A9CFEE", "#BFDCF2", "#D4E8F5"]
FAR = ["#8FA6C4", "#9DB3CE", "#ABC0D6"]
MID = ["#6F8AA3", "#7E98AF", "#8CA5BA"]
ROCK = ["#7E7868", "#9A9482", "#B5AE9A", "#CEC8B4", "#E2DDCB"]
SLOPE = ["#5C6236", "#6F7441", "#84874E", "#99995E", "#AEAA70"]
FIELD_FAR = ["#8E9356", "#A3A464", "#B7B173", "#C9BF85"]
SOIL = ["#A9875A", "#BC9A68", "#CDAD7A", "#DCC08E", "#E8D2A4"]
TREE = ["#2E4A23", "#3E5F2C", "#557A37", "#6F9443", "#8DAE55"]
TRUNK = "#5A4129"
ENCINA = ["#26341F", "#2F4026", "#3A4D2D", "#465A34", "#53673C", "#62764A"]
HILL = ["#5F6838", "#6B7340", "#788049", "#868C53", "#959A5F"]
DEHESA = ["#7A7B45", "#87874E", "#949358", "#A2A063"]


def make(W, H, seed=7, horizon=0.64, mountain_x=0.62, mountain_h=0.30, hill_x=0.17, hill_h=0.045):
    img = np.zeros((H, W, 4))
    img[..., 3] = 255
    ys, xs = np.mgrid[0:H, 0:W]
    hz = int(H * horizon)

    # ---- Cielo: degradado con tramado ----
    t = (ys / hz) ** 1.15
    for y in range(H):
        for x in range(W):
            img[y, x, :3] = ramp(SKY, t[y, x], (x, y))
    # Velos de nubes altas (cirros): trazos horizontales suaves
    cir = value_noise_2d(W, H, 24, seed + 1, 3)
    band = value_noise_1d(H, 7, seed + 2, 2)[:, None]
    stretch = value_noise_2d(W, H, 60, seed + 11, 2)
    wisp = np.clip((cir * 0.45 + band * 0.45 + stretch * 0.4) - 0.86, 0, 1) * 4
    wisp *= np.clip((hz * 0.9 - ys) / (hz * 0.3), 0, 1)
    lv = np.floor(wisp * 3 + BAYER4[ys % 4, xs % 4] * 0.6) / 3
    lv = np.clip(lv, 0, 0.66)
    img[..., :3] = img[..., :3] * (1 - lv[..., None] * 0.6) + np.array([246, 250, 253]) * (lv[..., None] * 0.6)

    # ---- Sierras lejanas (dos capas con bruma) ----
    def ridge(seed_, base, amp, scale):
        return base - value_noise_1d(W, scale, seed_, 4) * amp

    far = ridge(seed + 3, hz + 2, H * 0.11, W / 5)
    mid = ridge(seed + 4, hz + 3, H * 0.07, W / 7)
    for x in range(W):
        for y in range(int(far[x]), hz + 4):
            tt = (y - far[x]) / max(1, hz + 4 - far[x])
            img[y, x, :3] = ramp(FAR, 1 - tt * 0.8, (x, y))
        for y in range(int(mid[x]), hz + 6):
            tt = (y - mid[x]) / max(1, hz + 6 - mid[x])
            img[y, x, :3] = ramp(MID, 0.9 - tt * 0.6, (x, y))

    # ---- Sierra caliza a la derecha ----
    x0 = int(W * mountain_x)
    peak_x = W * min(0.97, mountain_x + 0.30)
    top = hz - H * mountain_h
    prof = np.full(W, np.inf)
    rough = value_noise_1d(W, 6, seed + 5, 3)
    for x in range(x0, W):
        u = (x - x0) / max(1, peak_x - x0)
        if x <= peak_x:
            yb = hz + 8 - (hz + 8 - top) * (u ** 1.6)
        else:
            yb = top + (x - peak_x) * 0.25
        prof[x] = yb + (rough[x] - 0.5) * 4
    mnoise = value_noise_2d(W, H, 5, seed + 6, 3)
    # Barrancos en diagonal (bajan hacia la izquierda), como en la foto
    gx = (xs + ys * 0.9).astype(float)
    gul = value_noise_1d(int(gx.max()) + 2, 3.5, seed + 9, 2)[gx.astype(int)]
    for x in range(x0, W):
        if not np.isfinite(prof[x]):
            continue
        for y in range(int(prof[x]), H):
            depth = y - prof[x]
            n = mnoise[y, x]
            light = 0.62 + (gul[y, x] - 0.5) * 0.9 - min(depth, 60) / 60 * 0.25
            crest = 3 + n * 7 + (gul[y, x] > 0.62) * 6
            high = y < top + (hz - top) * (0.28 + (n - 0.5) * 0.2 + (gul[y, x] - 0.5) * 0.25)
            if depth < crest or high:  # roca caliza en la cresta y en los barrancos altos
                img[y, x, :3] = ramp(ROCK, light + 0.1 + (n - 0.5) * 0.4, (x, y))
            else:
                img[y, x, :3] = ramp(SLOPE, light + (n - 0.5) * 0.35, (x, y))
                if n > 0.7 and (x * 7 + y * 13) % 4 == 0:
                    img[y, x, :3] = hex2rgb(TREE[1])

    # ---- Llanura: campos lejanos y suelo ocre con hileras de almendros ----
    fn = value_noise_2d(W, H, 10, seed + 7, 3)
    for y in range(hz + 2, H):
        d = (y - hz) / (H - hz)  # 0 lejos, 1 cerca
        for x in range(W):
            if x >= x0 and y >= prof[x]:
                # pie de la sierra: se funde con los campos (donde la falda queda por debajo
                # del horizonte no se deja borde, que salía como una raya gris)
                if y < prof[x] + 2 and prof[x] < hz - 2:
                    continue
            if d < 0.22:
                band = (np.sin(y * 1.7 + fn[y, x] * 6) + 1) / 2
                img[y, x, :3] = ramp(FIELD_FAR, band * 0.6 + d * 1.6 + (fn[y, x] - 0.5) * 0.4, (x, y))
            else:
                img[y, x, :3] = ramp(SOIL, 0.35 + d * 0.5 + (fn[y, x] - 0.5) * 0.5, (x, y))
        # los campos cubren también la falda de la sierra en la parte baja
    for x in range(x0, W):
        for y in range(int(max(prof[x], hz + 2)), H):
            d = (y - hz) / (H - hz)
            if y > prof[x] + (H - prof[x]) * 0.55:
                img[y, x, :3] = ramp(SOIL, 0.3 + d * 0.5 + (fn[y, x] - 0.5) * 0.5, (x, y))

    # Manchas de hierba entre las hileras
    gn = value_noise_2d(W, H, 14, seed + 12, 3)
    grass = hex2rgb("#9AA35E")
    for y in range(hz + 10, H):
        for x in range(W):
            g = (gn[y, x] - 0.58) * 4
            if g > BAYER4[y % 4, x % 4]:
                img[y, x, :3] = img[y, x, :3] * 0.45 + grass * 0.55

    # ---- Colina con encinar a la izquierda: el campo de almendros termina en el bosque ----
    xh = W * hill_x
    hn = value_noise_1d(W, 9, seed + 21, 3)
    ridge_y = np.full(W, np.inf)
    for x in range(int(xh) + 1):
        u = x / xh
        ridge_y[x] = hz + 3 - (H * hill_h + 3) * (1 - u ** 1.7) + (hn[x] - 0.5) * 5

    def edge(y):
        # borde del encinar en el llano: cerca del horizonte en xh, abajo casi en x = 0
        d = (y - hz) / (H - hz)
        return xh * 0.9 * (1 - min(max(d, 0), 1)) ** 0.7 + 3

    def band(y):
        # anchura de la franja de mezcla entre almendros y encinas
        d = (y - hz) / (H - hz)
        return 8 + max(d, 0) * 34

    forest = np.zeros((H, W), bool)
    for y in range(H):
        e = edge(y) if y >= hz else 0
        for x in range(int(xh) + 1):
            if y >= ridge_y[x] and (y < hz + 3 or x < e - 0.45 * band(y) + (hn[(y * 5) % W] - 0.5) * 4):
                forest[y, x] = True
    gn2 = value_noise_2d(W, H, 6, seed + 22, 3)
    for y, x in zip(*np.where(forest)):
        d = max(0, (y - hz) / (H - hz))
        img[y, x, :3] = ramp(HILL if y < hz + 3 else DEHESA, 0.45 + (gn2[y, x] - 0.5) * 0.6 - d * 0.2, (x, y))
    # encinas: copas redondas y oscuras, muy juntas; pequeñas en la colina, más grandes delante
    rng2 = np.random.default_rng(seed + 23)
    pts = []
    ymin = int(np.min(ridge_y[np.isfinite(ridge_y)])) - 1
    for _ in range(int(W * H * 0.6)):
        y = rng2.uniform(ymin, H + 3)
        x = rng2.uniform(-2, xh + 44)
        xi, yi = int(np.clip(x, 0, W - 1)), int(np.clip(y, 0, H - 1))
        d = max(0.0, (y - hz) / (H - hz))
        r = 0.8 + d * 3.4
        inside = forest[yi, xi]
        # encinas sueltas que se van espaciando hacia el campo (transición suave)
        far = (x - edge(y) + 0.45 * band(y)) / (1.45 * band(y))
        stray = (not inside) and y > hz + 2 and 0 < far < 1 and rng2.random() < 0.45 * (1 - far) ** 3
        if (inside or stray) and rng2.random() < 1.3 / (r * r * 2.2):
            pts.append((y, x, d * (0.85 + rng2.random() * 0.3)))
    for y, x, d in sorted(pts):
        draw_encina(img, x, y, 0.8 + d * 3.4 + rng2.random() * 0.5, None)

    # ---- Pueblo blanco en el llano, al fondo, junto al encinar: casas bajas e iglesia ----
    WALL, SHADE, ROOF, ROOF2 = hex2rgb("#EFEADF"), hex2rgb("#CCC4B2"), hex2rgb("#B8704E"), hex2rgb("#97573C")
    rng3 = np.random.default_rng(seed + 31)
    vx0 = int(xh) + 4
    vw = int(W * 0.07) + 6
    base = hz + 5

    def casa(x, y, w, h):
        # paredes encaladas con el lado derecho en sombra y tejado de teja
        img[y - h + 1 : y + 1, x : x + w, :3] = WALL
        img[y - h + 1 : y + 1, x + w - 1, :3] = SHADE
        img[y - h, x : x + w, :3] = ROOF
        img[y - h, x + w - 1, :3] = ROOF2
        if w >= 4:
            img[y, x + 1, :3] = SHADE  # una puerta o ventana oscura

    casas = []
    x = vx0
    while x < vx0 + vw:
        w = 3 + int(rng3.random() * 3)
        casas.append((base - int(rng3.random() * 3), x, w, 2 + int(rng3.random() < 0.35)))
        x += w + int(rng3.random() * 2)
    # iglesia en medio: nave más alta y torre con campanario
    ix = vx0 + vw // 2 - 3
    for y, x, w, h in sorted(casas):
        if not (ix - 1 <= x <= ix + 7):
            casa(x, y, w, h)
    casa(ix, base, 7, 4)
    tx = ix + 5
    img[base - 10 : base - 3, tx : tx + 3, :3] = WALL
    img[base - 10 : base - 3, tx + 2, :3] = SHADE
    img[base - 8, tx + 1, :3] = hex2rgb("#5E5348")  # hueco de la campana
    img[base - 11, tx : tx + 3, :3] = ROOF
    img[base - 12, tx + 1, :3] = ROOF2
    # casas por delante de la iglesia, más bajas
    for y, x, w, h in casas:
        if ix - 1 <= x <= ix + 7 and x + w <= ix + 1:
            casa(x, y + 1, w, 2)

    def in_village(x, y):
        return vx0 - 3 <= x <= vx0 + vw + 3 and y < hz + 14

    def in_forest(x, y):
        # los almendros se van aclarando al acercarse al encinar, no se cortan de golpe
        far = (x - edge(y)) / band(y)
        return far < 0 or (far < 1 and rng.random() > far ** 1.6)

    # Hileras curvas de almendros (perspectiva: más pequeños y juntos al fondo)
    rng = np.random.default_rng(seed + 8)
    rows = []
    y = hz + 6
    step = 2.0
    while y < H + 6:
        rows.append(y)
        step *= 1.22
        y += step
    for ri, ry in enumerate(rows):
        d = (ry - hz) / (H - hz)
        size = 0.6 + d * 4.2
        spacing = 3 + d * 16
        curve_amp = 4 + d * 10
        x = -rng.random() * spacing
        while x < W + spacing:
            cy = ry + np.sin(x / W * 2.2 + ri * 0.5) * curve_amp * 0.5 - (x / W) * d * 10
            if rng.random() > 0.06 and not in_forest(x, cy) and not in_village(x, cy):
                draw_tree(img, x, cy, size * (0.8 + rng.random() * 0.4), rng, d)
            x += spacing * (0.8 + rng.random() * 0.4)

    make.edge = edge
    return img


def draw_encina(img, cx, cy, r, mask=None):
    H, W = img.shape[:2]
    if r < 1.2:
        xi, yi = int(cx), int(cy)
        if 0 <= xi < W and 0 <= yi < H:
            img[yi, xi, :3] = hex2rgb(ENCINA[1])
        return
    # sombra al pie
    for yy in range(int(cy), int(cy + r * 0.5) + 1):
        for xx in range(int(cx - r * 0.6), int(cx + r * 1.4) + 1):
            if 0 <= xx < W and 0 <= yy < H and ((xx - cx - r * 0.4) / (r * 1.1)) ** 2 + ((yy - cy - r * 0.2) / (r * 0.4)) ** 2 < 1:
                img[yy, xx, :3] = img[yy, xx, :3] * 0.8
    ccy = cy - r * 0.6
    for yy in range(int(ccy - r), int(ccy + r) + 1):
        for xx in range(int(cx - r * 1.2), int(cx + r * 1.2) + 2):
            if not (0 <= xx < W and 0 <= yy < H):
                continue
            dx, dy = (xx + 0.5 - cx) / (r * 1.2), (yy + 0.5 - ccy) / (r * 0.85)
            if dx * dx + dy * dy < 1:
                lit = 0.6 - dx * 0.3 - dy * 0.5
                img[yy, xx, :3] = ramp(ENCINA, lit, (xx, yy))


def draw_tree(img, cx, cy, size, rng, d):
    H, W = img.shape[:2]
    if size < 1.3:
        xi, yi = int(cx), int(cy)
        if 0 <= xi < W and 0 <= yi < H:
            img[yi, xi, :3] = hex2rgb(TREE[1 if d < 0.1 else 0])
        return
    r = size
    # sombra en el suelo
    for yy in range(int(cy + r * 0.2), int(cy + r * 0.8) + 1):
        for xx in range(int(cx - r * 0.2), int(cx + r * 1.6) + 1):
            if 0 <= xx < W and 0 <= yy < H and ((xx - cx - r * 0.6) / (r * 1.1)) ** 2 + ((yy - cy - r * 0.5) / (r * 0.35)) ** 2 < 1:
                img[yy, xx, :3] = img[yy, xx, :3] * 0.78
    # tronco
    if r > 2.2:
        for yy in range(int(cy - r * 0.3), int(cy + r * 0.5)):
            for xx in (int(cx), int(cx) + (1 if r > 3.5 else 0)):
                if 0 <= xx < W and 0 <= yy < H:
                    img[yy, xx, :3] = hex2rgb(TRUNK)
    # copa sombreada
    ccy = cy - r * 0.75
    for yy in range(int(ccy - r), int(ccy + r) + 1):
        for xx in range(int(cx - r), int(cx + r) + 2):
            if not (0 <= xx < W and 0 <= yy < H):
                continue
            dx, dy = (xx + 0.5 - cx) / r, (yy + 0.5 - ccy) / (r * 0.85)
            if dx * dx + dy * dy < 1:
                lit = 0.55 - dx * 0.35 - dy * 0.45
                img[yy, xx, :3] = ramp(TREE, lit, (xx, yy))


if __name__ == "__main__":
    out = sys.argv[1]
    save(make(480, 270), f"{out}/paisaje-ancho.png")
    e1 = make.edge
    save(make(240, 440, horizon=0.66, mountain_x=0.5, mountain_h=0.17, hill_x=0.2, hill_h=0.03), f"{out}/paisaje-alto.png")
    e2 = make.edge
    # para el tractor (VidaPaisaje.tsx): dónde empieza el campo en su calle
    print("borde ancho", round(e1(241), 1), "alto", round(e2(396), 1))
    print("ok")
