"""Baldosa animada «barbecho_tractor»: un tractor rojo arando que va y vuelve por el surco de una casilla de barbecho.

Uso: python3 scripts/art/baldosa_tractor.py
Lee la casilla quieta (scripts/art/piezas/barbecho_arado_1.png) y el tractor (public/art/mapa/sprites/vida/animados/
tractor_rojo_arando*_tira.png, a ×2) y escribe public/art/mapa/sprites/animadas/barbecho_tractor_tira.png y su entrada
en animadas.json. Miguel (14-12): menos labradores y más tractores, cada uno dentro de su casilla.
"""
import json
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, "..", "..", "public", "art", "mapa", "sprites")
FW, FH, N, MS = 160, 128, 16, 230


def tira(nombre, fw):
    im = Image.open(os.path.join(PUB, "vida", "animados", nombre + "_tira.png")).convert("RGBA")
    fr = [im.crop((k * fw, 0, (k + 1) * fw, im.height)) for k in range(im.width // fw)]
    return [f.resize((f.width * 2, f.height * 2), Image.NEAREST) for f in fr]


def main():
    base = Image.open(os.path.join(HERE, "piezas", "barbecho_arado_1.png")).convert("RGBA")
    ida = tira("tractor_rojo_arando_hacia_izquierda", 38)          # hacia abajo a la izquierda (SO)
    vuelta = tira("tractor_rojo_arando_hacia_atras_izquierda", 38)  # de espaldas, hacia arriba a la derecha (NE)
    out = Image.new("RGBA", (FW * N, FH), (0, 0, 0, 0))
    # el surco de la pieza va de NE a SO: del lado NE al lado SO de la casilla (rombo 160 x 80, arriba en y = FH - 104)
    y0 = FH - 104
    a0, a1 = (110, y0 + 30), (52, y0 + 58)
    mitad = N // 2
    for k in range(N):
        fr = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
        fr.alpha_composite(base, (0, FH - base.height))
        if k < mitad:
            t = k / (mitad - 1); sp = ida[k % len(ida)]
        else:
            t = 1 - (k - mitad) / (mitad - 1); sp = vuelta[k % len(vuelta)]
        x = round((a0[0] + (a1[0] - a0[0]) * t) / 2) * 2
        y = round((a0[1] + (a1[1] - a0[1]) * t) / 2) * 2
        fr.alpha_composite(sp, (x - sp.width // 2, y - sp.height + 6))
        out.alpha_composite(fr, (k * FW, 0))
    out.save(os.path.join(PUB, "animadas", "barbecho_tractor_tira.png"), optimize=True)
    pj = os.path.join(PUB, "animadas", "animadas.json")
    d = json.load(open(pj))
    d["barbecho_tractor"] = {"frame_w": FW, "frame_h": FH, "frames": N, "ms_por_frame": MS}
    json.dump(d, open(pj, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
