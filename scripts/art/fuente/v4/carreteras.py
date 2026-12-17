"""Baldosas de carretera y camino, mismo estilo vóxel que baldosas.py.
Se construyen directamente a resolución fina (20×20 vóxeles = 10×10 de baldosas.py con S=2), así que miden
80 px de ancho y encajan con el resto de baldosas.

Conexiones por lado de la baldosa (vista isométrica):
  NE = borde y=0 (arriba-derecha)   SE = borde x=max (abajo-derecha)
  SO = borde y=max (abajo-izquierda) NO = borde x=0 (arriba-izquierda)
Máscara para autotiling: NE=1, SE=2, SO=4, NO=8.
"""
import os, math, random, json, itertools
from PIL import Image
import baldosas as B           # carga materiales de terreno
import vida                    # noqa: materiales de vehículos
from pueblos import V, M

M.update({
 'asfalto':('#8c8a94','#6c6a74','#545260'),'asfaltoD':('#7c7a84','#605e68','#4a4854'),
 'asfaltoV':('#a09ca4','#827e88','#66626c'),'asfaltoP':('#6c6a74','#56545e','#42404a'),   # viejo / parche
 'lineaB':('#f4f0e4','#d8d4c8','#b0aca0'),'lineaA':('#f8d048','#e0b030','#b88c20'),
 'bordillo':('#e4e0d8','#c8c4b8','#a09c90'),'mediana':('#9cd060','#7cb048','#5c8c3c'),
 'bionda':('#d8dce4','#b4b8c4','#8c909c'),'poste':('#c4c0b8','#a09c94','#7c7870'),
 'hitoR':('#e05040','#c03c30','#982c24'),'rodada':('#d8bc90','#bca074','#987c58'),
 'caminoT':('#f8ecd0','#e4d0ac','#c0a888'),'caminoTD':('#f0dcb8','#dcc49c','#b89c7c'),
 'rodadaT':('#c89c6c','#ac8054','#886040'),'sendaT':('#fcf2dc','#ecdcbc','#c8b494'),
 'piedraPuente':('#e0d0b0','#c4b090','#a08c70'),'piedraPuenteD':('#ccbc9c','#b09c7c','#8c785c'),
})
N=20; C=(N-1)/2                      # centro 9.5
EJE={'NE':(C,-0.5),'SE':(N-0.5,C),'SO':(C,N-0.5),'NO':(-0.5,C)}
BIT={'NE':1,'SE':2,'SO':4,'NO':8}
ORD=['NE','SE','SO','NO']

OPU={'NE':'SO','SO':'NE','SE':'NO','NO':'SE'}
def geo(x,y,lados):
    """distancia al eje más cercano, coordenada a lo largo y desplazamiento lateral con signo.
    Las curvas (dos lados contiguos) siguen un cuarto de circunferencia centrado en la esquina común."""
    if len(lados)==2 and OPU[lados[0]]!=lados[1]:
        cx=-0.5 if 'NO' in lados else N-0.5; cy=-0.5 if 'NE' in lados else N-0.5; R=N/2
        dist=math.hypot(x-cx,y-cy); ang=math.atan2(abs(y-cy),abs(x-cx))
        return (round(abs(dist-R),4),round(ang*R,4),round(dist-R,4))
    best=None
    for l in lados:
        ex,ey=EJE[l]; dx,dy=ex-C,ey-C; L=math.hypot(dx,dy); ux,uy=dx/L,dy/L
        t=max(0,min(L,(x-C)*ux+(y-C)*uy))
        px,py=C+ux*t,C+uy*t; d=math.hypot(x-px,y-py)
        lat=(x-C)*(-uy)+(y-C)*ux
        d=round(d,4); t=round(t,4); lat=round(lat,4)
        if best is None or d<best[0]: best=(d,t,lat)
    return best

def fondo(v,r,suelo):
    for x in range(N):
        for y in range(N):
            for z in range(-4,1): v.p(x,y,z,'tierraD' if (z+x//2)%3==0 else 'tierra')
            if suelo=='prado': m=r.choice(['hierba']*6+['hierba2']*3+(['flores'] if r.random()<.15 else []))
            else: m=r.choice(['estepa','estepa','estepaD','hierba2'] if r.random()>.1 else ['estepa'])
            v.p(x,y,1,m)
def matas(v,r,ocup,suelo,n=8):
    for _ in range(n):
        x,y=r.randrange(N),r.randrange(N)
        if (x,y) in ocup: continue
        if suelo=='prado': v.p(x,y,2,r.choice(['hierba','hierba2','flores']))
        else:
            m=r.choice(['tomillo','esparto2','santolina','romero','canto']); v.p(x,y,2,m)
            if m!='canto' and r.random()<.5 and (x+1,y) not in ocup and x+1<N: v.p(x+1,y,2,m)

# ---------- tipos ----------
def carretera_gen(lados,seed,tipo,suelo='prado'):
    r=random.Random(seed); v=V(); fondo(v,r,suelo); ocup=set()
    junta=len(lados)>=3
    P=dict(autovia=dict(w=9.6),carretera=dict(w=5.4),carretera_local=dict(w=4.0))[tipo]
    w=P['w']
    for x in range(N):
        for y in range(N):
            d,t,lat=geo(x,y,lados); dc=math.hypot(x-C,y-C); d+=1e-6
            if len(lados)==1 and t<=0.01 and dc>w-.3: continue
            if d>=w+1: continue
            ocup.add((x,y))
            if d>=w:                                  # berma de grava
                v.p(x,y,1,r.choice(['grava','grava','canto','estepaD'])); continue
            v.p(x,y,0,'grava')
            m='asfalto' if r.random()>.12 else 'asfaltoD'
            if tipo=='carretera_local':
                if r.random()<.05: m='asfaltoP'
                if d>w-1 and r.random()<.3: m='asfaltoV'
            elif tipo=='carretera':
                if w-1.9<=d<w-.9: m='lineaB'                          # línea de borde continua
                if not junta or dc>w+.5:
                    if -1<=lat<0 and (int(t)//3)%2==0 and t>.5: m='lineaB'   # eje discontinuo
            elif tipo=='autovia':
                a=abs(lat+.5)
                if a<1.6: m='mediana' if a<1.1 else 'bordillo'
                elif w-1.9<=d<w-.9: m='lineaB'
                elif 5<=a<6 and (int(t)//3)%2==0: m='lineaB'
            v.p(x,y,1,m)
            if tipo=='autovia' and abs(lat+.5)<.6: v.p(x,y,2,'bionda')
    # hito kilométrico ocasional en rectas
    if tipo!='autovia' and len(lados)==2 and r.random()<.18:
        l1,l2=lados
        if {l1,l2} in ({'NE','SO'},{'SE','NO'}):
            for _ in range(20):
                x,y=r.randrange(2,N-2),r.randrange(2,N-2)
                d,_,_=geo(x,y,lados)
                if w+1<=d<w+2:
                    v.p(x,y,2,'cal'); v.p(x,y,3,'cal'); v.p(x,y,4,'hitoR'); ocup.add((x,y)); break
    matas(v,r,ocup,suelo)
    return v

def camino_gen(lados,seed,tipo,suelo='estepa'):
    r=random.Random(seed); v=V(); fondo(v,r,suelo); ocup=set()
    w={'camino_tierra':4.2,'pista_grava':4.6,'senda':1.9}[tipo]
    # leve serpenteo para que no parezca regla
    fase=r.random()*6
    for x in range(N):
        for y in range(N):
            d,t,lat=geo(x,y,lados)
            ww=w+ (0.6*math.sin(t*.7+fase) if tipo=='senda' else 0.35*math.sin(t*.9+fase))
            if len(lados)==1 and t<=0.01 and math.hypot(x-C,y-C)>ww-.3: continue
            if d>=ww:
                if d<ww+.8 and r.random()<.5: v.p(x,y,1,'rodadaT' if tipo=='senda' else 'caminoD')
                continue
            ocup.add((x,y))
            if tipo=='camino_tierra':
                a=abs(lat+.5)
                m='caminoT' if r.random()>.2 else 'caminoTD'
                if 1.5<=a<2.6 and len(lados)<=2: m='rodadaT'                     # rodadas
                if a<.9 and len(lados)<=2 and r.random()<.55: m=r.choice(['hierba','hierba2','esparto2'])  # lomo con hierba
            elif tipo=='pista_grava':
                m=r.choice(['grava','grava','grava','canto','caliza'])
                if d>=ww-1: m=r.choice(['canto','grava','calizaD'])
            else:
                m='sendaT' if r.random()>.2 else 'caminoT'
            v.p(x,y,1,m)
    matas(v,r,ocup,suelo,n=10)
    return v

# ---------- piezas especiales ----------
def glorieta(seed,suelo='prado'):
    r=random.Random(seed); v=V(); fondo(v,r,suelo); ocup=set()
    for x in range(N):
        for y in range(N):
            d,t,lat=geo(x,y,ORD); dc=math.hypot(x-C,y-C)
            road=(d<5.2) or (dc<8.6)
            if not road and not (d<6.2 or dc<9.6): continue
            ocup.add((x,y))
            if not road: v.p(x,y,1,'grava'); continue
            if dc<3.4: v.p(x,y,1,'mediana'); continue
            if dc<4.4: v.p(x,y,1,'bordillo'); v.p(x,y,2,'bordillo'); continue
            m='asfalto' if r.random()>.12 else 'asfaltoD'
            if 7.4<=dc<8.4 and d>4.5: m='lineaB'
            v.p(x,y,1,m)
    # isleta con olivo
    for (x,y) in [(9,9),(10,9),(9,10),(10,10)]:
        v.p(x,y,2,'troncoV');
    for z in (3,4):
        for (x,y) in [(9,9),(10,9),(9,10),(10,10)]: v.p(x,y,z,'troncoV')
    for x in range(7,13):
        for y in range(7,13):
            if math.hypot(x-9.5,y-9.5)<3: v.p(x,y,5,'olivoV');
            if math.hypot(x-9.5,y-9.5)<2: v.p(x,y,6,'olivoV')
    matas(v,r,ocup|{(x,y) for x in range(5,15) for y in range(5,15)},suelo)
    return v

def puente(orient,seed,tipo='carretera'):
    """carretera o camino cruzando una rambla seca con un puente de piedra de un ojo.
    Fuera del cauce la baldosa es idéntica a la recta normal, así que encaja con ella."""
    r=random.Random(seed)
    eje=['NE','SO'] if orient=='NE-SO' else ['SE','NO']
    if tipo=='carretera': v=carretera_gen(eje,seed,'carretera'); w=5.4
    else: v=camino_gen(eje,seed,'camino_tierra','estepa'); w=4.6
    vv=v.v
    for x in range(N):
        for y in range(N):
            d,t,lat=geo(x,y,eje); d+=1e-6
            perp = y if orient=='NE-SO' else x            # posición a lo largo de la carretera
            if not (5<=perp<=14): continue
            orilla = perp in (5,14)
            for z in range(-4,6): vv.pop((x,y,z),None)
            if d>=w+.6:                                   # cauce o talud
                if orilla:
                    for z in range(-4,1): v.p(x,y,z,'tierra')
                    v.p(x,y,1,r.choice(['roca','rocaD','canto','esparto2']))
                else:
                    for z in range(-4,-2): v.p(x,y,z,'tierra')
                    v.p(x,y,-2,r.choice(['grava','arena','canto','grava','arena']))
                    if perp in (6,13) and r.random()<.35: v.p(x,y,-1,r.choice(['juncal','retama','tomillo']))
                continue
            # tablero
            c=abs(perp-9.5); arco=-1+int(max(0,3.6-c)*1.0)    # el ojo del puente sube hacia el centro
            for z in range(-4,1):
                if not orilla and z<arco: continue
                v.p(x,y,z,'piedraPuente' if (z+perp+x)%3 else 'piedraPuenteD')
            if d>=w-1:                                    # pretil
                v.p(x,y,1,'piedraPuente'); v.p(x,y,2,'piedraPuenteD')
            else:
                if tipo=='carretera':
                    m='asfalto' if r.random()>.12 else 'asfaltoD'
                    if -1<=lat<0 and (int(t)//3)%2==0: m='lineaB'
                else: m='caminoT' if r.random()>.2 else 'caminoTD'
                v.p(x,y,1,m)
    return v

def vado(orient,seed):
    """camino de tierra que cruza una rambla a nivel (badén de hormigón)"""
    r=random.Random(seed); v=V()
    eje=['NE','SO'] if orient=='NE-SO' else ['SE','NO']
    for x in range(N):
        for y in range(N):
            d,t,lat=geo(x,y,eje); perp = x if orient=='SE-NO' else y
            cauce=6<=perp<=13
            for z in range(-4,0): v.p(x,y,z,'tierra')
            if cauce:
                m='bordillo' if d<4.2 else r.choice(['grava','arena','canto','grava'])
                v.p(x,y,0,m)
                if d>=4.2 and r.random()<.12 and perp in (6,13): v.p(x,y,1,'juncal')
            else:
                v.p(x,y,0,'tierra')
                m=('camino' if r.random()>.2 else 'caminoD') if d<4.2 else r.choice(['estepa','estepa','estepaD','hierba2'])
                v.p(x,y,1,m)
    return v

def transicion(lado_asfalto,seed,suelo='prado'):
    """recta donde la carretera local se convierte en camino de tierra"""
    r=random.Random(seed); v=V(); fondo(v,r,suelo)
    op={'NE':'SO','SO':'NE','SE':'NO','NO':'SE'}[lado_asfalto]; lados=[lado_asfalto,op]; ocup=set()
    ex,ey=EJE[lado_asfalto]
    for x in range(N):
        for y in range(N):
            d,t,lat=geo(x,y,lados)
            prog=math.hypot(x-ex,y-ey)/N                 # 0 en el lado asfaltado, 1 en el otro
            w=4.6-0.5*prog
            if d>=w: continue
            ocup.add((x,y))
            limite=0.45+0.12*math.sin(lat*1.7+seed)+r.uniform(-.08,.08)
            if prog<limite: m='asfalto' if r.random()>.15 else ('asfaltoV' if d>w-1.2 else 'asfaltoP')
            else: m='camino' if r.random()>.2 else 'caminoD'
            v.p(x,y,1,m)
    matas(v,r,ocup,suelo)
    return v

# ---------- catálogo ----------
def combos(todas=True):
    out=[]
    for k in range(1,5):
        for c in itertools.combinations(ORD,k):
            if not todas and (len(c)>2 or (len(c)==1)): continue
            out.append(list(c))
    return out
def nombre_lados(l): return '-'.join(l)
def mask(l): return sum(BIT[x] for x in l)

CATALOGO={}   # grupo -> {nombre: fn}
def reg(g,n,fn,meta): CATALOGO.setdefault(g,{})[n]=(fn,meta)
for tipo,todas in [('autovia',False),('carretera',True),('carretera_local',True)]:
    for l in combos(todas):
        reg(tipo,f'{tipo}_{nombre_lados(l)}',(lambda l=l,tipo=tipo:carretera_gen(l,mask(l)*7+len(tipo),tipo)),
            dict(tipo=tipo,lados=l,mask=mask(l)))
for tipo,suelos in [('camino_tierra',('estepa','prado')),('pista_grava',('estepa',)),('senda',('estepa','prado'))]:
    for s in suelos:
        g=tipo if len(suelos)==1 else f'{tipo}_{s}'
        for l in combos(True):
            reg(g,f'{g}_{nombre_lados(l)}',(lambda l=l,tipo=tipo,s=s:camino_gen(l,mask(l)*11+len(tipo)+len(s),tipo,s)),
                dict(tipo=tipo,suelo=s,lados=l,mask=mask(l)))
ESP='especiales'
reg(ESP,'glorieta',lambda:glorieta(5),dict(tipo='carretera',lados=ORD,mask=15))
for o in ('NE-SO','SE-NO'):
    reg(ESP,f'puente_carretera_{o}',lambda o=o:puente(o,3,'carretera'),dict(tipo='carretera',lados=o.split('-'),mask=mask(o.split('-')),cruza='rambla'))
    reg(ESP,f'puente_camino_{o}',lambda o=o:puente(o,4,'camino'),dict(tipo='camino_tierra',lados=o.split('-'),mask=mask(o.split('-')),cruza='rambla'))
    reg(ESP,f'vado_camino_{o}',lambda o=o:vado(o,6),dict(tipo='camino_tierra',lados=o.split('-'),mask=mask(o.split('-')),cruza='rambla'))
for l in ORD:
    op={'NE':'SO','SO':'NE','SE':'NO','NO':'SE'}[l]
    reg(ESP,f'asfalto_a_tierra_desde_{l}',lambda l=l:transicion(l,9),dict(tipo='transicion',asfalto=l,tierra=op,lados=[l,op],mask=mask([l,op])))

if __name__=='__main__':
    from sheet import sheet
    base='AlVelAl_sprites/baldosas/caminos'
    meta={}; lam=[]
    for g,d in CATALOGO.items():
        os.makedirs(f'{base}/{g}/x1',exist_ok=True); os.makedirs(f'{base}/{g}/x2',exist_ok=True)
        items=[]
        for n,(fn,mt) in d.items():
            im=fn().render(S=1); items.append((n,im))
            im.save(f'{base}/{g}/x1/{n}.png'); im.resize((im.width*2,im.height*2),Image.NEAREST).save(f'{base}/{g}/x2/{n}.png')
            meta[n]=dict(grupo=g,archivo=f'baldosas/caminos/{g}/x1/{n}.png',w=im.width,h=im.height,**mt)
        lam.append((g,items)); print(g,len(items),items[0][1].size)
    json.dump(dict(nota='Conexiones: NE=y0, SE=xmax, SO=ymax, NO=x0. mask NE=1 SE=2 SO=4 NO=8. Paso de rejilla 40x20 px (x1).',
                   baldosas=meta),open(f'{base}/caminos.json','w'),indent=1,ensure_ascii=False)
    for g,items in lam:
        sheet(items,f'AlVelAl_sprites/laminas/caminos_{g}.png',cell=max(max(i.size) for _,i in items),cols=8,scale=2,
              title=g.replace('_',' ').capitalize(),bg=(158,208,232),txt=(30,50,80))
