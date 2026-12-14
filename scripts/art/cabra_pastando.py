"""Cabra montés agachando la cabeza para comer (a partir del primer fotograma del sprite de Miguel).

Escribe animados/cabra_montes_pastando(_hacia_izquierda)_tira.png: 0 de pie, 1 media, 2 agachada.
Uso: python3 scripts/art/cabra_pastando.py
"""
import json, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", "vida")
meta = json.load(open(os.path.join(D, "animaciones.json")))
for suf, izq in (("", False), ("_hacia_izquierda", True)):
    src = Image.open(os.path.join(D, "animados", f"cabra_montes{suf}_tira.png")).convert("RGBA")
    w, h = 18, src.height
    f0 = src.crop((0, 0, w, h))
    if izq:
        f0 = f0.transpose(Image.FLIP_LEFT_RIGHT)
    out = []
    for dy in (0, 3, 6):
        f = f0.copy()
        if dy:
            # cabeza y cuernos: todo lo que está por encima del lomo (filas 0-8) y el hocico (a la derecha)
            arriba = f0.crop((0, 0, w, 9))
            hocico = f0.crop((12, 9, w, 16))
            f.paste((0, 0, 0, 0), (0, 0, w, 9))
            f.alpha_composite(hocico, (12, 9 + dy))
            f.alpha_composite(arriba, (2, dy))
        out.append(f.transpose(Image.FLIP_LEFT_RIGHT) if izq else f)
    tira = Image.new("RGBA", (w * 3, h), (0, 0, 0, 0))
    for k, f in enumerate(out):
        tira.paste(f, (k * w, 0))
    tira.save(os.path.join(D, "animados", f"cabra_montes_pastando{suf}_tira.png"))
    meta[f"animados/cabra_montes_pastando{suf}"] = {"frame_w": w, "frame_h": h, "frames": 3, "ms_por_frame": 400}
json.dump(meta, open(os.path.join(D, "animaciones.json"), "w"), indent=1)
