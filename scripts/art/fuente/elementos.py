"""Elementos sueltos (árboles, casas, naves) con el mismo estilo de vóxeles que pueblos.py"""
import os, random, math
from PIL import Image
import pueblos as P
from pueblos import V, casa, suelo, cuerpo_torre, cornisa, piramide, M, D

def base(v,n,seed=1,m='hierba'):
    r=random.Random(seed)
    for x in range(n):
        for y in range(n):
            for z in range(-2,1): v.p(x,y,z,('hierba2' if r.random()<.3 else m) if z==0 else ('tierra' if (x+z)%4 else 'tierraD'))
def copa(v,cx,cy,cz,rx,ry,rz,mats,seed,huecos=.12,motas=None,motas_p=0):
    r=random.Random(seed)
    for i in range(int(cx-rx)-1,int(cx+rx)+2):
        for j in range(int(cy-ry)-1,int(cy+ry)+2):
            for k in range(int(cz-rz)-1,int(cz+rz)+2):
                d=((i-cx)/rx)**2+((j-cy)/ry)**2+((k-cz)/rz)**2
                if d<=1 and not (d>.55 and r.random()<huecos):
                    m=mats[0] if (k-cz)<rz*.3 or r.random()<.35 else mats[1]
                    if motas and r.random()<motas_p: m=r.choice(motas)
                    v.p(i,j,k,m)
def tronco(v,x,y,z,h,grueso=1,ramas=()):
    for k in range(h):
        v.fbox(x,y,z+k,grueso,grueso,1,'tronco')
    for dx,dy,dz,l in ramas:
        for t in range(1,l+1): v.p(x+dx*t,y+dy*t,z+dz+t//2,'tronco')

# ---------- árboles (base 10×10 finos) ----------
def almendro(estado):
    def f():
        v=V(); base(v,10,1); tronco(v,5,5,1,5,1,((1,0,3,2),(-1,0,3,2),(0,1,4,2),(0,-1,4,2)))
        mats={'flor':('almF','almF2'),'verde':('almV2','almV'),'fruto':('almV2','almV')}[estado]
        mot={'flor':(['almF2','flores'],.18),'verde':(None,0),'fruto':(['almendra'],.08)}[estado]
        for (a,b,c,r_) in ((5,5,9,3.2),(3.5,5,8,2.4),(6.5,5,8,2.4),(5,3.5,8.5,2.3),(5,6.5,8.5,2.3)):
            copa(v,a,b,c,r_,r_,2.2,mats,int(a*10+b),motas=mot[0],motas_p=mot[1])
        if estado=='flor':
            for x,y in ((1,2),(8,3),(2,8),(7,8),(4,1)): v.p(x,y,0,'flores')
        return v
    return f
def olivo():
    v=V(); base(v,10,2)
    for k in range(3): v.fbox(4,4,1+k,2,2,1,'tronco')
    v.p(3,4,1,'tronco'); v.p(6,5,1,'tronco'); v.p(4,6,2,'tronco')
    for (a,b,c,r_) in ((5,5,6,3.6),(3,4,5.5,2.4),(7,6,5.5,2.4),(4,7,6,2.2),(6,3,6,2.2)):
        copa(v,a,b,c,r_,r_,1.7,('olivo2','olivo'),int(a*7+b),motas=['aceituna'],motas_p=.05)
    return v
def encina():
    v=V(); base(v,10,3); tronco(v,4,4,1,3,2)
    for (a,b,c,r_) in ((5,5,7,4.2),(3,5,6,2.8),(7,5,6,2.8),(5,3,7,2.6),(5,7,6.5,2.6),(5,5,9,2.6)):
        copa(v,a,b,c,r_,r_,2.4,('encina2','encina'),int(a*5+b),huecos=.08)
    return v
def pino_carrasco():
    v=V(); base(v,10,4); tronco(v,5,5,1,8,1,((1,0,5,2),(-1,1,6,2)))
    for (a,b,c,r_,rz) in ((5,5,11,3.4,1.6),(7,5,9,2.4,1.3),(3,6,9.5,2.4,1.3),(5,3,10,2.2,1.3)):
        copa(v,a,b,c,r_,r_,rz,('pino2','pino'),int(a*3+b),huecos=.18)
    return v
def pino_pinonero():
    v=V(); base(v,10,5); tronco(v,4,5,1,9,1,((1,0,6,3),(-1,0,7,2)))
    copa(v,5,5,11,4.4,4.4,1.6,('pino2','pino'),9,huecos=.1)
    return v
def pino_negral():
    v=V(); base(v,10,6); tronco(v,5,5,1,3,1)
    for k,r_ in enumerate((3.6,3.2,2.8,2.2,1.6,1,.6)):
        for i in range(-4,5):
            for j in range(-4,5):
                if math.hypot(i,j)<=r_+.2: v.p(5+i,5+j,4+k*2,'pino' if (i+j+k)%3 else 'pino2'); v.p(5+i,5+j,5+k*2,'pino2' if math.hypot(i,j)<r_-1 else 'pino')
    return v
def sabina():
    v=V(); base(v,10,7); tronco(v,5,5,1,2,1)
    for k in range(10):
        r_=3.2-abs(k-3)*.35 if k<4 else 3.2-(k-3)*.42
        copa(v,5,5,3+k,max(.8,r_),max(.8,r_),.8,('encina','pino'),k,huecos=.2)
    return v
def vid():
    v=V(); base(v,10,8,'tierra')
    for x,y in ((2,3),(5,6),(8,3),(2,8),(8,8)):
        v.fbox(x,y,1,1,1,2,'tronco')
        for i in range(-1,2):
            for j in range(-1,2):
                v.p(x+i,y+j,3,'almV' if (i+j)%2 else 'almV2')
        v.p(x+1,y,2,'uva'); v.p(x,y+1,2,'uva')
    return v
ARBOLES={'almendro_en_flor':almendro('flor'),'almendro':almendro('verde'),'almendro_con_fruto':almendro('fruto'),
 'olivo':olivo,'encina':encina,'pino_carrasco':pino_carrasco,'pino_pinonero':pino_pinonero,'pino_negral':pino_negral,
 'sabina':sabina,'vinedo':vid}

# ---------- casas sueltas ----------
def casa_suelta(tipo,pl,w,d,seed):
    def f():
        P.N=6; v=V(); suelo(v,seed)
        for c in list(v.suelo):
            if c[0]>=w+1 or c[1]>=d+1: pass
        casa(v,1,1,w,d,pl,'y',seed=seed,tipo=tipo); P.N=22
        return v
    return f
CASAS={}
for i,(t,pl,w,d) in enumerate([('dos_aguas',1,2,3),('dos_aguas',2,3,3),('azotea',1,3,3),('azotea',2,3,4),('un_agua',1,2,3),
        ('un_agua',2,3,3),('casona',2,3,4),('casona',3,4,4),('corral',1,3,4),('corral',2,4,4),('camara',2,3,3),('camara',2,3,4),('azotea2',1,3,4),('azotea2',2,3,4),('cueva',1,3,3),('cueva',1,4,4)]):
    CASAS[f'casa_{t}_{pl}p_{i%2+1}']=casa_suelta(t,pl,w,d,40+i)

# ---------- naves ----------
def _nave_base(v,x,y,z,W,Dd,H,muro,cub,cubD):
    v.fbox(x,y,z,W,Dd,H,muro)
    for j in range(0,Dd,4):
        for k in range(H): v.p(x+W-1,y+j,z+k,D(muro))
    for k in range(W//2+1):                                   # cubierta de chapa a dos aguas (pendiente suave)
        for i in range(k*2-1,W-k*2+1):
            for j in range(-1,Dd+1): v.p(x+i,y+j,z+H+k,cub if j%2 else cubD)
            if k>0: 
                for i2 in range(k*2-1,W-k*2+1):
                    if 0<=i2<W: v.p(x+i2,y+Dd-1,z+H+k-1,muro)
        if W-k*4<=0: break
def nave_agricola():
    P.N=8; v=V(); suelo(v,50,calles=lambda x,y: y>=6)
    x,y,z=3,3,3
    _nave_base(v,x,y,z,14,16,9,'bloque','chapa','chapaD')
    for i in range(4,10):                                     # portón
        for k in range(7): v.p(x+i,y+15,z+k,'chapaD' if i%2 else 'chapa')
    for j in range(2,14,4): v.p(x+13,y+j,z+6,'win'); v.p(x+14,y+j,z+6,'win') if False else None
    v.fbox(x+15,y+2,z,4,4,3,'paja'); v.fbox(x+15,y+2,z+3,4,4,2,'paja')   # pacas
    P.N=22; return v
def nave_ganadera():
    """aprisco / corral de ganado largo con teja y cercado"""
    P.N=8; v=V(); suelo(v,51)
    x,y,z=2,2,3
    v.fbox(x,y,z,9,20,5,'cal')
    for j in range(1,20,3): v.p(x+8,y+j,z+3,'hueco')
    for k in range(5):
        for i in range(-1,10-k*2):
            if i<k*2-1: continue
            for j in range(-1,21): v.p(x+i,y+j,z+5+k,'teja2' if j%2 else 'teja2D')
        if 10-k*4<=0: break
    for k in range(4): v.p(x+4,y+19,z+k,'door')
    for j in range(0,20):                                     # cercado de tablas
        for k in (1,2): v.p(x+16,y+j,z+k-1+1,'madera') if j%2==0 or k==2 else None
    for i in range(9,17):
        v.p(x+i,y+19,z+1,'madera'); 
        if i%2==0: v.p(x+i,y+19,z,'madera')
        v.p(x+i,y,z+1,'madera')
    for j in range(0,20,2): v.p(x+16,y+j,z,'madera')
    P.N=22; return v
def almacen_silo():
    P.N=8; v=V(); suelo(v,52)
    x,y,z=2,4,3
    _nave_base(v,x,y,z,12,14,8,'bloque','chapaR','chapaRD')
    for k in range(6): v.p(x+11,y+5,z+k,'chapaD'); v.p(x+11,y+6,z+k,'chapaD'); v.p(x+11,y+7,z+k,'chapaD')
    for sx,sy in ((17,4),(17,11)):                            # silos
        for k in range(16):
            r=2.6 if k<13 else 2.6-(k-12)*.8
            for i in range(-3,4):
                for j in range(-3,4):
                    if math.hypot(i,j)<=r: v.p(x+sx+i,y+sy+j,z+k,'silo' if k%4 else 'bloqueD')
        for k in range(3): v.p(x+sx,y+sy,z-1-k+1,'silo')
    P.N=22; return v
def almazara():
    """almazara / cooperativa con chimenea de ladrillo"""
    P.N=8; v=V(); suelo(v,53)
    x,y,z=3,3,3
    v.fbox(x,y,z,12,16,9,'cal2'); cornisa(v,x,y,z+8,12,16)
    for j in range(2,16,3): v.p(x+11,y+j,z+5,'win'); v.p(x+11,y+j,z+6,'win')
    for k in range(6):
        for i in range(k-1,13-k):
            if i<k-1: continue
            for j in range(16): v.p(x+i,y+j,z+9+k,'teja' if j%2 else 'tejaD')
            if k>0 and k-1<i<12-k: v.p(x+i,y+15,z+9+k-1,'cal2')
        if 12-2*k<=0: break
    for k in range(5): v.p(x+5,y+15,z+k,'door'); v.p(x+6,y+15,z+k,'door')
    v.fbox(x+14,y+2,z,3,3,24,'ladr'); v.fbox(x+13,y+1,z+23,5,5,1,'ladrD')
    for k in range(0,24,4): v.fbox(x+14,y+2,z+k,3,3,1,'ladrD')
    P.N=22; return v
NAVES={'nave_agricola':nave_agricola,'nave_ganadera':nave_ganadera,'almacen_con_silos':almacen_silo,'almazara':almazara}

if __name__=='__main__':
    from sheet import sheet
    for grupo,d,esc,titulo in (('arboles',ARBOLES,3,'Árboles y cultivos'),('casas',CASAS,2,'Casas sueltas'),('naves',NAVES,2,'Naves y construcciones agrícolas')):
        os.makedirs(f'AlVelAl_sprites/elementos/{grupo}/x1',exist_ok=True); os.makedirs(f'AlVelAl_sprites/elementos/{grupo}/x3',exist_ok=True)
        items=[]
        for n,fn in d.items():
            im=fn().render(S=2); items.append((n,im))
            im.save(f'AlVelAl_sprites/elementos/{grupo}/x1/{n}.png'); im.resize((im.width*2,im.height*2),Image.NEAREST).save(f'AlVelAl_sprites/elementos/{grupo}/x3/{n}.png')
        sheet(items,f'AlVelAl_sprites/laminas/{grupo}_voxel.png',cell=max(max(i.size) for _,i in items),cols=5 if grupo!='naves' else 4,scale=esc,title=titulo,bg=(158,208,232),txt=(30,50,80))
        print(grupo,[i.size for _,i in items][:3])
