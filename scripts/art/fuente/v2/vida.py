"""Sprites animados (personas, ganado, vehículos, pájaros, nubes) y sprites de proyectos destacados e hitos del territorio.
Mismo estilo de vóxeles: lo pequeño (personas, animales, vehículos) se modela directamente a resolución de subvóxel."""
import os, math, random, json
from PIL import Image
import pueblos as P
from pueblos import V, M, D, TILE, subdividir
import pueblos_comarcas, baldosas   # cargan materiales
from elementos import copa, tronco
M.update({
 'neum':('#4a4250','#3a3240','#2c2632'),'llanta':('#d8d8e0','#b8b8c4','#9090a0'),
 'tractorR':('#f05848','#cc3c38','#9c2c30'),'tractorV':('#6cbc48','#4c9c3c','#347c30'),'tractorA':('#5c94d8','#4474b8','#345894'),
 'cocheB':('#f4f4f8','#d8d8e4','#acacbc'),'cocheR':('#f07060','#d04c48','#a03838'),'cocheAz':('#78b0e8','#5890d0','#4070a8'),
 'cosech':('#a8d048','#88b03c','#688c30'),'cosechY':('#ffe058','#f0c040','#c89828'),
 'piel':('#ffd0a8','#eeac84','#c88864'),'pielM':('#e0a070','#c07c54','#985c40'),
 'polvo':('#f0dcb8','#e0c8a0','#c0a880'),
 'lana':('#fffaf2','#ece4dc','#c8bcb4'),'cara':('#4a3a40','#3a2c34','#2c2028'),'cabraP':('#8c5c3c','#6c4430','#4c3024'),
 'tela1':('#f06878','#d04c5c','#a03848'),'tela2':('#ffd858','#f0b840','#c89028'),'tela3':('#78c8e8','#58a8d0','#3c88b0'),'tela4':('#a878e0','#8858c4','#6840a0'),
 'pantalla':('#ffffff','#f4f4fc','#d0d0e0'),'pizarraN':('#4c5460','#3c4450','#2c323c'),'blancoE':('#fafafa','#ececf0','#c8c8d0'),
 'vidrio':('#e4f4fc','#c4e0f0','#9cc0d8'),'aguaO':('#5c9cd0','#4880b8','#34649c'),
 'cobre':('#f8b878','#e08848','#b05838'),'papel':('#ffffff','#f0f0f4','#d0d0dc'),
 'metal':('#c8ccd8','#a8acbc','#808498'),'cuerda':('#a87c54','#8c6040','#684830'),
 'pielO':('#b88058','#966040','#74482e'),'pielC':('#ffe0c4','#f4c4a0','#d0a07c'),
 'peloN':('#463438','#36282c','#281c20'),'peloC':('#8c5634','#6c4028','#4c2c1c'),'peloR':('#f8d870','#e8b850','#c08c34'),
 'peloP':('#e07040','#c0542c','#943c20'),'peloG':('#e4e0dc','#c8c4c0','#a09c98'),'peloA':('#c49058','#a4703c','#7c5028'),
 'telaV':('#9cbc58','#7c9c44','#5c7c34'),'telaN':('#f8a050','#e08038','#b06028'),'telaRs':('#f8a8c0','#e088a4','#b86880'),
 'telaT':('#58c0b0','#40a094','#2c8074'),'telaM':('#b07858','#906040','#6c4830'),'vaquero':('#6c90c8','#5074ac','#3c5888'),
 'vaqueroO':('#4c5c84','#3c4a6c','#2c3854'),'cesta':('#d8a868','#bc8c4c','#946c38'),'fruta':('#f05848','#d03c38','#a02c2c'),
 'montes':('#d0a874','#b08858','#8c6a44'),'montesD':('#6c5038','#523c2c','#3c2c20'),'cuerno':('#8c7c6c','#6c5e52','#4c423a'),
})
# ---------- dibujo con encuadre común (para animaciones) ----------
def extents(vox):
    vis=[k for k in vox if not ((k[0]+1,k[1],k[2]) in vox and (k[0],k[1]+1,k[2]) in vox and (k[0],k[1],k[2]+1) in vox)]
    xs=[(x-y)*2 for x,y,z in vis]; ys=[(x+y)-z*2 for x,y,z in vis]
    return vis,min(xs),max(xs)+4,min(ys),max(ys)+4
def draw(vox,box=None):
    vis,x0,x1,y0,y1=extents(vox)
    if box: x0,x1,y0,y1=box
    im=Image.new('RGBA',(x1-x0,y1-y0),(0,0,0,0)); px=im.load(); cache={}
    for (x,y,z) in sorted(vis,key=lambda q:(q[0]+q[1]+q[2],q[2])):
        m=vox[(x,y,z)]
        if m not in cache: cache[m]=[tuple(int(c[i:i+2],16) for i in (1,3,5))+((150,) if m=='polvo' else (255,)) for c in M[m]]
        cols=cache[m]; sx=(x-y)*2-x0; sy=(x+y)-z*2-y0
        for r,row in enumerate(TILE):
            for c_,ch in enumerate(row):
                X,Y=sx+c_,sy+r
                if 0<=X<im.width and 0<=Y<im.height: px[X,Y]=cols['TLR'.index(ch)]
    return im
def frames(lista):
    """lista de dicts de vóxeles -> imágenes con el mismo encuadre"""
    ex=[extents(v)[1:] for v in lista]
    box=(min(e[0] for e in ex),max(e[1] for e in ex),min(e[2] for e in ex),max(e[3] for e in ex))
    return [draw(v,box) for v in lista]
ENTRE=False      # True = fotograma intermedio (piernas juntas, herramienta a medio camino) para animaciones más fluidas
def transp(vox): return {(y,x,z):m for (x,y,z),m in vox.items()}       # cambia la dirección +x -> +y
class Sub(dict):
    def p(s,x,y,z,m): s[(x,y,z)]=m
    def box(s,x,y,z,w,d,h,m):
        for i in range(w):
            for j in range(d):
                for k in range(h): s[(x+i,y+j,z+k)]=m
# ---------- personas (subvóxel: 2×2 de planta, 6 de alto) ----------
ROPAS=[('tela1','cocheAz'),('tractorV','tierraD'),('tela3','pizarraN'),('tela2','cocheAz'),('blancoE','tierraD'),('tela4','pizarraN'),('cocheR','tierraD')]
def persona(d,x,y,z,f=0,ropa=('tela1','cocheAz'),pelo='cara',piel='piel',sombrero=None,herr=None,agachado=False):
    cam,pan=ropa
    if not agachado:
        # piernas: en el fotograma 1 una adelanta y la otra atrasa (andando hacia +x)
        a,b=(0,0) if f%2==0 else (1,-1)
        if ENTRE: d.p(x,y,z,pan); d.p(x,y+1,z,pan)
        else: d.p(x+a,y,z,pan); d.p(x+b+1 if f%2 else x+1,y+1,z,pan)
        d.p(x,y,z+1,pan); d.p(x+1,y+1,z+1,pan); d.p(x+1,y,z+1,pan); d.p(x,y+1,z+1,pan)
        d.box(x,y,z+2,2,2,2,cam); zh=z+4
    else:
        d.box(x,y,z,2,2,1,pan); d.box(x,y,z+1,2,2,2,cam); zh=z+3
    d.box(x,y,zh,2,2,1,piel); d.p(x+1,y+1,zh,piel)
    d.box(x,y,zh+1,2,2,1,pelo if not sombrero else sombrero)
    if sombrero: d.box(x-1,y-1,zh+1,4,4,1,sombrero) if sombrero=='paja' else None
    if herr=='azada':
        d.p(x+2,y,z+2+f%2,'tronco'); d.p(x+2,y,z+1+f%2,'tronco'); d.p(x+3,y,z+f%2,'metal')
    if herr=='planton': d.p(x+2,y+1,z,'pino2'); d.p(x+2,y+1,z+1,'pino')
    if herr=='cayado': d.p(x+2,y,z,'tronco'); d.p(x+2,y,z+1,'tronco'); d.p(x+2,y,z+2,'tronco'); d.p(x+2,y,z+3,'tronco'); d.p(x+2,y,z+4,'tronco'); d.p(x+3,y,z+4,'tronco')
    if herr=='mochila': d.box(x-1,y,z+2,1,2,2,'tela2')
def anim_persona(ropa,n=4,**kw):
    out=[]
    for f in range(n):
        d=Sub(); persona(d,0,0,0,f,ropa,**kw); out.append(dict(d))
    return out
# ---------- animales ----------
def oveja(d,x,y,z,f=0,lana_='lana'):
    d.box(x,y,z+1,3,2,2,lana_); d.box(x,y+0,z+3,2,2,1,lana_)
    for (i,j) in ((0,0),(2,0),(0,1),(2,1)): d.p(x+i,y+j,z,'cara')
    hz=z+2 if f%2==0 else z+1                                   # pastando: baja la cabeza
    d.p(x+3,y,hz,'cara'); d.p(x+3,y+1,hz,'cara')
def cabra(d,x,y,z,f=0):
    d.box(x,y,z+1,3,2,2,'cabraP')
    for (i,j) in ((0,0),(2,0),(0,1),(2,1)): d.p(x+i,y+j,z,'cara')
    hz=z+3 if f%2==0 else z+2
    d.p(x+3,y,hz,'cabraP'); d.p(x+3,y+1,hz,'cabraP'); d.p(x+3,y,hz+1,'roca'); d.p(x+2,y+1,hz+1,'roca')
def perro(d,x,y,z,f=0):
    d.box(x,y,z+1,3,1,1,'tierra'); d.p(x,y,z,'cara'); d.p(x+2,y,z,'cara')
    d.p(x+3,y,z+2-(f%2),'tierra'); d.p(x-1,y,z+2,'tierraD')
def rebano(n_ovejas=7,seed=1,pastor=True,f=0):
    r=random.Random(seed); d=Sub()
    for i in range(n_ovejas):
        x,y=r.randrange(0,12),r.randrange(0,9)
        oveja(d,x,y,0,(f+i)%2,'lana' if r.random()>.12 else 'cabraP')
    if pastor:
        persona(d,-3,4,0,f,('pizarraN','tierraD'),sombrero='tierraD',herr='cayado'); perro(d,-2,9,0,f)
    return dict(d)

# ---------- gente variada (misma escala que persona: 2×2 de planta) ----------
def persona2(d,x,y,z,f=0,piel='piel',pelo='peloC',peinado='corto',sombrero=None,arriba='tela1',arriba2=None,abajo='vaquero',
             tipo='pantalon',extra=(),nino=False):
    """peinado: corto, largo, coleta, mono, calvo, rizado, coletas · sombrero: gorra, paja, boina, panuelo, gorro
    tipo: pantalon, corto, falda, vestido, peto · extra: mochila, bolso, cesta, baston, perro, carpeta, botijo"""
    a,b=(0,0) if f%2==0 else (1,-1)
    pie = piel if tipo in ('corto','falda','vestido') else abajo
    if tipo=='peto': pie=abajo
    # piernas (fila z animada) ------------------------------------------------
    if ENTRE: d.p(x,y,z,pie); d.p(x+1,y+1,z,pie) if False else d.p(x,y+1,z,pie)     # pies juntos (paso intermedio)
    else: d.p(x+a,y,z,pie); d.p(x+b+1 if f%2 else x+1,y+1,z,pie)
    if nino:
        tz=z+1; nt=1
    else:
        caderas = abajo if tipo in ('pantalon','peto') else ('vaquero' if False else None)
        if tipo in ('pantalon','peto'): d.box(x,y,z+1,2,2,1,abajo)
        elif tipo=='corto': d.box(x,y,z+1,2,2,1,abajo)
        elif tipo=='falda': d.box(x,y,z+1,2,2,1,abajo)
        elif tipo=='vestido': d.box(x,y,z+1,2,2,1,arriba)
        tz=z+2; nt=2
    if nino and tipo in ('falda','vestido'): d.box(x,y,z+1,2,2,1,arriba if tipo=='vestido' else abajo); tz=z+2; nt=0
    # torso ------------------------------------------------------------------
    for k in range(nt):
        col = arriba
        if arriba2 and k==0: col=arriba2                    # dos tonos: rayas / chaleco
        if tipo=='peto' and k==0: col=abajo
        d.box(x,y,tz+k,2,2,1,col)
    if tipo=='peto' and nt==2: d.p(x+1,y,tz+1,abajo); d.p(x+1,y+1,tz+1,abajo)   # tirantes del peto delante
    zh=tz+nt
    # cabeza -----------------------------------------------------------------
    d.box(x,y,zh,2,2,1,piel)
    top=pelo
    if peinado=='calvo': top=piel
    d.box(x,y,zh+1,2,2,1,top)
    if peinado!='calvo' or True:
        d.p(x,y,zh,pelo); d.p(x,y+1,zh,pelo)                # nuca
    if peinado=='largo': d.p(x,y,zh-1,pelo); d.p(x,y+1,zh-1,pelo); d.p(x+1,y+1,zh,pelo)
    if peinado=='coleta': d.p(x-1,y+1,zh,pelo); d.p(x-1,y+1,zh-1,pelo)
    if peinado=='coletas': d.p(x,y+2,zh,pelo); d.p(x,y-1,zh,pelo)
    if peinado=='mono': d.p(x,y,zh+2,pelo); d.p(x,y+1,zh+2,pelo)
    if peinado=='rizado': d.box(x-1,y,zh+1,1,2,1,pelo); d.p(x,y+2,zh+1,pelo); d.p(x,y,zh+2,pelo); d.p(x,y+1,zh+2,pelo); d.p(x+1,y+1,zh+2,pelo)
    # sombreros --------------------------------------------------------------
    if sombrero=='gorra': c='cocheR' if pelo!='peloP' else 'tela3'; c=extra_color(extra,'gorra',c); d.box(x,y,zh+1,2,2,1,c); d.p(x+2,y,zh+1,c); d.p(x+2,y+1,zh+1,c)
    if sombrero=='paja': d.box(x-1,y-1,zh+1,4,4,1,'paja'); d.box(x,y,zh+2,2,2,1,'paja')
    if sombrero=='boina': d.box(x,y,zh+1,2,2,1,'pizarraN'); d.p(x+1,y+1,zh+2,'pizarraN')
    if sombrero=='gorro': c=extra_color(extra,'gorro','tela4'); d.box(x,y,zh+1,2,2,1,c); d.p(x,y,zh+2,'blancoE')
    if sombrero=='panuelo':
        c=extra_color(extra,'panuelo','pizarraN'); d.box(x,y,zh+1,2,2,1,c); d.p(x,y,zh,c); d.p(x,y+1,zh,c); d.p(x,y,zh-1,c); d.p(x,y+1,zh-1,c)
    # complementos -----------------------------------------------------------
    for e in extra:
        if not isinstance(e,str): continue
        if e=='mochila': d.box(x-1,y,tz,1,2,max(nt,1),'telaN' if arriba!='telaN' else 'tela3')
        if e=='bolso': d.p(x,y+2,tz,'cuerda'); d.p(x+1,y+2,tz,'cuerda')
        if e=='cesta': d.box(x+1,y+2,tz-1,2,1,1,'cesta'); d.p(x+1,y+2,tz,'fruta'); d.p(x+2,y+2,tz,'tractorV')
        if e=='baston':
            for k in range(zh-z-1): d.p(x+2,y+1,z+k,'tronco')
        if e=='carpeta': d.p(x+2,y+1,tz,'papel'); d.p(x+2,y+1,tz+1,'papel')
        if e=='botijo': d.p(x+1,y+2,tz-1,'blancoE'); d.p(x+1,y+2,tz,'blancoE')
        if e=='perro':
            perro(d,x+4,y+3,z,f); d.p(x+2,y+2,tz,'cuerda'); d.p(x+3,y+3,z+1,'cuerda')
def extra_color(extra,clave,defecto):
    for e in extra:
        if isinstance(e,tuple) and e[0]==clave: return e[1]
    return defecto

GENTE={
 'agricultora_gorra':dict(piel='piel',pelo='peloC',peinado='coleta',sombrero='gorra',arriba='telaV',abajo='vaqueroO',tipo='peto'),
 'agricultor_paja_botijo':dict(piel='pielM',pelo='peloN',sombrero='paja',arriba='blancoE',abajo='telaM',extra=('botijo',)),
 'abuelo_boina_baston':dict(piel='pielC',pelo='peloG',peinado='calvo',sombrero='boina',arriba='blancoE',arriba2='telaM',abajo='vaqueroO',extra=('baston',)),
 'abuela_panuelo_cesta':dict(piel='piel',pelo='peloG',sombrero='panuelo',arriba='pizarraN',abajo='pizarraN',tipo='falda',extra=('cesta',)),
 'abuela_rodete_bolso':dict(piel='pielC',pelo='peloG',peinado='mono',arriba='tela4',abajo='pizarraN',tipo='falda',extra=('bolso',)),
 'joven_coleta_mochila':dict(piel='piel',pelo='peloR',peinado='coleta',arriba='tela3',abajo='vaquero',tipo='corto',extra=('mochila',)),
 'joven_rizado':dict(piel='pielO',pelo='peloN',peinado='rizado',arriba='telaN',abajo='vaqueroO'),
 'chica_largo_vestido':dict(piel='pielM',pelo='peloN',peinado='largo',arriba='telaRs',tipo='vestido'),
 'chica_pelirroja_falda':dict(piel='pielC',pelo='peloP',peinado='largo',arriba='blancoE',abajo='telaT',tipo='falda',extra=('bolso',)),
 'chico_gorra_turista':dict(piel='piel',pelo='peloA',sombrero='gorra',arriba='tela2',abajo='telaM',tipo='corto',extra=('mochila',('gorra','tela3'))),
 'hombre_barba_chaleco':dict(piel='pielM',pelo='peloC',arriba='blancoE',arriba2='telaM',abajo='vaqueroO'),
 'mujer_rodete_rayas':dict(piel='piel',pelo='peloC',peinado='mono',arriba='blancoE',arriba2='tela3',abajo='vaquero'),
 'senora_canosa_perro':dict(piel='pielC',pelo='peloG',peinado='corto',arriba='telaT',abajo='pizarraN',extra=('perro',)),
 'hombre_calvo_carpeta':dict(piel='pielO',pelo='peloN',peinado='calvo',arriba='tela4',abajo='pizarraN',extra=('carpeta',)),
 'pastora_panuelo':dict(piel='pielM',pelo='peloN',sombrero='panuelo',arriba='telaM',abajo='vaqueroO',extra=('baston',('panuelo','cocheR'))),
 'tecnico_gorro':dict(piel='piel',pelo='peloR',sombrero='gorro',arriba='telaN',abajo='vaqueroO',extra=('carpeta',('gorro','tractorV'))),
 'mujer_rizado_mochila':dict(piel='pielO',pelo='peloN',peinado='rizado',arriba='tractorV',abajo='telaM',tipo='falda',extra=('mochila',)),
 'apicultor':dict(piel='piel',pelo='peloC',sombrero='paja',arriba='blancoE',abajo='blancoE'),
 'nino_gorra':dict(piel='piel',pelo='peloA',sombrero='gorra',arriba='cocheR',abajo='vaquero',tipo='corto',nino=True,extra=(('gorra','tela2'),)),
 'nina_coletas':dict(piel='pielM',pelo='peloN',peinado='coletas',arriba='telaRs',tipo='vestido',nino=True),
 'nino_rizado':dict(piel='pielO',pelo='peloN',peinado='rizado',arriba='tela2',abajo='vaqueroO',nino=True),
 'nina_rubia_mochila':dict(piel='pielC',pelo='peloR',peinado='largo',arriba='tela3',abajo='telaRs',tipo='falda',nino=True,extra=('mochila',)),
}
def gente_anim(cfg,n=4):
    out=[]
    for f in range(n):
        d=Sub(); persona2(d,0,0,0,f,**cfg); out.append(dict(d))
    return out
def familia(f=0):
    d=Sub(); persona2(d,0,0,0,f,**GENTE['mujer_rodete_rayas']); persona2(d,0,3,0,f+1,**GENTE['nina_coletas'])
    persona2(d,-1,6,0,f,**GENTE['hombre_barba_chaleco']); return dict(d)
def grupo_charla(f=0):
    """tres vecinos charlando en la plaza (quietos, solo se mueven un poco)"""
    d=Sub()
    persona2(d,0,0,0,0,**GENTE['abuelo_boina_baston']); persona2(d,4,1,0,0,**GENTE['abuela_panuelo_cesta'])
    persona2(d,2,4,0,0,**GENTE['senora_canosa_perro']|dict(extra=()))
    if f%2: d.p(1,0,6,'blancoE')              # bocadillo de charla mínimo
    else: d.p(5,1,6,'blancoE')
    return dict(d)

def cabra_montes(d,x,y,z,f=0,largo=5):
    """macho de cabra montés: lomo pardo, patas, pecho y raya oscuros, gran cuerno en arco hacia atrás"""
    paso=f%4
    if ENTRE and paso in (1,3): paso=0
    for i,j in ((0,0),(largo-1,0),(0,1),(largo-1,1)):
        adel=(paso==1 and (i,j) in ((largo-1,0),(0,1))) or (paso==3 and (i,j) in ((0,0),(largo-1,1)))
        d.p(x+i+(1 if adel else 0),y+j,z,'montesD'); d.p(x+i,y+j,z+1,'montesD')
    d.box(x,y,z+2,largo,2,2,'montes')
    for i in range(1,largo-1): d.p(x+i,y+1,z+2,'montesD')          # raya del flanco
    d.p(x+largo-1,y,z+2,'montesD'); d.p(x+largo-1,y+1,z+2,'montesD') # pecho
    d.p(x-1,y,z+3,'montesD')                                         # rabo
    baja=(paso==2)                                                   # baja a ramonear
    d.box(x+largo-1,y,z+4,1,2,1,'montes')                            # cuello
    if baja: hx,hz=x+largo,z+3; d.box(x+largo,y,z+4,1,2,1,'montes')
    else: hx,hz=x+largo,z+5
    d.box(hx,y,hz,1,2,2,'montes'); d.p(hx+1,y,hz,'montesD'); d.p(hx+1,y+1,hz,'montesD')
    d.p(hx,y,hz-1,'montesD')                                         # barbita
    for cx,cz in ((0,2),(-1,3),(-2,4),(-3,4),(-4,3)):
        d.p(hx+cx,y,hz+cz,'cuerno')
# ---------- vehículos (orientados hacia +x) ----------
def rueda(d,x,y,z,r):
    for i in range(r):
        for k in range(r): d.p(x+i,y,z+k,'neum' if (i in(0,r-1) or k in(0,r-1)) else 'llanta')
def tractor(color='tractorR',f=0,polvo=True,arado=False):
    d=Sub()
    rueda(d,0,0,0,3); rueda(d,0,4,0,3); rueda(d,4,0,0,2); rueda(d,4,4,0,2)
    d.box(1,1,1,5,3,2,color); d.box(3,1,3,3,3,1,color)
    d.box(0,1,3,3,3,3,'win'); d.box(0,1,3,1,3,3,color); d.box(1,1,3,1,1,3,color); d.box(1,3,3,1,1,3,color)
    d.box(0,1,6,3,3,1,'blancoE'); d.p(5,2,4,'pizarraN'); d.p(5,2,5,'pizarraN')
    d.p(6,1,1,'llanta'); d.p(6,3,1,'llanta')
    if arado: d.box(-3,1,0,2,3,1,'metal'); d.p(-1,2,1,'metal')
    if polvo:
        rnd=random.Random(f)
        for _ in range(6): d.p(-2-rnd.randrange(4)-(3 if arado else 0),rnd.randrange(0,5),rnd.randrange(0,3),'polvo')
    return dict(d)
def coche(color='cocheR',f=0):
    d=Sub(); rueda(d,0,0,0,1); rueda(d,0,2,0,1); rueda(d,4,0,0,1); rueda(d,4,2,0,1)
    d.box(0,0,1,6,3,1,color); d.box(1,0,2,3,3,1,'win'); d.box(1,0,3,3,3,1,color); d.p(5,0,1,'cris'); d.p(5,2,1,'cris')
    if f%2: d.p(-1,1,1,'polvo')
    return dict(d)
def furgoneta(color='cocheB',f=0):
    d=Sub(); rueda(d,0,0,0,1); rueda(d,0,2,0,1); rueda(d,5,0,0,1); rueda(d,5,2,0,1)
    d.box(0,0,1,7,3,3,color); d.box(5,0,3,2,3,1,'win'); d.p(6,0,1,'cris'); d.p(6,2,1,'cris'); d.box(1,0,2,3,1,1,'tractorV')
    if f%2: d.p(-1,1,1,'polvo')
    return dict(d)
def camion(f=0):
    d=Sub()
    for xx in (0,2,7): rueda(d,xx,0,0,1); rueda(d,xx,3,0,1)
    d.box(0,0,1,6,4,4,'blancoE'); d.box(0,0,1,6,1,4,'tractorV'); d.box(6,0,1,3,4,3,'cocheAz'); d.box(8,0,3,1,4,1,'win')
    d.box(1,0,3,4,1,1,'almendra')
    if f%2: d.p(-1,1,1,'polvo'); d.p(-1,2,2,'polvo')
    return dict(d)
def cosechadora(f=0):
    d=Sub()
    rueda(d,1,0,0,3); rueda(d,1,5,0,3); rueda(d,6,0,0,2); rueda(d,6,5,0,2)
    d.box(0,1,1,8,4,4,'cosech'); d.box(5,1,5,3,3,3,'win'); d.box(5,1,8,3,3,1,'blancoE'); d.box(1,2,5,3,2,1,'cosechY')
    d.box(8,-2,0,2,10,2,'cosechY')
    for j in range(-2,8,2): d.p(9,j,2+(f%2),'cosechY')
    d.box(-3,4,4,3,1,1,'cosech')
    rnd=random.Random(f)
    for _ in range(5): d.p(-1-rnd.randrange(4),rnd.randrange(0,6),rnd.randrange(0,4),'polvo')
    return dict(d)
# ---------- 2D: pájaros, buitre, abejas, nubes ----------
def ave2d(f,col=(60,50,70,255)):
    shapes=[["X.....X",".X...X.","..XXX.."],["..XXX..",".X...X.","X.....X"],["XXXXXXX","..XXX..","......."]]
    s=shapes[f%3]; im=Image.new('RGBA',(7,3),(0,0,0,0))
    for j,row in enumerate(s):
        for i,ch in enumerate(row):
            if ch=='X': im.putpixel((i,j),col)
    return im
def bandada(f,n=5,seed=3):
    r=random.Random(seed); im=Image.new('RGBA',(48,26),(0,0,0,0))
    for i in range(n):
        x,y=r.randrange(0,40),r.randrange(0,22); im.alpha_composite(ave2d(f+i),(x,y))
    return im
def buitre(f):
    A=["................X.X................","..XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX..","XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX","X.X.X..XXXXXXXXXXXXXXXXXXXXX..X.X.X","...........XXXXXXXXXXXXX...........","..............XXXXXXX..............","...............XX.XX..............."]
    B=["................X.X................","XX..............XXX..............XX",".XXXXXXX.....XXXXXXXXX.....XXXXXXX.","..XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX..","...X.X.XXXXXXXXXXXXXXXXXXXXX.X.X...","..............XXXXXXX..............","...............XX.XX..............."]
    s=A if f%2==0 else B; im=Image.new('RGBA',(35,7),(0,0,0,0))
    for j,row in enumerate(s):
        for i,ch in enumerate(row):
            if ch=='X': im.putpixel((i,j),(92,64,52,255) if j<2 or (5<i<29) else (60,44,40,255))
    im.putpixel((17,0),(240,236,224,255)); im.putpixel((16,0),(240,236,224,255))
    return im
def abejas(f):
    r=random.Random(f); im=Image.new('RGBA',(18,14),(0,0,0,0))
    for i in range(5):
        x,y=r.randrange(1,15),r.randrange(1,12)
        im.putpixel((x,y),(255,214,64,255)); im.putpixel((x+1,y),(60,44,40,255)); im.putpixel((x,y-1),(230,244,255,200))
    return im
def nube(seed,w=72,h=30):
    r=random.Random(seed); im=Image.new('RGBA',(w,h),(0,0,0,0)); px=im.load()
    blobs=[(r.uniform(14,w-14),r.uniform(h*.45,h*.65),r.uniform(8,14)) for _ in range(6)]
    for y in range(h):
        for x in range(w):
            inside=any(((x-cx)/(rr*1.3))**2+((y-cy)/rr)**2<=1 for cx,cy,rr in blobs)
            if inside and y<h*.8:
                lit=any(((x-cx+3)/(rr*1.3))**2+((y-cy+3)/rr)**2<=1 for cx,cy,rr in blobs)
                px[x,y]=(255,255,255,215) if lit else (226,232,246,215)
    sh=Image.new('RGBA',(w,h),(0,0,0,0)); sp=sh.load()
    for y in range(h):
        for x in range(w):
            if px[x,y][3]: sp[x,y]=(20,40,30,38)
    return im,sh

# ================= PROYECTOS DESTACADOS E HITOS =================
def suelo_base(v,n,top=('hierba','hierba2'),seed=1,sub='tierra'):
    r=random.Random(seed)
    for x in range(n):
        for y in range(n):
            for z in (-2,-1): v.p(x,y,z,sub if (x+z)%4 else D(sub))
            v.p(x,y,0,r.choice(top))
def escena(fine,gente=(),S=2):
    """fine: V a escala fina; gente: funciones que dibujan en un Sub a escala subvóxel"""
    vox=subdividir(fine.v,S); d=Sub(vox)
    for g in gente: g(d)
    return dict(d)
def gente_en(lista,f=0):
    def g(d):
        for (x,y,z,ropa,kw) in lista: persona(d,x,y,z,f,ropa,**kw)
    return g
TOP=lambda v,x,y: 2*(max([k for (a,b,k) in v.v if a==x and b==y] or [0])+1)

def replantacion(f=0):
    v=V(); suelo_base(v,14,('estepa','estepaD','hierba2'),1)
    r=random.Random(2)
    for (x,y) in [(x,y) for x in range(2,13,3) for y in range(2,13,3)]:
        v.p(x,y,0,'surco'); v.p(x,y,1,'pino2' if r.random()<.6 else 'encina')
    for x in range(1,4): v.fbox(x,10,1,1,1,1,'maceta')
    gente=[(6,6,2,ROPAS[1],{'herr':'azada','sombrero':'paja'}),(14,10,2,ROPAS[0],{'herr':'planton','agachado':True}),
           (18,16,2,ROPAS[2],{'herr':'azada'}),(10,18,2,ROPAS[3],{'agachado':True,'herr':'planton'}),(20,6,2,ROPAS[5],{'herr':'azada'})]
    M['paja']=M['trigo2']
    return escena(v,[gente_en(gente,f)])
def indalo_lavandas():
    """AlVelAl 8000: el indalo (figura con los brazos abiertos sujetando el arco) dibujado con lavandas"""
    v=V(); n=30; suelo_base(v,n,('estepa','estepaD'),3)
    figura=["...XXXXX...",
            ".XX.....XX.",
            "X.........X",
            "X...XXX...X",
            "X...XXX...X",
            "X....X....X",
            "XXXXXXXXXXX",
            ".....X.....",
            ".....X.....",
            "....X.X....",
            "...X...X...",
            "..X.....X..",
            ".XX.....XX."]
    for j,row in enumerate(figura):
        for i,ch in enumerate(row):
            if ch=='X':
                x,y=3+i*2,2+j*2
                for (a_,b_) in ((0,0),(1,0),(0,1),(1,1)):
                    v.p(x+a_,y+b_,1,'lavanda'); v.p(x+a_,y+b_,2,'lavandaF' if (a_+b_+i)%2 else 'lavandinF')
    return escena(v)
def ruta_estraperlo(f=0):
    """fila de caminantes (Chirivel – Cúllar – Oria): sprite en fila para mover a lo largo del camino"""
    d=Sub()
    for i in range(6):
        persona(d,i*4,0,0,(f+i)%2,ROPAS[i%len(ROPAS)],herr='mochila' if i%2 else None,sombrero='tierraD' if i==0 else None)
    return dict(d)
def caminante(f): d=Sub(); persona(d,0,0,0,f,ROPAS[2],herr='mochila'); return dict(d)
def festival(tipo,f=0):
    v=V(); n=18; suelo_base(v,n,('hierba','hierba2','camino'),5)
    r=random.Random(9)
    if tipo=='orgullo_rural':                          # carpa morada con banderines
        for i in range(10):
            for j in range(8):
                h=4-max(abs(i-4.5),abs(j-3.5))//1.5
                for k in range(1,int(h)+4): 
                    if k>=4 or i in(0,9) or j in(0,7): v.p(3+i,3+j,k,'tela4' if (i+j)%2 else 'flores')
        for x in range(0,n,2): v.p(x,14,5,['tela1','tela2','tela3','tela4'][x%4])
    elif tipo=='regeneracion':                         # escenario con público
        v.fbox(2,2,1,12,6,2,'madera'); v.fbox(2,2,3,1,6,6,'metal'); v.fbox(13,2,3,1,6,6,'metal'); v.fbox(2,2,9,12,6,1,'pizarraN')
        v.fbox(3,2,3,10,1,5,'tela3'); v.p(5,5,3,'cara'); v.p(9,5,3,'cara')
        for x in range(1,15,3): v.p(x,1,10,['tela1','tela2','tela4','cris'][x%4])
    elif tipo=='cortijos_film':                        # cine de verano junto a un cortijo
        v.fbox(1,1,1,10,5,5,'cal'); 
        for k in range(4): 
            for i in range(-1,11-2*k): v.fbox(1+max(0,i),1+k,6+k,1,5-2*k if 5-2*k>0 else 1,1,'teja') if 5-2*k>0 else None
        v.fbox(12,2,1,1,1,9,'tronco'); v.fbox(17,2,1,1,1,9,'tronco'); v.fbox(12,1,4,6,1,6,'pantalla')
        for y in range(8,16,2):
            for x in range(10,17,2): v.p(x,y,1,'madera')
    elif tipo=='paisajes_sonoros':                     # músicos y micrófono en el campo
        for k in range(1,6): v.p(8,8,k,'metal')
        v.p(8,8,6,'pizarraN'); v.p(7,8,6,'pizarraN')
        v.fbox(4,4,1,2,1,2,'madera'); v.fbox(11,6,1,1,3,1,'madera')
    elif tipo=='coloquios':                            # corro de sillas bajo una encina
        tronco(v,9,9,1,3,1); copa(v,9.5,9.5,6,5,5,2.5,('encina2','encina'),4)
        for a in range(0,360,40):
            x=int(9+6*math.cos(math.radians(a))); y=int(9+6*math.sin(math.radians(a))); v.p(x,y,1,'madera'); v.p(x,y,2,'madera')
    gente=[]
    lugares={'orgullo_rural':[(4,30),(10,28),(16,30),(22,26),(28,30),(30,6),(32,14)],
             'regeneracion':[(8,20),(12,24),(16,20),(20,24),(24,20),(10,28),(18,28),(26,28),(14,8)],
             'cortijos_film':[(20,18),(24,18),(28,18),(20,22),(28,22),(24,26)],
             'paisajes_sonoros':[(10,10),(22,12),(18,22),(26,24),(12,26)],
             'coloquios':[(18,6),(30,12),(30,24),(18,30),(6,24),(6,12)]}[tipo]
    for i,(x,y) in enumerate(lugares):
        gente.append((x,y,2,ROPAS[i%len(ROPAS)],{}))
    return escena(v,[gente_en(gente,f)])
def centro_interpretacion():
    """Centro de Interpretación de la Agricultura Regenerativa (Chirivel): volumen cúbico blanco con franjas,
    cuerpo de pizarra oscura en la fachada, cristalera y árboles alrededor (según la foto de la memoria)"""
    v=V(); n=20; suelo_base(v,n,('grava','camino','hierba2'),7)
    v.fbox(3,3,1,13,10,7,'blancoE')
    for k in range(1,8,2): 
        for x in range(3,16): v.p(x,12,k,'cal')
        for y in range(3,13): v.p(15,y,k,'cal')
    v.fbox(3,3,8,13,10,1,'blancoE')
    v.fbox(3,9,1,6,5,6,'pizarraN')                                  # cuerpo de pizarra
    for i in range(3,9,2):
        for k in range(1,7): v.p(i,13,k,'win')
    v.fbox(10,12,1,4,1,4,'win'); v.fbox(10,12,5,4,1,1,'pizarraN')     # cristalera
    v.fbox(9,13,1,6,1,1,'cuerda') if False else None
    for (x,y) in ((17,2),(17,15),(2,16)): tronco(v,x,y,1,4,1); copa(v,x+.5,y+.5,7,2.6,2.6,2.2,('almV2','almV'),x)
    for x in range(10,19): v.p(x,17,1,'ladr')                       # jardinera de ladrillo
    v.fbox(4,13,4,4,1,1,'blancoE')                                  # rótulo
    return escena(v,[gente_en([(26,30,2,ROPAS[0],{}),(30,32,2,ROPAS[3],{})])])
def banco_maquinaria(f=0):
    v=V(); n=22; suelo_base(v,n,('camino','caminoD','grava'),8)
    v.fbox(1,1,1,10,14,7,'bloque')
    for k in range(4): 
        for i in range(-1,11-k*3):
            if i<k*3-1: continue
            for j in range(-1,15): v.p(1+i,1+j,8+k,'chapa' if j%2 else 'chapaD')
        if 10-k*6<=0: break
    for j in range(3,13): 
        for k in range(1,7): v.p(10,1+j,k,'hueco')
    d=Sub(subdividir(v.v,2))
    for (x,y,col) in ((28,6,'tractorR'),(28,18,'tractorV'),(30,30,'tractorA')):
        for (a,b,c),m in tractor(col,f,polvo=False).items(): d[(x+a,y+b,2+c)]=m
    return dict(d)
def almendrehesa(f=0):
    v=V(); n=20; suelo_base(v,n,('hierba','hierba2','estepa'),11)
    for (x,y) in ((4,4),(12,4),(4,13),(13,12)):
        tronco(v,x,y,1,4,1); copa(v,x+.5,y+.5,6,2.8,2.8,1.8,('almF','almF2'),x+y)
    d=Sub(subdividir(v.v,2))
    for (a,b,c),m in rebano(6,4,False,f).items(): d[(a+10,b+14,c+2)]=m
    return dict(d)
def centro_procesamiento():
    v=V(); n=20; suelo_base(v,n,('camino','grava'),12)
    v.fbox(2,2,1,12,14,8,'bloque'); 
    for k in range(5):
        for i in range(k*2-1,13-k*2):
            for j in range(-1,15): v.p(2+i,2+j,9+k,'chapaR' if j%2 else 'chapaRD')
        if 12-k*4<=0: break
    for k in range(1,6): v.p(13,7,k,'hueco'); v.p(13,8,k,'hueco'); v.p(13,9,k,'hueco')
    for (x,y) in ((16,4),(16,8),(17,12)): v.fbox(x,y,1,2,2,2,'madera'); v.fbox(x,y,3,2,2,1,'almendra')
    d=Sub(subdividir(v.v,2))
    for (a,b,c),m in camion().items(): d[(a+28,b+28,c+2)]=m
    return dict(d)
def alianza_educacion(f=0):
    v=V(); n=20; suelo_base(v,n,('hierba','hierba2'),13)
    v.fbox(2,2,1,12,8,6,'ocreW'); 
    for k in range(5):
        for i in range(k,12-k):
            for j in range(8): v.p(2+i,2+j,7+k,'teja' if j%2 else 'tejaD')
    for j in range(3,9,2): v.p(13,j,3,'win'); v.p(13,j,4,'win')
    for x in range(3,16,2):                                         # huerto escolar
        for y in range(13,18): v.p(x,y,0,'surco'); v.p(x,y,1,'almV' if (x+y)%2 else 'tomillo')
    kids=[(30,26,2,ROPAS[i],{}) for i in range(1)]+[(24,30,2,ROPAS[3],{}),(32,32,2,ROPAS[5],{}),(20,26,2,ROPAS[6],{})]
    return escena(v,[gente_en(kids,f)])
def manifiesto(f=0):
    v=V(); n=16; suelo_base(v,n,('camino','hierba'),14)
    v.fbox(6,6,1,4,2,2,'madera'); v.fbox(6,6,3,4,2,1,'pantalla'); v.p(7,6,4,'pizarraN')
    gente=[(10,16,2,ROPAS[0],{}),(16,16,2,ROPAS[2],{}),(22,14,2,ROPAS[4],{}),(18,22,2,ROPAS[5],{}),(10,22,2,ROPAS[3],{})]
    return escena(v,[gente_en(gente,f)])
def cursos(f=0):
    v=V(); n=18; suelo_base(v,n,('hierba','hierba2'),15)
    for i in range(14):                                             # carpa blanca
        for j in range(10):
            v.p(2+i,2+j,6,'blancoE')
    for (x,y) in ((2,2),(15,2),(2,11),(15,11)): v.fbox(x,y,1,1,1,5,'metal')
    v.fbox(4,2,1,6,1,4,'pizarraN')
    gente=[(8,10,2,ROPAS[3],{}),(12,16,2,ROPAS[0],{}),(18,16,2,ROPAS[1],{}),(24,16,2,ROPAS[5],{}),(14,20,2,ROPAS[2],{}),(20,20,2,ROPAS[6],{})]
    return escena(v,[gente_en(gente,f)])
def tecnico(d,x,y,z,f=0):
    persona(d,x,y,z,f,('cocheAz','tierraD'),sombrero='blancoE')
    d.p(x+2,y+1,z+3,'papel'); d.p(x+2,y+1,z+2,'papel'); d.p(x+2,y,z+3,'tractorV')     # carpeta con papeles
def certificacion(f=0):
    """certificación regenerativa: técnica de campo con sus papeles inspeccionando una finca (almendros con cubierta vegetal)"""
    v=V(); n=18; suelo_base(v,n,('hierba','hierba2','flores'),16)
    for (x,y) in ((3,3),(9,3),(15,3),(3,10),(15,10)):
        tronco(v,x,y,1,3,1); copa(v,x+.5,y+.5,5,2,2,1.5,('almV2','almV'),x+y)
    v.fbox(9,10,0,2,2,1,'surco'); v.p(9,10,1,'tierraD')                       # cata de suelo
    v.fbox(12,14,1,1,1,3,'tronco'); v.fbox(11,14,4,3,1,2,'madera'); v.p(12,14,5,'tractorV')
    d=Sub(subdividir(v.v,2))
    tecnico(d,22,24,2,f); persona(d,26,18,2,f,ROPAS[1],sombrero='paja')
    M['paja']=M['trigo2']
    return dict(d)
def almazara(nombre_cartel=True):
    """almazara / cooperativa de aceite (Hábitat): nave encalada con chimenea de ladrillo, olivar y depósitos"""
    v=V(); n=22; suelo_base(v,n,('camino','grava','hierba2'),17)
    v.fbox(2,2,1,12,14,8,'cal2'); pueblos_comarcas.cornisa(v,2,2,8,12,14)
    for k in range(7):
        for i in range(k-1,13-k):
            if i<k-1: continue
            for j in range(14): v.p(2+i,2+j,9+k,'teja' if j%2 else 'tejaD')
            if k>0 and k-1<i<12-k: v.p(2+i,15,9+k-1,'cal2')
        if 12-2*k<=0: break
    for j in range(4,15,3): v.p(13,j,5,'win'); v.p(13,j,6,'win')
    for k in range(5): v.p(7,15,k+1,'door'); v.p(8,15,k+1,'door')
    v.fbox(15,3,1,3,3,22,'ladr'); v.fbox(14,2,23,5,5,1,'ladrD')
    for k in range(1,23,4): v.fbox(15,3,k,3,3,1,'ladrD')
    for (x,y) in ((16,10),(16,14)): v.fbox(x,y,1,3,3,6,'metal'); v.fbox(x,y,7,3,3,1,'blancoE')
    d=Sub(subdividir(v.v,2))
    return dict(d)
def esencias_del_paisaje():
    """Esencias del Paisaje (Chirivel): destilería de aceites esenciales con alambique de cobre, campos de lavanda y romero"""
    v=V(); n=22; suelo_base(v,n,('hierba2','estepa'),40)
    v.fbox(2,2,1,10,9,6,'cal'); 
    for k in range(6):
        for i in range(k-1,11-k):
            if i<k-1: continue
            for j in range(9): v.p(2+i,2+j,7+k,'teja' if j%2 else 'tejaD')
            if k>0 and k-1<i<10-k: v.p(2+i,10,7+k-1,'cal')
        if 10-2*k<=0: break
    for k in range(4): v.p(6,10,k+1,'door'); v.p(7,10,k+1,'door')
    v.p(11,5,4,'win'); v.p(11,5,5,'win')
    v.fbox(13,3,1,4,4,1,'pied'); pueblos_comarcas.cupula(v,14.5,4.5,2,2.4,'cobre',None,linterna=False)   # alambique
    v.fbox(14,4,5,1,1,3,'cobre'); v.fbox(15,4,7,3,1,1,'cobre'); v.fbox(17,4,1,2,2,4,'metal')
    v.fbox(3,11,1,1,1,4,'tronco'); v.fbox(2,11,4,4,1,2,'madera'); v.p(3,11,5,'lavandaF'); v.p(4,11,5,'tractorV')   # cartel
    for y in range(13,21,2):
        for x in range(2,21):
            planta='lavanda' if x<11 else 'romero'
            v.p(x,y,1,planta); v.p(x,y,2,('lavandaF' if x<11 else 'romeroF') if (x+y)%2 else planta)
    return escena(v,[gente_en([(28,30,2,ROPAS[3],{'sombrero':'paja'})])])
# ---------- hitos del territorio ----------
def sabina_milenaria():
    """Monumento natural Sabina Albar (Chirivel, Sierra de María): sabina milenaria de tronco retorcido, con valla y cartel"""
    v=V(); n=20; suelo_base(v,n,('estepa','estepaD','hierba2'),21)
    for k in range(5):
        v.fbox(8,8,1+k,3,3,1,'troncoV'); 
    for p in ((7,9,1),(11,8,2),(9,11,1),(7,7,3),(11,11,3)): v.p(*p,'troncoV')
    for k in range(13):
        rr=max(1.2,(6.2*(1-abs(k-4)/9)))
        copa(v,9.5+math.sin(k)*.8,9.5+math.cos(k)*.6,5+k,rr,rr*.9,.9,('enebro','coscoja'),k,huecos=.18,motas=['enebroB'],motas_p=.03)
    for i in range(2,18):
        for (x,y) in ((i,2),(i,17),(2,i),(17,i)):
            if i%3==0: v.p(x,y,1,'madera'); v.p(x,y,2,'madera')
            v.p(x,y,2,'madera') if i%3 else None
    v.fbox(15,15,1,1,1,3,'madera'); v.fbox(14,16,3,3,1,2,'madera')
    return escena(v,[gente_en([(30,32,2,ROPAS[2],{'herr':'mochila'})])])
def santuario_saliente():
    """Santuario de la Virgen del Saliente, en la cima del Monte Roel (Sierra de las Estancias), en piedra toba"""
    v=V(); n=22
    for x in range(n):
        for y in range(n):
            h=int(max(0,9-math.hypot(x-11,y-11)*.85))
            for z in range(-2,h+1): v.p(x,y,z,'roca' if (z+x)%4 else 'rocaD')
            v.p(x,y,h,'hierba2' if (x*y)%5==0 else ('roca' if h>2 else 'estepa'))
    z=10
    for x in range(5,17):
        for y in range(5,17):
            for k in range(z-2,z): v.p(x,y,k,'roca')
            v.p(x,y,z-1,'grava')
    v.fbox(7,8,z,6,8,7,'toba'); v.fbox(5,10,z,10,4,7,'toba')              # planta de cruz latina
    for k in range(4):
        for i in range(k,6-k):
            for j in range(8): v.p(7+i,8+j,z+7+k,'teja' if j%2 else 'tejaD')
    pueblos_comarcas.cupula(v,9.5,11.5,z+10,2.4,'teja',None)
    v.fbox(13,9,z,4,4,12,'toba'); pueblos_comarcas.piramide(v,13,9,z+12,4,'teja')
    for k in range(4): v.p(9,15,z+k,'door'); v.p(10,15,z+k,'door')
    v.fbox(5,4,z,1,6,4,'cal'); v.fbox(5,4,z+4,1,6,1,'teja')                # hospedería
    return escena(v)
def cueva_letreros():
    """Cueva de los Letreros (Vélez Blanco): abrigo rocoso con el Indalo pintado"""
    v=V(); n=18; suelo_base(v,n,('estepa','hierba2'),22)
    for x in range(2,16):
        for y in range(2,8):
            for k in range(1,14-abs(x-9)//2): v.p(x,y,k,'roca' if (x+k)%3 else 'rocaD')
    for x in range(5,13):
        for k in range(1,6): v.v.pop((x,7,k),None); v.p(x,6,k,'rocaD')
    fig=[(9,6,9),(8,6,8),(10,6,8),(9,6,8),(7,6,7),(11,6,7),(9,6,7),(9,6,6),(8,6,5),(10,6,5)]
    for (x,y,z) in fig: v.p(x,7,z,'tractorR')
    for x in range(4,15): v.p(x,10,1,'madera') if x%2 else None
    return escena(v,[gente_en([(24,22,2,ROPAS[0],{'herr':'mochila'})])])
def dolmenes_gorafe():
    v=V(); n=20; suelo_base(v,n,('estepa','estepaD'),23)
    for (x,y) in ((3,3),(12,5),(6,13)):
        v.fbox(x,y,1,1,4,3,'piedD'); v.fbox(x+4,y,1,1,4,3,'piedD'); v.fbox(x,y+4,1,5,1,3,'piedD'); v.fbox(x-1,y-1,4,7,6,1,'pied')
        v.fbox(x-2,y-2,0,9,8,1,'tierra') if False else None
    return escena(v)
def carcavas_geoparque(n=34,seed=24,alto=14):
    """Cárcavas (badlands) del Geoparque de Granada: barrancos y crestas de margas con estratos de colores"""
    v=V(); r=random.Random(seed)
    for x in range(n):
        for y in range(n):
            cresta=abs(math.sin(x/2.6+math.sin(y/4)*1.2))*alto*.7+math.cos(y/3.1)*2.5+alto*.35
            borde=min(x,y,n-1-x,n-1-y)
            h=int(max(1,min(cresta,2+borde*2.2)))
            for z in range(-2,h): v.p(x,y,z,['tierra','estepa','tierraR','estepaD','caliza'][(z//2)%5])
            v.p(x,y,h,'estepa' if r.random()<.82 else r.choice(['esparto','esparto2']))
    return escena(v)
def embalse_negratin():
    """Embalse del Negratín: lámina de agua, presa de hormigón y orillas de estepa con el Jabalcón al fondo"""
    v=V(); n=24; r=random.Random(31)
    for x in range(n):
        for y in range(n):
            orilla=x+y+r.randint(-1,1)
            if orilla<20:   # agua
                for z in range(-3,0): v.p(x,y,z,'tierra')
                v.p(x,y,0,'aguaO' if (x*3+y)%7==0 else 'agua')
            else:
                h=min(5,(orilla-19)//2)
                for z in range(-3,h+1): v.p(x,y,z,'tierra' if z<h else ('estepa' if r.random()<.7 else 'esparto'))
            if x<6 and y<6: 
                h=int(10-math.hypot(x,y)*1.6)
                for z in range(0,h): v.p(x,y,z,'roca' if (x+z)%3 else 'rocaD')
    for i in range(10,24):
        x,y=i,30-i
        if 0<=y<n:
            for k in range(-3,6): v.p(x,y,k,'bloque'); v.p(x,y+1,k,'bloqueD'); v.p(x-1,y,k,'bloqueD')
            v.p(x,y,4,'metal') if i%2 else None
    return escena(v)
def yacimiento_orce():
    """Yacimientos de Orce (Venta Micena, Barranco León): excavación con cuadrícula y toldo"""
    v=V(); n=20; suelo_base(v,n,('estepa','estepaD'),25)
    for x in range(4,15):
        for y in range(4,14):
            v.v.pop((x,y,0),None); v.p(x,y,-1,'tierraR' if (x+y)%2 else 'tierra')
            if x%3==0 or y%3==0: v.p(x,y,0,'cuerda')
    for (x,y) in ((4,4),(14,4),(4,13),(14,13)): v.fbox(x,y,1,1,1,5,'metal')
    for x in range(4,15):
        for y in range(4,14): v.p(x,y,6,'tela2' if (x+y)%2 else 'blancoE')
    return escena(v,[gente_en([(14,14,0,ROPAS[4],{'agachado':True}),(20,18,0,ROPAS[1],{'agachado':True})])])
def pico_sagra():
    v=V(); n=24
    for x in range(n):
        for y in range(n):
            h=int(max(0,16-math.hypot(x-10,y-12)*1.2-abs(x-y)*.2))
            for z in range(-2,h+1): v.p(x,y,z,'roca' if (z+x)%4 else 'rocaD')
            v.p(x,y,h,'nieve' if h>10 else ('pino' if 3<h<8 and (x*y)%4==0 else ('roca' if h>0 else 'hierba')))
    return escena(v)
def fuentes_marques():
    """Fuentes del Marqués (Caravaca): torreón junto al manantial y la arboleda"""
    v=V(); n=20; suelo_base(v,n,('hierba','hierba2'),26)
    v.fbox(4,4,1,5,5,12,'pied'); pueblos_comarcas.cornisa(v,4,4,12,5,5)
    for k in (4,8): v.p(8,6,k,'win'); v.p(6,8,k,'win')
    for x in range(10,19):
        for y in range(8,14): v.p(x,y,0,'agua')
    for (x,y) in ((14,3),(3,15),(16,16)): tronco(v,x,y,1,6,1); copa(v,x+.5,y+.5,9,2.5,2.5,3,('chopo2','chopo'),x)
    return escena(v)
def _canon(n,seed,ancho=(9,14),veg='esparto',alto=11):
    v=V(); r=random.Random(seed)
    borde={x:(ancho[0]+r.randint(-1,1),ancho[1]+r.randint(-1,1)) for x in range(n)}
    for x in range(n):
        for y in range(n):
            a,b=borde[x]
            rio_=a<=y<=b
            if rio_:
                for z in range(-3,0): v.p(x,y,z,'grava')
                v.p(x,y,0,'aguaO' if (x+y)%5==0 else 'agua')
                continue
            dist=min(abs(y-a),abs(y-b))
            h=min(alto if y<a else 3,2+dist*3)+r.randint(-1,1)   # orilla delantera baja para ver el río
            for z in range(-3,h): v.p(x,y,z,'roca' if (z//2+x)%3 else 'rocaD')
            v.p(x,y,h,r.choice(['hierba2',veg,'roca','hierba']))
            if r.random()<.08 and dist>1: v.p(x,y,h+1,'pino'); v.p(x,y,h+2,'pino2')
    return v
def canon_almadenes():
    """Cañón de Almadenes: el río Segura encajado entre paredes calizas (Calasparra – Cieza)"""
    return escena(_canon(24,32,(9,13),'esparto'))
def banos_zujar():
    v=V(); n=20; suelo_base(v,n,('caliza','calizaD'),27)
    for x in range(4,15):
        for y in range(5,13):
            v.v.pop((x,y,0),None); v.p(x,y,-1,'cup' if (x+y)%3 else 'agua')
    for x in range(3,16): v.p(x,4,1,'caliza'); v.p(x,13,1,'caliza')
    v.fbox(2,15,1,8,4,4,'cal'); v.fbox(2,15,5,8,4,1,'teja')
    return escena(v)
def pasarela_castril():
    """Pasarela del río Castril: pasarela de madera colgada sobre el río, entre paredes de roca y pinar"""
    v=_canon(22,33,(8,12),'pino',9)
    for x in range(22):
        v.p(x,10,4,'madera'); v.p(x,11,4,'madera')
        if x%3==0: v.p(x,10,5,'cuerda'); v.p(x,11,5,'cuerda')
        for k in range(1,4):
            v.v.pop((x,10,k),None); v.v.pop((x,11,k),None)
    return escena(v,[gente_en([(14,20,10,ROPAS[2],{'herr':'mochila'}),(26,20,10,ROPAS[0],{})])])

ANIMADOS={
 'caminante':[caminante(f) for f in range(4)],
 'agricultor_azada':anim_persona(ROPAS[1],4,herr='azada',sombrero='paja'),
 'pastor':anim_persona(('pizarraN','tierraD'),4,herr='cayado',sombrero='tierraD'),
 'ruta_estraperlo_fila':[ruta_estraperlo(f) for f in range(4)],
 'rebano_con_pastor':[rebano(8,1,True,f) for f in range(4)],
 'ovejas_pastando':[rebano(6,2,False,f) for f in range(4)],
 'cabra_montes':[(lambda d:(cabra_montes(d,0,0,0,f),dict(d))[1])(Sub()) for f in range(4)],
 'tractor_rojo_arando':[tractor('tractorR',f,True,True) for f in range(4)],
 'tractor_verde':[tractor('tractorV',f) for f in range(4)],
 'tractor_azul':[tractor('tractorA',f) for f in range(4)],
 'cosechadora':[cosechadora(f) for f in range(4)],
 'coche_rojo':[coche('cocheR',f) for f in range(2)],'coche_azul':[coche('cocheAz',f) for f in range(2)],
 'furgoneta':[furgoneta('cocheB',f) for f in range(2)],'camion_cooperativa':[camion(f) for f in range(2)],
 'replantacion':[replantacion(f) for f in range(4)],
}
for t in ('orgullo_rural','regeneracion','cortijos_film','paisajes_sonoros','coloquios'):
    ANIMADOS['festival_'+t if t not in('coloquios',) else 'coloquios']=[festival(t,f) for f in range(4)]
ANIMADOS['banco_de_maquinaria']=[banco_maquinaria(f) for f in range(2)]
ANIMADOS['almendrehesa']=[almendrehesa(f) for f in range(2)]
ANIMADOS['alianza_educacion']=[alianza_educacion(f) for f in range(2)]
ANIMADOS['manifiesto']=[manifiesto(f) for f in range(2)]
ANIMADOS['cursos_y_talleres']=[cursos(f) for f in range(2)]
ANIMADOS['certificacion_regenerativa']=[certificacion(f) for f in range(2)]
for _n,_c in GENTE.items(): ANIMADOS['gente_'+_n]=gente_anim(_c)
ANIMADOS['gente_familia_paseando']=[familia(f) for f in range(4)]
ANIMADOS['gente_vecinos_charlando']=[grupo_charla(f) for f in range(2)]
ESTATICOS_PROY={'alvelal_8000_indalo_lavandas':indalo_lavandas,'centro_interpretacion_chirivel':centro_interpretacion,
 'centro_procesamiento':centro_procesamiento,'habitat_almazara':almazara,'esencias_del_paisaje_chirivel':esencias_del_paisaje}
HITOS={'sabina_milenaria':sabina_milenaria,'santuario_del_saliente':santuario_saliente,'cueva_de_los_letreros':cueva_letreros,
 'dolmenes_de_gorafe':dolmenes_gorafe,
 'yacimientos_de_orce':yacimiento_orce,'pico_de_la_sagra':pico_sagra}
DIRS={'caminante','agricultor_azada','pastor','ruta_estraperlo_fila','tractor_rojo_arando','tractor_verde','tractor_azul','cosechadora',
      'coche_rojo','coche_azul','furgoneta','camion_cooperativa','cabra_montes'}|{'gente_'+n for n in GENTE}|{'gente_familia_paseando'}

if __name__=='__main__':
    from sheet import sheet
    out='AlVelAl_sprites/vida'; meta={}
    def guardar_anim(nombre,imgs,carpeta,dur=180):
        os.makedirs(f'{out}/{carpeta}',exist_ok=True)
        w,h=imgs[0].size; tira=Image.new('RGBA',(w*len(imgs),h),(0,0,0,0))
        for i,im in enumerate(imgs): tira.paste(im,(i*w,0))
        tira.save(f'{out}/{carpeta}/{nombre}_tira.png')
        big=[im.resize((w*3,h*3),Image.NEAREST) for im in imgs]
        bg=[Image.new('RGBA',b.size,(158,208,232,255)) for b in big]
        for b,i in zip(bg,big): b.alpha_composite(i)
        bg[0].save(f'{out}/{carpeta}/{nombre}_vista.gif',save_all=True,append_images=bg[1:],duration=dur,loop=0,disposal=2)
        meta[f'{carpeta}/{nombre}']={'frame_w':w,'frame_h':h,'frames':len(imgs),'ms_por_frame':dur}
        return imgs[0]
    lam={'animados':[],'proyectos':[],'hitos':[],'gente':[]}
    for n,fr in ANIMADOS.items():
        carpeta='gente' if n.startswith('gente_') else 'proyectos' if n in('replantacion','banco_de_maquinaria','almendrehesa','alianza_educacion','manifiesto','cursos_y_talleres','coloquios','certificacion_regenerativa') or n.startswith('festival') else 'animados'
        imgs=frames(fr); first=guardar_anim(n,imgs,carpeta,350 if 'tractor' in n or 'coche' in n or 'camion' in n or 'furgoneta' in n else 260)
        if n in DIRS: guardar_anim(n+'_hacia_izquierda',frames([transp(f) for f in fr]),carpeta)
        lam[carpeta if carpeta in ('proyectos','gente') else 'animados'].append((n.replace('gente_',''),first))
    for n,fn in ESTATICOS_PROY.items():
        os.makedirs(f'{out}/proyectos',exist_ok=True); im=draw(fn()); im.save(f'{out}/proyectos/{n}.png'); lam['proyectos'].append((n,im))
    for n,fn in HITOS.items():
        os.makedirs(f'{out}/hitos',exist_ok=True); im=draw(fn()); im.save(f'{out}/hitos/{n}.png'); lam['hitos'].append((n,im))
    # 2D
    os.makedirs(f'{out}/cielo',exist_ok=True)
    for n,fn,k in (('bandada',bandada,3),('buitre_planeando',buitre,2),('abejas',abejas,4)):
        imgs=[fn(f) for f in range(k)]; lam['animados'].append((n,guardar_anim(n,imgs,'cielo',200)))
    for i in range(4):
        nb,sh=nube(i+1,72+i*12,30+i*3); nb.save(f'{out}/cielo/nube_{i+1}.png'); sh.save(f'{out}/cielo/nube_{i+1}_sombra.png'); lam['animados'].append((f'nube {i+1}',nb))
    json.dump(meta,open(f'{out}/animaciones.json','w'),indent=1)
    for k,t in (('animados','Animados: personas, ganado, vehículos y cielo'),('proyectos','Proyectos destacados de AlVelAl'),('hitos','Hitos del territorio'),('gente','Gente del territorio (andando; hay versión hacia la izquierda)')):
        items=lam[k]; sheet(items,f'AlVelAl_sprites/laminas/{k}.png',cell=max(max(i.size) for _,i in items),cols=5,scale=2 if k not in ('animados','gente') else 4,title=t,bg=(158,208,232),txt=(30,50,80))
    print({k:len(v) for k,v in lam.items()})
