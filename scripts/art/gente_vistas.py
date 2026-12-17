"""Caminantes de la ruta del Estraperlo con los perfiles de GENTE del paquete v3 (Miguel, 16-12: más variedad de
edades, pieles, peinados, sombreros y ropa). De cada perfil salen las 4 vistas al andar, como los demás caminantes:
  gente_<perfil>                       baja a la derecha (+x)
  gente_<perfil>_hacia_izquierda       baja a la izquierda (+y)
  gente_<perfil>_hacia_atras           sube a la izquierda (−x)
  gente_<perfil>_hacia_atras_izquierda sube a la derecha (−y)
Uso: python3 scripts/art/gente_vistas.py   (escribe en public/art/mapa/sprites/vida/animados y animaciones.json)"""
import json, os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "fuente"))          # elementos.py
sys.path.insert(0, os.path.join(HERE, "fuente", "v3"))
os.chdir(os.path.join(HERE, "fuente", "v3"))
import vida as V  # noqa: E402

OUT = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", "vida")
meta_p = os.path.join(OUT, "animaciones.json")
meta = json.load(open(meta_p))
MS = 180


def gira(vox):
    return {(-x, -y, z): m for (x, y, z), m in vox.items()}


def guarda(nombre, imgs):
    w, h = imgs[0].size
    tira = Image.new("RGBA", (w * len(imgs), h), (0, 0, 0, 0))
    for i, im in enumerate(imgs):
        tira.paste(im, (i * w, 0))
    tira.save(os.path.join(OUT, "animados", f"{nombre}_tira.png"))
    meta[f"animados/{nombre}"] = {"frame_w": w, "frame_h": h, "frames": len(imgs), "ms_por_frame": MS}


for n in V.GENTE:
    fr = V.ANIMADOS["gente_" + n]
    nm = "gente_" + n
    guarda(nm, V.frames(fr))
    guarda(nm + "_hacia_izquierda", V.frames([V.transp(f) for f in fr]))
    guarda(nm + "_hacia_atras", V.frames([gira(f) for f in fr]))
    guarda(nm + "_hacia_atras_izquierda", V.frames([gira(V.transp(f)) for f in fr]))
    print(nm)
json.dump(meta, open(meta_p, "w"), indent=1, ensure_ascii=False)
