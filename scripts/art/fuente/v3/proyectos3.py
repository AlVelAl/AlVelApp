"""Hitos especiales, tanda 3 (16-12, tarde): centro de interpretación según la foto real (El Villar, Chirivel),
Paisajes sonoros con dos guitarristas y un equipo de grabación, y el Cortijos Film Festival con la pantalla
de cara al público y al espectador. Misma huella y formato que proyectos2: 2×2 baldosas, 8 estados + intermedios = 16."""
import os, sys, json, random, math
from PIL import Image
import vida as Vd
from vida import Sub, GENTE, frames
from pueblos import M
import proyectos2 as P2
from proyectos2 import suelo, P, ida_vuelta, tejado_dos_aguas, arbol, TOPZ, NF

M.update({'azulejoN': ('#463e56', '#363044', '#282434'), 'azulejoN2': ('#3e3650', '#2e2a3c', '#221e2e'),
          'letraB': ('#f4f2ee', '#e4e2de', '#c8c6c2'), 'piedraB': ('#efede6', '#dcdad2', '#bcbab2'),
          'losa': ('#d4cec4', '#c2bcb2', '#a29c94'), 'losa2': ('#ccc6bc', '#b8b2a8', '#989288'),
          'ramaS': ('#7c6858', '#66544a', '#4e4038'), 'farola': ('#8c949c', '#747c84', '#5c6268'),
          'pCielo': ('#9cd4f4', '#9cd4f4', '#7cb4d4'), 'pSol': ('#ffe070', '#ffe070', '#e0c050'),
          'pMonte': ('#78b858', '#78b858', '#5c9844'), 'pMonte2': ('#5c9c4c', '#5c9c4c', '#4c843c'),
          'pTierra': ('#d8a46c', '#d8a46c', '#b8844c'), 'pFig': ('#3c3044', '#3c3044', '#2c2434'),
          'pNube': ('#ffffff', '#ffffff', '#e4ecf4'), 'marcoN': ('#26242c', '#1c1a22', '#141218'),
          'bombilla': ('#fff3a8', '#ffe680', '#e8c860'), 'bombillaO': ('#b8ac80', '#a09670', '#847a5c'),
          'guitarra': ('#d08c48', '#b47038', '#905830'), 'mastil': ('#5c3c28', '#4c3020', '#3c2618'),
          'camara': ('#3c4048', '#2c3038', '#20242a'), 'recR': ('#ff4c3c', '#ff4c3c', '#c83028'),
          'microG': ('#a8a8a0', '#909088', '#787870'), 'cascos': ('#e05c3c', '#c04830', '#983824')})
TOPZ = TOPZ
E = lambda: 1 if Vd.ENTRE else 0

def arbol_desnudo(d, x, y, h=10, seed=0):
    """árbol de hoja caduca en invierno (como en la foto): tronco y ramas finas"""
    r = random.Random(seed)
    for z in range(TOPZ + 1, TOPZ + h): d.p(x, y, z, 'ramaS')
    for k in range(5):
        a = r.random() * 6.28; L = 2 + r.randrange(3); z0 = TOPZ + h - 4 + r.randrange(4)
        for t in range(1, L + 1): d.p(x + round(math.cos(a) * t), y + round(math.sin(a) * t), z0 + t, 'ramaS')

# ---------------------------------------------------------------- centro de interpretación (foto)
def centro_interpretacion(f):
    """Centro de Interpretación de la Agricultura Regenerativa «El Villar» (Chirivel), como en la foto: volumen blanco
    de cubierta plana, banda de cristal arriba, cuerpo delantero de azulejo morado oscuro con el rótulo en blanco, puerta
    retranqueada, plaza de losas, parterres de grava blanca con bordillo de ladrillo, árboles sin hoja y farola"""
    d = suelo(('hierba2', 'estepa', 'hierba'), 31)
    for i in range(0, 40):                                              # plaza de losas
        for j in range(0, 40):
            if i + j > 12: d.p(i, j, TOPZ, 'losa' if (i // 2 + j // 2) % 2 else 'losa2')
    X, Y, W, Dp, H = 4, 2, 28, 20, 15
    d.box(X, Y, TOPZ + 1, W, Dp, H, 'cal')                              # volumen blanco
    for i in range(W): d.p(X + i, Y + Dp - 1, TOPZ + H, 'blancoE'); d.p(X + i, Y, TOPZ + H, 'blancoE')
    for j in range(Dp): d.p(X + W - 1, Y + j, TOPZ + H, 'blancoE'); d.p(X, Y + j, TOPZ + H, 'blancoE')
    for i in range(1, W - 1):
        for j in range(1, Dp - 1): d.p(X + i, Y + j, TOPZ + H, 'grava')  # cubierta plana con peto
    for i in range(1, 19):                                              # banda de cristal alta (encima del cuerpo oscuro)
        for k in (11, 12, 13): d.p(X + i, Y + Dp - 1, TOPZ + k, 'cristal')
    for j in range(3, Dp - 3):
        for k in (11, 12): d.p(X + W - 1, Y + j, TOPZ + k, 'cristal')
    # cuerpo de azulejo oscuro adelantado, con el rótulo
    BX, BW, BY, BD, BH = X - 1, 19, Y + Dp - 2, 4, 10
    for i in range(BW):
        for j in range(BD):
            for k in range(BH):
                d.p(BX + i, BY + j, TOPZ + 1 + k, 'azulejoN' if (i // 2 + k // 2) % 2 else 'azulejoN2')
    # rótulo en blanco: una línea fina («Centro de interpretación») y debajo «EL VILLAR» en letras de 3 de alto
    for c_ in range(2, 16):
        if c_ % 4 != 1: d.p(BX + c_, BY + BD, TOPZ + 8, 'letraB')
    letras = ["X.X.X..X.X.X.X..XX.",
              "XX.X..XX.X.X.X..XX.",
              "X..XX..X..X.XX.XX.X"]
    for r_, row in enumerate(letras):
        for c_, ch in enumerate(row):
            if ch == 'X' and c_ < BW: d.p(BX + c_, BY + BD, TOPZ + 6 - r_, 'letraB')
    # puerta retranqueada a la derecha del cuerpo oscuro
    for i in range(20, 25):
        for k in range(8): d.pop((X + i, Y + Dp - 1, TOPZ + 1 + k), None); d.p(X + i, Y + Dp - 2, TOPZ + 1 + k, 'cristal' if i in (21, 22, 23) else 'pizarraN')
    for i in range(19, 26): d.p(X + i, Y + Dp - 1, TOPZ + 9, 'pizarraN')
    for j in range(4, 8):                                               # ventana en el lateral
        for k in range(3, 8): d.p(X + W - 1, Y + j, TOPZ + k, 'cristal')
    # parterre de grava blanca con bordillo de ladrillo, y otro más pequeño
    for (px, py, pw, pd) in ((20, 29, 14, 9), (2, 29, 9, 8)):
        for i in range(pw):
            for j in range(pd):
                borde = i in (0, pw - 1) or j in (0, pd - 1)
                d.p(px + i, py + j, TOPZ + (1 if borde else 0), 'ladr' if borde else ('piedraB' if (i * 7 + j * 3) % 5 else 'tierra'))
        for i in range(2, pw - 2, 3): d.p(px + i, py + pd // 2, TOPZ + 1, 'hierba')
    arbol_desnudo(d, 27, 33, 12, 1); arbol_desnudo(d, 36, 12, 12, 2); arbol_desnudo(d, 6, 33, 10, 3)
    for k in range(18): d.p(37, 27, TOPZ + 1 + k, 'farola')               # farola
    d.p(36, 27, TOPZ + 18, 'farola'); d.p(35, 27, TOPZ + 18, 'farola'); d.p(35, 27, TOPZ + 17, 'bombilla')
    # visitantes: una guía con un grupo que entra y sale
    x, ida = ida_vuelta(f, 30, 16)
    P(d, GENTE['tecnico_gorro'], x, 25, f, mir=ida)
    for k, nm in enumerate(('abuela_rodete_bolso', 'chico_gorra_turista', 'nina_coletas')):
        P(d, GENTE[nm], (x + 3 + 3 * k) if ida else (x - 3 - 3 * k), 26 + (k % 2) * 2, f + k, mir=ida)
    return dict(d)

# ---------------------------------------------------------------- paisajes sonoros
def guitarra(d, x, y, z, f, rasgueo=True):
    """guitarra cruzada delante del cuerpo de quien mira a +x: caja a su derecha (+y), mástil hacia -y"""
    d.box(x + 2, y + 1, z + 2, 1, 2, 2, 'guitarra'); d.p(x + 2, y + 1, z + 3, 'mastil')
    for k in range(1, 4): d.p(x + 2, y + 1 - k, z + 3, 'mastil')
    d.p(x + 2, y - 3, z + 3, 'marcoN')
    if rasgueo:                                                         # mano que rasguea: sube y baja
        dz = (f + E()) % 2 if not Vd.ENTRE else 0
        d.p(x + 3, y + 2, z + 2 + ((f % 2) if not Vd.ENTRE else 0), 'piel')

def paisajes_sonoros(f):
    """Paisajes sonoros de la resiliencia: dos personas tocando la guitarra en el campo, sentadas en pacas,
    y un equipo de grabación (cámara en trípode con piloto rojo, pértiga con micro, técnica de sonido con cascos)"""
    d = suelo(('hierba2', 'estepa', 'hierba', 'estepaD'), 32)
    for (x, y) in ((4, 4), (16, 3), (36, 4), (4, 18), (4, 32), (36, 34)): arbol(d, x, y, ('almV', 'almV2'), 6, 3, None, x * 7 + y)
    # músicos sentados en pacas, mirando a +x (hacia el equipo): se les ve la cara
    for k, (mx, my, nm) in enumerate(((13, 15, 'hombre_barba_chaleco'), (13, 24, 'chica_pelirroja_falda'))):
        d.box(mx - 1, my - 1, TOPZ + 1, 3, 4, 2, 'heno')
        P(d, GENTE[nm], mx, my, 0, z=TOPZ + 3)
        guitarra(d, mx, my, TOPZ + 3, f + k)
    d.box(17, 20, TOPZ + 1, 3, 2, 1, 'mastil'); d.box(18, 20, TOPZ + 1, 1, 2, 1, 'cascos')     # funda abierta
    # cámara en trípode y su operador detrás (de espaldas, mirando a -x)
    for k in range(6): d.p(27, 12, TOPZ + 1 + k, 'metal')
    d.p(26, 11, TOPZ + 1, 'metal'); d.p(28, 11, TOPZ + 1, 'metal'); d.p(27, 14, TOPZ + 1, 'metal')
    d.p(26, 11, TOPZ + 2, 'metal'); d.p(28, 11, TOPZ + 2, 'metal'); d.p(27, 13, TOPZ + 2, 'metal')
    d.box(26, 12, TOPZ + 7, 4, 2, 3, 'camara'); d.box(25, 12, TOPZ + 8, 1, 2, 1, 'cristal')
    if (f // 2) % 2 == 0: d.p(29, 13, TOPZ + 10, 'recR')                  # piloto de grabación
    P(d, GENTE['chico_gorra_turista'], 31, 12, 0, mir=True)
    # pértiga: la sujeta alguien de pie y el micro (peludo, gris) cuelga por encima de los músicos, balanceándose un poco
    P(d, GENTE['joven_coleta_mochila'], 23, 22, 0, mir=True)
    bz = TOPZ + 12 + (1 if (f // 2) % 2 and not Vd.ENTRE else 0)
    x0, y0, z0, x1, y1 = 22, 22, TOPZ + 7, 17, 20
    for t in range(7):
        q = t / 6
        d.p(round(x0 + (x1 - x0) * q), round(y0 + (y1 - y0) * q), round(z0 + (bz - z0) * q), 'farola')
    d.box(16, 20, bz - 1, 2, 1, 1, 'microG'); d.p(16, 20, bz - 2, 'microG')
    # técnica de sonido con cascos en una mesa plegable, con la grabadora; cable hasta la cámara
    d.box(22, 31, TOPZ + 3, 5, 3, 1, 'mesa')
    for (a, b) in ((22, 31), (26, 31), (22, 33), (26, 33)): d.box(a, b, TOPZ + 1, 1, 1, 2, 'metal')
    d.box(23, 32, TOPZ + 4, 2, 1, 1, 'camara'); d.p(24, 32, TOPZ + 5, 'recR' if (f // 2) % 2 == 0 else 'camara')
    P(d, GENTE['mujer_rizado_mochila'], 28, 31, 0, mir=True)
    for (a, b, c) in ((28, 31, 8), (28, 32, 8), (29, 31, 7), (29, 32, 7)): d.p(a, b, TOPZ + c, 'cascos')
    for t in range(0, 17): d.p(25 + t // 5, 14 + t, TOPZ, 'marcoN')          # cable
    # notas que suben de las guitarras
    ff = 2 * f + E()
    for k in range(2):
        z = TOPZ + 11 + ((ff + k * 6) % 10); x = 16 + ((ff + k) // 4) % 2; y = 15 + 9 * k
        d.p(x, y, z, 'nota'); d.p(x, y + 1, z + 1, 'nota')
    return dict(d)

# ---------------------------------------------------------------- cortijos film festival
def imagen_pantalla(u, v, f):
    """lo que se proyecta: paisaje del altiplano con el sol, una nube y una figura que cruza (u: 0..17 a lo ancho, v: 0..10 de abajo arriba)"""
    ff = 2 * f + E()
    fx = (ff // 2) % 20 - 1                                              # figura caminando
    if v <= 1: c = 'pTierra'
    elif v <= 3 + (1 if 4 <= u <= 9 else 0) + (1 if 6 <= u <= 7 else 0): c = 'pMonte2' if u < 8 else 'pMonte'
    else: c = 'pCielo'
    sx = 13 - (ff // 4) % 3
    if (u - sx) ** 2 + (v - 8) ** 2 <= 2: c = 'pSol'
    nx = (ff // 3) % 22 - 4
    if v in (7, 8) and nx <= u <= nx + 3 - (v == 8): c = 'pNube'
    if u == fx and v in (2, 3, 4): c = 'pFig'
    if u == fx + (1 if (ff // 2) % 2 else -1) and v == 2: c = 'pFig'
    return c

def cortijos_film(f):
    """Cortijos Film Festival: cine de verano en la era de un cortijo. Pantalla en su marco, de cara al público y a quien
    mira el mapa; sillas con espectadores de espaldas; proyector con su haz; guirnalda de bombillas"""
    d = suelo(('estepa', 'estepaD', 'tierra'), 33)
    for i in range(6, 40):                                               # la era (tierra apisonada)
        for j in range(14, 40): d.p(i, j, TOPZ, 'camino' if (i + j) % 5 else 'tierra')
    # cortijo blanco al fondo, con tejado de teja y la pancarta del festival
    X, Y, W, Dp, H = 2, 1, 22, 10, 9
    d.box(X, Y, TOPZ + 1, W, Dp, H, 'cal'); tejado_dos_aguas(d, X, Y, TOPZ + 1 + H, W, Dp, 'teja', 'tejaD', eje='x')
    for i in (4, 10, 16):
        for k in (3, 4): d.p(X + i, Y + Dp - 1, TOPZ + 1 + k, 'win'); d.p(X + i + 1, Y + Dp - 1, TOPZ + 1 + k, 'win')
    for k in range(5): d.p(X + 8, Y + Dp - 1, TOPZ + 1 + k, 'door')
    for i in range(2, 20): d.p(X + i, Y + Dp, TOPZ + 7, 'lonaR' if i % 4 else 'bombilla')
    arbol(d, 30, 4, ('encina', 'encina2') if 'encina2' in M else ('almV', 'almV2'), 6, 4, None, 5)
    # pantalla: plano perpendicular a x en x=7, mirando a +x (al público y al espectador)
    SX, SY0, SY1, SZ0, SZ1 = 7, 15, 33, TOPZ + 4, TOPZ + 15
    for y in range(SY0 - 1, SY1 + 1):
        for z in range(SZ0 - 1, SZ1 + 1): d.p(SX - 1, y, z, 'marcoN')     # trasera y marco
        d.p(SX, y, SZ0 - 1, 'marcoN'); d.p(SX, y, SZ1, 'marcoN')
    for z in range(SZ0 - 1, SZ1 + 1): d.p(SX, SY0 - 1, z, 'marcoN'); d.p(SX, SY1, z, 'marcoN')
    for y in range(SY0, SY1):
        for z in range(SZ0, SZ1): d.p(SX, y, z, imagen_pantalla(SY1 - 1 - y, z - SZ0, f))
    for y in (SY0 - 1, SY1):                                             # patas
        for z in range(TOPZ + 1, SZ0 - 1): d.p(SX - 1, y, z, 'madera')
    # público sentado en sillas, mirando a la pantalla (-x): se ven de espaldas
    rr = random.Random(4)
    nombres = [n for n in GENTE if n not in ('apicultor', 'tecnico_gorro')]
    k = 0
    for fila, sx in enumerate((14, 19, 24)):
        for sy in range(17, 32, 4):
            d.box(sx + 2, sy, TOPZ + 1, 1, 2, 3, 'madera'); d.box(sx, sy, TOPZ + 2, 2, 2, 1, 'madera')   # silla con respaldo
            if rr.random() < .85:
                z = TOPZ + 1 + (1 if (f + k) % 6 == 0 and not Vd.ENTRE else 0)   # alguno se recoloca
                P(d, GENTE[nombres[k % len(nombres)]], sx, sy, 0, mir=True, z=z)
            k += 1
    # proyector sobre una mesa detrás del público, con su haz hacia la pantalla
    d.box(31, 23, TOPZ + 1, 4, 3, 4, 'madera'); d.box(31, 23, TOPZ + 5, 3, 3, 2, 'camara'); d.p(30, 24, TOPZ + 6, 'bombilla')
    P(d, GENTE['hombre_calvo_carpeta'], 36, 24, 0, mir=True)
    # guirnalda de bombillas sobre la era, entre postes, que parpadea por tramos
    for (a, b) in ((36, 14), (36, 34)):
        for z in range(TOPZ + 1, TOPZ + 13): d.p(a, b, z, 'madera')
    for t in range(0, 21):                                               # del poste del fondo al de delante, por el lateral
        z = TOPZ + 12 - (1 if 5 < t < 15 else 0)
        d.p(36, 14 + t, z, ('bombilla' if (t + f) % 3 else 'bombillaO') if t % 2 == 0 else 'marcoN')
    for t in range(0, 12):                                               # y del cortijo al poste
        d.p(24 + t, 11 + t // 4, TOPZ + 11, ('bombilla' if (t + f) % 3 else 'bombillaO') if t % 2 == 0 else 'marcoN')
    return dict(d)


# ---------------------------------------------------------------- banco de maquinaria compartida
M.update({'estiercol': ('#7a5636', '#62442a', '#4c3420'), 'estiercol2': ('#8c6440', '#725032', '#5a3e26'),
          'aperoR': ('#d8463a', '#b8362c', '#902a22'), 'aperoN': ('#f08c28', '#d07018', '#a85810'),
          'aperoV': ('#4c9c48', '#3c803a', '#2e642c'), 'aperoA': ('#f0c830', '#d0a820', '#a88418'),
          'cartelBM': ('#2c6c3c', '#225630', '#1a4426')})

def tripuntal(d, x, y, z, ancho):
    """enganche de tres puntos (hacia -x) de un apero suspendido"""
    for j in (y + 1, y + ancho - 2): d.p(x - 1, j, z + 1, 'metal'); d.p(x - 2, j, z + 1, 'metal')
    d.p(x - 1, y + ancho // 2, z + 3, 'metal'); d.p(x - 2, y + ancho // 2, z + 3, 'metal'); d.p(x - 1, y + ancho // 2, z + 2, 'metal')

def esparcidor_estiercol(d, x, y):
    """remolque esparcidor de estiércol: caja cargada, rotores verticales detrás, dos ejes y lanza"""
    L, W = 13, 6
    for (a) in (x + 3, x + 6):
        for b in (y - 1, y + W): d.box(a, b, TOPZ + 1, 2, 1, 3, 'neum'); d.p(a, b, TOPZ + 2, 'llanta' if 'llanta' in M else 'metal')
    d.box(x, y, TOPZ + 3, L, W, 1, 'aperoV')
    for i in range(L):
        for k in range(3):
            d.p(x + i, y, TOPZ + 4 + k, 'aperoV'); d.p(x + i, y + W - 1, TOPZ + 4 + k, 'aperoV')
    for j in range(W): 
        for k in range(3): d.p(x, y + j, TOPZ + 4 + k, 'aperoV')
    rr = random.Random(7)
    for i in range(1, L - 1):
        for j in range(1, W - 1):
            for k in range(2 + (1 if rr.random() < .5 else 0) + (1 if 3 < i < 9 and 1 < j < 4 else 0)):
                d.p(x + i, y + j, TOPZ + 4 + k, 'estiercol' if (i + j + k) % 3 else 'estiercol2')
    for j in (y + 1, y + W - 2):                                         # rotores verticales con púas
        for k in range(6):
            d.p(x + L, j, TOPZ + 3 + k, 'metal')
            if k % 2 == 0: d.p(x + L + 1, j, TOPZ + 3 + k, 'metal'); d.p(x + L, j + (1 if j == y + 1 else -1), TOPZ + 3 + k, 'metal')
    for k in range(6): d.p(x + L, y + W // 2 - 1, TOPZ + 3 + k, 'aperoV'); d.p(x + L, y + W // 2, TOPZ + 3 + k, 'aperoV')
    for t in range(1, 5): d.p(x - t, y + W // 2, TOPZ + 3 - (1 if t > 3 else 0), 'metal')   # lanza
    d.p(x - 4, y + W // 2, TOPZ + 1, 'metal')                            # pie de apoyo

def pala(d, x, y, disco=False):
    """pala autocargable para el tractor: cazo con dientes (rejón) o con disco esparcidor debajo"""
    W = 6
    d.box(x, y, TOPZ + 1, 1, W, 4, 'aperoA')                             # trasera del cazo
    d.box(x, y, TOPZ + 1, 4, W, 1, 'aperoA')                             # fondo
    for j in (y, y + W - 1): d.box(x, j, TOPZ + 2, 3, 1, 2, 'aperoA')    # laterales
    if not disco:
        for j in range(y, y + W, 2): d.p(x + 4, j, TOPZ + 1, 'metal'); d.p(x + 5, j, TOPZ + 1, 'metal')   # dientes del rejón
    else:
        for i in range(-2, 3):                                           # disco esparcidor bajo el cazo
            for j in range(-2, 3):
                if i * i + j * j <= 5: d.p(x + 2 + i, y + W // 2 + j, TOPZ + 1, 'metal')
        d.box(x + 1, y + 1, TOPZ + 2, 2, W - 2, 1, 'aperoA'); d.p(x + 2, y + W // 2, TOPZ + 2, 'marcoN')
        d.box(x, y, TOPZ + 1, 4, W, 1, 'aperoA')
        for (a, b) in ((x, y), (x, y + W - 1), (x + 3, y), (x + 3, y + W - 1)): d.p(a, b, TOPZ, 'metal')
    d.p(x - 1, y + 1, TOPZ + 3, 'metal'); d.p(x - 1, y + W - 2, TOPZ + 3, 'metal')   # enganches de la pala

def trituradora(d, x, y):
    """trituradora de restos de poda: tolva, cuerpo con rotor y tubo de salida, sobre ruedas"""
    d.box(x, y, TOPZ + 2, 6, 5, 4, 'aperoN')
    d.box(x - 2, y, TOPZ + 4, 2, 5, 3, 'aperoN'); d.box(x - 3, y, TOPZ + 6, 1, 5, 2, 'aperoN')   # tolva de entrada
    d.box(x - 2, y + 1, TOPZ + 6, 2, 3, 1, 'marcoN')
    for k in range(5): d.p(x + 4, y + 2, TOPZ + 6 + k, 'metal')                                 # tubo de salida
    for t in range(3): d.p(x + 5 + t, y + 2, TOPZ + 10 + (1 if t else 0), 'metal')
    for b in (y - 1, y + 5): d.box(x + 2, b, TOPZ + 1, 2, 1, 3, 'neum')
    for t in range(1, 4): d.p(x + 6 + t, y + 2, TOPZ + 2, 'metal')
    d.p(x + 3, y + 4, TOPZ + 5, 'marcoN')

def desbrozadora(d, x, y, ancho):
    """desbrozadora de martillos suspendida: capó bajo y ancho (2,1 m / 2,3 m), rodillo trasero y enganche"""
    d.box(x, y, TOPZ + 1, 4, ancho, 3, 'aperoR')
    d.box(x, y, TOPZ + 4, 3, ancho, 1, 'aperoR')
    d.box(x + 4, y, TOPZ + 1, 1, ancho, 1, 'metal')                     # rodillo
    d.box(x, y + ancho // 2 - 1, TOPZ + 5, 2, 2, 1, 'metal')             # transmisión
    for j in (y, y + ancho - 1): d.box(x + 1, j, TOPZ + 1, 2, 1, 4, 'metal')
    tripuntal(d, x, y, TOPZ, ancho)

def banco_maquinaria(f):
    """Banco de maquinaria compartida: una nave a un lado y las máquinas del banco paradas al aire libre, en la explanada:
    esparcidor de estiércol, palas autocargables (rejón y disco esparcidor), trituradora y desbrozadoras de 2100 y 2300"""
    d = suelo(('grava', 'camino', 'estepa'), 34)
    for i in range(14, 40):
        for j in range(0, 40): d.p(i, j, TOPZ, 'grava' if (i * 3 + j) % 7 else 'camino')
    # nave a un lado (fondo izquierdo), abierta hacia la explanada
    X, Y, W, Dp, H = 1, 1, 12, 32, 11
    for i in range(W):
        for j in range(Dp):
            if i == 0 or j in (0, Dp - 1):
                for k in range(H): d.p(X + i, Y + j, TOPZ + 1 + k, 'bloque' if (k + j) % 6 else 'bloqueD')
    tejado_dos_aguas(d, X, Y, TOPZ + 1 + H, W, Dp, 'chapa', 'chapaD')
    for j in (0, 8, 16, 24, Dp - 1):
        for k in range(H): d.p(X + W - 1, Y + j, TOPZ + 1 + k, 'metal')
    for j in range(3, 30, 6): d.box(X + 1, Y + j, TOPZ + 1, 2, 3, 3, 'caja')                    # repuestos y herramientas
    d.box(X + 2, Y + 12, TOPZ + 1, 3, 4, 1, 'madera')
    d.box(X + W - 1, Y + 3, TOPZ + H - 2, 1, 10, 2, 'cartelBM')                                  # cartel del banco
    for j in range(4, 12, 2): d.p(X + W, Y + j, TOPZ + H - 1, 'letraB')
    # las máquinas, paradas en la explanada
    esparcidor_estiercol(d, 21, 2)
    pala(d, 19, 13); pala(d, 29, 13, disco=True)
    desbrozadora(d, 20, 22, 7); desbrozadora(d, 20, 31, 8)
    trituradora(d, 31, 28)
    # el encargado revisando las máquinas con su carpeta
    x, ida = ida_vuelta(f, 37, 27)
    P(d, GENTE['hombre_calvo_carpeta'], x, 21, f, mir=ida)
    return dict(d)

ESCENAS = {'centro_interpretacion_chirivel': (centro_interpretacion, 240), 'paisajes_sonoros': (paisajes_sonoros, 220),
           'festival_cortijos_film': (cortijos_film, 220), 'banco_de_maquinaria': (banco_maquinaria, 240)}

if __name__ == '__main__':
    out = '/home/claude/sp/v3/hitos_especiales'; os.makedirs(out, exist_ok=True)
    meta = {}
    for n in (sys.argv[1:] or list(ESCENAS)):
        fn, ms = ESCENAS[n]; fr = []
        for f in range(NF):
            Vd.ENTRE = False; fr.append(fn(f)); Vd.ENTRE = True; fr.append(fn(f))
        Vd.ENTRE = False
        imgs = frames(fr); w, h = imgs[0].size
        tira = Image.new('RGBA', (w * len(imgs), h), (0, 0, 0, 0))
        for k, im in enumerate(imgs): tira.paste(im, (k * w, 0))
        tira.save(f'{out}/{n}_tira.png')
        bg = []
        for im in imgs:
            b = Image.new('RGBA', (w * 2, h * 2), (158, 208, 232, 255)); b.alpha_composite(im.resize((w * 2, h * 2), Image.NEAREST)); bg.append(b.convert('P', palette=Image.ADAPTIVE))
        bg[0].save(f'{out}/{n}_vista.gif', save_all=True, append_images=bg[1:], duration=ms // 2, loop=0)
        meta[n] = {'archivo': f'hitos_especiales/{n}_tira.png', 'frame_w': w, 'frame_h': h, 'frames': len(imgs), 'ms_por_frame': ms // 2,
                   'huella': '2x2 baldosas', 'ancla': 'pegada al borde inferior; 160 px de ancho = 2×2 baldosas'}
        imgs[0].resize((w * 3, h * 3), Image.NEAREST).save(f'/tmp/{n}_f0.png'); print(n, w, h, flush=True)
    jp = f'{out}/hitos_especiales.json'
    old = json.load(open(jp)) if os.path.exists(jp) else {}
    old.update(meta); json.dump(old, open(jp, 'w'), indent=1, ensure_ascii=False)
