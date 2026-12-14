"""Iconos de la leyenda en pixel art: glifos 11×11 sobre un cartel con el color del retorno, con poste de madera."""
import os
from PIL import Image
RET={'natural':('#6c9c44','#4c7c34','#8cbc5c'),'economico':('#d49a3c','#a8742c','#f0bc5c'),
     'social':('#c45c44','#94402c','#e07c60'),'inspiracion':('#4c74b0','#34548c','#6c98d0'),
     'noticia':('#8c6cb0','#684c8c','#ac8cd0'),'neutro':('#7c7468','#5c544c','#9c9488')}
G={
'finca_agricola':"""
.....X.....
....XXX....
...XXXXX...
..XXXXXXX..
.XXXXXXXXX.
..X.....X..
..X.XX..X..
..X.XX..X..
..X.....X..
..XXXXXXX..
...........""",
'finca_ganadera':"""
...........
.XX.XXX.XX.
XXXXXXXXXXX
.XXXXXXXXX.
..XX.X.XX..
..XXXXXXX..
...XX.XX...
...XXXXX...
....XXX....
...........
...........""",
'finca_apicola':"""
...........
.XX.....XX.
X..X...X..X
X...X.X...X
.XX.XXX.XX.
...XXXXX...
..XX.X.XX..
..XXXXXXX..
..XX.X.XX..
...XXXXX...
.....X.....""",
'finca_turistica':"""
...........
X..........
X.XX.......
X.XX.......
XXXXXXXXXXX
XXXXXXXXXXX
X.........X
X.........X
...........
...........
...........""",
'finca_educacion':"""
...........
XXXX...XXXX
X..XX.XX..X
X.X.XXX.X.X
X..X.X.X..X
X.X.XX.XX.X
X..X.X.X..X
XXXXXXXXXXX
.....X.....
...........
...........""",
'finca_bodega':"""
.....XX....
....X......
...XXX.....
..XXXXX....
..X.X.XX...
...XXXXX...
...X.X.X...
....XXXX...
....X.X....
.....X.....
...........""",
'certificacion':"""
...XXXXX...
..XX...XX..
.X.......X.
.X.....X.X.
.X....X..X.
.X.X.X...X.
.X..X....X.
..XX...XX..
...XXXXX...
...X...X...
..X.....X..""",
'restauracion':"""
.....X.....
....XXX....
...XXXXX...
....XXX....
...XXXXX...
..XXXXXXX..
....XXX....
.XXXXXXXXX.
.....X.....
.....X.....
...XXXXX...""",
'almendrehesa':"""
...XX.XX...
..XXXXXXX..
.XXX.X.XXX.
..XXXXXXX..
.....X.....
.....X.....
..XXXX.....
.XXXXXX.X..
.XXXXXXX...
..X..X.....
...........""",
'habitat':"""
XX.......XX
XX.......XX
XX.......XX
XX.......XX
XXXXXXXXXXX
XXXXXXXXXXX
XX.......XX
XX.......XX
XX.......XX
XX.......XX
...........""",
'centro_procesamiento':"""
........XX.
........XX.
........XX.
.X...X..XX.
XXX.XXX.XX.
XXXXXXXXXXX
XXXXXXXXXXX
XX.XX.XX.XX
XXXXXXXXXXX
XXXXX.XXXXX
XXXXX.XXXXX""",
'empresa_asociada':"""
...........
XXXXXXXXXXX
X.X.X.X.X.X
XXXXXXXXXXX
.X.......X.
.X.XX.XXXX.
.X.XX.X..X.
.X.XX.XXXX.
.X.XX....X.
.XXXXXXXXX.
...........""",
'alvelal_8000':"""
....XXX....
....XXX....
.....X.....
X...XXX...X
.XXXXXXXXX.
.....X.....
....X.X....
...X...X...
...X...X...
..XX...XX..
...........""",
'ruta_estraperlo':"""
.....XX....
.....XX....
....XXX....
...X.XXX.X.
..X..XX.X..
.....XX..X.
....X.X..X.
...X..X..X.
..X...X..X.
.XX....X.X.
.........X.""",
'festival_orgullo_rural':"""
.....X.....
....XXX....
...XXXXX...
..XX.X.XX..
.XX..X..XX.
XXXXXXXXXXX
.X.......X.
.X.XX.XX.X.
.X.XX.XX.X.
.X.......X.
...........""",
'coloquios':"""
XXXXXXX....
X.....X....
X.X.X.X....
X.....X....
XXXX.XX....
...X..XXXXX
......X...X
......X.X.X
......X...X
......XX.XX
.......X...""",
'festival_regeneracion':"""
......XXXX.
......XXXX.
......X..X.
......X..X.
......X..X.
....XXX.XX.
...XXXXXXX.
...XXXX.XX.
....XX.....
...........
...........""",
'cortijos_film':"""
.XX..XX....
X..XX..X...
X..XX..X...
.XX..XX....
XXXXXXXX.X.
XXXXXXXXXX.
XXXXXXXXXX.
XXXXXXXX.X.
XXXXXXXX...
.X....X....
X......X...""",
'paisajes_sonoros':"""
....XXX....
...XXXXX...
...XXXXX...
...XXXXX...
.X.XXXXX.X.
.X..XXX..X.
..X.....X..
...XXXXX...
.....X.....
.....X.....
...XXXXX...""",
'centro_interpretacion':"""
.....X.....
...XXXXX...
.XXXXXXXXX.
XXXXXXXXXXX
.X.X.X.X.X.
.X.X.X.X.X.
.X.X.X.X.X.
.X.X.X.X.X.
XXXXXXXXXXX
XXXXXXXXXXX
...........""",
'banco_maquinaria':"""
...........
..XXX......
..X.X......
..X.XXXXX..
.XXXXXXXX..
.XXXXXXXXX.
XXX.XX.XXXX
X.X.XX.X.XX
XXX....XXXX
.X......XX.
...........""",
'alianza_educacion':"""
..X.....X..
.XXX...XXX.
..X..X..X..
.XXX.X.XXX.
X.X.XXX.X.X
..X..X..X..
.X.XXXXX.X.
.X..X.X..X.
....X.X....
...X...X...
...........""",
'manifiesto':"""
.XXXXXXXXX.
X.X.......X
.XXXXXXXXX.
..X.......X
..X.XXXX..X
..X.......X
..X.XXXXX.X
..X.......X
..X.XXX...X
.XXXXXXXXX.
X.X......X.""",
'cursos':"""
XXXXXXXXXXX
X.........X
X.XX..X...X
X...X..XX.X
X.XXX.....X
X.........X
XXXXXXXXXXX
.....X.....
....X.X....
...X...X...
...........""",
'socio_sin_finca':"""
....XXX....
...XXXXX...
...XXXXX...
....XXX....
...........
..XXXXXXX..
.XXXXXXXXX.
.XXXXXXXXX.
.XXXXXXXXX.
...........
...........""",
'plantacion':"""
.........X.
........XX.
...X...XX..
..XXX.XX...
...X..X....
...X.XX....
...XXXX....
..XXXXXX...
.XXXXXXXX..
...........
...........""",
'jornada':"""
.X.....X...
XXXXXXXXXX.
X........X.
XXXXXXXXXX.
X.X.X.X..X.
X........X.
X.X.X.X..X.
X........X.
X.X.XX...X.
XXXXXXXXXX.
...........""",
'evento':"""
.....X.....
.....X.....
....XXX....
XXXXXXXXXXX
.XXXXXXXXX.
..XXXXXXX..
...XXXXX...
...XX.XX...
..XX...XX..
..X.....X..
...........""",
}
GRANDES={  # 13×13, iconos de los 4 retornos (inspirados en los de la infografía de AlVelAl)
'natural':"""
.........XXX.
.......XXXXX.
.....XXXX.XX.
....XXX..XXX.
...XXX..XXXX.
...XX..XXXX..
..XX..XXXX...
..X..XXXX....
..X.XXXX.....
.X.XXX.......
.XXX.........
X............
.............""",
'economico':"""
......X......
.....XXX.....
....X.X.X....
.....XX......
......X..XXX.
......X.X.X.X
..XX.....XXX.
.XXXX....XXX.
.XX.XXX..X.X.
.XX...XXXXXX.
.XXXX....XX..
.XXXXXXXXX...
.............""",
'social':"""
.....XXX.....
.XX..XXX..XX.
XXXX.XXX.XXXX
XXXX.....XXXX
.XX..XXX..XX.
....XXXXX....
.XXXXXXXXXXX.
XXXXXXXXXXXXX
XXXXXXXXXXXXX
XXXX.XXX.XXXX
XXXX.XXX.XXXX
.............
.............""",
'inspiracion':"""
X.....X.....X
.X....X....X.
..X.......X..
.............
...XX...XX...
..XXXX.XXXX..
..XXXXXXXXX..
..XXXXXXXXX..
...XXXXXXX...
....XXXXX....
.....XXX.....
......X......
.............""",
}
CAT={  # categoría -> retorno
 'finca_agricola':'natural','finca_ganadera':'natural','finca_apicola':'natural','finca_turistica':'natural','finca_educacion':'natural',
 'finca_bodega':'natural','certificacion':'natural','restauracion':'natural',
 'almendrehesa':'economico','habitat':'economico','centro_procesamiento':'economico','empresa_asociada':'economico',
 'alvelal_8000':'inspiracion','ruta_estraperlo':'inspiracion','festival_orgullo_rural':'inspiracion','coloquios':'inspiracion',
 'festival_regeneracion':'inspiracion','cortijos_film':'inspiracion','paisajes_sonoros':'inspiracion','centro_interpretacion':'inspiracion',
 'banco_maquinaria':'social','alianza_educacion':'social','manifiesto':'social','cursos':'social','socio_sin_finca':'social',
 'plantacion':'noticia','jornada':'noticia','evento':'noticia'}
def rgb(h,a=255): return tuple(int(h[i:i+2],16) for i in (1,3,5))+(a,)
def glifo(txt): return [r for r in txt.strip('\n').split('\n')]
def cartel(nombre,ret,poste=True):
    base,osc,luz=RET[ret]; g=glifo(G[nombre]); n=len(g)
    S=n+6; H=S+(8 if poste else 2)
    im=Image.new('RGBA',(S+2,H),(0,0,0,0)); px=im.load()
    if poste:
        for y in range(S,S+7): px[S//2,y]=rgb('#945438'); px[S//2+1,y]=rgb('#6c3830')
        for x in range(S//2-2,S//2+4): px[x,S+7]=(0,0,0,60)
    for y in range(S):
        for x in range(S):
            c=base
            if x==0 or y==0: c=luz
            if x==S-1 or y==S-1: c=osc
            if (x in(0,S-1)) and (y in(0,S-1)): continue
            px[x,y]=rgb(c)
    for y in range(S-1): px[S,y+1]=(0,0,0,50)                  # sombra
    for x in range(1,S+1): px[x,S]=(0,0,0,50) if not poste or abs(x-S//2-.5)>1 else px[x,S]
    for j,row in enumerate(g):
        for i,ch in enumerate(row):
            if ch=='X': px[3+i,3+j]=rgb('#fffaf0')
    return im
def icono_retorno(ret,fondo=True,escala=1):
    base,osc,luz=RET[ret]; g=glifo(GRANDES[ret]); n=len(g); S=n+8
    im=Image.new('RGBA',(S,S),(0,0,0,0)); px=im.load()
    c=(S-1)/2
    for y in range(S):
        for x in range(S):
            d=((x-c)**2+(y-c)**2)**.5
            if fondo and d<=S/2-.3:
                col=base
                if d>S/2-1.5: col=osc if (x+y)>S-1 else luz
                px[x,y]=rgb(col)
    for j,row in enumerate(g):
        for i,ch in enumerate(row):
            if ch=='X': px[4+i,4+j]=rgb('#fffaf0' if fondo else base)
    return im
def burbuja(ret,d=17):
    """círculo para agrupar puntos (la app escribe el número encima)"""
    base,osc,luz=RET[ret]
    im=Image.new('RGBA',(d+1,d+1),(0,0,0,0)); px=im.load(); c=(d-1)/2
    for y in range(d):
        for x in range(d):
            r=((x-c)**2+(y-c)**2)**.5
            if r<=d/2-.3:
                px[x,y]=rgb('#fffaf0') if r>d/2-1.6 else rgb(base)
    return im
if __name__=='__main__':
    from sheet import sheet
    out='AlVelAl_sprites/interfaz'
    for sub in ('carteles','carteles_sin_poste','retornos','burbujas'): os.makedirs(f'{out}/{sub}',exist_ok=True)
    items=[]
    for n,ret in CAT.items():
        im=cartel(n,ret); im.save(f'{out}/carteles/{n}.png'); items.append((n,im))
        cartel(n,ret,False).save(f'{out}/carteles_sin_poste/{n}.png')
    ret_items=[]
    for r in GRANDES:
        a=icono_retorno(r); a.save(f'{out}/retornos/{r}.png'); icono_retorno(r,False).save(f'{out}/retornos/{r}_sin_fondo.png'); ret_items.append((r,a))
        burbuja(r).save(f'{out}/burbujas/{r}.png'); ret_items.append((r+' (grupo)',burbuja(r)))
    burbuja('noticia').save(f'{out}/burbujas/noticia.png')
    sheet(items,'AlVelAl_sprites/laminas/iconos_leyenda.png',cell=28,cols=7,scale=6,title='Iconos de la leyenda',bg=(250,244,228),txt=(70,60,50))
    sheet(ret_items,'AlVelAl_sprites/laminas/iconos_retornos.png',cell=24,cols=8,scale=7,title='Retornos y burbujas de agrupación',bg=(250,244,228),txt=(70,60,50))
