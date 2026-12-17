"""Copia al repo las piezas del paquete AlVelAl_sprites_v4_tren.zip (Miguel, 16-12), cada una a su sitio de siempre.
Uso: python3 v4_preparar.py <carpeta del zip descomprimido>
- vías, cruces y antiguas estaciones (x2) → scripts/art/piezas/tren/ (se hornean en el mapa)
- estación de Guadix (animada, x1) y baldosas con tractor (x1) → public/art/mapa/sprites/animadas/ a x2, con su
  entrada en animadas.json (la casilla centrada y pegada abajo, como las demás animadas)
- tren, ciclista y camiones → public/art/mapa/sprites/tren/ y sprites/camiones/ (la app los pinta como los coches)
"""
import json, os, shutil, sys
import numpy as np
from PIL import Image

Z = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
PZ = os.path.join(HERE, "piezas", "tren")
SP = os.path.join(ROOT, "public", "art", "mapa", "sprites")
AN = os.path.join(SP, "animadas")
os.makedirs(PZ, exist_ok=True)
for sub in ("via_tren/x2", "via_verde/x2", "cruces/x2", "estaciones/x2"):
    for f in os.listdir(os.path.join(Z, sub)):
        shutil.copy(os.path.join(Z, sub, f), os.path.join(PZ, f))

info = json.load(open(os.path.join(AN, "animadas.json")))


def centrada_x2(tira, fw, fh, n):
    """Cada fotograma con la casilla en el centro (el vértice de abajo marca su centro) y a x2."""
    a = np.asarray(Image.open(tira).convert("RGBA"))
    f0 = a[:, :fw]
    fila = np.nonzero(f0[fh - 1, :, 3])[0]
    cx = (fila.min() + fila.max() + 1) / 2            # centro de la casilla (x1)
    med = int(np.ceil(max(cx, fw - cx)))
    W = 2 * med
    out = Image.new("RGBA", (W * n, fh))
    for k in range(n):
        fr = Image.fromarray(a[:, k * fw:(k + 1) * fw])
        out.paste(fr, (k * W + int(round(med - cx)), 0))
    return out.resize((out.width * 2, out.height * 2), Image.NEAREST), W * 2, fh * 2


# baldosas con tractor
BT = json.load(open(os.path.join(Z, "baldosas_tractor", "baldosas_tractor.json")))
for k, v in BT.items():
    im, w, h = centrada_x2(os.path.join(Z, v["archivo"]), v["frame_w"], v["frame_h"], v["frames"])
    im.save(os.path.join(AN, k + "_tira.png"))
    info[k] = {"frame_w": w, "frame_h": h, "frames": v["frames"], "ms_por_frame": v["ms_por_frame"]}
# estación de Guadix: 8 fotogramas a 220 ms
for o in ("NE-SO", "SE-NO"):
    src = os.path.join(Z, "estaciones", f"estacion_guadix_{o}_tira.png")
    fw, fh = 80, Image.open(src).height
    im, w, h = centrada_x2(src, fw, fh, Image.open(src).width // fw)
    im.save(os.path.join(AN, f"estacion_guadix_{o}_tira.png"))
    info[f"estacion_guadix_{o}"] = {"frame_w": w, "frame_h": h, "frames": im.width // w, "ms_por_frame": 220}
    # la quieta, para hornear el fotograma 0
    im.crop((0, 0, w, h)).save(os.path.join(PZ, f"estacion_guadix_{o}.png"))
json.dump(info, open(os.path.join(AN, "animadas.json"), "w"), ensure_ascii=False, indent=0)

# tren, ciclistas y camiones (x1, ancla en el centro de la base, como coches.json)
os.makedirs(os.path.join(SP, "tren"), exist_ok=True)
tren = {}
for f in sorted(os.listdir(os.path.join(Z, "tren"))):
    shutil.copy(os.path.join(Z, "tren", f), os.path.join(SP, "tren", f))
    im = Image.open(os.path.join(Z, "tren", f))
    k = f.replace("_tira.png", "")
    fr = 2
    tren[k] = {"frame_w": im.width // fr, "frame_h": im.height, "frames": fr, "ms_por_frame": 150}
json.dump({"_nota": "Tren (cabeza y cola) y ciclista, 4 direcciones (SE=i+, SO=j+, NO=i-, NE=j-), ancla en el centro de la base.",
           "tren": tren}, open(os.path.join(SP, "tren", "tren.json"), "w"), ensure_ascii=False, indent=0)
os.makedirs(os.path.join(SP, "camiones"), exist_ok=True)
for f in os.listdir(os.path.join(Z, "camiones")):
    shutil.copy(os.path.join(Z, "camiones", f), os.path.join(SP, "camiones", f))
# el trazado y las fuentes
shutil.copy(os.path.join(Z, "plano_tren", "plano_tren.json"), os.path.join(ROOT, "data", "mapa", "plano_tren.json"))
os.makedirs(os.path.join(HERE, "fuente", "v4"), exist_ok=True)
for f in os.listdir(os.path.join(Z, "fuente")):
    shutil.copy(os.path.join(Z, "fuente", f), os.path.join(HERE, "fuente", "v4", f))
for f in ("README.md", "PROMPT_CLAUDE_CODE_tren_y_vias_verdes.md", "tren_y_vias_verdes.json"):
    shutil.copy(os.path.join(Z, f), os.path.join(HERE, "fuente", "v4", f))
print("ok", len(BT), "baldosas con tractor,", len(tren), "tiras de tren")
