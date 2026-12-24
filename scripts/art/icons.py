"""Burbujas del inicio e iconos ilustrados (secciones y categorías) en pixel art suave.
Cada forma se sombrea como si tuviera volumen: luz arriba a la izquierda,
borde de un tono más oscuro del mismo color (nunca negro)."""
import sys
import numpy as np
from common import ramp, save, blob_heightmap, shade_heightmap, hex2rgb

S = 24  # tamaño de los iconos


def canvas(n=S):
    return np.zeros((n, n, 4))


def grid(n=S):
    ys, xs = np.mgrid[0:n, 0:n] + 0.5
    return xs, ys


def erode(m):
    return m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)


def paint(img, mask, colors, lift=0.0, outline=True, flat=False):
    """Pinta una forma con relieve: bisel según la distancia al borde + luz diagonal."""
    if not mask.any():
        return
    n = img.shape[0]
    xs, ys = grid(n)
    d = np.zeros(mask.shape)
    m = mask.copy()
    for i in range(3):
        m = erode(m)
        d += m
    yy, xx = np.where(mask)
    cx, cy = xx.mean(), yy.mean()
    w = max(1, xx.max() - xx.min()), max(1, yy.max() - yy.min())
    t = 0.45 + lift + (0 if flat else d / 3 * 0.2) - (xs - cx) / w[0] * 0.3 - (ys - cy) / w[1] * 0.35
    edge = mask & ~erode(mask)
    for y, x in zip(yy, xx):
        if outline and edge[y, x] and (x - cx > -w[0] * 0.2 or y - cy > -w[1] * 0.2):
            img[y, x, :3] = hex2rgb(colors[0])
        else:
            img[y, x, :3] = ramp(colors[1:], t[y, x], (x, y))
        img[y, x, 3] = 255


def ball(img, cx, cy, r, colors, outline=True):
    n = img.shape[0]
    hm = blob_heightmap(n, n, [(cx, cy, r)])
    inside = hm >= 0
    lit = shade_heightmap(hm)
    edge = inside & ~erode(inside)
    for y, x in zip(*np.where(inside)):
        if outline and edge[y, x] and (x + 0.5 - cx > -r * 0.3 or y + 0.5 - cy > -r * 0.3):
            img[y, x, :3] = hex2rgb(colors[0])
        else:
            img[y, x, :3] = ramp(colors[1:], lit[y, x] * 1.1, (x, y))
        img[y, x, 3] = 255


def rect(x0, y0, x1, y1, n=S):
    xs, ys = grid(n)
    return (xs >= x0) & (xs < x1) & (ys >= y0) & (ys < y1)


def poly(pts, n=S):
    xs, ys = grid(n)
    inside = np.zeros((n, n), bool)
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        cond = ((yi > ys) != (yj > ys)) & (xs < (xj - xi) * (ys - yi) / (yj - yi + 1e-9) + xi)
        inside ^= cond
        j = i
    return inside


def ellipse(cx, cy, rx, ry, n=S):
    xs, ys = grid(n)
    return ((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2 < 1


def shadow(img, cx, cy, rx, ry, a=60):
    m = ellipse(cx, cy, rx, ry, img.shape[0]) & (img[..., 3] == 0)
    img[m] = [40, 50, 30, a]


WOOD = ["#5A3A22", "#6E4A2C", "#8A5E37", "#A87645", "#C49158"]
CORK = ["#8E6A3E", "#B48A55", "#C9A068", "#D9B47E", "#E6C796"]
LEAF = ["#2F5427", "#3E6B31", "#4F833B", "#68A048", "#88BC5E", "#A9D27A"]
RED = ["#7A2318", "#A1342A", "#C44A3A", "#DE6B52", "#F09A7E"]
ORANGE = ["#8A4A14", "#B8681E", "#DB8A2C", "#F0AE4E", "#F9CE84"]
LIME = ["#3D5E1E", "#5A8128", "#76A034", "#97BD4A", "#BCD672"]
PAPER = ["#7D7A5E", "#CFC6A6", "#E2DABC", "#EFE9D2", "#FAF6E8"]
PAPER2 = ["#6E7553", "#B9BF98", "#CDD2AE", "#DFE3C6", "#EEF1DD"]
WICKER = ["#6B4420", "#94632E", "#B37E3E", "#CE9C55", "#E4BC78"]
CREAM = ["#7C6A50", "#D8C6A2", "#E8D9B8", "#F3E8D0", "#FCF7EA"]
TERRA = ["#6E2A17", "#93391F", "#B24E2B", "#CE6A3E", "#E38E5F"]
SKYG = ["#3D6E93", "#7FB1D8", "#A3CCEB", "#C8E2F5", "#E8F4FC"]
GOLD = ["#7A5A12", "#A87D1C", "#CF9F2C", "#E8C24D", "#F7DF86"]
OLIVE = ["#3B4519", "#4C5A22", "#5D6D2B", "#728436", "#8A9D45"]
STONE = ["#6F6A5E", "#9C978A", "#B8B3A6", "#D2CEC2", "#E6E3DA"]
STEEL = ["#2E3540", "#4A5360", "#66707E", "#8790A0", "#AAB3C2"]
TRACTOR = ["#2F5A22", "#3F7A2C", "#559A38", "#71B54A", "#94CC69"]
BRIEF = ["#4E2E1C", "#6F4127", "#8E5632", "#AE7042", "#C98F5B"]
BOX = ["#7A5A2E", "#B48B4D", "#C9A060", "#DBB677", "#EACB93"]
PLUM = ["#3E2C5E", "#57427F", "#6E58A0", "#8A75BC", "#A996D4"]
PINK = ["#B5667A", "#F2B8C6", "#FAD3DC", "#FFFFFF"]


def icon_tablon():
    img = canvas()
    paint(img, rect(6, 19, 8, 23) | rect(16, 19, 18, 23), WOOD)
    paint(img, rect(2, 4, 22, 20), WOOD)
    paint(img, rect(4, 6, 20, 18), CORK, outline=False)
    paint(img, rect(5, 7, 11, 13), ["#B8973C", "#F3D46B", "#F8E08A", "#FCEDB0", "#FFF8D8"])
    paint(img, rect(12, 8, 18, 14), SKYG)
    paint(img, rect(7, 13, 14, 17), ["#B5667A", "#E8A0B0", "#F2B8C6", "#FAD3DC", "#FFF0F3"])
    for x, y in ((8, 7), (15, 8), (10, 13)):
        img[y, x, :3] = hex2rgb("#C44A3A")
        img[y, x, 3] = 255
    return img


def icon_alvelal():
    img = canvas()
    shadow(img, 12, 22, 8, 1.6)
    paint(img, poly([(10.5, 23), (13.5, 23), (13, 15), (16, 11), (15, 10.5), (12.5, 13.5), (9, 10), (8.2, 11), (11, 15)]), WOOD)
    crown = canvas()
    for cx, cy, r in ((7.5, 9, 4.6), (12, 6.5, 5.4), (16.5, 9.5, 4.6), (12, 11, 4.2)):
        ball(crown, cx, cy, r, LEAF, outline=False)
    m = crown[..., 3] > 0
    edge = m & ~erode(m)
    crown[edge & (grid()[1] > 7), :3] = hex2rgb(LEAF[0])
    img[m] = crown[m]
    rng = np.random.default_rng(3)
    for _ in range(16):  # flores de almendro
        x, y = rng.integers(4, 20), rng.integers(2, 13)
        if m[y, x] and not edge[y, x]:
            img[y, x, :3] = hex2rgb(PINK[1] if rng.random() < 0.5 else PINK[3])
    return img


def icon_mapa():
    img = canvas()
    shadow(img, 12, 21.5, 9, 1.4)
    paint(img, poly([(2, 6), (8.5, 3.5), (8.5, 18.5), (2, 21)]), PAPER2, lift=0.05)
    paint(img, poly([(8.5, 3.5), (15.5, 6), (15.5, 21), (8.5, 18.5)]), PAPER, lift=0.1)
    paint(img, poly([(15.5, 6), (22, 3.5), (22, 18.5), (15.5, 21)]), PAPER2, lift=0.05)
    for x, y in ((4, 17), (6, 15), (8, 14), (10, 15), (12, 13), (13, 11)):
        img[y, x, :3] = hex2rgb("#C44A3A")
    paint(img, poly([(15, 13), (12.5, 8), (13.2, 5.6), (15, 4.6), (16.8, 5.6), (17.5, 8)]), RED)
    img[7, 15, :3] = hex2rgb("#FFF0E8")
    return img


def icon_productos():
    img = canvas()
    shadow(img, 12, 22, 9, 1.5)
    ring = ellipse(12, 11, 7.5, 7.5) & ~ellipse(12, 11, 5.8, 5.8) & (grid()[1] < 12)
    paint(img, ring, WICKER, outline=False)
    ball(img, 8, 11, 3.4, RED)
    ball(img, 16.2, 11.2, 3.1, LIME)
    ball(img, 12.2, 9.8, 3.6, ORANGE)
    body = poly([(3, 12), (21, 12), (19, 21.5), (5, 21.5)])
    paint(img, body, WICKER)
    xs, ys = grid()
    weave = body & ~(body & ~erode(body)) & (((ys.astype(int) % 3) == 0) | (((xs.astype(int) + ys.astype(int) // 3) % 4) == 0))
    img[weave, :3] = img[weave, :3] * 0.82
    return img


def icon_miespacio():
    """Silueta de una persona (busto)."""
    img = canvas()
    shadow(img, 12, 22.2, 8.5, 1.3)
    body = ellipse(12, 22.5, 8.2, 8.6) & rect(0, 13.5, 24, 22)
    paint(img, body, PLUM)
    paint(img, rect(10.5, 11, 13.5, 14.5), PLUM, outline=False, lift=-0.1)
    ball(img, 12, 8, 4.8, PLUM)
    return img


HEART = [
    "..#####....#####..",
    ".#######..#######.",
    "##################",
    "##################",
    "##################",
    "##################",
    ".################.",
    ".################.",
    "..##############..",
    "...############...",
    "....##########....",
    ".....########.....",
    "......######......",
    ".......####.......",
    "........##........",
]


def icon_colabora():
    """Corazón: hazte socio o apoya a AlVelAl."""
    img = canvas()
    shadow(img, 12, 21, 8, 1.4)
    # dibujado a mano, píxel a píxel, para que quede simétrico y con la punta limpia
    heart = np.zeros((S, S), bool)
    for j, line in enumerate(HEART):
        for i, ch in enumerate(line):
            if ch == "#":
                heart[4 + j, 3 + i] = True
    paint(img, heart, RED)
    paint(img, ellipse(8, 8, 1.6, 1.1), ["#F09A7E", "#F9C3B0", "#FFE3D8", "#FFFFFF"], outline=False)
    return img


def icon_producto():
    img = canvas()
    shadow(img, 12, 22, 7, 1.4)
    paint(img, rect(9.5, 3, 14.5, 6), WOOD)
    paint(img, rect(10, 5.5, 14, 9), GOLD)
    jar = ellipse(12, 15, 7, 6.8) | rect(9.5, 8, 14.5, 11)
    paint(img, jar, GOLD)
    paint(img, rect(7, 13, 17, 17), CREAM, outline=False)
    for x in range(9, 15):
        img[15, x, :3] = hex2rgb(LEAF[2]) if x % 2 else hex2rgb(LEAF[4])
    return img


def icon_servicio():
    img = canvas()
    shadow(img, 12, 22, 10, 1.4)
    paint(img, rect(3, 10, 15, 17), TRACTOR)
    paint(img, rect(10, 4, 17, 13), TRACTOR, lift=0.05)
    paint(img, rect(11.5, 5.5, 15.5, 10), SKYG)
    paint(img, rect(3.5, 7, 5, 10), STEEL)
    ball(img, 17, 16.5, 5, STEEL)
    ball(img, 17, 16.5, 2.2, GOLD, outline=False)
    ball(img, 6, 18.5, 3, STEEL)
    ball(img, 6, 18.5, 1.2, GOLD, outline=False)
    return img


def icon_empleo():
    img = canvas()
    shadow(img, 12, 21.5, 10, 1.4)
    handle = rect(8, 4, 16, 8) & ~rect(10, 6, 14, 8)
    paint(img, handle, BRIEF)
    paint(img, rect(2.5, 7.5, 21.5, 20.5), BRIEF)
    paint(img, rect(2.5, 12, 21.5, 13.5), ["#3E2416", "#5A3520", "#6F4127", "#7E4C2E"], outline=False)
    paint(img, rect(10.5, 11, 13.5, 15), GOLD)
    return img


def icon_otros():
    img = canvas()
    shadow(img, 12, 22, 9, 1.4)
    paint(img, poly([(3, 9), (12, 5), (21, 9), (12, 13)]), BOX, lift=0.2)
    paint(img, poly([(3, 9), (12, 13), (12, 22), (3, 18)]), BOX, lift=0.0)
    paint(img, poly([(12, 13), (21, 9), (21, 18), (12, 22)]), BOX, lift=-0.18)
    for x, y in ((7, 7), (8, 7), (9, 8), (16, 7), (15, 7), (14, 8)):
        pass
    xs, ys = grid()
    star = poly([(16.5, 11.5), (17.3, 13.4), (19.3, 13.5), (17.8, 14.8), (18.3, 16.8), (16.5, 15.7), (14.7, 16.8), (15.2, 14.8), (13.7, 13.5), (15.7, 13.4)])
    paint(img, star, GOLD, outline=False)
    return img


def icon_servicios():
    """Maletín de herramientas."""
    img = canvas()
    shadow(img, 12, 22, 10, 1.4)
    handle = rect(8, 4, 16, 9) & ~rect(10, 6, 14, 9)
    paint(img, handle, STEEL)
    paint(img, rect(2.5, 8.5, 21.5, 20.5), RED)
    paint(img, rect(2.5, 12.5, 21.5, 14), ["#5E1A12", "#7A2318", "#8E2B1F", "#A1342A"], outline=False)
    paint(img, rect(10, 11.5, 14, 15), GOLD)
    return img


def icon_convocatorias():
    """Documento con sello y monedas: convocatorias de ayudas."""
    img = canvas()
    shadow(img, 12, 22, 10, 1.4)
    paint(img, rect(3.5, 2.5, 16.5, 20), PAPER, lift=0.1)
    for y in (6, 9, 12):
        img[y, 6:14, :3] = hex2rgb("#9C9578")
    ball(img, 7.5, 16, 2.6, RED, outline=False)
    for i, y in enumerate((20, 18, 16, 14)):
        paint(img, ellipse(17, y, 4.6, 1.9), GOLD, lift=0.1 * i)
    img[13:15, 16:18, :3] = hex2rgb("#F7DF86")
    return img


def icon_asesoramiento():
    """Dos bocadillos de conversación."""
    img = canvas()
    shadow(img, 12, 22.2, 9, 1.3)
    big = ellipse(10, 9, 8, 6) | poly([(5, 12), (4, 18), (10, 14)])
    paint(img, big, CREAM)
    for x in (6, 10, 14):
        img[9, x:x + 2, :3] = hex2rgb("#8E7E62")
    small = ellipse(16, 15.5, 5.6, 4.2) | poly([(18, 18), (21, 21.5), (14.5, 19)])
    paint(img, small, LEAF, lift=0.15)
    return img


def icon_zonas_naturales():
    """Zonas naturales: sierra con encina y un arroyo."""
    img = canvas()
    shadow(img, 12, 22.2, 10, 1.3)
    paint(img, poly([(1, 21), (8.5, 7), (12, 12), (15.5, 5), (23, 21)]), STONE, lift=0.05)
    paint(img, poly([(13.6, 8.6), (15.5, 5), (17.4, 8.6), (16.2, 9.4), (15.5, 8.4), (14.6, 9.4)]), ["#C9CED6", "#E6EAF0", "#F2F5F8", "#FAFBFC", "#FFFFFF"], outline=False)
    paint(img, poly([(1, 21), (5, 15), (10, 17), (15, 14.5), (23, 18), (23, 21)]), LEAF, lift=0.1)
    paint(img, poly([(6, 21.5), (9, 19.5), (13, 20.5), (17, 19), (20, 21.5)]), SKYG, outline=False)
    paint(img, rect(17.5, 13, 18.6, 17.5), WOOD, outline=False)
    crown = ellipse(18, 11.5, 3.4, 2.8) | ellipse(16.2, 12.8, 2.2, 1.8) | ellipse(19.9, 12.8, 2.2, 1.8)
    paint(img, crown, OLIVE)
    return img


def icon_agricultura_regenerativa():
    """Agricultura regenerativa: brote sobre suelo vivo con cubierta."""
    img = canvas()
    shadow(img, 12, 22.2, 9.5, 1.3)
    paint(img, ellipse(12, 19, 10, 3.6), BRIEF, lift=0.05)
    rng = np.random.default_rng(7)
    for _ in range(10):  # cubierta vegetal
        x, y = rng.integers(4, 21), rng.integers(16, 19)
        img[y, x, :3] = hex2rgb(LEAF[2])
        img[y - 1, x, :3] = hex2rgb(LEAF[3])
        img[y - 1, x, 3] = 255
    paint(img, rect(11.4, 9, 12.6, 17.5), LEAF, outline=False)
    paint(img, poly([(12, 11), (5, 8), (4, 4.5), (8.5, 5), (12, 9)]), LEAF, lift=0.1)
    paint(img, poly([(12, 9.5), (19, 5.5), (20.5, 2), (15.5, 2.8), (12, 7.5)]), LEAF, lift=0.15)
    for x, y in ((8, 20), (15, 21), (18, 19)):  # lombrices y raíces
        img[y, x:x + 2, :3] = hex2rgb("#E3A08A")
    return img


def icon_maquinaria():
    return icon_servicio()


def icon_certificacion():
    """Sello de la certificación ecorregenerativa: árbol de tres copas dentro de un círculo de flechas."""
    img = canvas()
    xs, ys = grid()
    dx, dy = xs - 12, ys - 12
    r = np.sqrt(dx ** 2 + dy ** 2)
    ang = (np.degrees(np.arctan2(dy, dx)) + 360) % 360
    ring = (r > 9.7) & (r < 10.9)
    gap = np.zeros_like(ring)
    for a in (45, 135, 225, 315):  # cuatro huecos en diagonal
        gap |= np.abs(((ang - a + 180) % 360) - 180) < 16
    img[ring & ~gap, :3] = hex2rgb(OLIVE[1])
    img[ring & ~gap, 3] = 255
    # punta de flecha al final de cada tramo (sentido horario)
    for a in (45, 135, 225, 315):
        t = np.radians(a - 16)
        tx, ty = 12 + 10.3 * np.cos(t), 12 + 10.3 * np.sin(t)
        nx, ny = np.cos(t), np.sin(t)          # hacia fuera
        fx, fy = -np.sin(t), np.cos(t)         # sentido de avance
        tri = poly([(tx + fx * 1.9, ty + fy * 1.9), (tx + nx * 1.9 - fx * 0.4, ty + ny * 1.9 - fy * 0.4), (tx - nx * 1.9 - fx * 0.4, ty - ny * 1.9 - fy * 0.4)])
        img[tri, :3] = hex2rgb(OLIVE[1])
        img[tri, 3] = 255
    trunk = poly([(11.3, 18.2), (12.7, 18.2), (12.4, 12), (11.6, 12)]) | poly([(10.3, 18.6), (13.7, 18.6), (12.7, 16.8), (11.3, 16.8)])
    crown = ellipse(12, 7.9, 3.3, 3.1) | ellipse(8.3, 11.3, 3.1, 2.6) | ellipse(15.7, 11.3, 3.1, 2.6) | ellipse(12, 11.6, 1.8, 1.6)
    paint(img, crown | trunk, OLIVE, outline=False, flat=True)
    return img


def icon_ciar():
    """El CIAR: edificio moderno de cubierta plana con su cartel oscuro."""
    img = canvas()
    shadow(img, 12, 22, 10.5, 1.4)
    paint(img, rect(3, 8.5, 21, 21.5), CREAM)
    paint(img, rect(2.5, 7.5, 21.5, 9), STONE, outline=False)
    paint(img, rect(3.5, 13, 9.5, 21.5), STEEL, lift=0.05)
    paint(img, rect(12, 11.5, 15, 14.5), SKYG, outline=False)
    paint(img, rect(16.5, 11.5, 19.5, 14.5), SKYG, outline=False)
    paint(img, rect(14, 16.5, 17.5, 21.5), WOOD)
    return img


def icon_vacio():
    return canvas()


def icon_club():
    """Vale de descuento troquelado (talonario del Club AlVelAl)."""
    img = canvas()
    shadow(img, 12, 21.5, 10, 1.4)
    xs, ys = grid()
    body = poly([(1.5, 7.5), (22, 3.5), (22.5, 16.5), (2, 20.5)])
    body &= ~ellipse(1.8, 14, 2, 2) & ~ellipse(22.3, 10, 2, 2)
    stub = body & (xs < 8.5 - (ys - 12) * 0.2)
    paint(img, body & ~stub, CREAM, lift=0.15)
    paint(img, stub, ORANGE, lift=0.05)
    # troquel: puntos entre la matriz y el vale
    for y in range(6, 20, 2):
        x = int(8.5 - (y - 12) * 0.2)
        if body[y, x]:
            img[y, x, :3] = hex2rgb("#7C6A50")
    # estrella en la matriz
    for (y, x) in [(11, 5), (12, 4), (12, 5), (12, 6), (13, 5)]:
        img[y, x, :3] = hex2rgb("#FFF3D6")
    # signo de porcentaje grande
    ball(img, 12.5, 8.8, 2, TERRA, outline=False)
    ball(img, 18, 14.2, 2, TERRA, outline=False)
    for i in range(8):
        x, y = 18 - i, 7 + i * 1.0
        for dx in (0, 1):
            img[int(y), x + dx, :3] = hex2rgb("#93391F"); img[int(y), x + dx, 3] = 255
    return img


def icon_ferias():
    """Estand de feria con toldo de rayas y banderines."""
    img = canvas()
    shadow(img, 12, 22, 10, 1.4)
    xs, ys = grid()
    # banderines
    for i, cx in enumerate((4, 8, 12, 16, 20)):
        tri = poly([(cx - 1.8, 2), (cx + 1.8, 2), (cx, 5)])
        paint(img, tri, [RED, GOLD, SKYG, LIME, RED][i], outline=False, flat=True)
    img[1, 2:22, :3] = hex2rgb("#6E4A2C"); img[1, 2:22, 3] = 255
    # mostrador
    paint(img, rect(4, 13, 20, 21), WOOD)
    paint(img, rect(3, 12, 21, 14), BOX, outline=False)
    # postes
    paint(img, rect(4, 9, 5.5, 13), STEEL, outline=False)
    paint(img, rect(18.5, 9, 20, 13), STEEL, outline=False)
    # toldo de rayas
    awning = poly([(2, 10), (22, 10), (20.5, 6), (3.5, 6)])
    stripes = ((xs.astype(int) // 3) % 2 == 0)
    paint(img, awning & stripes, RED, outline=False)
    paint(img, awning & ~stripes, CREAM, outline=False)
    for x in range(2, 22):
        if (x // 3) % 2 == 0:
            img[10, x, :3] = hex2rgb("#A1342A"); img[10, x, 3] = 255
    # productos en el mostrador
    ball(img, 8, 11.3, 1.4, ORANGE, outline=False)
    ball(img, 12, 11.3, 1.4, LIME, outline=False)
    ball(img, 16, 11.3, 1.4, GOLD, outline=False)
    return img


GENTE = {
    "verde": ["#2C5320", "#418433", "#55A03F", "#6CB94F", "#93D272"],
    "naranja": ["#7A4614", "#B8681E", "#DB8628", "#F0A244", "#F9C67C"],
    "azul": ["#1F4866", "#2F75A8", "#4390C6", "#5FAADC", "#8FCAEE"],
}


def persona(img, cx, cy, r, w, colors, base=22):
    """Busto como el de «Mi espacio»: cabeza redonda, cuello y hombros."""
    paint(img, ellipse(cx, base + 0.5, w, base - cy - r - 0.4) & rect(0, 0, S, base), colors)
    paint(img, rect(cx - 1.5, cy + r - 1.6, cx + 1.5, cy + r + 1), colors, outline=False, lift=-0.15)
    ball(img, cx, cy, r, colors)


def icon_hazte_socio():
    """Tres personas juntas: hazte socio."""
    img = canvas()
    shadow(img, 12, 22.2, 11, 1.3)
    persona(img, 5.5, 8.5, 3.6, 5.4, GENTE["verde"])
    persona(img, 18.5, 8.5, 3.6, 5.4, GENTE["azul"])
    persona(img, 12, 7.5, 4.2, 6.4, GENTE["naranja"])
    return img


CORAZON = [
    ".##...##.",
    "####.####",
    "#########",
    "#########",
    ".#######.",
    "..#####..",
    "...###...",
    "....#....",
]


def icon_dona():
    """Moneda con un corazón grabado: dona."""
    img = canvas()
    shadow(img, 12, 22, 8, 1.4)
    oro = ["#6E4212", "#C48C2C", "#DBA53C", "#EDBE58", "#F8D680"]
    ball(img, 12, 11.5, 9.7, oro)
    xs, ys = grid()
    r = np.hypot(xs - 12, ys - 11.5)
    luz = (xs - 12) + (ys - 11.5)
    aro = (r > 6.8) & (r < 7.8)      # canto: sombra arriba a la izquierda y brillo abajo a la derecha
    img[aro & (luz < 0), :3] = hex2rgb("#B27A24")
    img[aro & (luz >= 0), :3] = hex2rgb("#FBE3A0")
    m = np.zeros((S, S), bool)
    for j, linea in enumerate(CORAZON):
        for i, ch in enumerate(linea):
            if ch == "#":
                m[8 + j, 7 + i] = True
    paint(img, m, ["#5C360C", "#8E5A18", "#A66C1E", "#B97F28", "#C99236"])
    return img


def icon_merchandising():
    """Camiseta de AlVelAl."""
    img = canvas()
    shadow(img, 12, 22, 8, 1.4)
    verde = ["#1F4A24", "#2F6B2C", "#3F8538", "#559F47", "#7DBE64"]
    paint(img, poly([(8, 3), (2, 6), (1, 12), (6, 12.5), (8, 9)]), verde, lift=0.08)
    paint(img, poly([(16, 3), (22, 6), (23, 12), (18, 12.5), (16, 9)]), verde, lift=-0.1)
    paint(img, poly([(7, 3), (17, 3), (18.2, 7), (18.2, 21), (5.8, 21), (5.8, 7)]), verde)
    paint(img, ellipse(12, 2.8, 3.2, 2.6) & rect(0, 3, S, S), verde[:1] * 5, outline=False)
    for x, y in ((14, 9), (15, 9), (16, 9), (14, 10), (15, 10), (16, 10), (15, 11), (15, 12)):   # arbolito en el pecho
        img[y, x, :3] = hex2rgb("#F3E8D0")
    return img


def sphere(palette, icon, n=38):
    """Burbuja del inicio con su icono dentro."""
    base, light, shade = palette
    b, l, s = hex2rgb(base), hex2rgb(light), hex2rgb(shade)
    to_hex = lambda c: "#%02x%02x%02x" % tuple(int(v) for v in np.clip(c, 0, 255))
    cols = [to_hex(s * 0.62), to_hex(s * 0.9), to_hex(s), to_hex((s + b) / 2), to_hex(b), to_hex((b + l) / 2), to_hex(l), to_hex(l * 0.4 + 255 * 0.6)]
    img = np.zeros((n, n, 4))
    c = n / 2
    hm = blob_heightmap(n, n, [(c, c, c - 1)])
    inside = hm >= 0
    lit = shade_heightmap(hm, light=(-0.5, -0.65, 0.55))
    xs, ys = grid(n)
    edge = inside & ~erode(inside)
    for y, x in zip(*np.where(inside)):
        if edge[y, x]:
            img[y, x, :3] = hex2rgb(cols[0])
        else:
            img[y, x, :3] = ramp(cols[1:], lit[y, x] * 1.05, (x, y))
        img[y, x, 3] = 255
    # brillo especular y luz de rebote abajo
    spec = ellipse(c - n * 0.2, c - n * 0.24, n * 0.09, n * 0.06, n) & inside
    img[spec, :3] = 255
    rim = inside & ~edge & (((xs - c) ** 2 + (ys - c) ** 2) > (c - 3.5) ** 2) & (ys > c + n * 0.18)
    img[rim, :3] = img[rim, :3] * 0.7 + l * 0.3
    # icono centrado, un poco hacia arriba, con sombra suave
    ic = icon
    off = (n - S) // 2
    oy = off - 1
    a = ic[..., 3] > 0
    sh = np.roll(np.roll(a, 1, 0), 1, 1)
    region = img[oy : oy + S, off : off + S]
    solid = ic[..., 3] > 200
    region[sh & ~a, :3] = region[sh & ~a, :3] * 0.8
    al = (ic[..., 3:4] / 255.0)
    region[a, :3] = region[a, :3] * (1 - al[a]) + ic[a, :3] * al[a]
    return img


SECTIONS = {
    "tablon": (("#E9B85A", "#F8DFA4", "#C08A2C"), icon_tablon),
    "alvelal": (("#8DBF6A", "#CFE6B5", "#64934A"), icon_alvelal),
    "mapa": (("#7FC3F0", "#C8E7FB", "#4E9BCF"), icon_mapa),
    "productos": (("#E59A72", "#F5C9B0", "#BF6E46"), icon_productos),
    "miespacio": (("#B9A8DC", "#E0D7F3", "#8F7BC2"), icon_miespacio),
    "colabora": (("#EE9AAE", "#FAD3DC", "#C9667E"), icon_colabora),
    "servicios": (("#9AB0D8", "#D6E0F2", "#6A82B4"), icon_servicios),
    "asociacion": (("#5A9A4C", "#A8D08E", "#3A7234"), icon_vacio),
    "convocatorias": (("#F0C46C", "#FAE6B4", "#C2933A"), icon_convocatorias),
    "asesoramiento": (("#8FC7B8", "#D2ECE4", "#5E9E8C"), icon_asesoramiento),
    "maquinaria": (("#A9C97A", "#DCEBC4", "#7A9E4E"), icon_maquinaria),
    "zonas-naturales": (("#8CC0D6", "#D3EAF3", "#5B93AD"), icon_zonas_naturales),
    "agricultura-regenerativa": (("#C9B27A", "#EFE3C2", "#9C8450"), icon_agricultura_regenerativa),
    "certificacion": (("#D7E3B5", "#F3F7E6", "#A9BC7E"), icon_certificacion),
    "ciar": (("#D9A98C", "#F1D9C9", "#B07A5C"), icon_ciar),
    "club": (("#E59A72", "#F5C9B0", "#BF6E46"), icon_club),
    "ferias": (("#E8A0B4", "#F7D4DE", "#C06A84"), icon_ferias),
    "hazte-socio": (("#DFE8EF", "#F4FAFF", "#A3ABB0"), icon_hazte_socio),
    "dona": (("#EE9AAE", "#FAD3DC", "#C9667E"), icon_dona),
    "merchandising": (("#F08A3C", "#FBC79A", "#B5621E"), icon_merchandising),
}
SOLO_BURBUJA = {"hazte-socio", "dona", "merchandising"}  # solo se usan dentro de su esfera
CATEGORIES = {"producto": icon_producto, "servicio": icon_servicio, "empleo": icon_empleo, "otros": icon_otros}

if __name__ == "__main__":
    out = sys.argv[1]
    solo = set(sys.argv[2:])  # opcional: solo estas (p. ej. «club ferias»)
    for name, (pal, fn) in SECTIONS.items():
        if solo and name not in solo:
            continue
        ic = fn()
        if name not in SOLO_BURBUJA:
            save(ic, f"{out}/icono-{name}.png")
        save(sphere(pal, ic), f"{out}/burbuja-{name}.png")
    for name, fn in CATEGORIES.items():
        if solo:
            break
        save(fn(), f"{out}/icono-{name}.png")
    print("ok")
