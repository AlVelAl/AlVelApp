"""Furgonetas para el tráfico (Miguel, 16-12, v4: «10 % furgonetas»), en el mismo estilo, escala, direcciones y formato
que los coches de sprites v2 (fuente/v4/coches.py). Se añaden a public/art/mapa/sprites/coches/ y a coches.json."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "fuente")); sys.path.insert(0, os.path.join(HERE, "fuente", "v3")); sys.path.insert(0, os.path.join(HERE, "fuente", "v4"))
from PIL import Image  # noqa: E402
import coches as C  # noqa: E402
from vida import Sub, frames  # noqa: E402


def furgoneta(color, f=0):
    d = Sub(); L, W = 10, 4
    C.ruedas(d, (1, 7), W, f)
    d.box(0, 0, 1, L, W, 4, color)                                # caja alta
    d.box(L - 3, 0, 4, 2, W, 1, 'lunaC')                          # parabrisas y ventanillas de delante
    d.box(0, 0, 5, L - 1, W, 1, color)                            # techo
    d.box(L - 1, 0, 1, 1, W, 3, color)                            # morro
    d.p(L - 1, 0, 2, 'faro'); d.p(L - 1, W - 1, 2, 'faro')
    d.p(0, 0, 2, 'piloto'); d.p(0, W - 1, 2, 'piloto')
    return dict(d)


OUT = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites", "coches")
J = os.path.join(OUT, "coches.json")
meta = json.load(open(J))
for cn in ("blanco", "gris", "azul", "rojo"):
    cm = C.COLORES[cn]
    for dirn in ("SE", "SO", "NO", "NE"):
        fr = frames([C.orienta(furgoneta(cm, f), dirn) for f in range(2)])
        w, h = fr[0].size; n = f"furgoneta_{cn}_{dirn}"
        tira = Image.new("RGBA", (w * 2, h), (0, 0, 0, 0))
        for k, im in enumerate(fr):
            tira.paste(im, (k * w, 0))
        tira.save(os.path.join(OUT, n + "_tira.png"))
        meta["coches"][n] = {"frame_w": w, "frame_h": h, "frames": 2, "ms_por_frame": 120, "modelo": "furgoneta",
                             "color": cn, "direccion": dirn}
json.dump(meta, open(J, "w"), ensure_ascii=False, indent=0)
print("ok")
