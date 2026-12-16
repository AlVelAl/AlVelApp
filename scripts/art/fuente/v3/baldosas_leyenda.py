"""Baldosas animadas para las categorías de la leyenda del mapa (fincas, certificación, restauración,
empresa asociada) y el indalo de AlVelAl 8000 con abejas. Mismo sistema que baldosas_animadas.py.
Las abejas se pintan en 2D (2 px) encima de la imagen ya renderizada, para que sean diminutas."""
import random, math
from PIL import Image
import baldosas as B
import vida as Vd
from vida import Sub, persona2, oveja, perro, GENTE
from pueblos import V, M, subdividir
from baldosas_animadas import base_fina, figura, pegar, espejo, TOPZ

M.update({
 'colmena':('#f8f4e8','#e0dccc','#bcb8a8'),'colmenaA':('#88b8e8','#6c9cd0','#5080b0'),'colmenaT':('#c8ccd4','#a8acb8','#888c98'),
 'humo':('#eceef2','#d4d8e0','#b4b8c4'),'hojaVid':('#8cc858','#6cac44','#4c8c34'),'uvaN':('#7c5ca8','#5c408c','#44306c'),
 'pizarraV':('#3c5c48','#2c4838','#20382c'),'tubo':('#f0f4f0','#d4dcd4','#b0b8b0'),'caja':('#e0b070','#c49454','#9c7440'),
 'naveG':('#d8dce0','#b8bcc4','#9498a4'),'cartelE':('#e8a840','#cc8c2c','#a06c20'),'furgo':('#f4f4f0','#d8d8d4','#b0b0ac'),
 'cristal':('#9cc8e8','#7cacd4','#5c8cb8'),'rueda':('#3c3c44','#2c2c34','#202028'),'barrica':('#a86c44','#8c5434','#6c4028'),
 'aro':('#6c6c74','#54545c','#40404a'),'mesa':('#f0e8d8','#d8ccb8','#b0a490'),'sombrilla':('#f06850','#d04c3c','#a83c30'),
 'piscina':('#7cd0f0','#5cb4e0','#4498c8'),'tierraH':('#9c6c48','#80563a','#62402c'),
})

# ---------- utilidades ----------
Y_,N_,A_=(255,206,48,255),(60,44,36,255),(236,246,255,235)
ABEJA=((0,0,Y_),(1,0,N_),(2,0,Y_),(0,1,Y_),(1,1,N_),(2,1,Y_),(1,-1,A_),(0,-1,A_))     # abeja de 3×2 px con alas
def azada(d,x,y,z0,f,mir=False):
    """azada en las manos del personaje (x,y = esquina del personaje). f par: arriba, impar: golpe"""
    s=-1 if mir else 1; hx=x+(2 if not mir else -1)
    if Vd.ENTRE:                                           # a medio camino
        d.p(hx,y,z0+3,'tronco'); d.p(hx,y,z0+4,'tronco'); d.p(hx+s,y,z0+5,'tronco'); d.p(hx+2*s,y,z0+5,'metal'); d.p(hx+2*s,y,z0+4,'metal')
        return
    if f%2==0:
        for k in (3,4,5): d.p(hx,y,z0+k,'tronco')
        d.p(hx+s,y,z0+6,'metal'); d.p(hx+s,y,z0+5,'metal')
    else:
        d.p(hx,y,z0+3,'tronco'); d.p(hx+s,y,z0+2,'tronco'); d.p(hx+2*s,y,z0+1,'tronco')
        d.p(hx+3*s,y,z0,'metal'); d.p(hx+3*s,y,z0+1,'metal')
        rr=random.Random(f+x)
        for _ in range(3): d.p(hx+3*s+rr.randrange(-1,2),y+rr.randrange(-1,2),z0+1+rr.randrange(2),'polvo')

def suelo(top,seed,sub='tierra'):
    v=V(); r=B.losa(v,top,seed,sub); return v,r

def a_pantalla(x,y,z,h):
    """punto fino (x,y,z) de la baldosa -> píxel en el fotograma (baldosa pegada abajo, 80 px de ancho)"""
    sx=(x-y)*2+38+2; sy=(x+y)-z*2+(h-1-49)+1
    return sx,sy

def abejas2d(imgs,centros,n=6,radio=5,seed=1):
    """pinta abejas que revolotean alrededor de unos puntos (coordenadas finas)"""
    out=[]
    rr=random.Random(seed)
    bees=[(rr.choice(centros),rr.uniform(0,6.28),rr.uniform(2,radio),rr.choice([1,-1])) for _ in range(n)]
    for f,im in enumerate(imgs):
        im=im.copy(); px=im.load(); w,h=im.size
        for (c,ph,rad,sg) in bees:
            cx,cy=a_pantalla(*c,h)
            a=ph+sg*f*(2*math.pi/len(imgs))
            x=int(round(cx+rad*math.cos(a))); y=int(round(cy+rad*.55*math.sin(a)-2))
            for (dx,dy,col) in ABEJA:
                if 0<=x+dx<w and 0<=y+dy<h: px[x+dx,y+dy]=col
        out.append(im)
    return out

def humo(d,x,y,z,f,n=3):
    ff=2*f+(1 if Vd.ENTRE else 0)
    for k in range(n):
        zz=z+((ff+k*4)//2%6); d.p(x+((ff//2+k)%2),y,zz,'humo')

# ---------- 1. finca agrícola: agricultora cavando entre almendros jóvenes ----------
def finca_agricola(n=4):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:'surco' if y%2==0 else 'surcoD',5,'surco')
        for x in range(B.T):
            for y in range(0,B.T,2): v.p(x,y,1,'surco' if r.random()<.85 else 'tierra')
        d=base_fina(v)
        for (x,y) in ((3,3),(10,3),(17,3)):                     # almendros jóvenes al fondo
            for z in range(TOPZ+1,TOPZ+5): d.p(x,y,z,'tronco')
            d.box(x-1,y-1,TOPZ+5,3,3,2,'almV'); d.p(x,y,TOPZ+7,'almV2')
        cfg=GENTE['agricultora_gorra']
        pegar(d,figura(f,cfg,7,14))
        azada(d,7,14,TOPZ+1,f)
        out.append(dict(d))
    return out,None

# ---------- 2. finca agrícola y ganadera: pastor, perro y ovejas ----------
def finca_ganadera(n=4):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:r.choice(['hierba','hierba2','estepa']),6)
        d=base_fina(v)
        for i,(x,y) in enumerate(((2,3),(9,2),(13,7),(4,9),(10,12))):
            dd=Sub(); oveja(dd,0,0,0,(f+i)%2,'lana' if i!=2 else 'cabraP')
            pegar(d,{(x+a,y+b,TOPZ+1+c):m for (a,b,c),m in dd.items()})
        cfg=GENTE['pastora_panuelo']
        pegar(d,figura(0,cfg,14,15))
        px=[3,5,7,5][f%4]
        dd=Sub(); perro(dd,0,0,0,f)
        pegar(d,{(px+a,16+b,TOPZ+1+c):m for (a,b,c),m in dd.items()})
        out.append(dict(d))
    return out,None

# ---------- 3. finca agrícola y apícola: colmenas, apicultor con ahumador y abejas ----------
def finca_apicola(n=6):
    out=[]
    for f in range(n):
        v=B.AROMATICAS['lavanda_1']()
        d=base_fina(v)
        # despejar una franja delante para las colmenas
        for x in range(20):
            for y in range(11,20):
                for z in range(TOPZ+1,TOPZ+8): d.pop((x,y,z),None)
                d.p(x,y,TOPZ,'estepa' if (x+y)%3 else 'estepaD')
        for i,x in enumerate((2,7,12)):
            d.box(x,12,TOPZ+1,3,3,1,'madera')                   # peana
            d.box(x,12,TOPZ+2,3,3,3,'colmena' if i!=1 else 'colmenaA')
            d.box(x,12,TOPZ+5,3,3,1,'colmenaT')
            d.p(x+2,14,TOPZ+2,'espuerta')                       # piquera
        cfg=GENTE['apicultor']
        pegar(d,figura(0,cfg,15,16,mir=True))
        d.p(14,17,TOPZ+3,'metal'); d.p(14,17,TOPZ+4,'metal')     # ahumador
        humo(d,13,17,TOPZ+5,f)
        out.append(dict(d))
    centros=[(3,13,TOPZ+5),(8,13,TOPZ+5),(13,13,TOPZ+5),(6,5,TOPZ+4),(14,6,TOPZ+4)]
    return out,lambda imgs:abejas2d(imgs,centros,n=9,radio=6,seed=3)

# ---------- 4. finca agrícola y turística: cortijo rural, sombrilla y turistas ----------
def finca_turistica(n=6):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:r.choice(['hierba','hierba2','camino']) if y<6 else 'camino',7)
        d=base_fina(v)
        # cortijo blanco con tejado y chimenea
        d.box(1,1,TOPZ+1,12,7,6,'cal'); d.box(0,0,TOPZ+7,14,9,1,'tejaR'); d.box(1,2,TOPZ+8,12,5,1,'tejaR'); d.box(2,3,TOPZ+9,10,3,1,'tejaR')
        for x in (3,9): d.box(x,8,TOPZ+3,2,1,2,'cristal')
        d.box(6,8,TOPZ+1,2,1,4,'madera')
        d.box(10,3,TOPZ+9,2,2,3,'cal'); humo(d,10,3,TOPZ+12,f)
        # piscina pequeña
        d.box(14,2,TOPZ,5,5,1,'blancoE'); d.box(15,3,TOPZ,3,3,1,'piscina')
        # mesa con sombrilla
        d.box(15,11,TOPZ+1,2,2,1,'madera'); d.box(15,11,TOPZ+2,2,2,1,'mesa')
        for z in range(TOPZ+3,TOPZ+7): d.p(15,11,z,'blancoE')
        d.box(13,9,TOPZ+7,5,5,1,'sombrilla'); d.box(14,10,TOPZ+8,3,3,1,'sombrilla')
        # turistas: uno sentado bajo la sombrilla y otro paseando
        dd=Sub(); persona2(dd,0,0,0,0,**GENTE['chica_pelirroja_falda'])
        pegar(d,{(17+a,13+b,TOPZ+1+c):m for (a,b,c),m in dd.items()})
        k=f%(n//2); ida=f<n//2
        px=2+k*2 if ida else 2+(n//2-1-k)*2
        pegar(d,figura(f,GENTE['chico_gorra_turista'],px,14,mir=not ida))
        out.append(dict(d))
    return out,None

# ---------- 5. finca agrícola y educación: maestra, pizarra y niños en el huerto ----------
def finca_educacion(n=4):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:r.choice(['hierba','hierba2']),8)
        d=base_fina(v)
        for x in range(2,12):                                    # bancal del huerto
            for y in range(2,8):
                d.p(x,y,TOPZ,'tierraH')
                if y%2==0 and x%2==0: d.p(x,y,TOPZ+1,'hojaVid'); d.p(x,y,TOPZ+2,'tractorV' if x%4 else 'fruta')
        # pizarra
        for z in range(TOPZ+1,TOPZ+5): d.p(14,3,z,'madera'); d.p(18,3,z,'madera')
        d.box(14,3,TOPZ+4,5,1,4,'pizarraV'); d.p(15,3,TOPZ+6,'blancoE'); d.p(16,3,TOPZ+6,'blancoE'); d.p(16,3,TOPZ+5,'blancoE')
        maestra=GENTE['mujer_rodete_rayas']
        pegar(d,figura(0,maestra,15,6,mir=True))
        if f%2: d.p(14,7,TOPZ+5,'piel')                         # señala la pizarra
        for i,(nm,x,y) in enumerate((('nino_gorra',6,12),('nina_coletas',10,14),('nino_rizado',14,13),('nina_rubia_mochila',3,15))):
            salta=1 if (f+i)%2==0 and i%2==0 else 0
            dd=Sub(); persona2(dd,0,0,0,0,**GENTE[nm])
            pegar(d,{(x+a,y+b,TOPZ+1+c+salta):m for (a,b,c),m in dd.items()})
        out.append(dict(d))
    return out,None

# ---------- 6. finca agrícola y bodega: viñedo, barricas y vendimiadora ----------
def finca_bodega(n=6):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:r.choice(['tierra','tierraD','surco']),9)
        d=base_fina(v)
        rr=random.Random(4)
        for y in (2,6,10):                                       # filas de cepas en vaso
            for x in range(1,20,3):
                for z in (TOPZ+1,TOPZ+2): d.p(x,y,z,'tronco')
                d.box(x-1,y-1,TOPZ+3,3,3,1,'hojaVid'); d.p(x,y,TOPZ+4,'hojaVid')
                if rr.random()<.7: d.p(x+1,y+1,TOPZ+3,'uvaN')
                if rr.random()<.5: d.p(x-1,y+1,TOPZ+2,'uvaN')
        for (x,y) in ((14,15),(17,15),(15,18)):                  # barricas
            d.box(x,y,TOPZ+1,2,2,3,'barrica'); d.box(x,y,TOPZ+2,2,2,1,'aro')
        k=f%(n//2); ida=f<n//2
        px=1+k*3 if ida else 1+(n//2-1-k)*3
        pegar(d,figura(f,GENTE['joven_coleta_mochila']|dict(extra=('cesta',)),px,13,mir=not ida))
        d.box(9,17,TOPZ+1,3,2,2,'caja'); d.p(9,17,TOPZ+3,'uvaN'); d.p(10,18,TOPZ+3,'uvaN'); d.p(11,17,TOPZ+3,'uvaN')
        out.append(dict(d))
    return out,None

# ---------- 7. certificación regenerativa: técnico con papeles y cata de suelo ----------
def certificacion(n=4):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:'flores' if r.random()<.06 else r.choice(['hierba','hierba2']),10)
        d=base_fina(v)
        for (x,y) in ((3,3),(15,4)):                             # almendros con cubierta vegetal
            for z in range(TOPZ+1,TOPZ+6): d.p(x,y,z,'tronco')
            d.box(x-2,y-2,TOPZ+6,5,5,2,'almV'); d.box(x-1,y-1,TOPZ+8,3,3,1,'almV2')
        # cata de suelo abierta (se ven los horizontes en la pared del fondo)
        X0,Y0=5,12
        for x in range(X0,X0+4):
            for y in range(Y0,Y0+4):
                for z in (TOPZ,TOPZ-1,TOPZ-2): d.pop((x,y,z),None)
        for x in range(X0,X0+4): d.p(x,Y0-1,TOPZ,'tierraH'); d.p(x,Y0-1,TOPZ-1,'tierra'); d.p(x,Y0-1,TOPZ-2,'caliza')
        for y in range(Y0,Y0+4): d.p(X0-1,y,TOPZ,'tierraH'); d.p(X0-1,y,TOPZ-1,'tierra'); d.p(X0-1,y,TOPZ-2,'caliza')
        for (x,y) in ((X0+4,Y0-1),(X0+5,Y0),(X0+4,Y0+1)): d.p(x,y,TOPZ+1,'tierraH')    # tierra sacada
        for z in range(TOPZ+1,TOPZ+4): d.p(X0-1,Y0-2,z,'madera')
        d.p(X0-1,Y0-2,TOPZ+4,'cartelE'); d.p(X0,Y0-2,TOPZ+4,'cartelE')                # estaca con banderita
        tec=GENTE['tecnico_gorro']
        pegar(d,figura(0,tec,13,9,mir=True))
        sube=f%2==0                                              # mira la cata y apunta en la carpeta
        d.p(12,10,TOPZ+3+(1 if sube else 0),'papel'); d.p(12,10,TOPZ+4+(1 if sube else 0),'papel')
        for z in range(TOPZ+1,TOPZ+5): d.p(11,14,z,'metal')      # barrena clavada
        d.p(10,14,TOPZ+5,'metal'); d.p(12,14,TOPZ+5,'metal')
        out.append(dict(d))
    return out,None

# ---------- 8. restauración en zona natural: voluntarios plantando y regando ----------
def restauracion(n=4):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:r.choice(['estepa','estepa','estepaD','hierba2']),11)
        d=base_fina(v)
        rr=random.Random(2)
        for (x,y) in ((3,3),(9,2),(15,4),(4,9),(16,10),(10,7)):   # plantones con protector
            d.p(x,y,TOPZ+1,'tubo'); d.p(x,y,TOPZ+2,'tubo'); d.p(x,y,TOPZ+3,'pino')
            d.p(x+1,y,TOPZ,'tierraH')
        for _ in range(6):
            x,y=rr.randrange(20),rr.randrange(20); d.p(x,y,TOPZ+1,rr.choice(['esparto2','tomillo','romero']))
        cava=dict(piel='pielO',pelo='peloN',peinado='rizado',arriba='telaV',abajo='vaqueroO')
        pegar(d,figura(f,cava,4,13)); azada(d,4,13,TOPZ+1,f)
        riega=GENTE['joven_coleta_mochila']
        pegar(d,figura(0,riega,14,15,mir=True))
        d.box(11,16,TOPZ+3,2,1,2,'colmenaT'); d.p(10,16,TOPZ+4,'colmenaT')       # regadera
        for k in range(3):
            zz=TOPZ+3-((f+k)%3); d.p(9,16,zz,'aguaB')
        d.p(8,16,TOPZ+1,'pino'); d.p(8,16,TOPZ+2,'pino2')                          # plantón recién puesto
        out.append(dict(d))
    return out,None

# ---------- 9. empresa asociada: almacén con cartel, furgoneta y operario cargando cajas ----------
def empresa_asociada(n=6):
    out=[]
    for f in range(n):
        v,r=suelo(lambda x,y,r:r.choice(['grava','grava','camino']),12)
        d=base_fina(v)
        d.box(1,1,TOPZ+1,11,8,6,'naveG'); d.box(1,1,TOPZ+7,11,8,1,'colmenaT'); d.box(2,2,TOPZ+8,9,6,1,'colmenaT')
        d.box(5,9,TOPZ+1,3,0,0,'naveG')
        d.box(5,8,TOPZ+1,3,1,4,'espuerta')                      # portón abierto
        d.box(3,9,TOPZ+5,7,1,2,'cartelE'); d.p(5,9,TOPZ+6,'blancoE'); d.p(7,9,TOPZ+6,'blancoE')   # cartel
        # palé con cajas
        d.box(2,12,TOPZ+1,3,3,1,'madera'); d.box(2,12,TOPZ+2,3,3,2,'caja'); d.box(2,12,TOPZ+4,2,2,1,'caja')
        # furgoneta
        d.box(13,11,TOPZ+2,4,7,4,'furgo'); d.box(13,18,TOPZ+2,4,1,2,'furgo'); d.box(13,17,TOPZ+4,4,1,2,'cristal')
        for (x,y) in ((13,12),(16,12),(13,16),(16,16)): d.p(x,y,TOPZ+1,'rueda')
        d.box(13,11,TOPZ+5,4,4,1,'cartelE')
        # operario llevando una caja del palé a la furgoneta
        k=f%(n//2); ida=f<n//2
        px=6+k*2 if ida else 6+(n//2-1-k)*2
        op=dict(piel='piel',pelo='peloC',sombrero='gorra',arriba='cartelE',abajo='vaqueroO',extra=(('gorra','tela4'),))
        pegar(d,figura(f,op,px,14,mir=not ida))
        if ida: d.box(px+2,14,TOPZ+3,1,2,2,'caja')
        out.append(dict(d))
    return out,None

# ---------- AlVelAl 8000: indalo de lavandas con abejas ----------
def alvelal_8000(n=6):
    base=Vd.indalo_lavandas()
    return [base]*n, None

# ---------- cabra montés: una por baldosa, casi siempre quieta ----------
def cabra_montes_baldosa(variante=1):
    """24 fotogramas: quieta (mira, ramonea, mueve la cola) en A · 4 pasos hasta B · quieta en B · vuelve a A.
    Pasa unos 2/3 del tiempo quieta y nunca sale de su casilla."""
    base={1:'roca_caliza_1',2:'pedregal_1',3:'roca_1'}[variante]
    v=B.TERRENOS[base]()
    suelo_fino=base_fina(v)
    top={}
    for (x,y,z) in suelo_fino:
        if z>top.get((x,y),-99): top[(x,y)]=z
    x0,y0=8,11
    for x in range(x0-1,x0+12):                      # despeja las rocas sueltas del recorrido
        for y in range(y0-1,y0+3):
            for z in range(2,12): suelo_fino.pop((x,y,z),None)
    zz=1
    guion=[('q',0)]*4+[('q',2),('q',2),('q',0),('cola',0)] + [('a',k) for k in range(4)] + \
          [('q',0),('q',2),('q',2),('q',0),('q',0),('cola',0),('q',0),('q',0)] + [('v',k) for k in range(4)]
    out=[]
    for f,(acc,k) in enumerate(guion):
        d=dict(suelo_fino); c=Sub()
        if acc in ('q','cola'):
            en_b = 12<=f<20
            Vd.cabra_montes(c,0,0,0,k)
            if acc=='cola': c.pop((-1,0,3),None); c.p(-1,0,4,'montesD')
            mod=dict(c); px=x0+(4 if en_b else 0)
            if en_b: mod={(5-x,y,z):m for (x,y,z),m in mod.items()}; px=x0+4     # en B mira hacia atrás
        elif acc=='a':
            Vd.cabra_montes(c,0,0,0,[1,0,3,0][k]); mod=dict(c); px=x0+k+1
        else:
            Vd.cabra_montes(c,0,0,0,[1,0,3,0][k]); mod={(5-x,y,z):m for (x,y,z),m in dict(c).items()}; px=x0+3-k
        for (a,b,cz),m in mod.items(): d[(px+a,y0+b,zz+1+cz)]=m
        out.append(d)
    return out,None

ANIM_LEYENDA={
 'finca_agricola':(finca_agricola,260),
 'finca_agricola_ganadera':(finca_ganadera,420),
 'finca_agricola_apicola':(finca_apicola,160),
 'finca_agricola_turistica':(finca_turistica,260),
 'finca_agricola_educacion':(finca_educacion,300),
 'finca_agricola_bodega':(finca_bodega,260),
 'certificacion_regenerativa':(certificacion,380),
 'restauracion_zona_natural':(restauracion,280),
 'empresa_asociada':(empresa_asociada,260),
}
ANIM_CABRA={f'cabra_montes_{k}':(lambda k=k:cabra_montes_baldosa(k),300) for k in (1,2,3)}

def alvelal_8000_frames(n=16):
    """el indalo de lavandas con pocas abejas (7) y tres mariposas, en 16 fotogramas suaves"""
    base=Vd.frames([Vd.indalo_lavandas()])[0]
    w,h=base.size; rr=random.Random(8)
    px=base.load(); flores=[(x,y) for x in range(w) for y in range(h) if px[x,y][3] and px[x,y][2]>180 and px[x,y][0]>120 and px[x,y][1]<150]
    abejas=[(rr.choice(flores),rr.uniform(0,6.28),2+rr.random()*3,rr.choice((1,-1))) for _ in range(7)]
    COLM=[((250,250,240,255),(230,230,210,255)),((255,214,90,255),(225,180,60,255)),((248,150,70,255),(214,110,50,255))]
    mariposas=[(rr.choice(flores),rr.uniform(0,6.28),9+rr.random()*6,COLM[k]) for k in range(3)]
    out=[]
    for f in range(n):
        im=base.copy(); p=im.load()
        def pon(x,y,col):
            if 0<=x<w and 0<=y<h: p[x,y]=col
        for (cx,cy),ph,rad,sg in abejas:
            a=ph+sg*f*(2*math.pi/n)
            x=int(round(cx+rad*math.cos(a))); y=int(round(cy-3+rad*.5*math.sin(a)))
            for (dx,dy,col) in ABEJA: pon(x+dx,y+dy,col)
        for (cx,cy),ph,rad,(c1,c2) in mariposas:
            a=ph+f*(2*math.pi/n)
            x=int(round(cx+rad*math.cos(a))); y=int(round(cy-8+rad*.35*math.sin(2*a)-2*abs(math.sin(a*3))))
            abierta=f%2==0
            pon(x,y,(70,50,40,255)); pon(x,y+1,(70,50,40,255))                         # cuerpo
            if abierta:
                for dx,dy in ((-2,-1),(-1,-1),(-2,0),(-1,0),(-1,1)): pon(x+dx,y+dy,c1)
                for dx,dy in ((2,-1),(1,-1),(2,0),(1,0),(1,1)): pon(x+dx,y+dy,c2)
            else:
                for dx,dy in ((-1,-2),(-1,-1),(1,-2),(1,-1)): pon(x+dx,y+dy,c1)
        out.append(im)
    return out
