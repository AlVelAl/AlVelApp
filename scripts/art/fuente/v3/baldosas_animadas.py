"""Baldosas animadas: el personaje o el ganado forma parte de la propia casilla y nunca sale de ella.
Misma baldosa base que baldosas.py (10×10, S=2 → 80 px de ancho); los personajes se dibujan a resolución
fina (subvóxel) con persona/persona2 de vida.py. El suelo de la baldosa está en z fino = 1, se pisa en z = 2.
Todas las imágenes de una animación comparten encuadre y la baldosa queda pegada al borde inferior."""
import os, json, random, math
from PIL import Image
import baldosas as B
import vida as Vd
from vida import Sub, persona, persona2, oveja, perro, GENTE, frames
from pueblos import V, M, subdividir

M.update({
 'lona':('#7cc46c','#5ca454','#44843c'),'lonaD':('#68b05c','#4c9048','#387034'),
 'espuerta':('#3c3c44','#2c2c34','#202028'),'gavilla':('#f8dc78','#e8c058','#c09c3c'),
 'piedraSeca':('#e4d8c0','#c8bca4','#a49880'),'piedraSecaD':('#d0c4ac','#b4a890','#90846c'),
 'tejaR':('#e8845c','#c86848','#a04c38'),'cal':('#fbfaf6','#ecebe4','#c8c6bc'),
 'abrevadero':('#bcc8d0','#9caab4','#7c8a94'),'aguaB':('#7cc4f0','#5ca8dc','#4890c4'),
 'heno':('#f0d878','#d8bc58','#b09840'),
})
TOPZ=1   # superficie del suelo (fino)

def base_fina(v):
    return Sub(subdividir(v.v,2))

def espejo(d,cx):
    """refleja en x alrededor de cx (el personaje pasa a ir hacia -x)"""
    return {(2*cx-x,y,z):m for (x,y,z),m in d.items()}

def pegar(dst,src):
    for k,m in src.items(): dst[k]=m

def figura(f,cfg,x,y,z=TOPZ+1,mir=False):
    d=Sub(); persona2(d,0,0,0,f,**cfg)
    if mir: d=espejo(d,1)
    return {(x+a,y+b,z+c):m for (a,b,c),m in d.items()}

# ---------- 1. cereal: segador con hoz por una calle ya segada ----------
def anim_cereal(n=12):
    """mitad del campo aún en pie (atrás), mitad segada con gavillas (delante); el segador va por la linde"""
    out=[]
    cfg=dict(piel='pielM',pelo='peloN',sombrero='gorra',arriba='blancoE',abajo='telaM',extra=(('gorra','tela2'),))
    for f in range(n):
        v=V(); r=random.Random(3)
        B.losa(v,lambda x,y,r:r.choice(['surco','tierra']),3,'surco')
        for x in range(B.T):
            for y in range(B.T):
                if y>=6: v.p(x,y,0,'rastrojo' if r.random()<.8 else 'surco'); continue
        d=base_fina(v); rr=random.Random(5)
        for x in range(20):                                   # trigo en pie (fino, 3-4 de alto)
            for y in range(12):
                if rr.random()>.82: continue
                h=rr.choice([3,3,4,4,5]) if y<11 else rr.choice([2,3])
                for z in range(TOPZ+1,TOPZ+h): d.p(x,y,z,'trigo')
                d.p(x,y,TOPZ+h,rr.choice(['trigo2','trigo2','gavilla']))
        for (gx,gy) in ((3,17),(9,18),(15,16),(6,15)):       # gavillas atadas
            for k in range(2): d.p(gx,gy,TOPZ+1+k,'gavilla'); d.p(gx+1,gy,TOPZ+1+k,'gavilla')
            d.p(gx,gy,TOPZ+3,'gavilla')
        k=f%(n//2); ida=f<n//2
        px=1+k*3 if ida else 1+(n//2-1-k)*3
        pegar(d,figura(f,cfg,px,12,mir=not ida))
        hx=px+2 if ida else px-1; sube=f%2==0
        z=TOPZ+3+(1 if sube else 0)
        d.p(hx,12,z,'metal'); d.p(hx+(1 if ida else -1),12,z-(0 if sube else 1),'metal')
        out.append(dict(d))
    return out

# ---------- 2. barbecho: agricultor cavando con azada ----------
def anim_barbecho(n=8):
    out=[]
    for f in range(n):
        v=V(); r=B.losa(v,lambda x,y,r:'surco' if y%2==0 else 'surcoD',5,'surco')
        for x in range(B.T):
            for y in range(0,B.T,2): v.p(x,y,1,'surco' if r.random()<.85 else 'tierra')
        d=base_fina(v)
        for (x,y) in ((3,15),(4,15),(15,4)): d.p(x,y,TOPZ+2,'canto')    # majano de piedras
        d.p(15,5,TOPZ+2,'canto')
        paso=(f//2)%(n//2); ida=f<n
        px=6+min(paso,n//2-1-paso+0)*1 if False else 6+[0,1,2,3][(f//2)%4]
        from baldosas_leyenda import azada
        cfg=dict(piel='pielM',pelo='peloC',sombrero='paja',arriba='telaV',abajo='vaqueroO')
        pegar(d,figura(f,cfg,px,11)); azada(d,px,11,TOPZ+1,f)
        out.append(dict(d))
    return out

# ---------- árboles con lona: vareo ----------
def lona_bajo(d,cx,cy,R):
    for x in range(20):
        for y in range(20):
            if math.hypot(x-cx,y-cy)<R and (x,y,TOPZ+1) not in d:
                d.p(x,y,TOPZ,'lona' if (x+y)%5 else 'lonaD')

def caida(d,f,fruto,cx,cy,zmax,n=7,seed=1):
    rr=random.Random(seed)
    ff=f+(.5 if Vd.ENTRE else 0)
    for i in range(n):
        x=cx+rr.randrange(-3,4); y=cy+rr.randrange(-3,4); z0=rr.randrange(4,zmax)
        z=z0-int((ff*3+i*2)%zmax)
        if z>TOPZ: d.p(x,y,z,fruto)
        else: d.p(x,y,TOPZ+1,fruto)                           # ya en la lona

VARA_ULTIMA={}
def vara(d,x0,y0,z0,x1,y1,z1):
    if Vd.ENTRE:                                           # punta a medio camino entre arriba y abajo
        z1=z1-1 if z1>z0+11 else z1+1
    n=max(abs(x1-x0),abs(y1-y0),abs(z1-z0))
    for t in range(n+1):
        d.p(round(x0+(x1-x0)*t/n),round(y0+(y1-y0)*t/n),round(z0+(z1-z0)*t/n),'madera')

def anim_almendro(n=4):
    arbol=B.ARBOLES['almendro_con_fruto_1']()
    out=[]
    for f in range(n):
        d=base_fina(arbol); lona_bajo(d,10,10,8.5)
        cfg=dict(piel='piel',pelo='peloC',sombrero='gorra',arriba='telaN',abajo='vaqueroO',extra=(('gorra','tractorV'),))
        pegar(d,figura(0,cfg,15,14,mir=True))
        alto=f%2==0
        vara(d,15,16,TOPZ+4,11 if alto else 12,17,TOPZ+(14 if alto else 11))
        caida(d,f,'almendra',11,13,12,n=9,seed=4)
        out.append(dict(d))
    return out

def anim_olivo(n=4):
    arbol=B.ARBOLES['olivo_1']()
    out=[]
    for f in range(n):
        d=base_fina(arbol); lona_bajo(d,9,9,8.5)
        varea=dict(piel='pielM',pelo='peloN',sombrero='gorra',arriba='telaN',abajo='vaqueroO',extra=(('gorra','cocheR'),))
        recoge=dict(piel='piel',pelo='peloC',peinado='coleta',sombrero='panuelo',arriba='tela3',abajo='vaquero',extra=(('panuelo','cocheR'),))
        pegar(d,figura(0,varea,16,15,mir=True))
        alto=f%2==0
        vara(d,16,16,TOPZ+4,12 if alto else 13,18,TOPZ+(12 if alto else 10))
        dd=Sub(); persona(dd,0,0,0,0,('tela3','vaquero'),pelo='peloC',agachado=True)       # agachada recogiendo
        pegar(d,{(4+a,15+b,TOPZ+1+c):m for (a,b,c),m in dd.items()})
        d.box(7,16,TOPZ+1,2,2,1,'espuerta'); d.p(7,16,TOPZ+2,'aceituna'); d.p(8,17,TOPZ+2,'aceituna')
        if f%2: d.p(6,16,TOPZ+2,'aceituna')                     # mano echando aceitunas
        caida(d,f,'aceituna',11,12,10,n=4,seed=7)
        out.append(dict(d))
    return out

# ---------- 5. explotación ganadera: ovejas en el redil ----------
def anim_redil(n=4):
    out=[]
    for f in range(n):
        v=V(); B.losa(v,lambda x,y,r:r.choice(['tierra','tierra','tierraD','hierba2']),8)
        d=base_fina(v)
        # tinado (cobertizo) pequeño en la esquina del fondo
        d.box(1,1,TOPZ+1,9,4,4,'cal'); d.box(1,1,TOPZ+5,9,4,1,'tejaR'); d.box(1,1,TOPZ+6,9,2,1,'tejaR')
        d.box(4,5,TOPZ+1,3,0,0,'cal')
        for x in (3,4,5,6): 
            for z in (1,2,3): d.p(x,4,TOPZ+z,'espuerta')      # puerta oscura
        d.box(11,1,TOPZ+1,3,3,2,'heno'); d.box(12,1,TOPZ+3,2,2,1,'heno')   # almiar de paja
        # muro de piedra seca con puerta de tablas
        for x in range(0,20):
            for y in range(6,20):
                if not (x in (0,19) or y in (6,19)): continue
                if y==6 and x<11: continue                     # el cobertizo cierra por detrás
                if y==19 and 8<=x<=11:
                    if x in (8,11): d.box(x,y,TOPZ+1,1,1,3,'madera')
                    else: d.p(x,y,TOPZ+2,'madera')
                    continue
                d.box(x,y,TOPZ+1,1,1,2,'piedraSeca' if (x+y)%3 else 'piedraSecaD')
        d.box(14,15,TOPZ+1,4,2,1,'abrevadero'); d.box(15,15,TOPZ+1,2,1,1,'aguaB')
        pos=[(3,8),(9,12),(3,14),(12,8)]
        for i,(x,y) in enumerate(pos):
            dd=Sub(); oveja(dd,0,0,0,(f+i)%2,'lana' if i!=2 else 'cabraP')
            pegar(d,{(x+a,y+b,TOPZ+1+c):m for (a,b,c),m in dd.items()})
        my=[10,12,14,12][f%4]                                  # una oveja va y viene hacia el abrevadero
        dd=Sub(); oveja(dd,0,0,0,f%2)
        pegar(d,{(10+a,my+b,TOPZ+1+c):m for (a,b,c),m in dd.items()})
        out.append(dict(d))
    return out

ANIM={
 'cereal_segador':(anim_cereal,220),
 'barbecho_cavando':(anim_barbecho,240),
 'almendro_vareo':(anim_almendro,260),
 'olivo_vareo_y_recogida':(anim_olivo,260),
 'redil_ovejas':(anim_redil,420),
}

if __name__=='__main__':
    from sheet import sheet
    out='AlVelAl_sprites/baldosas/animadas'; os.makedirs(out,exist_ok=True)
    import baldosas_leyenda as BL
    meta={}; lam=[]
    TODAS={n:(lambda fn=fn:(fn(),None),ms) for n,(fn,ms) in ANIM.items()}
    TODAS.update({'leyenda_'+n:(fn,ms) for n,(fn,ms) in BL.ANIM_LEYENDA.items()})
    TODAS.update(BL.ANIM_CABRA)
    def doble(fn):
        Vd.ENTRE=False; fa,post=fn()
        Vd.ENTRE=True; fb,_=fn()
        Vd.ENTRE=False
        fr=[]
        for x_,y_ in zip(fa,fb): fr+= [x_,y_]
        return fr,post
    for n,(fn,ms) in TODAS.items():
        fr,post=doble(fn); imgs=frames(fr); ms=max(70,ms//2)
        if post: imgs=post(imgs)
        w,h=imgs[0].size
        tira=Image.new('RGBA',(w*len(imgs),h),(0,0,0,0))
        for i,im in enumerate(imgs): tira.paste(im,(i*w,0))
        tira.save(f'{out}/{n}_tira.png')
        tira.resize((tira.width*2,h*2),Image.NEAREST).save(f'{out}/{n}_tira_x2.png')
        big=[im.resize((w*4,h*4),Image.NEAREST) for im in imgs]
        bg=[Image.new('RGBA',b.size,(158,208,232,255)) for b in big]
        for b,i in zip(bg,big): b.alpha_composite(i)
        bg[0].save(f'{out}/{n}_vista.gif',save_all=True,append_images=bg[1:],duration=ms,loop=0,disposal=2)
        meta[n]={'archivo':f'baldosas/animadas/{n}_tira.png','frame_w':w,'frame_h':h,'frames':len(imgs),'ms_por_frame':ms,
                 'ancla':'la baldosa queda pegada al borde inferior del fotograma; ancho de baldosa 80 px (x1)'}
        lam.append((n.replace('_',' '),imgs[0])); print(n,w,h,len(imgs))
    json.dump(meta,open(f'{out}/animadas.json','w'),indent=1,ensure_ascii=False)
    sheet(lam,'AlVelAl_sprites/laminas/baldosas_animadas.png',cell=max(max(i.size) for _,i in lam),cols=5,scale=3,
          title='Baldosas animadas',bg=(158,208,232),txt=(30,50,80))
    # AlVelAl 8000 con abejas (sprite de proyecto, no baldosa)
    imgs=BL.alvelal_8000_frames(); w,h=imgs[0].size; o='AlVelAl_sprites/vida/proyectos'
    tira=Image.new('RGBA',(w*len(imgs),h),(0,0,0,0))
    for i,im in enumerate(imgs): tira.paste(im,(i*w,0))
    tira.save(f'{o}/alvelal_8000_indalo_lavandas_tira.png')
    big=[]
    for im in imgs:
        b=Image.new('RGBA',(w*3,h*3),(158,208,232,255)); b.alpha_composite(im.resize((w*3,h*3),Image.NEAREST)); big.append(b)
    big[0].save(f'{o}/alvelal_8000_indalo_lavandas_vista.gif',save_all=True,append_images=big[1:],duration=110,loop=0)
    aj='AlVelAl_sprites/vida/animaciones.json'; A=json.load(open(aj))
    A['proyectos/alvelal_8000_indalo_lavandas']={'archivo':'vida/proyectos/alvelal_8000_indalo_lavandas_tira.png','frame_w':w,'frame_h':h,'frames':len(imgs),'ms_por_frame':110}
    json.dump(A,open(aj,'w'),indent=1,ensure_ascii=False)
