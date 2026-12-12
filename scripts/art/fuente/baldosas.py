"""Baldosas de terreno, cultivos (cereal y aromáticas) y variantes de árboles, con el estilo de vóxeles de pueblos.py.
Todas las baldosas miden T×T vóxeles finos (T=10) y renderizadas con S=2 ocupan 80 px de ancho: encajan entre sí."""
import os, math, random, json
from PIL import Image
import pueblos as P
from pueblos import V, M, D
from elementos import copa, tronco

M.update({
 'estepa':('#ecd0a0','#d8b484','#b08c60'),'estepaD':('#e0c090','#c8a474','#a08054'),
 'esparto':('#d8d48c','#b8b46c','#8c8c50'),'esparto2':('#c4c47c','#a4a460','#7c7c48'),'espartoS':('#f0e4a4','#d8cc88','#b0a464'),
 'tomillo':('#a0b878','#80985c','#607844'),'tomilloF':('#f8c8e8','#e8a0d0','#c078a8'),
 'romero':('#5c8c6c','#447054','#30543c'),'romeroF':('#b8d0f8','#90b0e8','#6c8cc8'),
 'lavanda':('#7ca088','#5c806c','#445c50'),'lavandaF':('#b88cf0','#9468d8','#7048b0'),'lavandinF':('#9c6ce0','#7c4cc4','#5c34a0'),
 'salvia':('#b4c8b8','#94aca0','#708880'),'salviaF':('#a0a8f0','#7c84d8','#5c64b0'),
 'santolina':('#c0c8b0','#a0a894','#7c8474'),'santolinaF':('#fff070','#f0d040','#c8a828'),
 'ajedreaF':('#fcf8ff','#e8e0f4','#c4bcd4'),'hisopoF':('#6c8cf0','#5068d0','#3c4ca8'),'oreganoF':('#f8d8e8','#e8b8d0','#c494b0'),
 'trigoV':('#9cdc6c','#7cc054','#5c9c40'),'trigoV2':('#b4e880','#94d064','#70ac4c'),
 'trigo':('#f8d870','#e8bc50','#c09838'),'trigo2':('#ffe898','#f4cc68','#cca444'),
 'cebadaV':('#a8d888','#88bc6c','#689854'),'cebada':('#f0dc98','#dcc078','#b49c58'),
 'avena':('#e8e0a8','#d4c888','#aca064'),'centeno':('#d4c490','#bca874','#948458'),
 'rastrojo':('#f0dca0','#dcc080','#b89c60'),'paca':('#ffe898','#f0cc68','#c8a444'),
 'surco':('#c8885c','#a86c44','#7c4c30'),'surcoD':('#b47450','#94583c','#6c402c'),
 'tierraR':('#e09870','#c47454','#985440'),'tierraRD':('#d08460','#b06448','#844838'),
 'caliza':('#eceae0','#d4d0c4','#aca89c'),'calizaD':('#dcd8cc','#c0bcb0','#9894a8'),
 'grava':('#d8d0c4','#bcb2a4','#948a7c'),'canto':('#c4bcb4','#a49c94','#7c746c'),
 'aguja':('#c8a070','#ac8458','#846040'),'arena':('#f8e4b8','#e8cc98','#c0a474'),
 'juncal':('#78b868','#5c9c54','#447c40'),'nieveD':('#eef4ff','#dce4f4','#b8c4dc'),
 'chopo':('#9cd068','#7cb454','#5c9040'),'chopo2':('#c0e488','#9cc86c','#78a454'),'chopoO':('#f8d860','#e8b844','#c09030'),
 'nogal':('#5ca858','#448c48','#306c38'),'nogal2':('#7cc070','#5ca458','#448444'),
 'retama':('#a8c070','#88a058','#688044'),'retamaF':('#fff058','#f8d838','#d0b020'),
 'coscoja':('#4c7c4c','#3c643c','#2c4c30'),'enebro':('#5c8478','#486c60','#34544c'),'enebroB':('#6c74b0','#585c94','#444878'),
 'troncoV':('#c8a080','#a88064','#80604c'),'olivoV':('#90a898','#748c80','#58706a'),
})
T=10
def losa(v,top,seed=1,sub='tierra'):
    """base de baldosa: 2 capas de tierra y la capa superior según top(x,y,r)"""
    r=random.Random(seed)
    for x in range(T):
        for y in range(T):
            for z in (-2,-1): v.p(x,y,z,sub if (x+z)%4 else D(sub))
            v.p(x,y,0,top(x,y,r))
    return r
mezcla=lambda *ms: (lambda x,y,r: r.choice(ms))

# ================= TERRENOS =================
def prado(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:'hierba2' if r.random()<.35 else 'hierba',seed)
        for _ in range(6): x,y=r.randrange(T),r.randrange(T); v.p(x,y,1,r.choice(['hierba','hierba2']))
        return v
    return f
def prado_florido(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:'hierba2' if r.random()<.35 else 'hierba',seed)
        for _ in range(14):
            x,y=r.randrange(T),r.randrange(T); v.p(x,y,1,r.choice(['flores','flor','santolinaF','ajedreaF','salviaF','hierba2']))
        return v
    return f
def estepa(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['estepa','estepa','estepaD','hierba2']) ,seed)
        for _ in range(5):
            x,y=r.randrange(1,T-1),r.randrange(1,T-1); m=r.choice(['tomillo','esparto2','santolina','romero'])
            v.p(x,y,1,m); 
            if r.random()<.5: v.p(x+1,y,1,m)
        for _ in range(3): v.p(r.randrange(T),r.randrange(T),1,'canto')
        return v
    return f
def espartal(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['estepa','estepaD','estepa']),seed)
        for cx,cy in [(x,y) for x in range(1,T,3) for y in range(1,T,3)]:
            cx+=r.randint(-1,0); cy+=r.randint(-1,0)
            if r.random()<.15: continue
            for i in range(2):
                for j in range(2): v.p(cx+i,cy+j,1,r.choice(['esparto','esparto2']))
            v.p(cx,cy,2,'esparto'); v.p(cx+1,cy+1,2,'espartoS')
            if r.random()<.5: v.p(cx+1,cy,3,'espartoS')
        return v
    return f
def matorral(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['estepa','hierba2','estepaD']),seed)
        for _ in range(4):
            cx,cy=r.randrange(1,T-2),r.randrange(1,T-2); m=r.choice(['coscoja','romero','enebro','retama'])
            copa(v,cx+.5,cy+.5,1.5,1.6,1.6,1.2,(m,m),r.randrange(99),huecos=.2)
        return v
    return f
def suelo_pinar(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['aguja','aguja','estepaD','hierba2']),seed)
        for _ in range(4): v.p(r.randrange(T),r.randrange(T),1,r.choice(['canto','tronco','pino2']))
        return v
    return f
def roca(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['roca','rocaD','roca','hierba2']),seed,'roca')
        for _ in range(4):
            cx,cy=r.randrange(1,T-2),r.randrange(1,T-2); h=r.randint(1,3)
            for i in range(2+r.randint(0,1)):
                for j in range(2):
                    for k in range(1,h+1-(i+j)//2): v.p(cx+i,cy+j,k,'roca' if k%2 else 'rocaD')
        return v
    return f
def roca_caliza(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:'caliza' if (x//3+y//2+r.random()*.6)%2<1 else 'calizaD',seed,'caliza')
        for _ in range(3):
            cx,cy=r.randrange(0,T-3),r.randrange(0,T-3)
            for i in range(3):
                for j in range(2): v.p(cx+i,cy+j,1,'caliza')
        for _ in range(4): v.p(r.randrange(T),r.randrange(T),1,'hierba2')
        return v
    return f
def pedregal(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['estepa','grava','estepaD']),seed)
        for _ in range(16): v.p(r.randrange(T),r.randrange(T),1,r.choice(['canto','grava','roca']))
        return v
    return f
def tierra(seed):
    def f():
        v=V(); losa(v,lambda x,y,r:r.choice(['tierra','tierra','tierraD','surco']),seed); return v
    return f
def tierra_roja(seed):
    def f():
        v=V(); losa(v,lambda x,y,r:r.choice(['tierraR','tierraR','tierraRD']),seed,'tierraR'); return v
    return f
def barbecho_arado(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:'surco' if y%2==0 else 'surcoD',seed,'surco')
        for x in range(T):
            for y in range(0,T,2): v.p(x,y,1,'surco' if r.random()<.85 else 'tierra')
        return v
    return f
def camino(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:('camino' if r.random()<.8 else 'caminoD') if 3<=y<=6 else ('hierba2' if r.random()<.3 else 'hierba'),seed)
        for x in range(T):
            if r.random()<.25: v.p(x,r.choice([3,6]),1,'hierba')
        return v
    return f
def cruce(seed):
    def f():
        v=V(); losa(v,lambda x,y,r:('camino' if r.random()<.8 else 'caminoD') if (3<=y<=6 or 3<=x<=6) else ('hierba2' if r.random()<.3 else 'hierba'),seed); return v
    return f
def rambla(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['grava','arena','grava','canto']) if 2<=y<=7 else r.choice(['estepa','estepaD']),seed)
        for x in range(T):
            if r.random()<.4: v.p(x,r.choice([1,8]),1,r.choice(['juncal','retama','esparto']))
        for _ in range(5): v.p(r.randrange(T),r.randrange(2,8),1,'canto')
        return v
    return f
def agua(seed):
    def f():
        v=V(); r=random.Random(seed)
        for x in range(T):
            for y in range(T):
                v.p(x,y,-2,'tierra'); v.p(x,y,-1,'agua'); v.p(x,y,0,'agua')
        for _ in range(6): x,y=r.randrange(T-2),r.randrange(T); v.p(x,y,0,'cup'); v.p(x+1,y,0,'cup')
        return v
    return f
def rio(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:'agua' if 3<=y<=6 else ('arena' if y in(2,7) else 'hierba'),seed)
        for x in range(T):
            for y in (3,4,5,6): v.p(x,y,-1,'agua')
            if r.random()<.5: v.p(x,r.choice([1,8]),1,'juncal'); 
            if r.random()<.3: v.p(x,r.choice([1,8]),2,'juncal')
        return v
    return f
def charca(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:'agua' if math.hypot(x-4.5,y-4.5)<3.2 else ('arena' if math.hypot(x-4.5,y-4.5)<4 else 'hierba'),seed)
        for a in range(0,360,25):
            x=int(4.5+4.3*math.cos(math.radians(a))); y=int(4.5+4.3*math.sin(math.radians(a)))
            if 0<=x<T and 0<=y<T and r.random()<.6:
                for k in (1,2): v.p(x,y,k,'juncal')
        return v
    return f
def nieve(seed):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['nieve','nieve','nieveD']) ,seed,'roca')
        for _ in range(3): v.p(r.randrange(T),r.randrange(T),1,r.choice(['nieve','roca']))
        return v
    return f
TERRENOS={}
for n,fn in [('prado',prado),('prado_florido',prado_florido),('estepa',estepa),('espartal',espartal),('matorral',matorral),
             ('suelo_de_pinar',suelo_pinar),('roca',roca),('roca_caliza',roca_caliza),('pedregal',pedregal),('tierra',tierra),
             ('tierra_roja',tierra_roja),('barbecho_arado',barbecho_arado),('camino',camino),('cruce_de_caminos',cruce),
             ('rambla',rambla),('agua',agua),('rio',rio),('charca',charca),('nieve',nieve)]:
    for k in (1,2): TERRENOS[f'{n}_{k}']=fn(k*17+len(n))
P_M=M  # (los materiales nieve/agua se cargan con pueblos_comarcas)
import pueblos_comarcas  # noqa: añade nieve, agua, arroz, marmol, toba

# ================= CEREAL =================
def cereal(tallo,espiga,alto=2,espiga2=None,densidad=.92,filas=True):
    def mk(seed):
        def f():
            v=V(); r=losa(v,lambda x,y,r:'surco' if (filas and y%2) else r.choice(['surco','tierra']),seed,'surco')
            for x in range(T):
                for y in range(T):
                    if filas and y%2: continue
                    if r.random()>densidad: continue
                    h=alto+r.choice([0,0,1,-1])
                    for k in range(1,h): v.p(x,y,k,tallo)
                    v.p(x,y,max(1,h),r.choice([espiga,espiga2 or espiga]))
            return v
        return f
    return mk
def rastrojo(seed,pacas=False):
    def f():
        v=V(); r=losa(v,lambda x,y,r:r.choice(['rastrojo','rastrojo','surco']) ,seed)
        for x in range(T):
            for y in range(0,T,2):
                if r.random()<.6: v.p(x,y,1,'rastrojo')
        if pacas:
            for (cx,cy) in ((1,1),(5,2),(2,6),(6,6)):
                v.fbox(cx,cy,1,3,2,2,'paca'); v.fbox(cx,cy,3,3,2,0,'paca')
        return v
    return f
def siega(seed):
    def f():
        v=cereal('trigo','trigo2',3,'trigo')(seed)()
        for (x,y,z) in list(v.v):
            if x>=5 and z>=1: del v.v[(x,y,z)]
        for x in range(5,T):
            for y in range(T): v.p(x,y,0,'rastrojo')
        for y in range(1,T,3): v.fbox(7,y,1,2,1,1,'paca')
        return v
    return f
CEREAL={}
for n,mk in [('trigo_verde',cereal('trigoV','trigoV2',2)),('trigo_espigado',cereal('trigoV','trigo',3,'trigoV2')),
             ('trigo_maduro',cereal('trigo','trigo2',3)),('cebada_verde',cereal('cebadaV','trigoV2',2)),
             ('cebada_madura',cereal('cebada','trigo2',3,'cebada')),('avena',cereal('avena','espartoS',3,'avena',.8)),
             ('centeno',cereal('centeno','centeno',4,'avena',.85)),('cereal_nacido',cereal('trigoV2','trigoV2',1,None,.6))]:
    for k in (1,2): CEREAL[f'{n}_{k}']=mk(k*13+len(n))
for k in (1,2):
    CEREAL[f'rastrojo_{k}']=rastrojo(k*5); CEREAL[f'rastrojo_con_pacas_{k}']=rastrojo(k*7,True); CEREAL[f'siega_{k}']=siega(k*9)

# ================= AROMÁTICAS =================
def aromatica(hoja,flor,flor2=None,alto=2,ancho=1.5,sep=3,flor_alta=True):
    def mk(seed):
        def f():
            v=V(); r=losa(v,lambda x,y,r:'tierra' if y%sep else 'surco',seed)
            for y in range(1,T,sep):
                for x in range(1,T,2 if ancho<1.6 else 3):
                    if r.random()<.08: continue
                    copa(v,x+.3,y+.3,1.2,ancho,ancho*.9,alto*.7,(hoja,hoja),r.randrange(999),huecos=.15)
                    if flor:
                        for _ in range(4):
                            fx,fy=x+r.randint(-1,1),y+r.randint(-1,1)
                            fz=int(alto+.5)+(1 if flor_alta else 0)
                            v.p(fx,fy,fz,r.choice([flor,flor2 or flor]))
                            if flor_alta and r.random()<.5: v.p(fx,fy,fz-1,hoja)
            return v
        return f
    return mk
AROMATICAS={}
for n,mk in [('lavanda',aromatica('lavanda','lavandaF','lavandaF',2,1.5)),('lavandin',aromatica('lavanda','lavandinF','lavandaF',3,1.8)),
             ('romero',aromatica('romero','romeroF','romero',3,1.7,flor_alta=False)),('tomillo',aromatica('tomillo','tomilloF','tomillo',1,1.3,2,False)),
             ('salvia',aromatica('salvia','salviaF','salvia',2,1.6)),('santolina',aromatica('santolina','santolinaF','santolinaF',2,1.4)),
             ('ajedrea',aromatica('tomillo','ajedreaF','tomillo',1,1.3,2,False)),('hisopo',aromatica('romero','hisopoF','hisopoF',2,1.3)),
             ('oregano',aromatica('cebadaV','oreganoF','oreganoF',2,1.4,flor_alta=False)),('aromaticas_sin_flor',aromatica('lavanda',None,None,2,1.5))]:
    for k in (1,2): AROMATICAS[f'{n}_{k}']=mk(k*11+len(n))

# ================= ÁRBOLES (variantes) =================
def base_arbol(v,seed,suelo='hierba'):
    r=random.Random(seed)
    tops={'hierba':['hierba','hierba2'],'tierra':['tierra','tierraD','surco'],'estepa':['estepa','estepaD','hierba2']}[suelo]
    for x in range(T):
        for y in range(T):
            for z in (-2,-1): v.p(x,y,z,'tierra' if (x+z)%4 else 'tierraD')
            v.p(x,y,0,r.choice(tops))
def arbol_var(especie,seed,estado=None,suelo='hierba'):
    def f():
        v=V(); r=random.Random(seed); base_arbol(v,seed,suelo)
        c=4.5+r.uniform(-.5,.5)
        if especie=='almendro':
            h=r.randint(4,6); lado=r.choice([-1,1])
            tronco(v,5,5,1,h,1,((lado,0,h-2,2),(-lado,1,h-1,2),(0,-1,h-1,2)))
            mats={'flor':('almF','almF2'),'flor_rosa':('flores','almF'),'verde':('almV2','almV'),'fruto':('almV2','almV'),'invierno':None}[estado]
            if mats is None:
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1)):
                    for t in range(1,4): v.p(5+dx*t,5+dy*t,h+t,'tronco')
                return v
            mot={'flor':(['almF2','flores'],.15),'flor_rosa':(['almF2'],.2),'verde':(None,0),'fruto':(['almendra'],.08)}[estado]
            for _ in range(5+r.randint(0,2)):
                a=r.uniform(0,6.28); d=r.uniform(0,1.8)
                copa(v,c+math.cos(a)*d,c+math.sin(a)*d,h+3+r.uniform(-.5,1),r.uniform(2,3),r.uniform(2,3),r.uniform(1.6,2.2),mats,r.randrange(999),motas=mot[0],motas_p=mot[1])
        elif especie in('olivo','olivo_centenario','olivo_joven'):
            g=2 if especie!='olivo_joven' else 1; h=3 if especie!='olivo_centenario' else 4
            for k in range(h): v.fbox(4,4,1+k,g,g,1,'troncoV' if especie=='olivo_centenario' else 'tronco')
            if especie=='olivo_centenario':
                for p in ((3,4,1),(6,5,1),(4,6,2),(6,3,2),(3,6,1)): v.p(*p,'troncoV')
            n=3 if especie=='olivo_joven' else 7; R=2.2 if especie=='olivo_joven' else 3.4
            for _ in range(n):
                a=r.uniform(0,6.28); d=r.uniform(.5,2.4 if especie!='olivo_joven' else 1)
                copa(v,c+math.cos(a)*d,c+math.sin(a)*d,h+2.5+r.uniform(-.5,.8),r.uniform(R*.8,R),r.uniform(R*.8,R),1.6,('olivo2','olivo' if r.random()<.5 else 'olivoV'),r.randrange(999),motas=['aceituna'],motas_p=.015)
        elif especie=='encina':
            h=r.randint(2,4); tronco(v,4,4,1,h,2)
            for _ in range(6):
                a=r.uniform(0,6.28); d=r.uniform(0,2.2)
                copa(v,c+math.cos(a)*d,c+math.sin(a)*d,h+3.5+r.uniform(-1,1.5),r.uniform(2.6,3.6),r.uniform(2.6,3.6),r.uniform(2,2.6),('encina2','encina'),r.randrange(999),huecos=.08)
        elif especie=='pino_carrasco':
            h=r.randint(6,9); lean=r.choice([-1,0,1])
            for k in range(h): v.p(5+(lean*k)//5,5,1+k,'tronco')
            tx=5+(lean*h)//5
            for _ in range(4+r.randint(0,2)):
                a=r.uniform(0,6.28); d=r.uniform(.5,2.6)
                copa(v,tx+math.cos(a)*d,5+math.sin(a)*d,h+r.uniform(0,3),r.uniform(1.8,2.8),r.uniform(1.8,2.8),r.uniform(1.1,1.5),('pino2','pino'),r.randrange(999),huecos=.2)
        elif especie=='pino_pinonero':
            h=r.randint(8,10); tronco(v,5,5,1,h,1,((1,0,h-3,3),(-1,0,h-2,2),(0,1,h-2,2)))
            copa(v,c,c,h+2,r.uniform(4,4.6),r.uniform(4,4.6),1.7,('pino2','pino'),seed,huecos=.1)
        elif especie=='pino_negral':
            h0=r.randint(2,3); tronco(v,5,5,1,h0+2,1); levels=r.randint(6,8)
            for k in range(levels):
                rr=3.6*(1-k/levels)+.4
                for i in range(-4,5):
                    for j in range(-4,5):
                        if math.hypot(i,j)<=rr+r.uniform(-.3,.3): v.p(5+i,5+j,h0+2+k*2,'pino' if (i+j+k)%3 else 'pino2'); v.p(5+i,5+j,h0+3+k*2,'pino2' if math.hypot(i,j)<rr-1 else 'pino')
        elif especie=='sabina':
            tronco(v,5,5,1,2,1); hh=r.randint(8,11)
            for k in range(hh):
                rr=max(.7,(2.8+r.uniform(-.3,.4))*(1-abs(k-hh*.35)/(hh*.8)))
                copa(v,5+r.uniform(-.4,.4),5+r.uniform(-.4,.4),3+k,rr,rr,.8,('enebro','pino'),k+seed,huecos=.2)
        elif especie=='enebro':
            for _ in range(4):
                a=r.uniform(0,6.28); d=r.uniform(0,1.5)
                copa(v,c+math.cos(a)*d,c+math.sin(a)*d,2.5+r.uniform(0,1),2.2,2.2,1.8,('enebro','pino'),r.randrange(999),motas=['enebroB'],motas_p=.05)
        elif especie=='chopo':
            h=r.randint(4,5); tronco(v,5,5,1,h,1)
            mats=('chopoO','chopo2') if estado=='otono' else ('chopo2','chopo')
            for k in range(7):
                rr=1.4+math.sin(k/6*math.pi)*1.4
                copa(v,5,5,h+k*1.6,rr,rr,1.3,mats,k+seed,huecos=.12)
        elif especie=='nogal':
            h=r.randint(3,4); tronco(v,4,4,1,h,2)
            for _ in range(5):
                a=r.uniform(0,6.28); d=r.uniform(0,2)
                copa(v,c+math.cos(a)*d,c+math.sin(a)*d,h+3+r.uniform(0,1.5),3,3,2.2,('nogal2','nogal'),r.randrange(999))
        elif especie=='retama':
            for _ in range(3):
                a=r.uniform(0,6.28); d=r.uniform(0,1.4)
                copa(v,c+math.cos(a)*d,c+math.sin(a)*d,2,2,2,1.8,('retama','retama'),r.randrange(999),huecos=.3,motas=['retamaF'] if estado=='flor' else None,motas_p=.35)
        elif especie=='coscoja':
            for _ in range(4):
                a=r.uniform(0,6.28); d=r.uniform(0,1.8)
                copa(v,c+math.cos(a)*d,c+math.sin(a)*d,1.8,2.2,2.2,1.4,('coscoja','encina'),r.randrange(999),huecos=.15)
        return v
    return f
ARBOLES={}
def add(n,esp,seeds,estado=None,suelo='hierba'):
    for i,s in enumerate(seeds): ARBOLES[f'{n}_{i+1}']=arbol_var(esp,s,estado,suelo)
add('almendro_en_flor','almendro',(1,2,3),'flor','tierra'); add('almendro_flor_rosa','almendro',(4,5),'flor_rosa','tierra')
add('almendro_verde','almendro',(6,7,8),'verde','tierra'); add('almendro_con_fruto','almendro',(9,10),'fruto','tierra')
add('almendro_en_invierno','almendro',(11,12),'invierno','tierra')
add('olivo','olivo',(13,14,15),suelo='tierra'); add('olivo_joven','olivo_joven',(16,17),suelo='tierra'); add('olivo_centenario','olivo_centenario',(18,19),suelo='tierra')
add('encina','encina',(20,21,22,23),suelo='estepa'); add('pino_carrasco','pino_carrasco',(24,25,26,27),suelo='estepa')
add('pino_pinonero','pino_pinonero',(28,29)); add('pino_negral','pino_negral',(30,31,32)); add('sabina','sabina',(33,34,35),suelo='estepa')
add('enebro','enebro',(36,37),suelo='estepa'); add('coscoja','coscoja',(38,39),suelo='estepa'); add('retama_en_flor','retama',(40,41),'flor','estepa')
add('chopo','chopo',(42,43)); add('chopo_en_otono','chopo',(44,45),'otono'); add('nogal','nogal',(46,47))

GRUPOS=[('terrenos',TERRENOS,'Baldosas de terreno'),('cereal',CEREAL,'Cultivos de cereal'),
        ('aromaticas',AROMATICAS,'Cultivos de aromáticas'),('arboles_variantes',ARBOLES,'Árboles: variantes')]
if __name__=='__main__':
    import sys; from sheet import sheet
    base='AlVelAl_sprites/baldosas'
    atlas={}; imgs=[]
    for g,d,titulo in GRUPOS:
        if sys.argv[1:] and g not in sys.argv[1:]: continue
        os.makedirs(f'{base}/{g}/x1',exist_ok=True); os.makedirs(f'{base}/{g}/x2',exist_ok=True)
        items=[]
        for n,fn in d.items():
            im=fn().render(S=2); items.append((n,im)); imgs.append((g,n,im))
            im.save(f'{base}/{g}/x1/{n}.png'); im.resize((im.width*2,im.height*2),Image.NEAREST).save(f'{base}/{g}/x2/{n}.png')
        sheet(items,f'AlVelAl_sprites/laminas/{g}.png',cell=max(max(i.size) for _,i in items),cols=8,scale=2,title=titulo,bg=(158,208,232),txt=(30,50,80))
        print(g,len(items),items[0][1].size)
    # hoja de sprites con todas las baldosas y árboles
    W=1280; x=y=rh=0; pos=[]
    for g,n,im in imgs:
        if x+im.width>W: x=0; y+=rh; rh=0
        pos.append((g,n,im,x,y)); x+=im.width; rh=max(rh,im.height)
    at=Image.new('RGBA',(W,y+rh),(0,0,0,0))
    for g,n,im,x,y in pos: at.paste(im,(x,y)); atlas[f'{g}/{n}']={'x':x,'y':y,'w':im.width,'h':im.height}
    at.save(f'{base}/baldosas_atlas.png'); json.dump(atlas,open(f'{base}/baldosas_atlas.json','w'),indent=1)
