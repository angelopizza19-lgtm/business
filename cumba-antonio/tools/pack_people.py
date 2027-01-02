#!/usr/bin/env python3
"""Verpackt die gebauten Figuren: Quantisierung, LOD, Texturen als WebP.
   Aufruf: python3 pack_people.py <makehuman-data/public/data> <work-dir> <assets-dir>"""
import sys,pickle,json,io,os,glob
import numpy as np, meshoptimizer as mo
from PIL import Image,ImageFilter,ImageDraw
DATA,WORK,OUT=sys.argv[1:4]; os.makedirs(OUT+'/tex',exist_ok=True)
D=pickle.load(open(WORK+'/people.pkl','rb')); T=D['topo'];C=D['chars'];BONES=D['bones'];BI={b:i for i,b in enumerate(BONES)}
buf=io.BytesIO()
def put(a):
    while buf.tell()%4: buf.write(b'\0')
    o=buf.tell(); buf.write(a.tobytes()); return [o,int(a.size)]
def tris(q):
    t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); return t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
def simp(idx,pos,ratio,err,attr=None):
    idx=idx.reshape(-1).astype(np.uint32); pos=np.ascontiguousarray(pos,dtype=np.float32)
    dst=np.zeros_like(idx); n=mo.simplify(dst,idx,pos,target_index_count=int(len(idx)*ratio)//3*3,target_error=err)
    return dst[:n]
def vco(idx,nv):
    d=np.zeros_like(idx); mo.optimize_vertex_cache(d,idx,vertex_count=nv); return d
def weights(w):
    k=np.argsort(-w,1)[:,:4]; v=np.take_along_axis(w,k,1); v/=v.sum(1,keepdims=True); q=np.round(v*255).astype(int); q[:,0]+=255-q.sum(1)
    return k.astype(np.uint8),q.astype(np.uint8)
def qn(n): return np.concatenate([np.clip(np.round(n*127),-127,127),np.zeros((len(n),1))],1).astype(np.int8)
def qp(p): return np.clip(np.round(p*10000),-32767,32767).astype(np.int16)
def quv(u):
    lo=u.min(0);hi=u.max(0);r=np.maximum(hi-lo,1e-6); return np.round((u-lo)/r*65535).astype(np.uint16),[*map(float,lo),*map(float,r)]
H=dict(bones=BONES,parents=D['par'],topo={},chars={})
first={}
for cn,c in C.items():
    for pn,p in c['parts'].items():
        if 'topo' in p: first.setdefault(p['topo'],(cn,pn))
REMAP={}
for tn,t in T.items():
    if tn not in first: continue
    cn,pn=first[tn]; P=C[cn]['parts'][pn]['p']; idx=tris(t['q'])
    big=pn in('skin',); 
    # UV-Naehte: simplify arbeitet auf Positionen; doppelte Vertices bleiben gesperrt genug
    if pn=='skin': l0=simp(idx,P,.62,.0012); l1=simp(idx,P,.10,.02)
    elif pn=='suit': l0=simp(idx,P,1. if len(P)<3000 else .55,.002); l1=simp(idx,P,.28,.03)
    elif pn=='shoes': l0=simp(idx,P,.42,.01); l1=simp(idx,P,.10,.06)
    elif pn=='hair': l0=idx.reshape(-1).astype(np.uint32); l1=l0
    elif pn=='teeth': l0=simp(idx,P,.8,.02); l1=l0[:0]
    else: l0=idx.reshape(-1).astype(np.uint32); l1=l0 if pn!='lash' else l0[:0]
    used=np.unique(np.concatenate([l0,l1])); rm=np.full(len(P),-1); rm[used]=np.arange(len(used)); REMAP[tn]=used
    l0=vco(rm[l0].astype(np.uint32),len(used)); l1=vco(rm[l1].astype(np.uint32),len(used)) if len(l1) else l1
    ki,kw=weights(t['w'][used]); u,ur=quv(t['uv'][used])
    h=dict(n=len(used),i0=put(l0.astype(np.uint16)),i1=put(l1.astype(np.uint16)),uv=put(u),uvr=ur,si=put(ki),sw=put(kw))
    if 'm' in t:
        h['m']={}
        for k,d in t['m'].items():
            d=d[used]; nz=np.where(np.abs(d).max(1)>2e-5)[0]
            if len(nz): h['m'][k]=[len(nz),put(nz.astype(np.uint16)),put(np.clip(np.round(d[nz]*100000),-32767,32767).astype(np.int16))]
    if pn=='skin':
        sv=t['src'][used]; M=D['masks']; h['mk']=put(np.round(np.stack([M['scalp'][sv],M['stubble'][sv],M['goatee'][sv],np.zeros(len(sv))],1).clip(0,1)*255).astype(np.uint8))
    if pn=='suit':
        # Oberteil / Hose trennen: zusammenhaengende Teile mit Armanteil
        q=t['q'];n=len(P);par=np.arange(n)
        pos=np.round(P*1e5).astype(np.int64); _,inv=np.unique(pos,axis=0,return_inverse=True); inv=inv.reshape(-1); rep={}
        def fd(a):
            while par[a]!=a: par[a]=par[par[a]]; a=par[a]
            return a
        for a in range(n):
            r=rep.setdefault(inv[a],a); par[fd(a)]=fd(r)
        for f in q:
            for k in f[1:]: par[fd(k)]=fd(f[0])
        lab=np.array([fd(a) for a in range(n)]); arm=t['w'][:,[BI[b] for b in('armL','armR','clavL','clavR','chest','neck')]].sum(1)
        top=np.zeros(n,np.uint8)
        for k in np.unique(lab):
            m=lab==k
            if arm[m].mean()>.25: top[m]=1
        t['top']=top; h['top']=put(top[used])
    H['topo'][tn]=h
M=D['masks']
for cn,c in C.items():
    hc=dict(J=[[round(float(x),4) for x in j] for j in c['J']],h=round(float(c['height']),3),eye=[float(x) for x in c['eye']],mouth=[float(x) for x in c['mouth']],nose=[float(x) for x in c['nose']],hs=[float(x) for x in np.atleast_1d(c['hs'])],skin=c['skin'],suit=c['suit'],shoes=c['shoes'],glasses=c['glasses'],wrist={k:dict(c=[round(x,4) for x in v['c']],ax=[round(x,4) for x in v['ax']],pts=[[round(x,4) for x in q] for q in v['pts']]) for k,v in c['wrist'].items()} if cn=='antonio' else 0,cap=c['cap'],parts={})
    for pn,p in c['parts'].items():
        if 'topo' in p:
            u=REMAP[p['topo']]; e=dict(topo=p['topo'],p=put(qp(p['p'][u])),nn=put(qn(p['n'][u])))
            if pn=='skin':
                # Schatten von Haar und Bart direkt auf der Haut
                src=T[p['topo']].get('srcv')
            H_=e
        else:
            if 'layers' in p:
                e=[]
                for g in p['layers']:
                    ki,kw=weights(g['w']); u,ur=quv(g['uv']); i=tris(g['q']).reshape(-1).astype(np.uint32)
                    e.append(dict(n=len(g['p']),p=put(qp(g['p'])),nn=put(qn(g['n'])),i0=put(vco(i,len(g['p'])).astype(np.uint16)),uv=put(u),uvr=ur,si=put(ki),sw=put(kw),d=put(np.round(np.clip(g['d'],0,1)*255).astype(np.uint8)),lay=g['lay'],len=g['len'],tap=g.get('tap',0),comb=list(map(float,g['comb']))))
                hc['parts'][pn]=e; continue
            idx=p['t'] if 't' in p else tris(p['q']); l0=idx.reshape(-1).astype(np.uint32); P=p['p']
            if pn=='cards': l1=l0.reshape(-1,3)
            if pn=='vest': l1=simp(l0,P,.3,.03)
            elif pn=='cards': 
                k=np.arange(len(l0)//3); cid=(l0.reshape(-1,3)[:,0]//(2*p.get('M',9))); l1=l0.reshape(-1,3)[cid%2==0].reshape(-1)
            else: l1=l0
            ki,kw=weights(p['w']); u,ur=quv(p['uv'])
            e=dict(n=len(P),p=put(qp(P)),nn=put(qn(p['n'])),i0=put(vco(l0,len(P)).astype(np.uint16)),i1=put(vco(l1.astype(np.uint32).copy(),len(P)).astype(np.uint16)),uv=put(u),uvr=ur,si=put(ki),sw=put(kw))
            if 'c' in p: e['c']=put(np.round(np.clip(np.concatenate([p['c'],np.zeros((len(P),4-p['c'].shape[1]))],1),0,1)*255).astype(np.uint8))
        hc['parts'][pn]=e
    H['chars'][cn]=hc
open(OUT+'/people.bin','wb').write(buf.getvalue()); json.dump(H,open(OUT+'/people.json','w'),separators=(',',':'))
print('bin',buf.tell(),'json',os.path.getsize(OUT+'/people.json')); print({k:(v['n'],v['i0'][1]//3,v['i1'][1]//3) for k,v in H['topo'].items()})
# ---------------- Texturen ----------------
def raster(q,uv,val,size):
    im=Image.new('F',(size,size),0); dr=ImageDraw.Draw(im)
    for f in q:
        v=float(val[f].mean())
        if v>.002: dr.polygon([(uv[i][0]*size,(1-uv[i][1])*size) for i in f],fill=v)
    return np.array(im)
rng=np.random.default_rng(3)
if os.environ.get('NOTEX'): sys.exit()
def save(im,n,q=80): im.save(f'{OUT}/tex/{n}.webp',quality=q,method=6)
S=1024
used={c['skin'] for c in C.values()}
BQ,BUQ,BUV=D['BQ'],D['BUQ'],D['BUV']
def uvmask(m):
    im=Image.new('F',(S,S),0); dr=ImageDraw.Draw(im)
    for a,b in zip(BQ,BUQ):
        v=float(m[a].mean())
        if v>.01: dr.polygon([(BUV[i][0]*S,(1-BUV[i][1])*S) for i in b],fill=v)
    return np.array(im.filter(ImageFilter.GaussianBlur(3)) if False else im)
for s in used:
    f=[x for x in glob.glob(f'{DATA}/skins/{s}/textures/*.png') if 'special' not in x and not x.endswith('diffuse2.png')] or glob.glob(f'{DATA}/skins/{s}/textures/*.png')
    im=Image.open(sorted(f)[0]).convert('RGB').resize((S,S),Image.LANCZOS); a=np.asarray(im,float)
    n=rng.normal(0,1,(S,S)); n1=np.asarray(Image.fromarray((n*40+128).clip(0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.9)),float)-128
    n2=np.asarray(Image.fromarray((rng.normal(0,1,(S//6,S//6))*40+128).clip(0,255).astype(np.uint8)).resize((S,S),Image.BICUBIC),float)-128
    a=a+(n1*.28)[...,None]+(n2*.10)[...,None]*np.array([1.,.7,.6])
    a=(a.clip(0,255)/255)**.94*255
    save(Image.fromarray(a.clip(0,255).astype(np.uint8)),s,78)
def tex(n,f): return Image.open(f'{DATA}/proxies/{n}/textures/{f}')
suits={'male_casualsuit04':'clothes/male_casualsuit04','male_casualsuit02':'clothes/male_casualsuit02','male_casualsuit06':'clothes/male_casualsuit06','male_casualsuit05':'clothes/male_casualsuit05','male_worksuit01':'clothes/male_worksuit01','male_elegantsuit01':'clothes/male_elegantsuit01','female_casualsuit01':'clothes/female_casualsuit01','female_elegantsuit01':'clothes/female_elegantsuit01'}
for n,p in suits.items():
    a=np.asarray(tex(p,n+'_diffuse.png').convert('RGB'),float)
    try: ao=np.asarray(tex(p,n+'_ao.png').convert('L').resize((512,512)),float)/255
    except FileNotFoundError: ao=np.ones((512,512))
    t=T[n]
    if n in('male_casualsuit04','male_casualsuit02','male_casualsuit06','female_casualsuit01'):
        m=raster(t['q'],t['uv'],t['top'].astype(float),512)>.5
        m=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)))>128
        yy,xx=np.mgrid[0:512,0:512]; knit=6*np.sin(xx*2.1)*np.sin(yy*1.7)+rng.normal(0,5,(512,512)); low=np.asarray(Image.fromarray((rng.normal(0,1,(32,32))*30+128).clip(0,255).astype(np.uint8)).resize((512,512),Image.BICUBIC),float)-128
        g=(205+knit+low*.22)[...,None]*np.ones(3); a=np.where(m[...,None],g,a)
    if n in('male_elegantsuit01',): a=a*1.25+8
    a=a*(.35+.65*ao[...,None])
    save(Image.fromarray(a.clip(0,255).astype(np.uint8)),n,80)
    try: save(tex(p,n+'_normal.png').convert('RGB'),n+'_n',72)
    except FileNotFoundError: pass
for n in('shoes01','shoes03','shoes04','shoes05','shoes06'): save(tex('clothes/'+n,n+'_diffuse.png').convert('RGB').resize((384,384),Image.LANCZOS),n,74)
for n in('short01','short03','ponytail01'):
    im=tex('hair/'+n,n+'_diffuse.png').convert('RGBA'); a=np.asarray(im,float); al=a[...,3]; L=a[...,:3]@np.array([.35,.45,.2]); m=al>100
    lo,hi=np.percentile(L[m],[3,97]); L=((L-lo)/(hi-lo)).clip(0,1.15)*150+70
    o=np.stack([L,L,L,al],-1).clip(0,255).astype(np.uint8); Image.fromarray(o).save(f'{OUT}/tex/{n}.webp',quality=78,method=6,exact=True)
for n in('brown_eye','blue_eye','green_eye'): save(tex('eyes/Low-Poly',n+'.png').convert('RGB').resize((256,256),Image.LANCZOS),n,82)
im=tex('eyelashes/eyelashes02','eyelashes02.png').convert('RGBA').resize((256,256),Image.LANCZOS); im.save(OUT+'/tex/lash.webp',quality=70,exact=True)
for n in('eyebrow001','eyebrow006','eyebrow009'):
    im=tex('eyebrows/'+n,n+'.png').convert('RGBA').resize((256,256),Image.LANCZOS); a=np.array(im); a[...,:3]=np.array([210,205,200]); Image.fromarray(a).save(f'{OUT}/tex/{n}.webp',quality=70,exact=True)
# Straehnen
W,Hh=512,256; a=np.zeros((Hh,W,2))
for k in range(4):
    x0=k*W//4
    for s in range(74):
        c=rng.normal(.5,.19); c=np.clip(c,.05,.95); w=rng.uniform(.7,1.9); top=rng.uniform(0,.03); end=np.clip(1-abs(c-.5)*.75-rng.uniform(0,.22),.35,1); br=rng.uniform(.5,1); wob=rng.uniform(-.05,.05)
        for y in range(int(top*Hh),int(end*Hh)):
            t=y/Hh; xc=x0+(c+(.5-c)*.35*t*t+wob*np.sin(t*3))*W/4; ww=w*(1-.6*(t/end)**3)
            for x in range(int(xc-2),int(xc+3)):
                if x0<=x<x0+W//4:
                    v=max(0,1-abs(x-xc)/ww)
                    if v>a[y,x,1]*.8: a[y,x]=[br*(.75+.25*v),max(a[y,x,1],min(1,v*1.6))]
o=np.stack([a[...,0]*230]*3+[a[...,1]*255],-1).astype(np.uint8); Image.fromarray(o).save(OUT+'/tex/strand.webp',quality=80,exact=True)
print('tex',sum(os.path.getsize(f) for f in glob.glob(OUT+'/tex/*'))); 
for f in sorted(glob.glob(OUT+'/tex/*')): print(os.path.basename(f),os.path.getsize(f),end=' ')
