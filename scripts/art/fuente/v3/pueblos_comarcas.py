"""30 pueblos más de las comarcas de AlVelAl (Altiplano de Granada, Guadix, Los Vélez, Alto Almanzora, Noroeste de Murcia).
Usa las piezas de pueblos.py. Parcela 16×16 celdas; ~25 casas."""
import math, random
import pueblos as P
from pueblos import (V, F, M, D, suelo, casa, rellenar_casas, ocupacion_monumentos, nave, cuerpo_torre, cupula, piramide,
                     octogono, cornisa, recinto, torreon, arboles, pino, olivo, cruz, espadana, TIPOS)
M.update({'nieve':('#ffffff','#eef2fa','#c8d0e4'),'agua':('#8cc8e8','#68a8d4','#4c88b8'),'arroz':('#b4e070','#94c858','#74a444'),
          'marmol':('#fafaf8','#e8e8ec','#c0c0cc'),'marmolD':('#ecece8','#d8d8e0','#acacbc'),
          'toba':('#e8dcc0','#d0c09c','#a49474'),'tobaD':('#d8c8a8','#bcac88','#908264')})

def ctx(n=16):
    def deco(fn):
        def w():
            n0=P.N; P.N=n
            try: return fn()
            finally: P.N=n0
        w.__name__=fn.__name__; w.__doc__=fn.__doc__; return w
    return deco

# ---------- piezas ----------
def iglesia(v,cx,cy,w=10,d=14,h=9,mat='pied',tmat=None,remate='piramide',talt=(10,6),portada=None,lado='frente'):
    z=v.z0(cx,cy); x,y=cx*F,cy*F; tmat=tmat or mat
    nave(v,x,y,z,w,d,h,mat,portada=portada or ('pied' if mat=='cal' else None))
    a=6; tx,ty=(x+w,y+d-a) if lado=='frente' else (x+w,y)
    zz=cuerpo_torre(v,tx,ty,z,a,talt[0],tmat); zz=cuerpo_torre(v,tx,ty,zz,a,talt[1],tmat,campanario=True)
    if remate=='piramide': piramide(v,tx,ty,zz,a)
    elif remate=='cupula': octogono(v,tx+1,ty+1,zz,4,2,tmat); cupula(v,tx+2.5,ty+2.5,zz+2,2,'cup')
    elif remate=='teja_cupula': octogono(v,tx+1,ty+1,zz,4,2,tmat); cupula(v,tx+2.5,ty+2.5,zz+2,2,'teja',None)
    elif remate=='mudejar': piramide(v,tx,ty,zz,a,'teja')
def castillo_ruina(v,cx,cy,w=14,d=12,mat='tapial',torre=True,seed=1,torre_m=None,alto=7):
    """muralla almenada que sigue el terreno, con tramos derruidos y torre del homenaje"""
    r=random.Random(seed); x,y=cx*F,cy*F
    for i in range(w):
        for j in range(d):
            if i<2 or j<2 or i>=w-2 or j>=d-2:
                if r.random()<.06: continue
                gx,gy=(x+i)//F,(y+j)//F; z=v.z0(gx,gy)
                hh=alto if r.random()>.15 else alto-3
                v.fbox(x+i,y+j,z-1,1,1,hh+1,mat if (i+j+hh)%7 else D(mat))
                if (i in(0,w-1) or j in(0,d-1)) and (i+j)%2==0 and hh==alto: v.p(x+i,y+j,z+hh,mat)
    for i in range(3,w-2,4): v.p(x+i,y+d-1,v.z0((x+i)//F,(y+d-1)//F)+alto-3,'win')
    for j in range(3,d-2,4): v.p(x+w-1,y+j,v.z0((x+w-1)//F,(y+j)//F)+alto-3,'win')
    if torre:
        tm=torre_m or mat; z=v.z0(cx,cy)
        torreon(v,x+1,y+1,z-1,7,15,tm)
def sagrado_corazon(v,X,Y,Z):
    v.fbox(X-1,Y-1,Z,3,3,2,'pied'); v.fbox(X,Y,Z+2,1,1,4,'marmol'); v.p(X-1,Y,Z+5,'marmol'); v.p(X+1,Y,Z+5,'marmol'); v.p(X,Y,Z+6,'marmol')
def torre_neomudejar(v,X,Y,Z,a=6,h=18):
    v.fbox(X,Y,Z,a,a,h,'ladr')
    for k in range(4,h-2,5):
        v.fbox(X-1,Y-1,Z+k,a+2,a+2,1,'ladrD')
        for o in (1,a-2): v.p(X+a-1,Y+o,Z+k+2,'win'); v.p(X+o,Y+a-1,Z+k+2,'win'); v.p(X+a-1,Y+o,Z+k+3,'win'); v.p(X+o,Y+a-1,Z+k+3,'win')
    piramide(v,X,Y,Z+h,a,'teja',cruz_=False); v.fbox(X+a//2,Y+a//2,Z+h+a//2,1,1,2,'reja')
def rio(v,celdas):
    for (cx,cy) in celdas:
        if not(0<=cx<P.N and 0<=cy<P.N): continue
        z=v.z0(cx,cy)-1
        for x in range(cx*F,cx*F+F):
            for y in range(cy*F,cy*F+F):
                v.p(x,y,z,'agua'); v.v.pop((x,y,z+1),None)
        v.ocup.add((cx,cy))
def iglesia_fachada(v,cx,cy,w=12,d=16,h=11,mat='pied',talt=(14,7),remate='cupula'):
    """templo con la torre en el centro de la fachada principal (+y)"""
    z=v.z0(cx,cy); x,y=cx*F,cy*F
    nave(v,x,y,z,w,d,h,mat,rosa=False)
    a=6; tx,ty=x+w//2-a//2,y+d-2
    zz=cuerpo_torre(v,tx,ty,z,a,talt[0],mat); 
    for k in range(5): v.p(tx+2,ty+a-1,z+k,'door'); v.p(tx+3,ty+a-1,z+k,'door')
    zz=cuerpo_torre(v,tx,ty,zz,a,talt[1],mat,campanario=True)
    if remate=='cupula': octogono(v,tx+1,ty+1,zz,4,2,mat); cupula(v,tx+2.5,ty+2.5,zz+2,2,'cup')
    else: piramide(v,tx,ty,zz,a)
def catedralicia(v,cx,cy,mat='pied'):
    """iglesia grande de tres portadas y cúpula (Cantoria)"""
    z=v.z0(cx,cy); x,y=cx*F,cy*F; w,d,h=16,20,13
    nave(v,x,y,z,w,d,h,mat,rosa=True)
    for px_ in (x+2,x+w-4):
        for k in range(4): v.p(px_,y+d-1,z+k,'door'); v.p(px_+1,y+d-1,z+k,'door')
        for k in range(6): v.p(px_-1,y+d,z+k,'corn'); v.p(px_+2,y+d,z+k,'corn')
    cupula(v,x+w/2-.5,y+6,z+h+w//2,4.2,'cup')
    zz=cuerpo_torre(v,x+w,y+d-7,z,7,14,mat); zz=cuerpo_torre(v,x+w,y+d-7,zz,7,8,mat,campanario=True)
    octogono(v,x+w+1,y+d-6,zz,5,2,mat); cupula(v,x+w+3,y+d-4,zz+2,2.2,'cup')
def santuario_roca(v,cx,cy,w=10):
    """santuario excavado en la roca: paredón con portada tallada (Calasparra)"""
    x,y=cx*F,cy*F; z=v.z0(cx,cy)
    v.fbox(x,y,z,w,6,20,'roca')
    for i in range(w):
        for k in range(20):
            if (i*3+k)%7==0: v.p(x+i,y+5,z+k,'rocaD')
    fx=x+2
    v.fbox(fx,y+5,z,6,1,12,'pied'); v.fbox(fx-1,y+5,z+12,8,1,1,'corn')
    for k in range(6): v.p(fx+2,y+5,z+k,'hueco'); v.p(fx+3,y+5,z+k,'hueco')
    for k in range(10): v.p(fx,y+6,z+k,'corn'); v.p(fx+5,y+6,z+k,'corn')
    v.p(fx+2,y+5,z+8,'win'); v.p(fx+3,y+5,z+8,'win'); cruz(v,fx+3,y+5,z+13)
def cantera_bancos(v,cells):
    """cantera a cielo abierto: bancos escalonados de mármol blanco"""
    for (cx,cy) in cells:
        h=v.suelo[(cx,cy)]
        for x in range(cx*F,cx*F+F):
            for y in range(cy*F,cy*F+F):
                for z in range(-2,(h+1)*F): v.p(x,y,z,'marmol' if (z%3) else 'marmolD')
        v.ocup.add((cx,cy))
def calahorra(v,cx,cy):
    """Castillo de La Calahorra: cubo cuadrado con cuatro torres cilíndricas en las esquinas rematadas con cupulines"""
    z=v.z0(cx,cy); x,y=cx*F,cy*F; A=18
    v.fbox(x,y,z,A,A,13,'pied'); cornisa(v,x,y,z+12,A,A)
    for i in range(3,A-2,4): v.p(x+A-1,y+i,z+8,'win'); v.p(x+i,y+A-1,z+8,'win')
    for k in range(4): v.p(x+8,y+A-1,z+k,'door'); v.p(x+9,y+A-1,z+k,'door')
    for (a,b) in ((0,0),(A,0),(0,A),(A,A)):
        for i in range(-4,5):
            for j in range(-4,5):
                if math.hypot(i,j)<=3.8:
                    for k in range(16): v.p(x+a+i,y+b+j,z+k,'pied' if (k%4) else 'piedD')
        cupula(v,x+a,y+b,z+16,3.6,'pied','piedD',linterna=False); v.fbox(x+a,y+b,z+20,1,1,2,'corn')
def pena(cx,cy,r,h,seed=0,rx=None):
    """cerro irregular (no pirámide): perfil redondeado + ruido"""
    rx=rx or r; rnd=random.Random(seed)
    ruido={(x,y):rnd.random() for x in range(40) for y in range(40)}
    def al(x,y):
        d=math.hypot((x-cx)/rx,(y-cy)/r)
        if d>=1.05: return 0
        base=h*(1-d**1.6)
        return max(0,int(base+ (ruido[(x,y)]-.5)*1.2+.5))
    return al
def sierra(h=10,nieve=True,seed=0):
    rnd=random.Random(seed+5); ruido={(x,y):rnd.random() for x in range(40) for y in range(40)}
    def al(x,y):
        t=max(0,1-(x*.9+y*1.1)/7.5)
        return int(h*t**.8+(ruido[(x,y)]-.5)*1.5*t+.5)
    return al
def laderas_de_roca(v,umbral=2):
    """pinta de roca las celdas con mucho desnivel respecto a sus vecinas"""
    for (cx,cy),h in v.suelo.items():
        dif=max(abs(h-v.suelo.get((cx+a,cy+b),h)) for a,b in ((1,0),(-1,0),(0,1),(0,-1)))
        if dif>=umbral:
            for x in range(cx*F,cx*F+F):
                for y in range(cy*F,cy*F+F):
                    for z in range(-2,(h+1)*F):
                        m=v.v.get((x,y,z))
                        if m and m.startswith(('tierra','hierba','flores')): v.v[(x,y,z)]='roca' if (x+z)%4 else 'rocaD'
def nevar(v,umbral):
    """nieve solo en la cima del terreno (no sobre edificios)"""
    TERR=('roca','rocaD','hierba','hierba2','flores','tierra','tierraD')
    for (cx,cy),h in v.suelo.items():
        if h<umbral: continue
        z=(h+1)*F-1
        for x in range(cx*F,cx*F+F):
            for y in range(cy*F,cy*F+F):
                if v.v.get((x,y,z)) in TERR and (x,y,z+1) not in v.v: v.p(x,y,z,'nieve')
def santuario(v,cx,cy,mat='cal'):
    z=v.z0(cx,cy); x,y=cx*F,cy*F
    nave(v,x,y,z,7,9,7,mat,portada='pied',contrafuertes=False,rosa=False)
    cupula(v,x+3,y+3,z+10,2.6,'teja',None); espadana(v,x,y+9,z+7)
def cantera(v,cells):
    for (cx,cy) in cells:
        h=v.suelo[(cx,cy)]
        for x in range(cx*F,cx*F+F):
            for y in range(cy*F,cy*F+F):
                for z in range(-2,(h+1)*F): v.p(x,y,z,'marmol' if (z+x)%4 else 'marmolD')
        v.ocup.add((cx,cy))
def arrozal(v,cells):
    for (cx,cy) in cells:
        z=v.z0(cx,cy)-1
        for x in range(cx*F,cx*F+F):
            for y in range(cy*F,cy*F+F):
                v.p(x,y,z,'agua' if (x+y)%3==0 else 'arroz')
                if (x+y)%3==1: v.p(x,y,z+1,'arroz')
        v.ocup.add((cx,cy))
def vinas(v,cells):
    for (cx,cy) in cells:
        z=v.z0(cx,cy)
        for x in range(cx*F,cx*F+F,2):
            for y in range(cy*F,cy*F+F):
                v.p(x,y,z-1,'tierra')
                if y%2==0: v.p(x,y,z,'almV'); v.p(x,y,z+1,'almV2' if (x+y)%4 else 'uva')
        v.ocup.add((cx,cy))
def huerto(v,cells,tipo=olivo):
    arboles(v,cells,tipo)

def generico(seed,relieve=None,roca=None,calles=None,monumentos=(),casas=24,tipos=None,cuevas=0,extra=None,n=16,nieve=None,dos=.3):
    @ctx(n)
    def f():
        v=V(); suelo(v,seed,relieve,calles=calles or (lambda x,y: (x==9 and y>2) or (y==10 and x>2)),roca=roca)
        laderas_de_roca(v)
        for m in monumentos: m(v)
        if extra: extra(v)
        if nieve: nevar(v,nieve)
        ocupacion_monumentos(v,1)
        t=(tipos or TIPOS)+['cueva']*cuevas
        rellenar_casas(v,casas,seed,tipos=t,dos_plantas=dos)
        return v
    return f
L=lambda f: f                # azúcar para lambdas de monumento

# El Segura en Calasparra: entra por la esquina de abajo (x=15, y=15) y sale por la de la derecha (x=15, y=0),
# trazando una curva suave hacia dentro; más allá del río, los arrozales
RIO_X=lambda y: 14 - (1 if 3<=y<=12 else 0) - (1 if 6<=y<=9 else 0)
RIO_CALASPARRA=[(RIO_X(y)+k,y) for y in range(16) for k in (0,1)]+[(15,15),(15,0)]
# ================= 30 pueblos =================
PUEBLOS2={
 # --- Altiplano de Granada ---
 'galera':generico(101,pena(4,4,8,4,1),calles=lambda x,y:y==11,cuevas=6,
     monumentos=[lambda v: iglesia(v,6,3,mat='cal',tmat='ladr',remate='mudejar',talt=(11,7))]),            # Iglesia de la Anunciación (mudéjar granadino), cuevas
 'castril':generico(102,pena(3,3,5,11,2),roca=lambda x,y: math.hypot(x-3,y-3)<5,
     monumentos=[lambda v: castillo_ruina(v,1,1,12,12,'muro',True,2,alto=5),
                 lambda v: sagrado_corazon(v,1*F+4,1*F+4,v.z0(1,1)+16),
                 lambda v: iglesia(v,9,5,mat='toba',remate='piramide',talt=(11,6))]),  # castillo incrustado en la Peña, Sagrado Corazón, iglesia renacentista de toba
 'castillejar':generico(103,pena(3,3,8,3,2),cuevas=7,monumentos=[lambda v: iglesia(v,7,2,mat='cal',tmat='pied')]),
 'puebla_de_don_fadrique':generico(104,sierra(9,seed=4),roca=lambda x,y:x+y<4,nieve=7,
     monumentos=[lambda v: iglesia(v,6,4,w=14,d=20,h=14,mat='pied',remate='cupula',talt=(16,8))]),   # Santa María de la Quinta Angustia, de proporciones extraordinarias        # Santa María, Sierra de la Sagra
 'benamaurel':generico(105,pena(3,3,8,3,3),cuevas=6,monumentos=[lambda v: iglesia(v,7,3,mat='cal',tmat='ocreW')]),
 'cullar':generico(106,pena(3,3,7,3,4),cuevas=4,monumentos=[lambda v: iglesia(v,7,3,mat='pied',remate='teja_cupula')]),
 'zujar':generico(107,sierra(10),roca=lambda x,y:x+y<3,monumentos=[lambda v: iglesia(v,6,4,mat='pied',remate='piramide')]),   # Cerro Jabalcón al fondo
 'caniles':generico(108,None,monumentos=[lambda v: iglesia(v,4,3,w=11,d=15,mat='pied',remate='cupula',talt=(11,6))]),
 'cortes_de_baza':generico(109,pena(3,3,7,3,5),cuevas=5,monumentos=[lambda v: iglesia(v,7,3,mat='cal',tmat='pied')]),
 'freila':generico(110,None,casas=18,monumentos=[lambda v: iglesia(v,4,3,w=8,d=12,h=8,mat='cal',talt=(8,5))]),
 # --- Comarca de Guadix ---
 'la_calahorra':generico(111,pena(4,4,7,4,6),monumentos=[lambda v: calahorra(v,2,2)],casas=22),                  # Castillo renacentista
 'purullena':generico(112,pena(3,3,9,3,7),cuevas=10,monumentos=[lambda v: iglesia(v,8,2,w=8,d=12,h=8,mat='cal')]),
 'gor':generico(113,pena(3,3,7,4,8),cuevas=4,monumentos=[lambda v: castillo_ruina(v,1,1,10,10,'tapial',True,3), lambda v: iglesia(v,9,3,mat='cal',tmat='ladr',remate='mudejar')]),
 'benalua':generico(114,pena(3,3,8,3,9),cuevas=8,monumentos=[lambda v: iglesia(v,8,3,mat='cal',tmat='ocreW')]),
 'jerez_del_marquesado':generico(115,sierra(11),roca=lambda x,y:x+y<4,nieve=6,
     monumentos=[lambda v: iglesia(v,6,4,mat='cal',tmat='ladr',remate='mudejar',talt=(11,6))]),          # mudéjar, Sierra Nevada
 'fonelas':generico(116,pena(3,3,8,3,10),cuevas=7,monumentos=[lambda v: iglesia(v,8,3,w=8,d=12,h=8,mat='cal')]),
 # --- Alto Almanzora ---
 'seron':generico(117,pena(3,3,7,7,17),dos=.4,monumentos=[lambda v: castillo_ruina(v,0,0,13,13,'muro',False,4),
     lambda v: torre_neomudejar(v,2*F,2*F,v.z0(2,2)-1), lambda v: iglesia(v,9,5,mat='cal',tmat='ladr',remate='mudejar')]),   # castillo nazarí en lo alto con torre del reloj neomudéjar
 'albox':generico(118,lambda x,y: 11 if x+y<=2 else sierra(12,seed=18)(x,y),roca=lambda x,y:x+y<5,
     monumentos=[lambda v: santuario(v,0,0,'toba'), lambda v: iglesia(v,7,5,w=11,d=14,mat='pied',remate='cupula',talt=(11,6))]),   # Saliente en el Monte Roel (Sierra de las Estancias)   # Santuario del Saliente en la sierra
 'oria':generico(119,pena(3,3,7,6,11),monumentos=[lambda v: castillo_ruina(v,1,1,9,9,'tapial',True,5), lambda v: iglesia(v,9,4,mat='cal',tmat='pied')]),
 'purchena':generico(120,pena(3,3,7,6,12),roca=lambda x,y: math.hypot(x-3,y-3)<3,
     monumentos=[lambda v: castillo_ruina(v,1,1,9,9,'tapial',True,6), lambda v: iglesia(v,9,4,mat='pied',remate='teja_cupula')]),
 'macael':generico(121,lambda x,y: max(0,6-x) if y<6 else 0,monumentos=[lambda v: iglesia(v,9,4,mat='marmol',tmat='marmol')],
     extra=lambda v: cantera_bancos(v,[(x,y) for x in range(0,6) for y in range(0,6)])),                       # mármol
 'cantoria':generico(122,pena(2,2,4,6,22),roca=lambda x,y: math.hypot(x-2,y-2)<3,monumentos=[lambda v: castillo_ruina(v,0,0,9,9,'tapial',False,22,alto=4), lambda v: catedralicia(v,6,3)]),   # Iglesia del Carmen y Piedra de Lugar Viejo
 'tijola':generico(123,pena(2,2,6,5,13),monumentos=[lambda v: castillo_ruina(v,0,0,8,8,'tapial',False,7), lambda v: iglesia(v,8,4,mat='cal',tmat='pied',remate='teja_cupula')]),
 'olula_del_rio':generico(124,pena(3,3,6,3,14),monumentos=[lambda v: torreon(v,2*F,2*F,v.z0(2,2),7,14,'tapial'), lambda v: iglesia(v,8,4,mat='cal',tmat='pied')]),
 'albanchez':generico(125,pena(3,3,8,7,15),dos=.2,monumentos=[lambda v: castillo_ruina(v,1,1,9,8,'muro',True,8), lambda v: iglesia(v,9,5,w=8,d=12,h=8,mat='cal')]),
 'fines':generico(126,None,casas=20,monumentos=[lambda v: iglesia(v,5,3,mat='cal',tmat='pied')],extra=lambda v: huerto(v,[(0,12),(1,14),(14,1),(14,13)])),
 # --- Noroeste de Murcia ---
 'bullas':generico(127,None,tipos=TIPOS+['casona','casona'],monumentos=[lambda v: iglesia_fachada(v,4,2)],
     extra=lambda v: vinas(v,[(x,y) for x in range(0,4) for y in range(11,16)])),                       # Iglesia del Rosario, viñedos
 'calasparra':generico(128,pena(3,3,5,6,28),tipos=TIPOS+['casona'],calles=lambda x,y:(x==9 and y<10) or (y==6 and x>6),
     monumentos=[lambda v: castillo_ruina(v,1,1,10,10,'muro',True,9,alto=5), lambda v: iglesia(v,9,1,mat='pied',remate='cupula'),
                 lambda v: santuario_roca(v,11,8)],
     extra=lambda v: (rio(v,RIO_CALASPARRA),
                      arrozal(v,[(x,y) for y in range(16) for x in range(16) if x>RIO_X(y)+1]))),   # castillo, santuario en la roca junto al Segura, arrozales                    # castillo y arrozales
 'archivel':generico(129,None,casas=18,tipos=TIPOS+['corral','camara'],monumentos=[lambda v: iglesia(v,5,4,w=8,d=12,h=8,mat='ocreW',tmat='pied')]),
 'barranda':generico(130,None,casas=18,tipos=TIPOS+['corral','casona'],monumentos=[lambda v: iglesia(v,5,4,w=8,d=12,h=8,mat='cal',tmat='pied',remate='teja_cupula')]),
}
COMARCA={'galera':'Altiplano de Granada','castril':'Altiplano de Granada','castillejar':'Altiplano de Granada','puebla_de_don_fadrique':'Altiplano de Granada',
 'benamaurel':'Altiplano de Granada','cullar':'Altiplano de Granada','zujar':'Altiplano de Granada','caniles':'Altiplano de Granada','cortes_de_baza':'Altiplano de Granada','freila':'Altiplano de Granada',
 'la_calahorra':'Guadix','purullena':'Guadix','gor':'Guadix','benalua':'Guadix','jerez_del_marquesado':'Guadix','fonelas':'Guadix',
 'seron':'Alto Almanzora','albox':'Alto Almanzora','oria':'Alto Almanzora','purchena':'Alto Almanzora','macael':'Alto Almanzora','cantoria':'Alto Almanzora',
 'tijola':'Alto Almanzora','olula_del_rio':'Alto Almanzora','albanchez':'Alto Almanzora','fines':'Alto Almanzora',
 'bullas':'Noroeste de Murcia','calasparra':'Noroeste de Murcia','archivel':'Noroeste de Murcia','barranda':'Noroeste de Murcia'}

if __name__=='__main__':
    import os,sys
    from PIL import Image
    from sheet import sheet
    sel=sys.argv[1:] or list(PUEBLOS2)
    os.makedirs('AlVelAl_sprites/pueblos/x1',exist_ok=True); os.makedirs('AlVelAl_sprites/pueblos/x3',exist_ok=True)
    items=[]
    for n in sel:
        im=PUEBLOS2[n]().render(S=2); items.append((n,im))
        im.save(f'AlVelAl_sprites/pueblos/x1/{n}.png'); im.resize((im.width*2,im.height*2),Image.NEAREST).save(f'AlVelAl_sprites/pueblos/x3/{n}.png')
    out='AlVelAl_sprites/laminas/pueblos_comarcas.png' if not sys.argv[1:] else 'prueba.png'
    sheet(items,out,cell=max(max(i.size) for _,i in items),cols=5,scale=1,title='Más pueblos de las comarcas de AlVelAl',bg=(158,208,232),txt=(30,50,80))
    print(len(items))
