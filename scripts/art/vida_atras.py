"""Vistas «de espaldas» de los vehículos y caminantes del paquete de Miguel (scripts/art/fuente/vida.py).

El paquete solo trae dos vistas: hacia abajo a la derecha (+x) y hacia abajo a la izquierda (+y).
Aquí se giran los mismos vóxeles 180° para tener las que suben:
  <n>_hacia_atras            sube a la izquierda (−x)
  <n>_hacia_atras_izquierda  sube a la derecha (−y)
Uso: python3 scripts/art/vida_atras.py   (escribe en public/art/mapa/sprites/vida/animados y animaciones.json)
"""
import os, sys, json
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "fuente"))
os.chdir(os.path.join(HERE, "fuente"))
import vida as V

OUT = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", "vida")
meta_p = os.path.join(OUT, "animaciones.json")
meta = json.load(open(meta_p))

def gira(vox):
    return {(-x, -y, z): m for (x, y, z), m in vox.items()}

def guarda(nombre, imgs, dur):
    w, h = imgs[0].size
    tira = Image.new("RGBA", (w * len(imgs), h), (0, 0, 0, 0))
    for i, im in enumerate(imgs):
        tira.paste(im, (i * w, 0))
    tira.save(os.path.join(OUT, "animados", f"{nombre}_tira.png"))
    meta[f"animados/{nombre}"] = {"frame_w": w, "frame_h": h, "frames": len(imgs), "ms_por_frame": dur}

for n in ("tractor_rojo_arando", "tractor_verde", "tractor_azul", "cosechadora", "coche_rojo", "coche_azul",
          "furgoneta", "camion_cooperativa", "caminante", "agricultor_azada", "pastor", "ruta_estraperlo_fila"):
    fr = V.ANIMADOS[n]
    dur = meta[f"animados/{n}"]["ms_por_frame"]
    guarda(n + "_hacia_atras", V.frames([gira(f) for f in fr]), dur)
    guarda(n + "_hacia_atras_izquierda", V.frames([gira(V.transp(f)) for f in fr]), dur)
json.dump(meta, open(meta_p, "w"), indent=1)
print("hecho")
