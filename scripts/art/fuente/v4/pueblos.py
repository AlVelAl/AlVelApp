"""Pueblos del Altiplano en vóxeles isométricos (estilo AlVelAl). Ver README_pueblos.md"""
from PIL import Image
import random, math
# material = (arriba, izquierda, derecha)
M={
 'cal':('#fffaf0','#f4ece4','#d4c4c4'),'cal2':('#fff4e4','#f8e4cc','#d8bca8'),
 'ocreW':('#fff0bc','#f8dc98','#d4b474'),'rosaW':('#ffe8dc','#f8d0c0','#d4a898'),
 'zoc':('#f0cc8c','#e0b470','#b88c58'),'zocA':('#8cc4dc','#68a4c8','#4c84a8'),'zocG':('#c8c4d0','#a8a4b4','#848094'),
 'teja':('#f07858','#d85048','#a83840'),'tejaD':('#d85c48','#b84440','#8c3038'),
 'teja2':('#f09870','#d07450','#a45444'),'teja2D':('#d8805c','#b46048','#88483c'),
 'teja3':('#e8806c','#c85c50','#9c4444'),'teja3D':('#cc6858','#a84c44','#803838'),
 'pied':('#f4d498','#e0b478','#b88c58'),'piedD':('#e0bc80','#c89c64','#9c7448'),
 'guad':('#f0bc8c','#d89868','#a8704c'),'guadD':('#dca478','#c08058','#905c40'),
 'ladr':('#e89a68','#cc7650','#9c5440'),'ladrD':('#d4865c','#b46448','#884838'),
 'sillar':('#f6f0e2','#e2d8c6','#b6aa98'),'sillarD':('#e4dccc','#cec2ae','#a09484'),
 'jaspe':('#ec7c68','#cc5450','#983c40'),'jaspeD':('#d86458','#b44448','#843238'),
 'muro':('#e0c094','#c4a070','#967654'),'muroD':('#cca880','#ac8860','#806448'),
 'tapial':('#e8b888','#cc9868','#9c704c'),'tapialD':('#d4a478','#b8845c','#8c6444'),
 'albero':('#ffe6a8','#f4cc80','#cca460'),'almagra':('#f8c0a8','#e89c84','#bc7464'),'anil':('#c4dcf4','#a4c4e8','#7c9cc8'),
 'parra':('#94d058','#6cb048','#4c8c3c'),'uva':('#9c78c8','#7c58a8','#5c4088'),'higuera':('#6cbc60','#4c9c50','#347c44'),
 'chapa':('#b8d0c4','#94b4a8','#6c8c84'),'chapaD':('#a4c0b4','#80a094','#5c7c74'),'chapaR':('#e89c84','#c87864','#985448'),'chapaRD':('#d88870','#b46454','#88443c'),
 'bloque':('#e8e4dc','#d4ccc4','#aca49c'),'bloqueD':('#dcd6cc','#c4bcb2','#9c948c'),'silo':('#e4e8f0','#c4ccd8','#949cb0'),
 'madera':('#d8a068','#b87c48','#8c5834'),'paja':('#fce4a0','#ecc874','#c4a050'),
 'almF':('#ffe4f0','#ffc4dc','#e898bc'),'almF2':('#ffffff','#fff0f6','#f0d0e0'),'almV':('#a8dc70','#84c058','#5c9c44'),'almV2':('#c8ec88','#a0d468','#78b050'),
 'almendra':('#e8d0a0','#d0b080','#a88c60'),'aceituna':('#4c3860','#3c2c50','#2c2040'),
 'encina':('#5c9458','#447c48','#2c5c3c'),'encina2':('#78ac68','#5c9454','#407040'),
 'doorA':('#3c5c8c','#4c74a8','#38588c'),'postV':('#58a878','#3c8c60','#2c6c48'),'postA':('#6c9cd0','#4c7cb8','#38609c'),
 'corn':('#fff0cc','#f4dcac','#d0b488'),
 'win':('#3a2c48','#4a3a58','#3a2c48'),'cris':('#fff0a0','#ffd860','#e0b040'),
 'door':('#6c3830','#945438','#6c3830'),'doorV':('#3c6c58','#4c8c70','#386c58'),'hueco':('#2c2034','#3a2c44','#2c2034'),
 'reja':('#4a3e58','#3a3048','#2c2438'),
 'maceta':('#d86848','#c05038','#984034'),'flor':('#ff7898','#f05878','#c84060'),'hoja':('#84d048','#50ac48','#2e8450'),
 'cup':('#80c4d4','#58a0bc','#3c7c9c'),'oro':('#fff098','#f4cc58','#c89838'),
 'hierba':('#9cd060','#7cb048','#5c8c3c'),'hierba2':('#b0da6c','#8cbc50','#6c9840'),'flores':('#ffd0e0','#ff98b0','#e07090'),
 'tierra':('#d8a468','#b47c48','#8a5634'),'cuevaB':('#d08c64','#b4744e','#8e5a3c'),'cuevaT':('#e09870','#c8845e','#a86c4c'),'cuevaT2':('#d8a468','#c08c58','#a07448'),'tierraD':('#c89058','#a06c40','#7c4c30'),
 'camino':('#f0dcb0','#d8bc8c','#b49c70'),'caminoD':('#e4cc9c','#ccae80','#a48c64'),
 'roca':('#d4c8bc','#b0a49c','#847a74'),'rocaD':('#c0b4a8','#9c9088','#726862'),
 'tronco':('#b87444','#945438','#6c3830'),'pino':('#58a868','#3c8458','#2c6448'),'pino2':('#78c478','#4c9c5c','#347c4c'),
 'olivo':('#a8c8a0','#84a884','#607c68'),'olivo2':('#c4dcb4','#9cbc98','#748c78'),
}
TILE=["TTTT","TTTT","LLRR","LLRR"]
F=3                                   # vóxeles finos por celda gruesa
N=22                                  # parcela N×N celdas
class V:
    def __init__(s): s.v={}; s.suelo={}; s.ocup=set()
    def p(s,x,y,z,m): s.v[(x,y,z)]=m
    def fbox(s,x,y,z,w,d,h,m):
        for i in range(w):
            for j in range(d):
                for k in range(h): s.v[(x+i,y+j,z+k)]=m
    def render(s,W=None,H=None,S=1):
        """S=2 dibuja cada vóxel como 2×2×2 subvóxeles con textura (tejas, sillares, cal, hierba...)"""
        vox=s.v if S==1 else subdividir(s.v,S)
        # descartar vóxeles ocultos por sus vecinos +x, +y y +z
        vis=[k for k in vox if not ((k[0]+1,k[1],k[2]) in vox and (k[0],k[1]+1,k[2]) in vox and (k[0],k[1],k[2]+1) in vox)]
        xs=[(x-y)*2 for x,y,z in vis]; ys=[(x+y)-z*2 for x,y,z in vis]
        W=W or max(xs)-min(xs)+8; H=H or max(ys)-min(ys)+8
        im=Image.new('RGBA',(W,H),(0,0,0,0)); px=im.load()
        ox=-min(xs)+2; oy=-min(ys)+2
        cache={}
        for (x,y,z) in sorted(vis,key=lambda q:(q[0]+q[1]+q[2],q[2])):
            mm=vox[(x,y,z)]
            if mm not in cache: cache[mm]=[tuple(int(c[i:i+2],16) for i in (1,3,5))+(255,) for c in M[mm]]
            cols=cache[mm]; sx=ox+(x-y)*2; sy=oy+(x+y)-z*2
            for r,row in enumerate(TILE):
                for c_,ch in enumerate(row):
                    px[sx+c_,sy+r]=cols['TLR'.index(ch)]
        return im.crop(im.getbbox())
    def z0(s,cx,cy): return (s.suelo.get((cx,cy),0)+1)*F       # primera z fina sobre el suelo
PIEDRAS={'pied','guad','ladr','sillar','jaspe','muro','tapial'}
TEJAS={'teja','teja2','teja3','chapa','chapaR'}
def subdividir(vv,S=2):
    """cada vóxel -> S³ subvóxeles; añade textura según el material"""
    out={}; rnd=random.Random(7)
    for (x,y,z),m in vv.items():
        base=m[:-1] if m.endswith('D') and m[:-1] in M else m
        for i in range(S):
            for j in range(S):
                for k in range(S):
                    X,Y,Z=x*S+i,y*S+j,z*S+k; mm=m
                    if base in TEJAS:                       # hiladas de teja
                        if k==0: mm=base+'D' if base+'D' in M else m
                        elif (X+Y)%4==0: mm=base+'D' if base+'D' in M else m
                    elif base in PIEDRAS:                   # sillares / ladrillo con juntas
                        fila=Z//2 if base!='ladr' else Z
                        if Z%(2 if base!='ladr' else 2)==0 or ((X+Y+(fila%2)*3)%(6 if base!='ladr' else 4)==0): mm=base+'D'
                    elif base in('cal','cal2','ocreW','rosaW','albero','almagra','anil'):
                        if rnd.random()<.04: mm='cal2' if base=='cal' else 'corn'
                    elif base in('hierba','hierba2'):
                        r_=rnd.random()
                        mm='hierba2' if r_<.3 else ('hierba' if r_<.97 else 'flores')
                    elif base in('tierra',):
                        mm='tierraD' if (Z+X//2)%3==0 else 'tierra'
                    elif base=='win':
                        if k==0: mm='corn'                  # alféizar
                    elif base in('olivo','pino','encina','almV','almF'):
                        if rnd.random()<.3: mm={'olivo':'olivo2','pino':'pino2','encina':'encina2','almV':'almV2','almF':'almF2'}[base]
                    out[(X,Y,Z)]=mm
    return out
D=lambda m: m+'D' if m+'D' in M else m

# ---------- terreno ----------
def cerro(cx,cy,r,hmax): return lambda x,y: max(0,int(hmax-math.hypot(x-cx,y-cy)*hmax/r+.5))
def suelo(v,seed=1,alto=None,calles=None,roca=None):
    r=random.Random(seed)
    for cx in range(N):
        for cy in range(N):
            h=alto(cx,cy) if alto else 0; v.suelo[(cx,cy)]=h
            calle=(calles and calles(cx,cy)) or ((cx>=15 or cy>=15) and (cx%6==3 or cy%6==3) and h==0 and cx<N-1 and cy<N-1)
            if calle: v.ocup.add((cx,cy))
            for x in range(cx*F,cx*F+F):
                for y in range(cy*F,cy*F+F):
                    for z in range(-2,(h+1)*F):
                        if z<(h+1)*F-1:
                            m=('rocaD' if (z+x)%5==0 else 'roca') if roca and roca(cx,cy) else ('tierra' if (z+x//3)%4 else 'tierraD')
                        else:
                            m='hierba2' if r.random()<.28 else 'hierba'
                            if r.random()<.02: m='flores'
                            if roca and roca(cx,cy): m=r.choice(['roca','roca','rocaD','hierba'])
                            if calle: m='camino' if r.random()<.8 else 'caminoD'
                        v.p(x,y,z,m)

# ---------- casas (varios tipos andaluces / murcianos) ----------
TIPOS=['dos_aguas','dos_aguas','azotea','azotea','azotea','azotea2','azotea2','un_agua','casona','corral','camara','cueva']
def casa(v,x,y,w,d,pl=1,eje='y',seed=0,tipo='dos_aguas',muro=None,teja=None):
    """casa en celdas gruesas (x,y,w,d). tipos: dos_aguas, azotea, un_agua, casona, corral, camara"""
    r=random.Random(seed)
    if tipo=='cueva': return casa_cueva(v,x,y,w,d,eje,seed)
    X,Y,Z=x*F,y*F,v.z0(x,y); W,Dd=w*F,d*F
    if tipo=='casona': pl=max(pl,2)+(1 if r.random()<.3 else 0)
    if tipo=='camara': pl=2
    H=pl*3+1
    if tipo=='azotea2': tipo='azotea'; doble=True
    else: doble=False
    muro=muro or (r.choice(['albero','almagra','ocreW','rosaW','cal2']) if tipo=='casona' else
                  r.choice(['cal','cal','cal','cal2']) if tipo=='azotea' else
                  r.choice(['cal','cal','cal','cal','cal2','ocreW','rosaW','albero','almagra','anil']))
    rec=r.choice([None,None,None,'anil','zocA','albero','almagra']) if muro in('cal','cal2') else None   # recercado
    puerta=r.choice(['door','door','doorV','doorA'])
    post=r.choice([None,'postV','postA'])
    teja=teja or r.choice(['teja','teja2','teja3'])
    zoc=r.choice(['zoc','zocA','zocG','zoc','zocA'])
    if eje=='x': W,Dd=Dd,W
    def P(i,j,k,m):
        if eje=='y': v.p(X+i,Y+j,Z+k,m)
        else: v.p(X+j,Y+i,Z+k,m)
    # --- corral: la casa ocupa el fondo, delante un patio con tapia ---
    patio=0
    if tipo=='corral' and Dd>=6:
        patio=Dd//2; Dd0=Dd; Dd=Dd-patio
        for i in range(W):
            for j in range(Dd,Dd0):
                borde=i in(0,W-1) or j==Dd0-1
                if borde:
                    for k in range(4): P(i,j,k,'cal' if k else zoc)
                    P(i,j,4,teja)                                   # albardilla de teja
        pi=W//2-1
        for i in (pi,pi+1):
            for k in range(4): P(i,Dd0-1,k,'doorV')                 # portón de carro
            P(i,Dd0-1,4,teja)
        if r.random()<.5:                                           # higuera
            tx,tj=1+r.randrange(max(1,W-3)),Dd+1
            P(tx+1,tj,1,'tronco'); P(tx+1,tj,2,'tronco')
            for i in range(-1,3):
                for j in range(-1,2):
                    for k in range(2):
                        if abs(i-.5)+abs(j)<=2.5-k: P(tx+i,tj+j,3+k,'higuera')
        else:                                                        # pozo
            P(W-3,Dd+1,0,'piedD'); P(W-3,Dd+1,1,'pied'); P(W-3,Dd+1,2,'hueco')
    # --- muros ---
    for i in range(W):
        for j in range(Dd):
            for k in range(H): P(i,j,k,zoc if k==0 else muro)
    piedra=tipo=='casona'
    if piedra:                                                      # esquinas de sillería
        for k in range(H):
            for (i,j) in ((W-1,Dd-1),(W-1,0),(0,Dd-1)): P(i,j,k,'pied' if k%2 else 'piedD')
    # --- fachada lateral (+i) ---
    for f in range(pl):
        for j in range(1,Dd-1,3):
            k=3*f+2
            if tipo=='camara' and f==pl-1:
                P(W-1,j,k+1,'hueco'); continue
            P(W-1,j,k,'win'); P(W-1,j,k+1,'win')
            if rec:
                for kk in (k-1,k+2): P(W-1,j,kk,rec)
                if j+1<Dd: P(W-1,j+1,k,rec); P(W-1,j+1,k+1,rec)
                if j-1>=0: P(W-1,j-1,k,rec); P(W-1,j-1,k+1,rec)
            elif post and j+1<Dd: P(W-1,j+1,k,post); P(W-1,j+1,k+1,post)
            if f==0:
                if r.random()<.45:                                  # reja volada
                    P(W,j,k-1,'reja'); P(W,j,k+1,'reja'); P(W,j,k,'reja' if r.random()<.5 else 'flor')
                elif r.random()<.6: P(W,j,k-1,'maceta'); P(W,j,k,r.choice(['flor','hoja']))
            elif r.random()<(.95 if piedra else .55):               # balcón de forja
                P(W,j,k-1,'corn'); P(W,j,k,'reja')
                if j+1<Dd-1: P(W,j+1,k-1,'corn'); P(W,j+1,k,'reja')
                if r.random()<.5: P(W,j+1 if j+1<Dd-1 else j,k+1,'flor')
    # --- fachada principal (+j) ---
    dx=r.randrange(1,max(2,W-2))
    for k in range(3 if not piedra else 4): P(dx,Dd-1,k,puerta)
    if rec and not piedra:
        for k in range(4): P(dx-1,Dd-1,k,rec); P(dx+1,Dd-1,k,rec)
        P(dx,Dd-1,3,rec)
    if piedra:
        for k in range(5): P(dx-1,Dd,k,'pied'); P(dx+1,Dd,k,'pied')
        P(dx,Dd,4,'pied'); P(dx,Dd-1,5,'oro'); P(dx,Dd-1,6,'oro')   # portada y escudo
    for f in range(pl):
        for i in range(0,W,3):
            if abs(i-dx)>1 or f>0:
                if tipo=='camara' and f==pl-1: P(i,Dd-1,3*f+3,'hueco')
                else: P(i,Dd-1,3*f+2,'win')
    if r.random()<.25 and not piedra:                                # emparrado ante la puerta
        for k in range(4): P(dx-1,Dd+2,k,'tronco'); P(dx+1,Dd+2,k,'tronco')
        for i in range(dx-2,dx+3):
            for j in range(Dd,Dd+3): P(i,j,4,'parra' if (i+j)%3 else 'uva')
    # --- cubierta ---
    tD=D(teja)
    if tipo=='azotea':
        if doble and Dd>=6:                                          # segundo volumen más alto al fondo
            h2=3+r.randrange(0,2)*3
            for i in range(W):
                for j in range(Dd//2):
                    for k in range(H,H+h2): P(i,j,k,muro)
            for j in range(1,Dd//2-1,3): P(W-1,j,H+1,'win'); P(W-1,j,H+2,'win')
            for i in range(W):
                for j in range(Dd//2):
                    if i in(0,W-1) or j in(0,Dd//2-1) or j==0: P(i,j,H+h2,muro)
            for k in range(3): P(min(W-2,2),Dd//2,H+k,'door' if k<2 else muro) if False else None
        for i in range(W):
            for j in range(Dd):
                if i in(0,W-1) or j in(0,Dd-1):
                    P(i,j,H,muro)                                    # pretil
                    if (i+j)%7==0 and r.random()<.3: P(i,j,H+1,'maceta'); P(i,j,H+2,r.choice(['flor','hoja']))
        if r.random()<.35:                                           # escalera exterior
            for k in range(H): P(W,Dd-2-k//1 if Dd-2-k>=0 else 0,k,muro) if Dd-2-k>=0 else None
        if not doble and r.random()<.5 and W>=4 and Dd>=4:           # cuartillo en la azotea
            for i in range(1,4):
                for j in range(1,4):
                    for k in range(H,H+3): P(i,j,k,muro)
            P(3,2,H,'door'); P(3,2,H+1,'door')
            for i in range(0,5):
                for j in range(0,5): P(i,j,H+3,teja if j%2 else tD)
        if r.random()<.5:                                            # tendedero
            for j in (1,Dd-2): P(W-2,j,H+1,'tronco'); P(W-2,j,H+2,'tronco')
            P(W-2,Dd//2,H+2,'flor'); P(W-2,Dd//2-1,H+2,'anil')
    elif tipo=='un_agua':
        for i in range(-1,W+1):
            kk=(W-max(0,min(i,W-1)))//2
            for k in range(H,H+kk):
                if 0<=i<W:
                    for j in (0,Dd-1): P(i,j,k,muro)
            for j in range(-1,Dd+1): P(i,j,H+kk,teja if j%2 else tD)
    else:                                                            # dos aguas (también casona/cámara/corral)
        for k in range(W//2+1):
            lo,hi=k-1,W-k+1
            if hi-lo<=0: break
            for i in range(max(lo,-1),min(hi,W+1)):
                for j in range(-1 if k==0 else 0, Dd+1 if k==0 else Dd):
                    P(i,j,H+k,teja if j%2 else tD)
                if k>0 and k-1<i<W-k: P(i,Dd-1,H+k-1,muro)
        if piedra:
            for j in range(-1,Dd+1): P(W,j,H-1,'corn')               # alero moldurado
            for i in range(-1,W+1): P(i,Dd,H-1,'corn')
    if tipo!='azotea' and r.random()<.6:
        cj=r.randrange(1,max(2,Dd-1)); ci=r.choice([1,max(1,W-2)])
        top=H+W//2+2 if tipo!='un_agua' else H+W//2+1
        for k in range(H,top): P(ci,cj,k,muro)
        P(ci,cj,top,'corn')
    for cx in range(x,x+(w if eje=='y' else d)):
        for cy in range(y,y+(d if eje=='y' else w)): v.ocup.add((cx,cy))

def casa_cueva(v,x,y,w,d,eje='y',seed=0):
    """casa-cueva: montículo de tierra excavado con fachada encalada y chimeneas blancas"""
    r=random.Random(seed)
    X,Y,Z=x*F,y*F,v.z0(x,y); W,Dd=w*F,d*F
    if eje=='x': W,Dd=Dd,W
    def P(i,j,k,m):
        if eje=='y': v.p(X+i,Y+j,Z+k,m)
        else: v.p(X+j,Y+i,Z+k,m)
    c=(W-1)/2; tops={}
    for i in range(W):
        for j in range(Dd-1):
            u=(i-c)/(W/2+.6); t=(Dd-1-j)/(Dd)
            hm=int(3+6*math.sqrt(max(0,1-u*u))*min(1,.35+t))
            tops[(i,j)]=hm
            for k in range(hm): P(i,j,k,'cuevaB' if (k+i)%4 else 'tierraD')
            P(i,j,hm,r.choice(['cuevaT','cuevaT','tierra','cuevaT2']) if r.random()>.08 else 'hierba2')
    # fachada encalada con remate redondeado
    for i in range(W):
        hf=5 if 0<i<W-1 else 4
        for k in range(hf): P(i,Dd-1,k,'cal' if k else r.choice(['zoc','zocA','zocG']))
        P(i,Dd-1,hf,'corn')
    dx=W//2
    pu=r.choice(['door','doorV','doorA'])
    for k in range(3): P(dx,Dd-1,k,pu)
    for i in (dx-1,dx+1): 
        for k in range(4): P(i,Dd-1,k,'cal2')
    for wi in (1,W-2):
        if abs(wi-dx)>1: P(wi,Dd-1,2,'win'); P(wi,Dd-1,3,'win')
    if r.random()<.7: P(dx+2 if dx+2<W else dx-2,Dd,0,'maceta'); P(dx+2 if dx+2<W else dx-2,Dd,1,'flor')
    # chimeneas
    for _ in range(r.choice([1,2,2,3])):
        i=r.randrange(1,W-1); j=r.randrange(0,max(1,Dd-3))
        z=tops.get((i,j),3)
        for k in range(z,z+3): P(i,j,k,'cal')
        P(i,j,z+3,'corn')
        if r.random()<.5: P(i+1 if i+1<W else i-1,j,z,'cal')
    for cx in range(x,x+(w if eje=='y' else d)):
        for cy in range(y,y+(d if eje=='y' else w)): v.ocup.add((cx,cy))

def ocupacion_monumentos(v,margen=1):
    """marca las celdas con vóxeles sobre el suelo (monumentos) + margen"""
    occ=set()
    for (x,y,z) in v.v:
        c=(x//F,y//F)
        if 0<=c[0]<N and 0<=c[1]<N and z>=v.z0(*c): occ.add(c)
        elif not(0<=c[0]<N and 0<=c[1]<N): occ.add((min(max(c[0],0),N-1),min(max(c[1],0),N-1)))
    for (a,b) in list(occ):
        for i in range(-margen,margen+1):
            for j in range(-margen,margen+1): v.ocup.add((a+i,b+j))
    v.ocup|=occ
def rellenar_casas(v,n=16,seed=1,excluir=lambda x,y:False,dos_plantas=.35,tipos=None):
    r=random.Random(seed); hechas=0; tipos=tipos or TIPOS
    celdas=[(x,y) for x in range(N) for y in range(N)]; r.shuffle(celdas)
    formas=[(2,3,'y'),(3,2,'x'),(2,2,'y'),(2,4,'y'),(4,2,'x'),(3,3,'y'),(3,4,'y'),(4,3,'x')]
    for (x,y) in celdas:
        if hechas>=n: break
        r.shuffle(formas)
        for w,d,e in formas:
            cw,cd=(w,d) if e=='y' else (d,w)
            cel=[(x+i,y+j) for i in range(cw) for j in range(cd)]
            if any(c in v.ocup or not(0<=c[0]<N and 0<=c[1]<N) or excluir(*c) for c in cel): continue
            if len({v.suelo[c] for c in cel})>1: continue
            t=r.choice(tipos)
            if t=='corral' and d<3: t='dos_aguas'
            if t=='casona' and w*d<6: t='dos_aguas'
            casa(v,x,y,w,d,2 if r.random()<dos_plantas else 1,e,seed=seed*97+hechas,tipo=t); hechas+=1; break
    return hechas

# ---------- piezas de monumento (coordenadas finas) ----------
def cruz(v,x,y,z,doble=False):
    for k in range(4+doble): v.p(x,y,z+k,'oro')
    v.p(x-1,y,z+2+doble,'oro'); v.p(x+1,y,z+2+doble,'oro')
    if doble: v.p(x-1,y,z+1,'oro'); v.p(x+1,y,z+1,'oro')
def cupula(v,cx,cy,z,r,m='cup',nervios='corn',linterna=True):
    for i in range(int(cx-r)-1,int(cx+r)+2):
        for j in range(int(cy-r)-1,int(cy+r)+2):
            for k in range(int(r)+1):
                if (i-cx)**2+(j-cy)**2+(k*1.1)**2<=r*r+.4:
                    a=math.atan2(j-cy,i-cx)
                    v.p(i,j,z+k,nervios if (nervios and r>2.5 and int((a+3.2)*8/6.3)%2==0) else m)
    top=z+int(r/1.1)+1
    if linterna: v.fbox(int(cx),int(cy),top,1,1,2,'corn'); cruz(v,int(cx),int(cy),top+2)
    return top
def piramide(v,x,y,z,a,t='teja',cruz_=True):
    k=0
    while a-2*k>0:
        for i in range(a-2*k):
            for j in range(a-2*k): v.p(x+k+i,y+k+j,z+k,t if (i+j)%2 else D(t))
        k+=1
    if cruz_: cruz(v,x+a//2,y+a//2,z+k)
def octogono(v,x,y,z,a,h,m):
    c=(a-1)/2; cut=max(1,a//3)
    for i in range(a):
        for j in range(a):
            if abs(i-c)+abs(j-c)<=a-1-cut+.01:
                for k in range(h): v.p(x+i,y+j,z+k,m)
def cornisa(v,x,y,z,a,b,m='corn'): v.fbox(x-1,y-1,z,a+2,b+2,1,m)
def huecos(v,x,y,z,a,h,step=3,campana=True):
    for o in range(1,a-1,step):
        for k in range(h): v.p(x+a-1,y+o,z+k,'hueco'); v.p(x+o,y+a-1,z+k,'hueco')
        if campana: v.p(x+a-1,y+o,z,'oro'); v.p(x+o,y+a-1,z,'oro')
def cuerpo_torre(v,x,y,z,a,h,m,campanario=False,ventana=True):
    v.fbox(x,y,z,a,a,h,m)
    for i in (0,a-1):                                     # pilastras en esquinas
        for k in range(h): v.p(x+a-1,y+i,z+k,D(m)); v.p(x+i,y+a-1,z+k,D(m))
    if campanario: huecos(v,x,y,z+1,a,h-2,3 if a>5 else 2)
    elif ventana and h>3: v.p(x+a-1,y+a//2,z+h//2,'win'); v.p(x+a//2,y+a-1,z+h//2,'win')
    cornisa(v,x,y,z+h-1,a,a)
    return z+h
def nave(v,x,y,z,w,d,h,m,teja='teja',portada=None,contrafuertes=True,rosa=True):
    v.fbox(x,y,z,w,d,h,m); cornisa(v,x,y,z+h-1,w,d)
    if contrafuertes:
        for j in range(2,d-2,4):
            v.fbox(x+w,y+j,z,1,1,h-2,D(m)); v.fbox(x+w+1,y+j,z,1,1,h//2,D(m))
            if j+2<d-1: v.p(x+w-1,y+j+2,z+h-5,'win'); v.p(x+w-1,y+j+2,z+h-4,'win')
    for k in range(w//2+1):
        for i in range(k,w-k):
            for j in range(d): v.p(x+i,y+j,z+h+k,teja if j%2 else D(teja))
            if k>0: v.p(x+i,y+d-1,z+h+k-1,m)
    # portada en +y
    pm=portada or 'corn'; cx=x+w//2-1
    for k in range(5): v.p(cx,y+d-1,z+k,'door'); v.p(cx+1,y+d-1,z+k,'door')
    for k in range(8): v.p(cx-1,y+d,z+k,pm); v.p(cx+2,y+d,z+k,pm)
    for i in range(cx-1,cx+3): v.p(i,y+d,z+6,pm); v.p(i,y+d,z+7,pm)
    if rosa: v.p(cx,y+d-1,z+h-3,'cris'); v.p(cx+1,y+d-1,z+h-3,'cris')
    cruz(v,x+w//2,y+d-1,z+h+w//2+1)
def recinto(v,x,y,z,w,d,h,m,pinaculos=False):
    for i in range(w):
        for j in range(d):
            if i<2 or j<2 or i>=w-2 or j>=d-2:
                v.fbox(x+i,y+j,z,1,1,h,m if (i*3+j+z)%11 else D(m))
                if (i in(0,w-1) or j in(0,d-1)) and (i+j)%2==0:
                    v.p(x+i,y+j,z+h,m)
                    if pinaculos: v.p(x+i,y+j,z+h+1,'corn')
    for j in range(3,d-2,4): v.p(x+w-1,y+j,z+h-3,'win')
    for i in range(3,w-2,4): v.p(x+i,y+d-1,z+h-3,'win')
def torreon(v,x,y,z,a,h,m,pinaculos=False):
    v.fbox(x,y,z,a,a,h,m)
    for k in range(2,h-2,4): v.p(x+a-1,y+a//2,z+k,'win'); v.p(x+a//2,y+a-1,z+k,'win')
    v.fbox(x-1,y-1,z+h,a+2,a+2,1,D(m))
    for i in range(-1,a+1):
        for j in range(-1,a+1):
            if (i in(-1,a) or j in(-1,a)) and (i+j)%2==0:
                v.p(x+i,y+j,z+h+1,m)
                if pinaculos: v.p(x+i,y+j,z+h+2,'corn')
def pino(v,X,Y,Z):
    v.fbox(X,Y,Z,1,1,2,'tronco')
    for k,r in enumerate((2,2,1,1,1,0,0)):
        for i in range(-r,r+1):
            for j in range(-r,r+1):
                if abs(i)+abs(j)<=r+(0 if r<2 else 1): v.p(X+i,Y+j,Z+2+k,'pino' if (i+j+k)%3 else 'pino2')
def olivo(v,X,Y,Z):
    v.fbox(X,Y,Z,1,1,2,'tronco')
    for i in range(-2,3):
        for j in range(-2,3):
            for k in range(2):
                if abs(i)+abs(j)<=3-k: v.p(X+i,Y+j,Z+2+k,'olivo' if (i*j+k)%3 else 'olivo2')
def arboles(v,lst,tipo=pino):
    for cx,cy in lst:
        if (cx,cy) in v.ocup: continue
        tipo(v,cx*F+1,cy*F+1,v.z0(cx,cy)); v.ocup.add((cx,cy))
def chimenea_cueva(v,cx,cy):
    X,Y,Z=cx*F+1,cy*F+1,v.z0(cx,cy)
    v.fbox(X,Y,Z,2,2,2,'cal'); v.fbox(X,Y,Z+2,1,1,3,'cal'); v.p(X,Y,Z+5,'corn')
def fachada_cueva(v,cx,cy):
    X,Y,Z=cx*F,cy*F+F-1,v.z0(cx,cy)
    v.fbox(X,Y,Z,F*2,1,5,'cal'); v.fbox(X,Y,Z+5,F*2,1,1,'corn')
    v.p(X+1,Y,Z,'door'); v.p(X+1,Y,Z+1,'door'); v.p(X+1,Y,Z+2,'door'); v.p(X+4,Y,Z+2,'win'); v.p(X+4,Y,Z+3,'win')
    v.p(X+3,Y+1,Z,'maceta'); v.p(X+3,Y+1,Z+1,'flor')

# ================= PUEBLOS =================
def guadix():
    """Catedral de la Encarnación (arenisca rosada, gran torre en la cabecera con remate octogonal y linterna) + barrio de cuevas"""
    v=V(); al=lambda x,y: max(0,3-int(math.hypot(x-2,y-2)/2.2))
    suelo(v,1,al,calles=lambda x,y:(x==9 and y>3) or (y==10 and x>2))
    for c in ((0,0),(2,0),(1,2),(3,1),(0,4),(4,0),(2,4),(5,2),(1,6)): chimenea_cueva(v,*c)
    fachada_cueva(v,3,3); fachada_cueva(v,0,5)
    for c in [(x,y) for x in range(7) for y in range(7)]: v.ocup.add(c)
    z=v.z0(10,2); x,y=10*F,2*F
    nave(v,x,y,z,10,18,13,'guad',portada='guadD')
    cupula(v,x+4.5,y+5,z+18,3,'guad','guadD')                                  # cimborrio
    tx,ty=x+10,y                                                               # torre en la cabecera
    zz=cuerpo_torre(v,tx,ty,z,8,10,'guad'); zz=cuerpo_torre(v,tx,ty,zz,8,8,'guad')
    zz=cuerpo_torre(v,tx,ty,zz,8,7,'guad',campanario=True)
    octogono(v,tx+1,ty+1,zz,6,4,'guad'); cornisa(v,tx+1,ty+1,zz+3,6,6)
    cupula(v,tx+3.5,ty+3.5,zz+4,2.6,'guadD','guad')
    ocupacion_monumentos(v)
    rellenar_casas(v,42,1,tipos=TIPOS+['cueva']*6)
    return v
def baza():
    """Colegiata de la Encarnación: templo-salón renacentista de piedra dorada; torre a los pies con cinco cuerpos"""
    v=V(); suelo(v,2,calles=lambda x,y: y==9 or x==4)
    z=v.z0(6,1); x,y=6*F,1*F
    nave(v,x,y,z,14,18,12,'pied')
    tx,ty=x+14,y+11                                                            # torre a los pies (+y)
    zz=z
    for h,camp in ((8,False),(6,False),(5,False),(6,True),(5,True)):
        zz=cuerpo_torre(v,tx,ty,zz,7,h,'pied',campanario=camp)
    octogono(v,tx+1,ty+1,zz,5,2,'pied'); piramide(v,tx+1,ty+1,zz+2,5)
    ocupacion_monumentos(v)
    rellenar_casas(v,44,2,tipos=TIPOS+['cueva','cueva'])
    return v
def velez_blanco():
    """Castillo de los Fajardo (1506-1515): sobre un peñón, palacio torreado de sillería clara con merlones
    de doble pináculo, presidido por la gran torre del homenaje, y alcazaba más baja unida por un puente"""
    v=V()
    def al(x,y):
        d=math.hypot((x-5)/1.25,y-5)
        return 7 if d<3.2 else max(0,int(7-(d-3.2)*1.6))
    suelo(v,3,al,calles=lambda x,y:(y==13 and x>3) or (x==13 and y>4),roca=lambda x,y: math.hypot((x-5)/1.25,y-5)<5.6)
    z=v.z0(5,5)
    # palacio torreado
    px,py=3*F+1,2*F+1; W,Dd,H=16,12,13
    v.fbox(px,py,z-2,W,Dd,H+2,'sillar')
    for i in range(0,W,4):
        for k in range(z-2,z+H): v.p(px+i,py+Dd-1,k,'sillarD')
    for j in range(0,Dd,4):
        for k in range(z-2,z+H): v.p(px+W-1,py+j,k,'sillarD')
    for i in range(2,W-1,4): v.p(px+i,py+Dd-1,z+7,'win'); v.p(px+i,py+Dd-1,z+8,'win'); v.p(px+i,py+Dd-1,z+3,'win')
    for j in range(2,Dd-1,4): v.p(px+W-1,py+j,z+7,'win'); v.p(px+W-1,py+j,z+8,'win'); v.p(px+W-1,py+j,z+3,'win')
    cornisa(v,px,py,z+H-1,W,Dd,'sillarD')
    for i in range(-1,W+1):
        for j in range(-1,Dd+1):
            if (i in(-1,W) or j in(-1,Dd)) and (i+j)%2==0: v.p(px+i,py+j,z+H,'sillar'); v.p(px+i,py+j,z+H+1,'corn')
    for cx,cy in ((px-1,py+Dd-2),(px+W-2,py-1)):                                  # garitones
        v.fbox(cx,cy,z+H-4,3,3,5,'sillar'); v.p(cx+1,cy+1,z+H+1,'corn')
    # torre del homenaje (domina todo)
    tx,ty=px+W-4,py+Dd-6; A=9; HT=27
    v.fbox(tx,ty,z-2,A,A,HT+2,'sillar')
    for k in range(z-2,z+HT):
        v.p(tx+A-1,ty,k,'sillarD'); v.p(tx+A-1,ty+A-1,k,'sillarD'); v.p(tx,ty+A-1,k,'sillarD')
    for k in (6,12,18,23):
        v.p(tx+A-1,ty+4,z+k,'win'); v.p(tx+A-1,ty+4,z+k+1,'win'); v.p(tx+4,ty+A-1,z+k,'win'); v.p(tx+4,ty+A-1,z+k+1,'win')
    v.fbox(tx-1,ty-1,z+HT,A+2,A+2,1,'sillarD')
    for i in range(-1,A+1):
        for j in range(-1,A+1):
            if (i in(-1,A) or j in(-1,A)) and (i+j)%2==0: v.p(tx+i,ty+j,z+HT+1,'sillar'); v.p(tx+i,ty+j,z+HT+2,'corn')
    # puente y alcazaba (más baja, hacia +y)
    za=v.z0(5,10)
    bx=px+5
    v.fbox(bx,py+Dd,za+4,3,6,2,'sillarD'); v.p(bx+1,py+Dd+2,za+3,'sillar')
    for k in range(za,za+4): v.p(bx,py+Dd+3,k,'sillar'); v.p(bx+2,py+Dd+3,k,'sillar')
    ax,ay=px-1,py+Dd+5
    recinto(v,ax,ay,za-2,15,10,8,'sillar',pinaculos=True)
    for cx,cy in ((ax-1,ay+7),(ax+12,ay+7),(ax+12,ay-1)): torreon(v,cx,cy,za-2,4,10,'sillar',pinaculos=True)
    for k in range(4): v.p(ax+6,ay+9,za+k,'door'); v.p(ax+7,ay+9,za+k,'door')
    ocupacion_monumentos(v,1)
    rellenar_casas(v,42,3,tipos=TIPOS+['azotea','azotea'])
    return v
def velez_rubio():
    """Iglesia de la Encarnación: ladrillo sobre basamento de sillería, dos torres esbeltas color arcilla, fachada de piedra labrada"""
    v=V(); suelo(v,4,calles=lambda x,y: x==12 or y==12)
    z=v.z0(3,2); x,y=3*F,2*F
    v.fbox(x,y,z,14,20,3,'sillar')                                            # basamento
    nave(v,x,y,z+3,14,20,11,'ladr',contrafuertes=False,rosa=False,portada='sillar')
    cupula(v,x+6.5,y+6.5,z+22,4.2,'teja','tejaD')                            # cúpula del crucero
    v.fbox(x+5,y+2,z+14,4,8,5,'ladr')
    for ty in (y+20-6,):                                                     # torres a los pies
        for tx in (x-6,x+14):
            zz=cuerpo_torre(v,tx,ty,z,6,3,'sillar',ventana=False)
            zz=cuerpo_torre(v,tx,ty,zz,6,12,'ladr'); zz=cuerpo_torre(v,tx,ty,zz,6,8,'ladr')
            zz=cuerpo_torre(v,tx,ty,zz,6,7,'ladr',campanario=True)
            octogono(v,tx+1,ty+1,zz,4,4,'ladr'); cornisa(v,tx+1,ty+1,zz+3,4,4); cupula(v,tx+2.5,ty+2.5,zz+4,1.8,'teja',None)
    fx=x+3                                                                    # fachada labrada (+y)
    v.fbox(fx,y+20,z,8,1,17,'sillar'); v.fbox(fx-1,y+20,z+17,10,1,1,'corn')
    for k in range(6): v.p(fx+3,y+20,z+k,'door'); v.p(fx+4,y+20,z+k,'door')
    for i,k in ((1,3),(6,3),(1,10),(6,10)): v.p(fx+i,y+21,z+k,'corn'); v.p(fx+i,y+21,z+k+1,'corn')
    v.fbox(fx+3,y+21,z+10,2,1,3,'oro')                                        # escudo del marqués
    ocupacion_monumentos(v)
    rellenar_casas(v,42,4,tipos=TIPOS+['azotea','azotea'])
    return v
def caravaca():
    """Castillo-santuario de la Vera Cruz: recinto amurallado con torres sobre el cerro; basílica con fachada barroca de mármol rojo"""
    v=V(); al=lambda x,y: max(0,5-int(math.hypot(x-5,y-5)/1.5))
    suelo(v,5,al,calles=lambda x,y: x==13 or (y==13 and x>3))
    z=v.z0(5,5); x,y=1*F,1*F
    recinto(v,x,y,z-3,28,26,7,'muro')
    for tx,ty in ((0,0),(13,0),(24,0),(0,12),(24,11),(0,22),(24,22)): torreon(v,x+tx,y+ty,z-3,4,12,'muro')
    v.fbox(x+11,y+24,z-3,6,2,7,'camino')            # rampa/puerta del recinto
    bx,by=x+9,y+6                                                             # basílica
    nave(v,bx,by,z,10,14,14,'pied',portada='jaspe',contrafuertes=False)
    v.fbox(bx+1,by+14,z,8,1,18,'jaspe'); v.fbox(bx,by+14,z+18,10,1,1,'jaspeD')   # fachada de jaspe
    for i in (1,8):
        for k in range(18): v.p(bx+i,by+15,z+k,'jaspeD')
    for k in range(6): v.p(bx+4,by+14,z+k,'door'); v.p(bx+5,by+14,z+k,'door')
    v.p(bx+4,by+14,z+12,'cris'); v.p(bx+5,by+14,z+12,'cris'); cruz(v,bx+5,by+14,z+19,doble=True)
    cupula(v,bx+4.5,by+3.5,z+19,3.4,'teja','tejaD')
    ocupacion_monumentos(v,0)
    rellenar_casas(v,42,5)
    return v
def cehegin():
    """Iglesia de Santa María Magdalena en lo alto del casco antiguo, piedra dorada y torre con cupulín"""
    v=V(); al=lambda x,y: max(0,4-int(math.hypot(x-4,y-4)/2))
    suelo(v,6,al,calles=lambda x,y: x==10 or y==11)
    z=v.z0(3,2); x,y=2*F,2*F
    nave(v,x,y,z,12,18,12,'pied')
    tx,ty=x+12,y+12
    zz=cuerpo_torre(v,tx,ty,z,7,12,'pied'); zz=cuerpo_torre(v,tx,ty,zz,7,9,'pied'); zz=cuerpo_torre(v,tx,ty,zz,7,7,'pied',campanario=True)
    octogono(v,tx+1,ty+1,zz,5,3,'pied'); cupula(v,tx+3,ty+3,zz+3,2.4,'cup')
    ocupacion_monumentos(v)
    rellenar_casas(v,44,6,tipos=TIPOS+['casona','casona'])
    return v
def huescar():
    """Colegiata de la Encarnación: gran templo renacentista de piedra con torre de remate octogonal"""
    v=V(); suelo(v,7,calles=lambda x,y: y==3 or x==11)
    z=v.z0(4,4); x,y=4*F,4*F
    nave(v,x,y,z,15,20,14,'pied')
    cupula(v,x+7,y+5,z+21,4,'teja','tejaD')
    tx,ty=x+15,y+13
    zz=cuerpo_torre(v,tx,ty,z,7,14,'pied'); zz=cuerpo_torre(v,tx,ty,zz,7,9,'pied')
    zz=cuerpo_torre(v,tx,ty,zz,7,7,'pied',campanario=True)
    octogono(v,tx+1,ty+1,zz,5,4,'pied'); cupula(v,tx+3,ty+3,zz+4,2.4,'cup')
    ocupacion_monumentos(v)
    rellenar_casas(v,44,7,tipos=TIPOS+['cueva','cueva'])
    return v
def orce():
    """Alcazaba de las Siete Torres (tapial) + Palacio de los Segura con su torre y galería"""
    v=V(); al=lambda x,y: max(0,3-int(math.hypot(x-4,y-4)/2))
    suelo(v,8,al,calles=lambda x,y: x==11 or y==12)
    z=v.z0(4,4); x,y=1*F,1*F
    recinto(v,x,y,z-2,21,21,5,'tapial')
    for tx,ty in ((0,0),(9,0),(17,0),(0,9),(17,9),(0,17),(9,17)): torreon(v,x+tx,y+ty,z-2,4,9,'tapial')
    px,py=12*F,6*F; pz=v.z0(12,6)                                             # palacio
    v.fbox(px,py,pz,9,9,10,'pied'); cornisa(v,px,py,pz+9,9,9)
    for j in range(1,9,2): v.p(px+8,py+j,pz+8,'hueco'); v.p(px+j,py+8,pz+8,'hueco')   # galería
    for k in range(4): v.p(px+3,py+8,pz+k,'door')
    for k in range(4): piramide(v,px,py,pz+10,9,cruz_=False)
    zz=cuerpo_torre(v,px+5,py,pz+10,4,6,'pied'); piramide(v,px+5,py,zz,4,cruz_=False)
    ocupacion_monumentos(v,0)
    rellenar_casas(v,40,8,tipos=TIPOS+['cueva','cueva','azotea'])
    return v
def maria():
    """Iglesia de la Asunción al pie de la Sierra de María (pinares)"""
    v=V(); al=lambda x,y: max(0,6-x-y//3) if x<6 else 0
    suelo(v,9,al,calles=lambda x,y: x==9 or y==10)
    z=v.z0(6,3); x,y=6*F+1,2*F
    nave(v,x,y,z,10,16,10,'cal',portada='pied')
    tx,ty=x+10,y+10
    zz=cuerpo_torre(v,tx,ty,z,6,10,'pied'); zz=cuerpo_torre(v,tx,ty,zz,6,5,'pied',campanario=True)
    piramide(v,tx,ty,zz,6)
    arboles(v,[(0,0),(2,0),(4,0),(1,2),(3,2),(0,4),(2,4),(1,6),(0,8),(2,7),(0,11),(1,9),(3,5),(0,13),(4,3)])
    for cx in range(6):
        for cy in range(N):
            if al(cx,cy)>0: v.ocup.add((cx,cy))
    ocupacion_monumentos(v)
    rellenar_casas(v,40,9,tipos=TIPOS+['azotea','corral'])
    return v
def moratalla():
    """Casco antiguo en ladera coronado por la torre del homenaje del castillo, e iglesia de la Asunción"""
    v=V(); al=lambda x,y: max(0,7-int(math.hypot(x-3,y-3)/1.6))
    suelo(v,10,al,calles=lambda x,y: x+y==13)
    z=v.z0(3,3); torreon(v,1*F+2,1*F+2,z,12,16,'muro')
    recinto(v,0,0,z-3,F*6,F*6,4,'muro')
    z2=v.z0(9,4); x,y=9*F,3*F
    nave(v,x,y,z2,9,14,9,'pied')
    zz=cuerpo_torre(v,x+9,y+8,z2,6,9,'pied'); zz=cuerpo_torre(v,x+9,y+8,zz,6,5,'pied',campanario=True)
    piramide(v,x+9,y+8,zz,6)
    ocupacion_monumentos(v)
    rellenar_casas(v,46,10,dos_plantas=.5,tipos=TIPOS+['un_agua','un_agua','casona'])
    return v
def chirivel():
    """Iglesia de Nuestra Señora del Rosario, encalada, con almendros y olivos alrededor"""
    v=V(); suelo(v,11,calles=lambda x,y: y==9 or x==11)
    z=v.z0(4,2); x,y=4*F,2*F
    nave(v,x,y,z,10,14,9,'cal',portada='pied')
    zz=cuerpo_torre(v,x+10,y+8,z,6,10,'cal'); zz=cuerpo_torre(v,x+10,y+8,zz,6,5,'cal',campanario=True)
    piramide(v,x+10,y+8,zz,6)
    ocupacion_monumentos(v)
    arboles(v,[(14,1),(14,4),(1,14),(4,14),(14,14)],olivo)
    rellenar_casas(v,40,11,tipos=TIPOS+['azotea','corral'])
    return v

def _pequeno(fn):
    def w(*a,**k):
        global N
        n0=N; N=14
        try: return fn(*a,**k)
        finally: N=n0
    w.__name__=fn.__name__; w.__doc__=fn.__doc__; return w
def espadana(v,x,y,z,m='cal'):
    """espadaña: muro-campanario con dos huecos y campanas"""
    v.fbox(x,y,z,7,2,6,m); v.fbox(x+1,y,z+6,5,2,3,m); v.fbox(x+2,y,z+9,3,2,2,m)
    for i in (2,4):
        for k in (6,7): v.p(x+i,y+1,z+k,'hueco')
        v.p(x+i,y+1,z+6,'oro')
    v.fbox(x,y,z+5,7,2,1,'corn'); cruz(v,x+3,y+1,z+11)
@_pequeno
def pueblo_pequeno_iglesia():
    """Aldea genérica con iglesia de espadaña y unas 15 casas"""
    v=V(); suelo(v,21,calles=lambda x,y: x==7 or y==8)
    z=v.z0(3,2); x,y=3*F,2*F
    nave(v,x,y,z,8,12,8,'cal',portada='pied',contrafuertes=True,rosa=False)
    espadana(v,x+1,y+12,z+8)
    ocupacion_monumentos(v)
    arboles(v,[(12,0),(0,12),(13,13)],olivo)
    rellenar_casas(v,16,21,tipos=TIPOS+['azotea','corral'])
    return v
@_pequeno
def pueblo_pequeno_torre():
    """Aldea genérica en un cerrito coronado por una torre vigía (atalaya) y una ermita"""
    v=V(); al=lambda x,y: max(0,3-int(math.hypot(x-3,y-3)/1.6))
    suelo(v,22,al,calles=lambda x,y: x+y==12,roca=lambda x,y: math.hypot(x-3,y-3)<2.2)
    z=v.z0(3,3)
    v.fbox(2*F,2*F,z,7,7,4,'tapial'); torreon(v,2*F+1,2*F+1,z+4,5,12,'tapial')     # atalaya
    z2=v.z0(9,3); x,y=8*F,2*F
    nave(v,x,y,z2,7,10,7,'cal',portada='pied',contrafuertes=False,rosa=False)
    espadana(v,x,y+10,z2+7)
    ocupacion_monumentos(v)
    arboles(v,[(0,7),(1,10),(12,12)],pino)
    rellenar_casas(v,15,22,dos_plantas=.2,tipos=TIPOS+['azotea','un_agua','corral'])
    return v
@_pequeno
def cortijada():
    """Cortijada: grupo de casas de labor alrededor de una era, con torre-palomar y nave"""
    v=V(); suelo(v,23,calles=lambda x,y: (x==6 and y>3) or (y==6 and x>3))
    z=v.z0(2,2)
    for i in range(2*F,6*F):
        for j in range(2*F,6*F):
            if math.hypot(i-12,j-12)<6: v.p(i,j,z-1,'paja' if (i+j)%3 else 'camino')       # era
    for cx in range(1,7):
        for cy in range(1,7): v.ocup.add((cx,cy))
    v.fbox(11,11,z,3,3,3,'paja'); v.fbox(12,12,z+3,1,1,1,'paja')                        # almiar
    zz=cuerpo_torre(v,8*F,1*F,v.z0(8,1),6,10,'cal'); v.fbox(8*F,1*F,zz,6,6,1,'corn')
    for i in range(1,6,2): v.p(8*F+5,1*F+i,zz-3,'hueco'); v.p(8*F+i,1*F+5,zz-3,'hueco')
    piramide(v,8*F,1*F,zz+1,6,cruz_=False)
    ocupacion_monumentos(v,0)
    arboles(v,[(0,0),(1,11),(12,1),(13,12)],olivo)
    rellenar_casas(v,12,23,dos_plantas=.3,tipos=['corral','corral','dos_aguas','camara','un_agua'])
    return v

PUEBLOS={'guadix':guadix,'baza':baza,'velez_blanco':velez_blanco,'velez_rubio':velez_rubio,'caravaca':caravaca,'cehegin':cehegin,
         'huescar':huescar,'orce':orce,'maria':maria,'moratalla':moratalla,'chirivel':chirivel,
         'pueblo_pequeno_iglesia':pueblo_pequeno_iglesia,'pueblo_pequeno_torre':pueblo_pequeno_torre,'cortijada':cortijada}
ESC=2
if __name__=='__main__':
    import os,sys,shutil; from sheet import sheet
    sel=sys.argv[1:] or list(PUEBLOS)
    if not sys.argv[1:]: shutil.rmtree('AlVelAl_sprites/pueblos',ignore_errors=True)
    os.makedirs('AlVelAl_sprites/pueblos/x1',exist_ok=True); os.makedirs('AlVelAl_sprites/pueblos/x3',exist_ok=True)
    items=[]
    for n in sel:
        im=PUEBLOS[n]().render(S=ESC); items.append((n,im))
        im.save(f'AlVelAl_sprites/pueblos/x1/{n}.png'); im.resize((im.width*2,im.height*2),Image.NEAREST).save(f'AlVelAl_sprites/pueblos/x3/{n}.png')
        print(n,im.size)
    out='AlVelAl_sprites/laminas/pueblos.png' if not sys.argv[1:] else 'prueba.png'
    sheet(items,out,cell=max(max(i.size) for _,i in items),cols=min(4,len(items)),scale=1,title='Pueblos del Altiplano',bg=(158,208,232),txt=(30,50,80))
