"""Pueblos como baldosas animadas: la misma arquitectura de pueblos.py / pueblos_comarcas.py, con unas pocas
personas paseando por sus calles (ida y vuelta por un tramo de calle, sin salir del pueblo).
Salida: AlVelAl_sprites/pueblos_animados/<pueblo>_tira.png (+ _vista.gif) y pueblos_animados.json"""
import os, sys, json, random
from PIL import Image
import pueblos as P, pueblos_comarcas as PC
import vida as Vd
from vida import Sub, persona2, GENTE, draw, extents
from pueblos import subdividir

NF=32                       # fotogramas: 8 pasos de ida y 8 de vuelta, con un fotograma intermedio entre paso y paso
CALLE={'camino','caminoD'}
SUELO_ABIERTO={'hierba','hierba2','flores','albero','gravaR'}
EXCLUIR={'senora_canosa_perro','agricultor_paja_botijo','apicultor','tecnico_gorro','pastora_panuelo'}
CANDIDATOS=[n for n in GENTE if n not in EXCLUIR]

def modelo(cfg,f,dirn):
    """persona en el origen mirando hacia dirn ('+x','-x','+y','-y')"""
    d=Sub(); persona2(d,0,0,0,f,**cfg); d=dict(d)
    if dirn in ('-x','-y'): d={(1-x,y,z):m for (x,y,z),m in d.items()}
    if dirn in ('+y','-y'): d={(y,x,z):m for (x,y,z),m in d.items()}
    return d

def tramos(sub):
    """posiciones 2×2 de calle libre y tramos rectos (a lo largo de x o de y) de al menos 9 pasos"""
    top={}
    for (x,y,z) in sub:
        if z>top.get((x,y),-99): top[(x,y)]=z
    libre=lambda x,y,z: top.get((x,y))==z and sub[(x,y,z)] in CALLE|SUELO_ABIERTO
    pos={}
    for (x,y),z in top.items():
        if all(libre(x+a,y+b,z) for a in (0,1) for b in (0,1)):
            # algo de margen para el sombrero: las columnas vecinas no pueden ser muro alto
            if all(top.get((x+a,y+b),z)<=z+1 for a in (-1,2) for b in (0,1)) and all(top.get((x+a,y+b),z)<=z+1 for a in (0,1) for b in (-1,2)):
                pos[(x,y)]=z
    out=[]
    for eje in ('x','y'):
        vist=set()
        for (x,y),z in sorted(pos.items()):
            if (x,y,eje) in vist: continue
            run=[(x,y)]
            while True:
                nx,ny=(run[-1][0]+1,run[-1][1]) if eje=='x' else (run[-1][0],run[-1][1]+1)
                if pos.get((nx,ny))==z: run.append((nx,ny))
                else: break
            for c in run: vist.add((c[0],c[1],eje))
            if len(run)>=9: out.append((eje,run,z))
    def tapado(x,y,z):
        """fracción de la figura (8 de alto en pantalla ≈ 14 px) que tapan las columnas de delante en pantalla"""
        s0=x+y; ptop=s0-2*(z+8); pbot=s0-2*z+3
        cubre=pbot
        for dd in range(1,60):
            for dl in range(-3,4):
                # columna con X+Y=s0+dd y X-Y=(x-y)+dl
                X2=s0+dd+(x-y)+dl
                if X2%2: continue
                X=X2//2; Y=s0+dd-X
                for (cx,cy) in ((X,Y),(X+1,Y),(X,Y+1),(X+1,Y+1)):
                    T=top.get((cx,cy))
                    if T is None: continue
                    cubre=min(cubre,(cx+cy)-2*T)
        return max(0,min(1,(pbot-cubre)/(pbot-ptop)))
    res=[]
    for (eje,run,z) in out:
        # trocea en segmentos de 9 y puntúa cuánto los tapan los edificios de delante
        for i0 in range(0,len(run)-8,3):
            seg=run[i0:i0+9]
            sc=max(tapado(x,y,z) for (x,y) in seg[::4])+0.15*sum(sub[(x,y,z)] not in CALLE for (x,y) in seg[::4])/3
            res.append((sc,eje,seg,z))
    res.sort(key=lambda t:t[0])
    return res,len(pos)

def animar(nombre,fn,seed=1):
    v=fn(); sub=subdividir(v.v,2)
    tr,npos=tramos(sub)
    r=random.Random(seed)
    n=0 if not tr else max(2,min(4,npos//900+2))
    paseantes=[]; usados=[]
    buenos=[t for t in tr if t[0]<=.45] or tr[:6]
    r.shuffle(buenos)
    for (sc,eje,seg,z) in buenos:
        if len(paseantes)>=n: break
        if any(abs(seg[4][0]-u[0])+abs(seg[4][1]-u[1])<22 for u in usados): continue
        usados.append(seg[4])
        paseantes.append(dict(eje=eje,seg=seg,z=z,cfg=GENTE[r.choice(CANDIDATOS)],fase=r.randrange(NF//2)))
    _,x0,x1,y0,y1=extents(sub)
    # margen arriba por si alguien queda por encima del borde superior
    caja=(x0-4,x1+4,y0-16,y1)
    imgs=[]
    for f in range(NF):
        d=dict(sub)
        for p in paseantes:
            g=(f+2*p['fase'])%NF; ida=g<16
            k=(g if ida else 32-g)//2; k=min(k,8)
            x,y=p['seg'][k]
            dirn=('+' if ida else '-')+p['eje']
            Vd.ENTRE=(g%2==1)
            for (a,b,c),m in modelo(p['cfg'],g//2,dirn).items(): d[(x+a,y+b,p['z']+1+c)]=m
            Vd.ENTRE=False
        imgs.append(draw(d,caja))
    bb=None
    for im in imgs:
        b=im.getbbox(); bb=b if bb is None else (min(bb[0],b[0]),min(bb[1],b[1]),max(bb[2],b[2]),max(bb[3],b[3]))
    imgs=[im.crop(bb) for im in imgs]
    return imgs,len(paseantes)

TODOS=dict(P.PUEBLOS); TODOS.update(PC.PUEBLOS2)

if __name__=='__main__':
    out=os.environ.get('OUT','/home/claude/sp/v2')+'/pueblos_animados'; os.makedirs(out,exist_ok=True)
    sel=sys.argv[1:] or list(TODOS)
    jp=f'{out}/pueblos_animados.json'
    meta=json.load(open(jp)) if os.path.exists(jp) else {}
    for i,nm in enumerate(sel):
        imgs,np_=animar(nm,TODOS[nm],seed=i+3)
        w,h=imgs[0].size
        tira=Image.new('RGBA',(w*len(imgs),h),(0,0,0,0))
        for k,im in enumerate(imgs): tira.paste(im,(k*w,0))
        tira.save(f'{out}/{nm}_tira.png')
        bg=[]
        for im in imgs:
            b=Image.new('RGBA',(w*2,h*2),(158,208,232,255)); b.alpha_composite(im.resize((w*2,h*2),Image.NEAREST)); bg.append(b.convert('P',palette=Image.ADAPTIVE))
        bg[0].save(f'{out}/{nm}_vista.gif',save_all=True,append_images=bg[1:],duration=110,loop=0)
        meta[nm]={'archivo':f'pueblos_animados/{nm}_tira.png','frame_w':w,'frame_h':h,'frames':len(imgs),'ms_por_frame':110,
                  'personas':np_,'ancla':'igual que pueblos/x1/<pueblo>.png (centro de la base); mismo dibujo, solo añade gente'}
        print(nm,w,h,np_,flush=True)
    json.dump(meta,open(jp,'w'),indent=1,ensure_ascii=False)
