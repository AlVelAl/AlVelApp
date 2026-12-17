"""Vehículos de los técnicos, más llamativos que el tráfico normal (misma escala y direcciones que coches.py):
- todoterreno del técnico de zonas naturales: verde AlVelAl con franja blanca, logo en la puerta, baca con cajas y rotativo naranja
- furgoneta del técnico agrícola: naranja con techo blanco, franja verde, logo y bandejas de plantones en la baca
4 fotogramas (ruedas ×2 y la luz que parpadea), 120 ms."""
import os, json
from PIL import Image
from vida import Sub, frames
from pueblos import M
import coches as C

M.update({'tecV': ('#3cb04c', '#2c9040', '#207030'), 'tecV2': ('#5cd06c', '#44b054', '#349040'),
          'furgN': ('#ff8c28', '#e87018', '#c05810'), 'rotaN': ('#ffb030', '#ff8c10', '#d86c08'),
          'rotaOff': ('#c88a48', '#a87038', '#885828'), 'logoB': ('#ffffff', '#f4f4f4', '#d8d8d8'),
          'cajaP': ('#b07c4c', '#946440', '#744c30'), 'planton': ('#6cc04c', '#54a03c', '#3c802c')})

def todoterreno_tecnico(f=0):
    d = Sub(); L, W = 10, 4
    C.ruedas(d, (1, 7), W, f)
    d.box(0, 0, 1, L, W, 3, 'tecV')
    d.box(0, 0, 2, L, 1, 1, 'logoB'); d.box(0, W - 1, 2, L, 1, 1, 'logoB')        # franja blanca
    d.p(5, W - 1, 3, 'logoB'); d.p(6, W - 1, 3, 'tecV2'); d.p(5, 0, 3, 'logoB'); d.p(6, 0, 3, 'tecV2')   # logo en las puertas
    d.box(2, 0, 4, 6, W, 1, 'lunaC'); d.box(4, 1, 4, 2, W - 2, 1, 'tecV')
    d.box(2, 0, 5, 6, W, 1, 'tecV')
    d.box(2, 1, 6, 2, 2, 1, 'cajaP')                                                # cajas de muestras en la baca
    on = f % 2 == 0
    d.p(6, 1, 6, 'rotaN' if on else 'rotaOff'); d.p(6, 2, 6, 'rotaOff' if on else 'rotaN')   # rotativo naranja
    if on: d.p(6, 1, 7, 'rotaN')
    else: d.p(6, 2, 7, 'rotaN')
    d.box(-1, 1, 2, 1, 2, 2, 'neum')                                                # rueda de repuesto
    d.p(L - 1, 0, 3, 'faro'); d.p(L - 1, W - 1, 3, 'faro'); d.p(L, 1, 2, 'baca'); d.p(L, 2, 2, 'baca')   # defensa
    d.p(0, 0, 3, 'piloto'); d.p(0, W - 1, 3, 'piloto')
    d.p(L - 2, 0, 5, 'baca'); d.p(L - 2, 0, 6, 'baca')                               # antena / snorkel
    return dict(d)

def furgoneta_tecnica(f=0):
    d = Sub(); L, W = 12, 5
    C.ruedas(d, (2, 9), W, f)
    d.box(0, 0, 1, L, W, 5, 'furgN')
    d.box(0, 0, 6, L - 2, W, 1, 'logoB')                                            # techo blanco
    d.box(L - 2, 0, 5, 2, W, 1, 'furgN')                                            # morro más bajo
    d.box(L - 2, 0, 4, 1, W, 1, 'lunaC'); d.box(L - 1, 0, 4, 1, W, 1, 'lunaC')     # parabrisas
    d.box(L - 3, 0, 4, 1, 1, 1, 'lunaC'); d.box(L - 3, W - 1, 4, 1, 1, 1, 'lunaC') # ventanillas
    d.box(0, 0, 2, L, 1, 1, 'tecV'); d.box(0, W - 1, 2, L, 1, 1, 'tecV')           # franja verde
    for (x, z) in ((4, 4), (5, 4), (4, 3), (5, 3), (6, 4)):                         # logo en los laterales
        d.p(x, 0, z, 'logoB'); d.p(x, W - 1, z, 'logoB')
    d.p(5, 0, 4, 'tecV'); d.p(5, W - 1, 4, 'tecV')
    for x in (2, 5):                                                                # bandejas de plantones
        d.box(x, 1, 7, 2, 3, 1, 'cajaP'); d.p(x, 1, 8, 'planton'); d.p(x + 1, 2, 8, 'planton'); d.p(x, 3, 8, 'planton')
    on = f % 2 == 0                                                                 # luces de emergencia parpadeando
    d.p(L - 1, 0, 2, 'rotaN' if on else 'faro'); d.p(L - 1, W - 1, 2, 'faro' if on else 'rotaN')
    d.p(L - 1, 1, 3, 'faro'); d.p(L - 1, W - 2, 3, 'faro')
    d.p(0, 0, 2, 'piloto' if on else 'rotaN'); d.p(0, W - 1, 2, 'rotaN' if on else 'piloto')
    return dict(d)

if __name__ == '__main__':
    out = '/home/claude/sp/v3/vehiculos_tecnicos'; os.makedirs(out, exist_ok=True)
    meta = {}; lam = []
    for n, fn, papel in (('todoterreno_tecnico_campo', todoterreno_tecnico, 'técnico de zonas naturales'),
                         ('furgoneta_tecnico_agricola', furgoneta_tecnica, 'técnico agrícola')):
        for dirn in ('SE', 'SO', 'NO', 'NE'):
            fr = frames([C.orienta(fn(f), dirn) for f in range(4)])
            w, h = fr[0].size; k = f'{n}_{dirn}'
            tira = Image.new('RGBA', (w * 4, h), (0, 0, 0, 0))
            for i, im in enumerate(fr): tira.paste(im, (i * w, 0))
            tira.save(f'{out}/{k}_tira.png')
            bg = [Image.new('RGBA', (w * 4, h * 4), (158, 208, 232, 255)) for _ in fr]
            for b, im in zip(bg, fr): b.alpha_composite(im.resize((w * 4, h * 4), Image.NEAREST))
            bg = [b.convert('P', palette=Image.ADAPTIVE) for b in bg]
            bg[0].save(f'{out}/{k}_vista.gif', save_all=True, append_images=bg[1:], duration=120, loop=0)
            meta[k] = {'archivo': f'vehiculos_tecnicos/{k}_tira.png', 'frame_w': w, 'frame_h': h, 'frames': 4, 'ms_por_frame': 120,
                       'vehiculo': n, 'papel': papel, 'direccion': dirn}
            lam.append(fr[0])
    json.dump({'nota': 'Direcciones como en coches.json: SE=+x (i+), SO=+y (j+), NO=-x, NE=-y. Ancla: centro de la base. '
                       '4 fotogramas: ruedas y luces que parpadean.', 'vehiculos': meta}, open(f'{out}/vehiculos_tecnicos.json', 'w'), indent=1, ensure_ascii=False)
    W_ = max(i.width for i in lam) + 6; H_ = max(i.height for i in lam) + 6
    c = Image.new('RGBA', (W_ * 4, H_ * 2), (158, 208, 232, 255))
    for k, im in enumerate(lam): c.alpha_composite(im, ((k % 4) * W_ + 3, (k // 4) * H_ + H_ - im.height - 3))
    os.makedirs('/home/claude/sp/v3/laminas', exist_ok=True)
    c.resize((c.width * 5, c.height * 5), Image.NEAREST).save('/home/claude/sp/v3/laminas/vehiculos_tecnicos.png')
    print(len(meta))
