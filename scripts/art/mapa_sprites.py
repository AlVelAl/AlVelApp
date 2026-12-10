"""Iconos de la leyenda del mapa (chinchetas por retorno), figuras animadas
(rebaños, gente, coches, animales) y avatares de los socios, en pixel art.

Uso: python3 mapa_sprites.py <carpeta public/art/mapa>
"""
import os, sys
import numpy as np
from PIL import Image
from common import hex2rgb

# Colores de cada retorno (los mismos que RETORNO_COLOR en src/lib/types.ts)
RET = {
    "natural": ("#4F833B", "#6FA352", "#2F5427"),
    "economico": ("#B8681E", "#D98B3A", "#7A4512"),
    "inspiracion": ("#3D6E93", "#5C90B8", "#24465F"),
    "social": ("#B24E2B", "#D06B45", "#6E2A17"),
    "noticia": ("#C9962A", "#E6B65A", "#7A5A12"),
    "proyecto": ("#6B4E8F", "#8C6FB0", "#3E2C5E"),
}

# Glifos de 12x12: «#» color claro, «+» sombra del glifo, «r» rojo, «g» verde, «y» amarillo, «b» marrón
G = {}
G["finca"] = """
.....gg.....
....g##g....
...g####g...
..g######g..
.g########g.
..#++##++#..
..#++##++#..
..########..
..###bb###..
..###bb###..
..###bb###..
............"""
G["finca_ganadera"] = """
............
...+.##.+...
..+######+..
.##########.
.##########.
.###b##b###.
.##########.
..###rr###..
...######...
...+....+...
...+....+...
............"""
G["finca_apicola"] = """
....y.y.....
.....##.....
...######...
..##++++##..
..########..
..##++++##..
..########..
..##++++##..
..########..
..#bbbbbb#..
............
............"""
G["finca_turistica"] = """
............
............
.#..........
.#..........
.#.rr.......
.#rrr#######
.###########
.###########
.#.........#
.#.........#
............
............"""
G["finca_educacion"] = """
............
............
.##.....##..
.###...###..
.#+##.##+#..
.#+######+#.
.#+##.##+#..
.###...###..
.##.....##..
............
............
............"""
G["finca_bodega"] = """
.....gg.....
....g.......
....##......
...####.....
..##.###....
..###.##....
...####.....
....###.....
.....#......
............
............
............"""
G["certificacion"] = """
....####....
..##.gg.##..
.#..gggg..#.
#..gggggg..#
#...gggg...#
#....bb....#
#....bb....#
.#..bbbb..#.
..##....##..
....####....
............
............"""
G["restauracion"] = """
.....##.....
....####....
...######...
....####....
...######...
..########..
...######...
..########..
.##########.
.....bb.....
.....bb.....
............"""
G["almendrehesa"] = """
...######...
..########..
..###++###..
...######...
.....bb.....
.....bb.....
.##..bb..##.
###.....###.
.##.....##..
..+.....+...
............
............"""
G["habitat"] = """
............
.##......##.
.##......##.
.##......##.
.##########.
.##########.
.##......##.
.##......##.
.##......##.
............
............
............"""
G["procesamiento"] = """
.........##.
.........##.
..#...#..##.
.###.###.##.
############
############
##++##++####
##++##++####
############
############
............
............"""
G["empresa"] = """
............
..########..
.##########.
.#+#+#+#+#+.
............
.##########.
.##+++#####.
.##+++#..##.
.##+++#..##.
.##########.
............
............"""
G["alvelal8000"] = """
....r.......
....rrr.....
....r.......
....#.......
...###......
..#####..#..
..######.##.
.#########..
.##########.
############
............
............"""
G["estraperlo"] = """
.....##.....
.....##.....
....###.....
...####.....
..#.###.....
....###.#...
....##.#....
...#..#.....
...#..#.....
..##..##....
............
............"""
G["orgullo_rural"] = """
.....#......
....###.....
...#####....
..##r#y##...
.##rr#yy##..
##rrr#yyy##.
##rrr#yyy##.
##rrr#yyy##.
............
............
............
............"""
G["coloquios"] = """
.....##.....
...######...
.##########.
############
.#.##..##.#.
.#.##..##.#.
.#.##..##.#.
.#.##..##.#.
############
############
............
............"""
G["regeneracion"] = """
.....#......
....###.....
...#####....
..###g###...
.###ggg###..
####ggg####.
###.ggg.###.
###.....###.
............
............
............
............"""
G["cortijos_film"] = """
..##..##....
.####.####..
.####.####..
..##..##....
############
##########.#
##########..
##########.#
############
............
............
............"""
G["paisajes_sonoros"] = """
.......###..
......#####.
......#####.
.....#####..
....#.###...
...#..##....
..#.........
.#..........
#...........
............
............
............"""
G["centro_interpretacion"] = """
############
.##########.
..#.#.#.#...
..#.#.#.#...
..#.#.#.#...
..#.#.#.#...
..#.#.#.#...
.##########.
############
............
............
............"""
G["maquinaria"] = """
............
....####....
....#..#....
....#..#....
.#########..
.##########.
.##########.
.##+##.##+#.
.#+++#.#+++.
..+++...+++.
............
............"""
G["alianza_educacion"] = """
............
..#...#...#.
.###.###.###
..#...#...#.
.###.###.###
#####################
.###.###.###
.#.#.#.#.#.#
.#.#.#.#.#.#
............
............
............"""
G["manifiesto"] = """
..########..
..#++++++#..
..########..
..#++++++#..
..########..
..#+++++##..
..########..
..#++++++#..
..########..
..g.........
.ggg........
............"""
G["cursos"] = """
.....rr.....
.....r......
...######...
..########..
.##########.
.#++#++#++#.
.##########.
.#++#..#++#.
.#++#..#++#.
.##########.
............
............"""
G["socio"] = """
....###.....
...#####....
...#####....
....###.....
..#######...
.#########..
.#########..
.##.###.##..
....#.#.....
....#.#.....
............
............"""
G["proyecto"] = """
.....#......
.....##.....
....####....
############
.##########.
..########..
...######...
..###..###..
..##....##..
.##......##.
............
............"""
G["noticia"] = """
............
.##########.
.#++++++++#.
.##########.
.#++#.####..
.#++#.....#.
.####.###.#.
.#.......#..
.##########.
............
............
............"""
G["plantacion"] = """
............
...gg..gg...
..gggg.ggg..
..ggggggg...
....ggg.....
.....b......
.....b......
...bbbbb....
..bbbbbbb...
............
............
............"""
G["evento"] = """
..#....#....
############
#rrrrrrrrrr#
############
#.#.#.#.#.##
############
#.#.#.#.#.##
############
#.#.#.#.....
############
............
............"""

# Qué retorno colorea cada chincheta
KIND_RET = {
    "finca": "natural", "finca_ganadera": "natural", "finca_apicola": "natural", "finca_turistica": "natural",
    "finca_educacion": "natural", "finca_bodega": "natural", "certificacion": "natural", "restauracion": "natural",
    "almendrehesa": "economico", "habitat": "economico", "procesamiento": "economico", "empresa": "economico",
    "alvelal8000": "inspiracion", "estraperlo": "inspiracion", "orgullo_rural": "inspiracion", "coloquios": "inspiracion",
    "regeneracion": "inspiracion", "cortijos_film": "inspiracion", "paisajes_sonoros": "inspiracion", "centro_interpretacion": "inspiracion",
    "maquinaria": "social", "alianza_educacion": "social", "manifiesto": "social", "cursos": "social", "socio": "social",
    "proyecto": "proyecto", "noticia": "noticia", "plantacion": "noticia", "evento": "noticia",
}

GLYPH = {"#": "#FFFCF4", "+": "#D9CFB8", "r": "#E4573D", "g": "#9BD26A", "y": "#F2C94C", "b": "#B98A5A"}


def glyph(rows):
    rows = [r[:12].ljust(12, ".") for r in rows.strip("\n").split("\n")]
    rows = (rows + ["." * 12] * 12)[:12]
    return rows


def pin(kind):
    base, light, dark = (hex2rgb(c) for c in RET[KIND_RET[kind]])
    W, H = 18, 22
    img = np.zeros((H, W, 4))
    # sombra en el suelo
    for x in range(6, 12):
        img[21, x] = [40, 40, 25, 90]
    # cuerpo redondeado 18x17
    for y in range(17):
        for x in range(W):
            corner = (y in (0, 16) and x in (0, 1, 16, 17)) or (y in (1, 15) and x in (0, 17))
            if corner:
                continue
            edge = y in (0, 16) or x in (0, 17) or (y in (1, 15) and x in (1, 16))
            if edge:
                img[y, x, :3] = dark
            elif y <= 2 or x <= 1:
                img[y, x, :3] = light
            elif y >= 14 or x >= 16:
                img[y, x, :3] = base * 0.85
            else:
                img[y, x, :3] = base
            img[y, x, 3] = 255
    # pico
    for i, y in enumerate(range(17, 21)):
        for x in range(6 + i, 12 - i):
            img[y, x, :3] = dark if x in (6 + i, 11 - i) else base * 0.85
            img[y, x, 3] = 255
    g = glyph(G[kind])
    for y in range(12):
        for x in range(12):
            ch = g[y][x]
            if ch != ".":
                img[y + 3, x + 3, :3] = hex2rgb(GLYPH[ch])
    return img


def sheet(frames, pal):
    """frames: lista de dibujos (listas de filas). Devuelve una tira horizontal."""
    h = max(len(f) for f in frames); w = max(max(len(r) for r in f) for f in frames)
    out = np.zeros((h, w * len(frames), 4))
    for i, f in enumerate(frames):
        off = h - len(f)
        for y, r in enumerate(f):
            for x, ch in enumerate(r):
                if ch != ".":
                    out[off + y, i * w + x, :3] = hex2rgb(pal[ch]); out[off + y, i * w + x, 3] = 255
    return out


SKIN = "#E7B48A"
OL = "#26201A"   # contorno de personajes y animales


def persona_frames(hat=False, staff=False):
    """Plantilla de persona de 7x12 con contorno, en dos pasos.
    Se pinta por partes (pelo/sombrero h, piel s, camisa c y su sombra C,
    pantalón p, calzado k, cayado t) para poder personalizarla más adelante."""
    top = [".ooooo.", "ohhhhho", ".ohsso.", ".ossso."] if hat else ["..ooo..", ".ohhho.", ".ohsso.", ".ossso."]
    body = ["oocccoo", "occcCco", "scccCcs", ".occCo."]
    a = top + body + [".opopo.", ".opopo.", ".okoko.", "......."]
    b = top + body + [".oppo..", "..opo..", "..oko..", "......."]
    if staff:
        a = [r + ("t" if 1 <= i <= 10 else ".") for i, r in enumerate(a)]
        b = [r + ("t" if 1 <= i <= 10 else ".") for i, r in enumerate(b)]
    return [a, b]


def persona(h, s, c, C, p, k, hat=False, staff=False):
    pal = {"o": OL, "h": h, "s": s, "c": c, "C": C, "p": p, "k": k, "t": "#8A5E37"}
    return (persona_frames(hat, staff), pal)


SPR = {
    "oveja": ([["..ooooo..", ".owwwwwoo", "owwwwwwko", "owwwwwwoo", ".owwwwo..", "..ko.ko.."],
               ["..ooooo..", ".owwwwwoo", "owwwwwwko", "owwwwwwoo", ".owwwwo..", ".ko...ko."]],
              {"o": OL, "w": "#F4EFE2", "k": "#4A3B2E"}),
    "oveja2": ([["..ooooo..", "oowwwwwo.", "okwwwwwwo", "oowwwwwwo", "..owwwwo.", "..ko.ko.."],
                ["..ooooo..", "oowwwwwo.", "okwwwwwwo", "oowwwwwwo", "..owwwwo.", ".ko...ko."]],
               {"o": OL, "w": "#E6DCC6", "k": "#4A3B2E"}),
    "perro": ([["o....o", "oo..oo", "okkkko", ".okko.", ".o..o."], ["o....o", "oo..oo", "okkkko", ".okko.", "o....o"]],
              {"o": OL, "k": "#6B4A2E"}),
    "pastor": persona("#7A5634", SKIN, "#7C8A4A", "#5E6C36", "#5A4A3C", "#3B2F25", hat=True, staff=True),
    "persona1": persona("#3B2F25", SKIN, "#3D6E93", "#2E5574", "#2E3540", "#26201A"),
    "persona2": persona("#B8681E", SKIN, "#B24E2B", "#8A3A20", "#4A3B2E", "#26201A"),
    "persona3": persona("#2B2B2B", "#C98E62", "#D9A441", "#B08330", "#3E5C2F", "#26201A", hat=True),
    "coche": ([["...oooo.....", "..orrrro....", ".orwwwrrro..", "orrrrrrrrrro", "orrrrrrrrrRo", "ooko ooooko".replace(" ", "o") + ".", "..o....o...."],
               ["...oooo.....", "..orrrro....", ".orwwwrrro..", "orrrrrrrrrro", "orrrrrrrrrRo", "ooooooooooo.", "..o....o...."]],
              {"o": OL, "r": "#C44A3A", "R": "#8E3328", "w": "#C8E2F5", "k": "#26261F"}),
    "coche2": ([["...oooo.....", "..obbbbo....", ".obwwwbbbo..", "obbbbbbbbbbo", "obbbbbbbbbBo", "ooooooooooo.", "..o....o...."],
                ["...oooo.....", "..obbbbo....", ".obwwwbbbo..", "obbbbbbbbbbo", "obbbbbbbbbBo", "ooooooooooo.", "..o....o...."]],
               {"o": OL, "b": "#F3EAD6", "B": "#C9BFA8", "w": "#8FB8D8"}),
    "furgoneta": ([[".oooooooo...", "ogggggggo...", "ogwwggggoooo", "oggggggggggo", "ogggggggggGo", "ooooooooooo.", "..o.....o..."],
                   [".oooooooo...", "ogggggggo...", "ogwwggggoooo", "oggggggggggo", "ogggggggggGo", "ooooooooooo.", "..o.....o..."]],
                  {"o": OL, "g": "#4F833B", "G": "#3A6229", "w": "#C8E2F5"}),
    "tractor": ([[".....ooooo..", ".....owwgo..", ".....owwgo..", "oooooogggo..", "ogggggggggo.", "ogggggggggoo", "okkoggggokkko", "okkkooooookkko"[:13], ".oo......ooo."],
                 [".....ooooo..", ".....owwgo..", ".....owwgo..", "oooooogggo..", "ogggggggggo.", "ogggggggggoo", "okkoggggokkko", "okkkooooookkko"[:13], ".oo.......oo."]],
                {"o": OL, "g": "#559A38", "w": "#C8E2F5", "k": "#3A3A34"}),
    "cabra": ([["o......", "ko.....", "okooooo", ".obbbbo", ".obbbbo", ".o.o.o."], ["o......", "ko.....", "okooooo", ".obbbbo", ".obbbbo", "o..o..o"]],
              {"o": OL, "k": "#5A3D25", "b": "#9C7A55"}),
    "pajaro": ([["k...k", ".k.k.", "..k.."], [".....", "kkkkk", "..k.."]], {"k": "#2B2B2B"}),
    "aguila": ([["bb.....bb", ".bbb.bbb.", "...bbb...", "....w...."], [".........", "bbbbbbbbb", "...bbb...", "....w...."]],
               {"b": "#5A3D25", "w": "#E6D9BC"}),
    "abeja": ([["yk"], ["ky"]], {"y": "#F2C94C", "k": "#26261F"}),
    "humo": ([[".gg.", "gggg", ".gg."], ["..gg", ".gg.", "gg.."]], {"g": "#E6E3DA"}),
}

# Avatares de los socios: la misma plantilla de persona (7x12) con sus colores
# y complementos. Así, más adelante, cada socio podrá combinar las piezas.
AVDEF = {
    "agricultora": dict(h="#6E4A2C", s=SKIN, c="#4F833B", C="#3A6229", p="#3D4A5C", k="#3B2F25"),
    "agricultor": dict(h="#D9B47E", s="#D9A07A", c="#3D6E93", C="#2E5574", p="#5A4A3C", k="#3B2F25", hat=True),
    "pastora": dict(h="#2B2B2B", s=SKIN, c="#B24E2B", C="#8A3A20", p="#5A4A3C", k="#3B2F25", staff=True),
    "apicultor": dict(h="#4A5360", s=SKIN, c="#F4F1E8", C="#D9D0BE", p="#D9D0BE", k="#3B2F25", hat=True),
    "nino": dict(h="#B8681E", s=SKIN, c="#D9A441", C="#B08330", p="#3D6E93", k="#B24E2B"),
    "tecnica": dict(h="#3B2F25", s="#C98E62", c="#6B4E8F", C="#523A70", p="#2E3540", k="#26261F"),
    "abuelo": dict(h="#B9B4A6", s=SKIN, c="#7A5634", C="#5E4127", p="#4A3B2E", k="#26261F", staff=True),
    "ciclista": dict(h="#F2C94C", s=SKIN, c="#C44A3A", C="#8E3328", p="#26261F", k="#26261F", hat=True),
}
AV = {}
AVPAL = {}
for _k, _d in AVDEF.items():
    _hat = _d.pop("hat", False); _staff = _d.pop("staff", False)
    _frames, _pal = persona(**_d, hat=_hat, staff=_staff)
    AV[_k] = _frames[0]
    AVPAL[_k] = _pal


def save(a, path):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA").save(path, optimize=True)


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(f"{out}/iconos", exist_ok=True)
    os.makedirs(f"{out}/vida", exist_ok=True)
    os.makedirs(f"{out}/avatares", exist_ok=True)
    for k in G:
        save(pin(k), f"{out}/iconos/{k}.png")
    for k, (frames, pal) in SPR.items():
        save(sheet(frames, pal), f"{out}/vida/{k}.png")
    for k, rows in AV.items():
        save(sheet([rows], AVPAL[k]), f"{out}/avatares/{k}.png")
    print("ok", len(G), len(SPR), len(AV))
