"""Iconos nuevos de la leyenda del mapa (16-12), con el estilo de los demás (carteles 19 × 19 de color con dibujo claro):
técnico de zonas naturales (todoterreno), técnico agrícola (furgoneta), tren y vía verde (bici sobre traviesas).
Cada uno parte de un cartel del mismo color: se borra su dibujo y se pinta el nuevo.
Uso: python3 scripts/art/iconos_nuevos.py"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
IF = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", "interfaz")
DIBUJOS = {
    "tecnico_natural": ("restauracion", [
        "            ",
        "     ##     ",
        "   ######   ",
        "  ##  #  #  ",
        " ##   #   # ",
        "############",
        "############",
        "##  ####  ##",
        "  ##    ##  ",
        "            ",
        "            ",
        "            "]),
    "tecnico_agricola": ("banco_maquinaria", [
        "  # # #     ",
        " #######    ",
        " #######    ",
        " #  #  ##   ",
        " #  #   ##  ",
        "############",
        "############",
        "##  ####  ##",
        "  ##    ##  ",
        "            ",
        "            ",
        "            "]),
    "tren": ("banco_maquinaria", [
        "            ",
        " ########## ",
        "############",
        "#  #  #  # #",
        "#  #  #  # #",
        "############",
        "############",
        " ## #### ## ",
        "            ",
        "############",
        " #  #  #  # ",
        "            "]),
    "via_verde": ("restauracion", [
        "       ##   ",
        "   ##  #    ",
        "    ####    ",
        "  ### # ### ",
        " #  ## #   #",
        " #   # #   #",
        "  ###   ### ",
        "            ",
        "            ",
        "############",
        " #  #  #  # ",
        "            "]),
}


def hace(nombre, base, dib):
    for carpeta in ("carteles_sin_poste", "carteles"):
        im = np.array(Image.open(os.path.join(IF, carpeta, base + ".png")).convert("RGBA"))
        claro = (im[..., 0] > 200) & (im[..., 1] > 200) & (im[..., 2] > 180) & (im[..., 3] > 0)
        fondo = im[9, 3].copy()
        claro[:2] = False; claro[15:] = False; claro[:, :2] = False; claro[:, 15:] = False
        im[claro] = fondo
        color = np.array([250, 244, 228, 255], np.uint8)
        for y, fila in enumerate(dib):
            for x, ch in enumerate(fila):
                if ch == "#":
                    im[2 + y, 2 + x] = color
        Image.fromarray(im, "RGBA").save(os.path.join(IF, carpeta, nombre + ".png"))


for n, (b, d) in DIBUJOS.items():
    hace(n, b, d)
    print(n)
