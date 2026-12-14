"""Prueba de las piezas de cárcava: un barranco de 5 casillas con una curva y una cabecera en cada punta.

Uso: python3 scripts/art/prueba_carcavas.py salida.png [suelo]
Encaja las piezas igual que mapa_voxel.py (máscara de vecinas NE=1 SE=2 SO=4 NO=8) y las pinta sobre el suelo normal.
"""
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(HERE, "piezas", "carcavas")
LADO = {"NE": (0, -1), "SE": (1, 0), "SO": (0, 1), "NO": (-1, 0)}


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "prueba_carcavas.png"
    su = sys.argv[2] if len(sys.argv) > 2 else "estepa"
    barranco = {(1, 1), (2, 1), (3, 1), (3, 2), (3, 3)}
    # alrededor, el suelo normal (la superficie de la cárcava es la misma)
    llano = Image.open(os.path.join(HERE, "piezas", f"{su}_1.png")).convert("RGBA")
    im = Image.new("RGBA", (900, 560), (240, 239, 232, 255))
    for i, j in sorted(((i, j) for i in range(5) for j in range(5)), key=lambda c: c[0] + c[1]):
        t = llano
        if (i, j) in barranco:
            m = [x for x in LADO if (i + LADO[x][0], j + LADO[x][1]) in barranco]
            t = Image.open(os.path.join(P, f"carcava_{su}_{'-'.join(m)}.png")).convert("RGBA")
        im.alpha_composite(t, ((i - j) * 80 + 370, (i + j) * 40 + 60 - (t.height - 104)))
    im.save(out)


if __name__ == "__main__":
    main()
