"""Pueblos animados de Miguel (pueblos_animados/<pueblo>_tira.png, x1, 16 fotogramas): el mapa ya lleva el pueblo quieto,
así que de cada tira solo se guarda el trozo que cambia entre fotogramas (la gente que pasea), para que la app cargue poco.
También pone al día las piezas del mapa (scripts/art/piezas/<pueblo>.png = pueblos/x1 a ×2).
Uso: python3 scripts/art/pueblos_animados_recorte.py <carpeta AlVelAl_sprites>
     python3 scripts/art/pueblos_animados_recorte.py <carpeta AlVelAl_sprites_v2> --v2
Los pueblos que no vienen en el paquete no se tocan (el v3 del 16-12 solo trae Calasparra).
Con --v2 (paquete v2, 16-12: el doble de fotogramas a la mitad de ms) el pueblo quieto se saca de la pieza del mapa
(scripts/art/piezas/<pueblo>.png, que es pueblos/x1 a ×2) y las piezas no se tocan."""
import json, os, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]
V2 = "--v2" in sys.argv
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "public", "art", "mapa", "pueblos_animados")
PZ = os.path.join(HERE, "piezas")
os.makedirs(OUT, exist_ok=True)
info = json.load(open(os.path.join(SRC, "pueblos_animados", "pueblos_animados.json")))
# los pueblos que no vienen en el paquete se quedan como estaban (v3 solo trae Calasparra)
res = json.load(open(os.path.join(OUT, "pueblos_animados.json"))) if os.path.exists(os.path.join(OUT, "pueblos_animados.json")) else {}
for k, v in sorted(info.items()):
    fw, fh, n = v["frame_w"], v["frame_h"], v["frames"]
    tira = np.asarray(Image.open(os.path.join(SRC, "pueblos_animados", f"{k}_tira.png")).convert("RGBA"))
    fr = [tira[:, a * fw:(a + 1) * fw] for a in range(n)]
    if V2:
        pz = Image.open(os.path.join(PZ, f"{k}.png")).convert("RGBA")
        est = Image.fromarray(np.asarray(pz)[::2, ::2].copy(), "RGBA")
    else:
        est = Image.open(os.path.join(SRC, "pueblos", "x1", f"{k}.png")).convert("RGBA")
        est.resize((est.width * 2, est.height * 2), Image.NEAREST).save(os.path.join(PZ, f"{k}.png"))
    base = np.asarray(est)
    dx = 0
    if base.shape != fr[0].shape:
        # algún fotograma es un poco más ancho: se busca dónde encaja la quieta
        dy = fh - base.shape[0]
        best = None
        for dx_ in range(fw - base.shape[1] + 1):
            pad = np.zeros_like(fr[0]); pad[dy:dy + base.shape[0], dx_:dx_ + base.shape[1]] = base
            m = (fr[0] != pad).any(-1).mean()
            if best is None or m < best[0]:
                best = (m, dx_, pad)
        _, dx, base = best
    cambia = np.zeros(base.shape[:2], bool)
    for f in fr:
        cambia |= (f != base).any(-1)
    ys, xs = np.nonzero(cambia)
    if not len(ys):
        continue
    y0, y1 = max(0, ys.min() - 1), min(fh, ys.max() + 2)
    x0, x1 = max(0, xs.min() - 1), min(fw, xs.max() + 2)
    w, h = x1 - x0, y1 - y0
    out = np.zeros((h, w * n, 4), np.uint8)
    for a, f in enumerate(fr):
        out[:, a * w:(a + 1) * w] = f[y0:y1, x0:x1]
    Image.fromarray(out, "RGBA").save(os.path.join(OUT, f"{k}_tira.png"))
    res[k] = {"x": int(x0 - dx), "y": int(y0 - (fh - est.height)), "w": int(w), "h": int(h), "frames": n, "ms_por_frame": v["ms_por_frame"]}
    print(k, w, h)
json.dump(res, open(os.path.join(OUT, "pueblos_animados.json"), "w"), indent=1)
