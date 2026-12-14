"""Borra los trozos de profundidad (public/art/mapa/z) que no tocan el territorio:
fuera de él no anda nadie, así que no hacen falta. Uso: python3 mapa_podar_z.py <public/art/mapa> <proyeccion.json>"""
import json, os, sys
import numpy as np
from PIL import Image


def podar(out_dir, proj_path):
    P = json.load(open(proj_path))
    oj, rt, lp, T = P["casillas"]["oj"], P["rt"], P["lp"], P["tiles"]["size"]
    sg = np.asarray(Image.open(os.path.join(out_dir, "suelo.png")))
    typ, lev = sg[..., 0], sg[..., 1].astype(int)
    ii, jj = np.nonzero(typ > 0)
    x = (ii - (jj - oj)) * 80
    y = (ii + (jj - oj)) * 40 + rt - lev[ii, jj] * lp
    keep = set()
    for dx in (-160, 0, 160):
        for dy in (-320, -160, 0, 160):
            for c, r in zip(((x + dx) // T).tolist(), ((y + dy) // T).tolist()):
                keep.add(f"{c}_{r}")
    zdir = os.path.join(out_dir, "z")
    n = 0
    for f in os.listdir(zdir):
        if os.path.splitext(f)[0] not in keep:
            os.remove(os.path.join(zdir, f)); n += 1
    print("trozos de profundidad quitados", n, "quedan", len(os.listdir(zdir)))


if __name__ == "__main__":
    podar(sys.argv[1], sys.argv[2])
