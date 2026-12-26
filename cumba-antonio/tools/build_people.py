#!/usr/bin/env python3
"""Baut alle Figuren aus MakeHuman-Daten (CC0): Koerperform, Kleidung, Haare, Weste, Fell-Schichten.
   Aufruf: python3 build_people.py <makehuman-data/public/data> <targets.npz> <out-dir>
"""
import sys, json, os, math
import numpy as np
DATA, NPZ, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
Z = np.load(NPZ, allow_pickle=False)
rng = np.random.default_rng(7)

def parse_faces(f):
    q=[];uvq=[];mat=[];i=0;n=len(f)
    while i<n:
        t=f[i]; k=4 if t&1 else 3; i+=1
        vs=f[i:i+k]; i+=k
        m=0
        if t&2: m=f[i]; i+=1
        if t&4: i+=1
        us=f[i:i+k] if t&8 else [0]*k
        if t&8: i+=k
        if k==3: vs=vs+[vs[2]]; us=us+[us[2]]
        q.append(vs);uvq.append(us);mat.append(m)
    return np.array(q),np.array(uvq),np.array(mat)

base=json.load(open(f'{DATA}/models/human_full_size.json'))
BV=np.array(base['vertices'],float).reshape(-1,3)
BQ,BUQ,BM=parse_faces(base['faces'])
BUV=np.array(base['uvs'][0]).reshape(-1,2)
MN=[m['DbgName'] for m in base['materials']]
JI=base['metadata']['joint_pos_idxs']
BSI=np.array(base['skinIndices']).reshape(-1,4); BSW=np.array(base['skinWeights'],float).reshape(-1,4)
BNAMES=[b['name'].replace('____head','') for b in base['bones']]

# ---- vereinfachtes Skelett ----
BONES=['hips','spine','chest','neck','head']; PAR=[-1,0,1,2,3]
for S_ in 'LR':
    k=len(BONES); BONES+=['clav'+S_,'arm'+S_,'fore'+S_,'hand'+S_]; PAR+=[2,k,k+1,k+2]
    for f_ in (2,3,4,5): BONES+=[f'f{f_}a{S_}',f'f{f_}b{S_}']; PAR+=[k+3,len(BONES)-2]
    BONES.append('thumb'+S_); PAR.append(k+3)
for S_ in 'LR':
    k=len(BONES); BONES+=['thigh'+S_,'shin'+S_,'foot'+S_,'toe'+S_]; PAR+=[0,k,k+1,k+2]
BI={n:i for i,n in enumerate(BONES)}
def bmap(n):
    s='L' if n.endswith('.L') else 'R' if n.endswith('.R') else ''
    b=n.replace('.L','').replace('.R','')
    if b in('root','spine05','pelvis'): return 'hips'
    if b in('spine04','spine03'): return 'spine'
    if b in('spine02','spine01','breast'): return 'chest'
    if b.startswith('neck'): return 'neck'
    if b in('clavicle','shoulder01'): return 'clav'+s
    if b.startswith('upperarm'): return 'arm'+s
    if b.startswith('lowerarm'): return 'fore'+s
    if b=='wrist' or b.startswith('metacarpal'): return 'hand'+s
    if b.startswith('finger1'): return 'thumb'+s
    if b.startswith('finger'): return 'f'+b[6]+('a' if b.endswith('-1') else 'b')+s
    if b.startswith('upperleg'): return 'thigh'+s
    if b.startswith('lowerleg'): return 'shin'+s
    if b=='foot': return 'foot'+s
    if b.startswith('toe'): return 'toe'+s
    return 'head'
B2=np.array([BI[bmap(n)] for n in BNAMES])
def reduce_skin(si,sw):
    n=len(si); W=np.zeros((n,len(BONES)))
    for k in range(4): np.add.at(W,(np.arange(n),B2[si[:,k]]),sw[:,k])
    return W/np.maximum(W.sum(1,keepdims=True),1e-9)
BW=reduce_skin(BSI,BSW)
JH={'hips':'spine05____head','spine':'spine04____head','chest':'spine02____head','neck':'neck01____head','head':'head____head',
 'clav':'clavicle.%s____head','arm':'upperarm01.%s____head','fore':'lowerarm01.%s____head','hand':'wrist.%s____head',
 'thigh':'upperleg01.%s____head','shin':'lowerleg01.%s____head','foot':'foot.%s____head','toe':'toe2-1.%s____head','thumb':'finger1-2.%s____head'}
def joints(V):
    J=np.zeros((len(BONES),3))
    def jp(k): return V[JI[k]].mean(0)
    for i,b in enumerate(BONES):
        s=b[-1] if b[-1] in 'LR' and b not in() else ''
        c=b[:-1] if s else b
        if len(c)==3 and c[0]=='f' and c[1].isdigit(): J[i]=jp(f"finger{c[1]}-{1 if c[2]=='a' else 2}.{s}____head")
        else: J[i]=jp(JH[c]%s if '%s' in JH[c] else JH[c])
    # Knie sauber
    return J

# ---- Koerper formen ----
def tgt(V,name,w):
    if abs(w)<1e-4: return
    p='targets/'+name
    if p+'.index.npy' in Z.files or p+'.index' in Z.files:
        ix=Z[p+'.index']; d=Z[p+'.vector'].astype(float)
        if not d.size: return
        d=d*1e-3 if Z[p+'.vector'].dtype.kind=='i' else d
        V[ix]+=d*w
    else: raise KeyError(p)
def lr(t,w): return [(t.replace('l-','l-',1),w),(t.replace('l-','r-',1),w)]
def body(gender=1,age=.5,muscle=.5,weight=.5,height=.5,prop=.6,mods=()):
    V=BV.copy()
    A={}
    if age<.1875: a=age/.1875; A={'baby':1-a,'child':a}
    elif age<.5: a=(age-.1875)/.3125; A={'child':1-a,'young':a}
    else: a=(age-.5)/.5; A={'young':1-a,'old':a}
    G={'male':gender,'female':1-gender}
    def tri(x,lo,mid,hi):
        return {lo:max(0,1-2*x),mid:1-abs(2*x-1),hi:max(0,2*x-1)}
    M=tri(muscle,'minmuscle','averagemuscle','maxmuscle'); W=tri(weight,'minweight','averageweight','maxweight')
    H=tri(height,'minheight','averageheight','maxheight'); 
    for g,gw in G.items():
        for ag,aw in A.items():
            tgt(V,f'macrodetails/caucasian-{g}-{ag}',gw*aw)
            for m,mw in M.items():
                for w,ww in W.items():
                    k=gw*aw*mw*ww
                    if k<1e-4: continue
                    tgt(V,f'macrodetails/universal-{g}-{ag}-{m}-{w}',k)
                    for h,hw in H.items():
                        if h!='averageheight' and hw>1e-4:
                            try: tgt(V,f'macrodetails/height/{g}-{ag}-{m}-{w}-{h}',k*hw)
                            except KeyError: pass
                    try: tgt(V,f'macrodetails/proportions/{g}-{ag}-{m}-{w}-idealproportions',k*prop)
                    except KeyError: pass
    for n,w in mods:
        if '/l-' in n: tgt(V,n,w); tgt(V,n.replace('/l-','/r-'),w)
        else: tgt(V,n,w)
    gy=V[JI['foot.L____head']].mean(0)[1]
    lo=V[np.unique(BQ[BM==0])][:,1].min()
    V[:,1]-=lo
    return V*0.1      # Meter

HEADBASE=None
def headsize(V):
    h=np.unique(BQ[BM==0]); m=BW[h,BI['head']]>.9
    P=V[h[m]]; return (P.max(0)-P.min(0))
def vnormals(V,Q):
    n=np.zeros_like(V)
    a=V[Q[:,2]]-V[Q[:,0]]; b=V[Q[:,3]]-V[Q[:,1]]
    fn=np.cross(a,b)
    for k in range(4): np.add.at(n,Q[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def tris(Q):
    t=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); return t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]

# ---- Teile ---- (Topologie einmal, Positionen je Figur)
class Part: pass
def mkpart(Q,UQ,UV,W):
    """expandiert Position/UV-Paare"""
    key=Q.reshape(-1).astype(np.int64)*1000003+UQ.reshape(-1)
    u,first,inv=np.unique(key,return_index=True,return_inverse=True)
    p=Part(); p.src=Q.reshape(-1)[first]; p.uv=UV[UQ.reshape(-1)[first]]; p.q=inv.reshape(-1,4); p.w=W[p.src]; p.Q=Q
    return p
PROX={}
def proxy(path):
    if path in PROX: return PROX[path]
    b=path.split('/')[-1]; d=json.load(open(f'{DATA}/proxies/{path}/{b}.json'))
    o=Part(); o.ref=np.array(d['ref_vIdxs']); o.wt=np.array(d['weights'],float); o.off=np.array(d['offsets'],float)
    o.Q,o.UQ,_=parse_faces(d['faces']); o.UV=np.array(d['uvs'][0]).reshape(-1,2)
    si=np.array(d['skinIndices']);sw=np.array(d['skinWeights'],float);o.W=[]
    if len(si)==4*len(o.ref) and len(sw)==len(si): o.W=reduce_skin(si.reshape(-1,4),sw.reshape(-1,4))
    if len(o.W)!=len(o.ref):
        o.W=np.zeros((len(o.ref),len(BONES))); o.W[:,BI['head']]=1
    o.dele=np.array(d['metadata']['deleteVerts']).astype(bool); o.part=mkpart(o.Q,o.UQ,o.UV,o.W); o.name=b
    o.dir=f'{DATA}/proxies/{path}/textures'
    PROX[path]=o; return o
def fit(o,V,s):
    return np.einsum('ijk,ij->ik',V[o.ref],o.wt)+o.off*0.1*np.asarray(s)

bodyQ=BM==0
def bodypart(dele):
    f=bodyQ & ~dele[BQ].all(1)
    return f

# ---------- Figuren ----------
F='forehead/';N='nose/';M_='mouth/';C='chin/';E_='eyes/';H_='head/';K='cheek/'
PEOPLE={
 # der Boss: gross, breit, Bauch
 'antonio':dict(b=dict(age=.62,muscle=1.0,weight=1.0,height=.53,prop=.25,mods=[(H_+'head-square',.5),(H_+'head-fat-incr',.55),('neck/neck-scale-horiz-incr',1.),('neck/neck-scale-depth-incr',.8),('neck/neck-scale-vert-decr',1.),('neck/neck-trans-down',.4),('neck/neck-double-incr',.55),(N+'nose-scale-horiz-incr',.4),(N+'nose-hump-incr',.25),(C+'chin-width-incr',.7),(K+'l-cheek-volume-incr',.45),('stomach/stomach-pregnant-incr',.92),('torso/torso-scale-horiz-incr',.85),('torso/torso-scale-depth-incr',.5),('torso/torso-muscle-pectoral-incr',.7),('armslegs/l-upperarm-muscle-incr',1.),('armslegs/l-upperarm-shoulder-muscle-incr',1.),('armslegs/l-upperarm-scale-horiz-incr',.35),('armslegs/l-lowerarm-muscle-incr',1.),('armslegs/l-hand-scale-incr',.35),('eyebrows/eyebrows-trans-down',.45),('eyebrows/eyebrows-angle-down',.25)]),
   suit='clothes/male_casualsuit04',shoes='clothes/shoes01',brow='eyebrow001',vest=1,shell='buzz+goateeL',skin='middleage_caucasian_male'),
 'angelo':dict(b=dict(age=.47,muscle=.72,weight=.42,height=.52,prop=.75,mods=[(H_+'head-square',.42),(H_+'head-rectangular',.25),(H_+'head-fat-decr',.55),(K+'l-cheek-bones-incr',.85),(K+'l-cheek-inner-decr',.55),(K+'l-cheek-volume-decr',.3),(C+'chin-width-incr',.45),(C+'chin-prominent-incr',.55),(C+'chin-height-incr',.25),(C+'chin-bones-incr',.8),(C+'chin-jaw-drop-incr',.35),(N+'nose-greek-incr',.35),(N+'nose-scale-horiz-decr',.25),('eyebrows/eyebrows-trans-down',.7),('eyebrows/eyebrows-angle-down',.25),(E_+'l-eye-height2-decr',.4),(E_+'l-eye-corner2-up',.35),(M_+'mouth-lowerlip-volume-incr',.3),('neck/neck-scale-horiz-incr',.35),('torso/torso-vshape-incr',.5)]),
   suit='clothes/male_casualsuit04',shoes='clothes/shoes05',brow='eyebrow001',vest=1,hair='mod',glasses=1,skin='young_caucasian_male'),
 'mattiaP':dict(b=dict(age=.235,muscle=.45,weight=.45,height=.50,prop=.6,mods=[(H_+'head-round',.3),(E_+'l-eye-scale-incr',.25),(M_+'mouth-angles-up',.3)]),
   suit='clothes/male_casualsuit02',shoes='clothes/shoes06',brow='eyebrow009',hair='curtain',skin='young_caucasian_male'),
 'mattiaG':dict(b=dict(age=.50,muscle=.62,weight=.48,height=.50,prop=.7,mods=[(H_+'head-rectangular',.4),(C+'chin-prominent-incr',.35),(N+'nose-greek-incr',.4)]),
   suit='clothes/male_casualsuit04',shoes='clothes/shoes01',brow='eyebrow001',vest=1,hair='hair/short01',shell='stubble',skin='young_caucasian_male'),
 'michelangelo':dict(b=dict(age=.60,muscle=.42,weight=.72,height=.38,prop=.3,mods=[(H_+'head-round',.7),(H_+'head-fat-incr',.6),(K+'l-cheek-volume-incr',.7),(N+'nose-volume-incr',.6),(N+'nose-point-width-incr',.5),(M_+'mouth-scale-horiz-incr',.4),(M_+'mouth-angles-up',.6),('stomach/stomach-pregnant-incr',.3)]),
   suit='clothes/male_casualsuit06',shoes='clothes/shoes04',brow='eyebrow006',hair='back',glasses=3,beard='mustache',apron=1,skin='middleage_caucasian_male'),
 'armando':dict(b=dict(age=.62,muscle=.84,weight=.90,height=.49,prop=.4,mods=[(H_+'head-rectangular',.4),(H_+'head-square',.3),(H_+'head-fat-incr',.4),(N+'nose-scale-vert-incr',.3),(N+'nose-hump-incr',.6),(M_+'mouth-angles-down',.4),('neck/neck-scale-horiz-incr',.8),('neck/neck-scale-depth-incr',.4),('stomach/stomach-pregnant-incr',.68),('torso/torso-scale-horiz-incr',.60),('torso/torso-scale-depth-incr',.35),('armslegs/l-upperarm-muscle-incr',.8),('armslegs/l-lowerarm-muscle-incr',.6)]),
   suit='clothes/male_worksuit01',shoes='clothes/shoes03',brow='eyebrow001',shell='grey+mustache',skin='middleage_caucasian_male'),
 'lugrosso':dict(b=dict(age=.58,muscle=.72,weight=.74,height=.52,prop=.3,mods=[(H_+'head-square',.7),(H_+'head-fat-incr',.3),('neck/neck-scale-horiz-incr',.6),(C+'chin-width-incr',.6),(N+'nose-scale-horiz-incr',.7),('eyebrows/eyebrows-trans-down',.6),('stomach/stomach-pregnant-incr',.25)]),
   suit='clothes/male_casualsuit04',shoes='clothes/shoes03',brow='eyebrow001',vest=1,shell='fullbeard',skin='middleage_caucasian_male'),
 'flo':dict(b=dict(gender=0,age=.52,muscle=.5,weight=.48,height=.50,prop=.8,mods=[(H_+'head-oval',.6),(E_+'l-eye-scale-incr',.25),(M_+'mouth-angles-up',.45),(M_+'mouth-upperlip-volume-incr',.4),(M_+'mouth-lowerlip-volume-incr',.4)]),
   suit='clothes/female_casualsuit01',shoes='clothes/shoes05',brow='eyebrow009',hair='long',skin='young_caucasian_female'),
 'nonna':dict(b=dict(gender=0,age=.95,muscle=.3,weight=.68,height=.34,prop=.2,mods=[(H_+'head-round',.6),(N+'nose-hump-incr',.5),(N+'nose-point-down',.4),(M_+'mouth-angles-up',.4)]),
   suit='clothes/female_elegantsuit01',shoes='clothes/shoes03',brow='eyebrow006',hair='hair/ponytail01',skin='old_caucasian_female'),
 'maresciallo':dict(b=dict(age=.68,muscle=.5,weight=.56,height=.46,prop=.5,mods=[(H_+'head-square',.4),(C+'chin-prominent-incr',.4),(N+'nose-scale-vert-incr',.3)]),
   suit='clothes/male_elegantsuit01',shoes='clothes/shoes03',brow='eyebrow001',shell='sides+mustache',cap=1,skin='middleage_caucasian_male'),
 'rocco':dict(b=dict(age=.56,muscle=.72,weight=.46,height=.55,prop=.5,mods=[(H_+'head-invertedtriangular',.5),(H_+'head-square',.4),(K+'l-cheek-bones-incr',.8),(C+'chin-prominent-incr',.8),(N+'nose-hump-incr',.7),('eyebrows/eyebrows-angle-down',1),('eyebrows/eyebrows-trans-down',.7),(M_+'mouth-angles-down',.7),('torso/torso-vshape-incr',.5)]),
   suit='clothes/male_casualsuit05',shoes='clothes/shoes03',brow='eyebrow001',hair='quiff',shell='evil',skin='middleage_caucasian_male'),
 'vipera':dict(b=dict(age=.5,muscle=.62,weight=.44,height=.47,prop=.5,mods=[(H_+'head-diamond',.6),(N+'nose-hump-incr',.5),(M_+'mouth-angles-down',.6),('eyebrows/eyebrows-angle-down',.8)]),
   suit='clothes/male_casualsuit04',shoes='clothes/shoes03',brow='eyebrow001',vest=1,shell='bandana+stubble',skin='young_caucasian_male'),
 'viperaG':dict(b=dict(age=.55,muscle=.6,weight=.70,height=.50,prop=.3,mods=[(H_+'head-fat-incr',.8),(H_+'head-square',.6),(N+'nose-scale-horiz-incr',.6),('eyebrows/eyebrows-angle-down',.8),('stomach/stomach-pregnant-incr',.3)]),
   suit='clothes/male_casualsuit04',shoes='clothes/shoes03',brow='eyebrow001',vest=1,shell='mohawk+stubble',skin='middleage_caucasian_male'),
 'bikerA':dict(b=dict(age=.66,muscle=.55,weight=.66,height=.47,prop=.4,mods=[(H_+'head-round',.4),('stomach/stomach-pregnant-incr',.25)]),
   suit='clothes/male_casualsuit04',shoes='clothes/shoes03',brow='eyebrow006',vest=1,shell='bandana+fullbeard',skin='middleage_caucasian_male'),
 'bikerB':dict(b=dict(gender=0,age=.52,muscle=.6,weight=.5,height=.55,prop=.7,mods=[(H_+'head-oval',.4)]),
   suit='clothes/female_casualsuit01',shoes='clothes/shoes03',brow='eyebrow009',hair='hair/ponytail01',skin='middleage_caucasian_female'),
}

# --- Skalpzonen am Grundkopf (unabhaengig von der Figur) ---
def region_masks():
    V=BV*0.1; used=np.unique(BQ[bodyQ]); 
    hd=np.zeros(len(V),bool); hd[used]=BW[used,BI['head']]>.5
    P=V; n=vnormals(V,BQ[bodyQ])
    eyeL=V[JI['eye.L____head']].mean(0); mouth=V[JI['oris05____tail']].mean(0); 
    chinv=V[991]; ear=None
    top=P[hd][:,1].max(); zf=P[hd][:,2].max(); zb=P[hd][:,2].min()
    return V,n,hd,eyeL,mouth,top,zf,zb
RV,RN,RHD,EYE,MOUTH,TOP,ZF,ZB=region_masks()
print('eye',EYE,'mouth',MOUTH,'top',TOP,'zf',ZF,'zb',ZB)
def sstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# Ohr-Vertices finden: seitlich abstehend
def scalp_density():
    x,y,z=RV[:,0],RV[:,1],RV[:,2]; ax=np.abs(x)
    zc=(ZF+ZB)/2
    # Haarlinie: vorne hoch, an den Schlaefen Ecken, hinten bis Nacken
    f=(z-ZB)/(ZF-ZB)      # 0 hinten .. 1 vorne
    hl=np.where(f>.42, EYE[1]+.066-.02*sstep(.045,.075,ax)+ (f-.42)*.0, 0)
    line=np.interp(f,[0,.18,.32,.42,.50,.58,.68,.80,1],[EYE[1]-.105,EYE[1]-.095,EYE[1]-.055,EYE[1]-.022,EYE[1]-.03,EYE[1]+.012,EYE[1]+.045,EYE[1]+.060,EYE[1]+.064])
    d=sstep(-.006,.008,y-line)
    return d*RHD
def ear_mask():
    x,y,z=RV[:,0],RV[:,1],RV[:,2]; f=(z-ZB)/(ZF-ZB)
    # Ohren: |x| groesser als Kopfbreite bei dieser Hoehe
    hw=np.interp(y,[EYE[1]-.06,EYE[1],EYE[1]+.05],[.066,.0735,.0755])
    return RHD&(np.abs(x)>hw)&(y<EYE[1]+.035)&(y>EYE[1]-.065)&(f>.25)&(f<.62)
EARS=ear_mask(); SCALP=scalp_density()*(~EARS)
def face_density(kind):
    x,y,z=RV[:,0],RV[:,1],RV[:,2]; ax=np.abs(x); f=(z-ZB)/(ZF-ZB); my=MOUTH[1]; d=np.zeros(len(x))
    lip=np.exp(-((ax/.027)**4+((y-my-.001)/.0095)**4))      # Lippen frei lassen
    up=(y-my)
    front=sstep(.62,.72,f)
    mus=sstep(.0075,.0105,up)*(1-sstep(.0150,.0180,up+ax*.12))*(1-sstep(.027,.034,ax))*front
    side=sstep(.022,.026,ax)*(1-sstep(.032,.038,ax))*(1-sstep(.006,.012,up))*sstep(-.050,-.044,up)*front       # Verbindung Schnauz-Kinn
    chin=(1-sstep(.022,.029,ax))*(1-sstep(-.0155,-.0125,up))*sstep(-.066,-.052,up)*front
    soul=(1-sstep(.004,.007,ax))*(1-sstep(-.010,-.0085,up))*sstep(-.022,-.018,up)*front
    jawline=np.interp(f,[.35,.5,.62,.75,.9,1],[my+.055,my+.045,my+.018,my+.006,my-.006,my-.008])
    jaw=(1-sstep(-.004,.006,y-jawline))*sstep(-.095,-.075,up)*sstep(.36,.42,f)
    if kind=='mustache': d=mus
    elif kind=='goatee': d=np.maximum.reduce([mus,chin,side*.95,soul])
    elif kind=='full': d=np.maximum.reduce([mus,chin,jaw,side,soul])
    elif kind=='stubble': d=np.maximum.reduce([mus*.9,chin*.9,jaw*.8,side*.8])
    elif kind=='evil': d=np.maximum.reduce([chin*(1-sstep(.010,.014,ax)),mus*sstep(.006,.010,ax),side*.0])
    return d*RHD*(1-np.clip(lip*1.3,0,1))*(~EARS)
def shell_part(dens,layers,length,sel_thr=.08):
    """Fell-Schichten: Dichte in color.r, Schicht in color.g"""
    q=bodyQ&(dens[BQ].max(1)>sel_thr)
    Q=BQ[q];UQ=BUQ[q]; return Q,UQ,q
OUTP={}   # name -> topology
CH={}
def add_topo(name,part,extra=None):
    if name in OUTP: return
    OUTP[name]=dict(uv=part.uv,w=part.w,q=part.q,src=part.src,extra=extra)

def fur(V,NB,dens,layers,length,comb=(0,0,0),name='fur',thr=.08,tex=60.):
    q=bodyQ&(dens[BQ].max(1)>thr); Q=BQ[q]; ids,inv=np.unique(Q,return_inverse=True); Q=inv.reshape(-1,4)
    P=V[ids];Nn=NB[ids];D=dens[ids];W=BW[ids]
    # UV fuer das Haarmuster: Kugelkoordinaten am Kopf
    c=np.array([0,EYE[1]+.02,(ZF+ZB)/2]); R=RV[ids]-c
    uv=np.stack([np.arctan2(R[:,0],R[:,2])*.095*tex/6,R[:,1]*tex/6*1.0],1)
    return dict(p=P,n=Nn,uv=uv,w=W,d=D,q=Q,lay=layers,len=length,comb=comb)

def grid_strip(P,W2,side,uv0,uv1):
    """Haarstraehne: Mittellinie P(n,3), Breite W2(n), Seitenvektor"""
    n=len(P); L=P-side*W2[:,None]; R=P+side*W2[:,None]
    v=np.concatenate([L,R]); t=np.linspace(0,1,n)
    uv=np.concatenate([np.stack([np.full(n,uv0),1-t],1),np.stack([np.full(n,uv1),1-t],1)])
    q=np.array([[i,i+n,i+n+1,i+1] for i in range(n-1)])
    return v,uv,q
def hair_cards(V,NB,style):
    """Frisuren aus Haarkarten: jede Straehne folgt einem Richtungsfeld ueber dem Schaedel"""
    r=np.random.default_rng({'mod':11,'curtain':5,'quiff':9,'back':21,'long':33}[style])
    used=np.unique(BQ[bodyQ]); hd=used[RHD[used]]; hc=V[hd]
    ey=V[JI['eye.L____head']].mean(0); k=(hc[:,1].max()-ey[1])/(TOP-EYE[1])     # Groesse gegen Grundkopf
    cen=np.array([0,ey[1]+.030*k,(hc[:,2].max()+hc[:,2].min())/2-.006*k]); 
    # glatte Radius-Karte des Kopfes (Laenge/Breite)
    NA,NE=72,36; d=hc-cen; l=np.linalg.norm(d,axis=1); az=np.arctan2(d[:,0],d[:,2]); el=np.arcsin(np.clip(d[:,1]/l,-1,1)); lw=np.where(EARS[hd],.93,1.)*l
    R=np.zeros((NE,NA)); dirs=d/l[:,None]
    for i in range(NE):
        for j in range(NA):
            e=(i+.5)/NE*np.pi-np.pi/2; a_=(j+.5)/NA*2*np.pi-np.pi; u=np.array([np.cos(e)*np.sin(a_),np.sin(e),np.cos(e)*np.cos(a_)])
            c=dirs@u; w=np.exp((c-1)*420)+1e-30; R[i,j]=(w*lw).sum()/w.sum()
    def rad(q):
        v=q-cen; L_=np.linalg.norm(v); e=np.arcsin(np.clip(v[1]/L_,-1,1)); a_=np.arctan2(v[0],v[2]); y=(e+np.pi/2)/np.pi*NE-.5; x=(a_+np.pi)/(2*np.pi)*NA-.5
        y0=int(np.clip(np.floor(y),0,NE-2)); fy=np.clip(y-y0,0,1); x0=int(np.floor(x)); fx=x-x0; x0%=NA; x1=(x0+1)%NA
        return L_,v/L_,(R[y0,x0]*(1-fx)+R[y0,x1]*fx)*(1-fy)+(R[y0+1,x0]*(1-fx)+R[y0+1,x1]*fx)*fy
    # Wurzeln gleichmaessig auf der Kopfhaut
    F_=BQ[bodyQ]; F_=F_[SCALP[F_].min(1)>.5]; ar=np.linalg.norm(np.cross(V[F_[:,2]]-V[F_[:,0]],V[F_[:,3]]-V[F_[:,1]]),axis=1)
    N_=dict(mod=700,curtain=760,quiff=560,back=720,long=600)[style]; pick=r.choice(len(F_),N_,p=ar/ar.sum()); order=np.argsort(V[F_[pick]].mean(1)[:,1]); pick=pick[order]
    top=hc[:,1].max(); px={'curtain':-.012*k,'long':.016*k}.get(style,0)     # Scheitel: Mitte, leicht versetzt
    ps=[];uvs=[];qs=[];ns=[];ws=[];cs=[];off=0; M=13 if style=='long' else 9
    if style=='long':
        z_=used[(V[used][:,1]>ey[1]-.42*k)&(V[used][:,1]<ey[1]-.02*k)]; vu=V[z_]; nu=NB[z_]
    for n_i,fi in enumerate(pick):
        w4=r.dirichlet(np.ones(4)); p=(V[F_[fi]]*w4[:,None]).sum(0); ref=(RV[F_[fi]]*w4[:,None]).sum(0)
        f=(ref[2]-ZB)/(ZF-ZB); u=ref[1]-EYE[1]; x=p[0]; sd=1. if x>px else -1.
        layer=(n_i/N_); depth=.0035+.0125*r.random()       # wie weit aussen die Straehne liegt
        if style=='back' and abs(ref[0])>.060 and u<.022: continue
        ds=(.0125 if style!='back' else .0112)*k; pts=[]; q=p.copy(); stopy=None; vol=0
        if style=='mod':
            if u>.050 and f>.30: kind='top'; stopy=ey[1]+(.026+r.uniform(-.008,.010))*k; vol=.017
            elif f>.40: kind='side'; stopy=ey[1]-(.030+r.uniform(-.006,.014))*k; vol=.010
            else: kind='back'; stopy=ey[1]-(.098+r.uniform(-.008,.010))*k; vol=.013
        elif style=='curtain':
            if u>.040 and f>.34: kind='top'; stopy=ey[1]-(.012+r.uniform(-.014,.016))*k if f>.62 else ey[1]-(.036+r.uniform(-.008,.010))*k; vol=.022
            elif f>.40: kind='side'; stopy=ey[1]-(.038+r.uniform(-.008,.008))*k; vol=.015
            else: kind='back'; stopy=ey[1]-(.094+r.uniform(-.008,.010))*k; vol=.018
        elif style=='back': kind='swept'; vol=.010 if u>.045 else .003; depth*=.55
        elif style=='long': kind='long'; vol=.020; stopy=ey[1]-(.305+r.uniform(-.045,.040)-(.05 if f>.62 else 0))*k
        else:
            if u>.052 and f>.52 and abs(ref[0])<.058: kind='quiff'; vol=.050
            else: kind='slick'; vol=.006
        jit=r.normal(0,.10); steps={'top':22,'back':22,'side':22,'quiff':15,'long':46,'swept':7 if u>.03 else 4}.get(kind,9); wph=r.uniform(0,6.28); wam=r.uniform(.4,1.)
        for j in range(steps):
            if kind=='long' and pts and pts[-1][1]<ey[1]-.012*k:   # sotto le orecchie la ciocca cade libera e gira attorno a collo e spalle
                q=pts[-1]; s_=(ey[1]-q[1])/k; out=np.array([q[0]-cen[0],0,q[2]-cen[2]]); out/=np.linalg.norm(out)+1e-9; tg=np.array([-out[2],0,out[0]])
                zs=1. if f>.43 else -1.; D_=np.array([-np.sign(q[0])*((.30 if zs>0 else .9)*sstep(.072,.105,abs(q[0])/k)),-1.,zs*((.10 if zs>0 else .05)+(.62 if zs>0 else .9*sstep(.055,.085,abs(q[0])/k))*sstep(.10,.15,s_)*(1-sstep(.185,.225,s_)))])+tg*math.sin(wph+s_*34)*.20*wam; D_/=np.linalg.norm(D_); q=q+D_*ds
                dd2=((vu-q)**2).sum(1); ii=np.argpartition(dd2,6)[:6]; dn=np.sqrt(dd2[ii]); wn=1/(dn+1e-4); vn=(vu[ii]*wn[:,None]).sum(0)/wn.sum(); nn_=(nu[ii]*wn[:,None]).sum(0); nn_/=np.linalg.norm(nn_); gap=float((q-vn)@nn_); need=(.020+.016*depth/.016)*(1 if s_>.11 else .8)
                if gap<need: q=q+nn_*(need-gap); q[2]+=zs*.007*k*max(0,nn_[1])
                pts.append(q)
                if q[1]<stopy: break
                continue
            L_,dd,rr=rad(q); t=j/(steps-1)
            if kind=='quiff':
                g=(f-.52)/.48; o=depth*.6+k*(.012+.056*g+.012*r.random()*0)*math.sin(min(1,t*1.25+.12)*math.pi*.80)**.8
            elif kind=='slick': o=depth*.55+vol*k*math.sin(math.pi*t)
            elif kind=='swept': o=depth*.75+vol*k*math.sin(math.pi*min(1,.18+t*.72))*(.55+.6*sstep(.45,.95,f))
            else:
                run=min(1,j/7.); o=depth+vol*k*(math.sin(min(1,run)*math.pi*.5))*(1. if kind!='side' else .9)*((1-.35*max(0,t-.5)*2) if style!='mod' else (1-.80*sstep(ey[1]+.075*k,ey[1]+.035*k,q[1]) if kind=='top' else 1-.3*t))
                if style=='curtain' and kind=='top': o+=k*.007*math.exp(-((abs(q[0]-px)-.020)/.022)**2)*sstep(.45,.7,f)
            pos=cen+dd*(rr+o); pts.append(pos)
            if stopy is not None and pos[1]<stopy and j>3: break
            up_=dd
            if style=='mod':
                if kind=='top': D_=np.array([q[0]*3.2/k*.35+jit*.5,-.05,1.])
                elif kind=='side': D_=np.array([0,-1.,.52+jit*.5])
                else: D_=np.array([sd*.25*abs(q[0])/.05+jit*.4,-1.,-.12])
            elif style=='curtain':
                fr=sstep(.5,.85,f)
                if kind=='top': D_=np.array([sd*(1.-.35*t),-.12-.75*t,.30*fr+.10+jit*.4-.55*t*fr*0])
                elif kind=='side': D_=np.array([0,-1.,.22+jit*.5])
                else: D_=np.array([sd*.30*abs(q[0])/.05+jit*.4,-1.,-.12])
            elif kind=='long':
                fr=sstep(.5,.85,f); D_=np.array([sd*(1.-.5*t*2),-.18-2.2*t,.22*fr-.10+jit*.35]) if u>.035 else np.array([sd*.15+jit*.2,-1.,-.10+.25*fr])
            elif kind=='swept': D_=np.array([q[0]*.9+jit*.22,.06 if u>.05 else (-.30 if f>.3 else -.95),-1.])
            elif kind=='quiff': D_=np.array([-q[0]*2.0+jit*.12,.05,-1.])
            else: D_=np.array([jit*.15,-.22 if u<.05 else .0,-1.])
            D_=D_-up_*np.dot(D_,up_); D_/=np.linalg.norm(D_)+1e-9; q=cen+dd*rr+D_*ds
        pts=np.array(pts); 
        if len(pts)<4: continue
        # auf M Punkte umrechnen
        sl=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]); tt=np.linspace(0,sl[-1],M); pts=np.stack([np.interp(tt,sl,pts[:,c]) for c in range(3)],1)
        tang=np.gradient(pts,axis=0); rd=pts-cen; rd/=np.linalg.norm(rd,axis=1,keepdims=True); side=np.cross(tang,rd); side/=np.linalg.norm(side,axis=1,keepdims=True)+1e-9
        wv={'quiff':.0135,'swept':.0098,'long':.0135}.get(kind,.0125)*k*(1+.35*r.random())*np.interp(np.linspace(0,1,M),np.linspace(0,1,9),np.array([.8,1,1.05,1.08,1.05,1,.9,.72,.42])); a_=r.integers(0,4)/4
        Lp=pts-side*wv[:,None]-rd*.0012;Rp=pts+side*wv[:,None]-rd*.0012; v=np.concatenate([Lp,Rp]); tv=np.linspace(0,1,M)
        uv=np.concatenate([np.stack([np.full(M,a_+.012),1-tv],1),np.stack([np.full(M,a_+.238),1-tv],1)]); q_=np.array([[i,i+M,i+M+1,i+1] for i in range(M-1)])
        nn=v-cen; nn[:,1]=np.where(nn[:,1]<0,nn[:,1]*(.15 if style=='long' else 1),nn[:,1]); nn/=np.linalg.norm(nn,axis=1,keepdims=True); nn=nn+np.concatenate([-side,side])*.35; nn/=np.linalg.norm(nn,axis=1,keepdims=True)
        ps.append(v);uvs.append(uv);qs.append(q_+off);ns.append(nn);off+=len(v)
        w=np.zeros((len(v),len(BONES))); hw=sstep(ey[1]-.20*k,ey[1]-.06*k,v[:,1]) if kind=='long' else np.ones(len(v)); w[:,BI['head']]=hw; w[:,BI['chest']]=1-hw; ws.append(w)
        sh=.62+.38*(depth/.016)*(.7+.3*r.random()); ms=(r.uniform(.55,1.) if r.random()<.40 else r.uniform(0,.12)) if style=='long' else 0; tl=np.linspace(0,1,M)
        cs.append(np.stack([np.full(len(v),sh),np.concatenate([np.linspace(.35,1,M)]*2),np.concatenate([np.clip(ms*(.30+1.1*tl)+(.22*tl**2 if style=='long' else 0),0,1)]*2)],1))
    return dict(p=np.concatenate(ps),n=np.concatenate(ns),uv=np.concatenate(uvs),w=np.concatenate(ws),c=np.concatenate(cs),q=np.concatenate(qs),M=M)

def clip(P,W,U,T,f):
    """Dreiecke T an f>=0 abschneiden"""
    P=list(P);W=list(W);U=list(U);f=list(f);out=[];cache={}
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k in cache: return cache[k]
        t=f[a]/(f[a]-f[b]); P.append(P[a]+(P[b]-P[a])*t);W.append(W[a]+(W[b]-W[a])*t);U.append(U[a]+(U[b]-U[a])*t);f.append(0.); cache[k]=len(P)-1; return cache[k]
    for tr in T:
        poly=[]
        for i in range(3):
            a,b=tr[i],tr[(i+1)%3]
            if f[a]>=0: poly.append(a)
            if (f[a]>0 and f[b]<0) or (f[a]<0 and f[b]>0): poly.append(cut(a,b))
        for i in range(1,len(poly)-1): out.append((poly[0],poly[i],poly[i+1]))
    return np.array(P),np.array(W),np.array(U),np.array(out)
def compact(P,W,U,T):
    u,inv=np.unique(T,return_inverse=True); return P[u],W[u],U[u],inv.reshape(-1,3)
def tri_normals(P,T):
    n=np.zeros_like(P);fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def components(Q,n):
    par=np.arange(n)
    def fd(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for q in Q:
        r=fd(q[0])
        for k in q[1:]:
            par[fd(k)]=r
    return np.array([fd(i) for i in range(n)])
def shirt_mask(o):
    if hasattr(o,'shirt'): return o.shirt
    c=components(o.Q,len(o.ref)); arm=o.W[:,[BI['armL'],BI['armR'],BI['clavL'],BI['clavR'],BI['chest']]].sum(1)
    o.shirt=np.zeros(len(c),bool)
    for k in np.unique(c):
        m=c==k
        if arm[m].mean()>.25: o.shirt|=m
    return o.shirt
def vest(o,CV,J,kind='vest'):
    sm=shirt_mask(o); Q=o.Q[sm[o.Q].all(1)]; T=tris(Q)
    P,W,U,T=compact(CV,o.W,np.zeros((len(CV),2)),T)
    # doppelte Lagen (Saum innen) weg: nur aeussere Flaechen
    n=tri_normals(P,T)
    armw=W[:,BI['armL']]+W[:,BI['armR']]+W[:,BI['foreL']]+W[:,BI['foreR']]
    sx=abs(J[BI['armL']][0]); 
    f=np.minimum(.42-armw, (sx*1.02-np.abs(P[:,0]))*6)
    P,W,U,T=clip(P,W,U,T,f); P,W,U,T=compact(P,W,U,T); n=tri_normals(P,T)
    yN=J[BI['neck']][1]; yH=J[BI['hips']][1]; H=yN-yH
    t=(P[:,1]-yH)/H
    zc=J[BI['chest']][2]
    if kind=='vest':
        op=.022*(sx/.17)+ .055*sstep(.55,1.05,t)*(sx/.17)
        f=np.where(P[:,2]>zc+.01,np.abs(P[:,0])-op,1.)
        neck=np.where(P[:,2]>zc-.09,1,1)
        f=np.minimum(f,np.where(P[:,2]<=zc+.01,(yN+.028-P[:,1]),1.)*1.0)
        P,W,U,T=clip(P,W,U,T,f)
    else: # Schuerze: nur vorne
        f=np.minimum((P[:,2]-(zc+.03)),yN-.10-P[:,1]); P,W,U,T=clip(P,W,U,T,f)
    P,W,U,T=compact(P,W,U,T); n=tri_normals(P,T)
    lo=P[:,1].min(); 
    th=.013*(sx/.17)+.004
    P2=P+n*th
    # Weste leicht nach unten verlaengern
    b=sstep(lo+.10,lo,P[:,1]); P2[:,1]-=b*.035
    # planare UV: Ruecken u 0-.5 , vorne .5-1
    bk=n[:,2]<-0.02
    wx=sx*1.22
    # je Dreieck eine Seite waehlen -> Vertices verdoppeln
    side=(n[T][:,:,2].mean(1)<0).astype(int)
    keyv=T*2+side[:,None]; u,inv=np.unique(keyv,return_inverse=True); vid=u//2; sd=u%2; T2=inv.reshape(-1,3)
    Pp=P2[vid];Np=n[vid];Wp=W[vid]
    y0=lo-.035;y1=P2[:,1].max()
    uu=np.clip(Pp[:,0]/wx*.5+.5,0,1); uu=np.where(sd==1,(1-uu)*.5,.5+uu*.5)
    uv=np.stack([uu,(Pp[:,1]-y0)/(y1-y0)],1)
    # Rand mit Dicke
    from collections import Counter
    ec=Counter()
    for t_ in T: 
        for a,b_ in((t_[0],t_[1]),(t_[1],t_[2]),(t_[2],t_[0])): ec[(a,b_)]+=1
    bd=[(a,b_) for (a,b_) in ec if (b_,a) not in ec]
    nP=len(Pp); m={}
    exP=[];exN=[];exW=[];exU=[];ex=[]
    for a,b_ in bd:
        i=nP+len(exP)
        for v_,inn in((a,0),(b_,0),(b_,1),(a,1)):
            exP.append(P2[v_]-n[v_]*(th*.9 if inn else 0)); exN.append(n[v_]*.6+np.array([0,-.3,0])); exW.append(W[v_]); exU.append([.004,.004])
        ex+= [(i,i+2,i+1),(i,i+3,i+2)]
    Pp=np.concatenate([Pp,np.array(exP)]);Np=np.concatenate([Np,np.array(exN)]);Wp=np.concatenate([Wp,np.array(exW)]);uv=np.concatenate([uv,np.array(exU)]);T2=np.concatenate([T2,np.array(ex)])
    return dict(p=Pp,n=Np,uv=uv,w=Wp,t=T2)

EYEP=proxy('eyes/Low-Poly'); LASH=proxy('eyelashes/eyelashes02')
morphs={'blink':[('eye-left-closure',1),('eye-right-closure',1)],'open':[('mouth-open',1)],'smile':[('mouth-corner-puller',1)],'angry':[('eyebrows-left-down',1),('eyebrows-right-down',1),('nose-compression',.5)],'up':[('eyebrows-left-up',1),('eyebrows-right-up',1)]}
MD={}
for k,l in morphs.items():
    d=np.zeros_like(BV)
    for n,w in l: tgt(d,'expression/units/caucasian/'+n,w)
    MD[k]=d*0.1
REF=body(age=.5); HB=headsize(REF); HTREF=REF[np.unique(BQ[bodyQ])][:,1].max()
uni=np.zeros(len(BV),bool)
out={'bones':BONES,'parents':PAR,'topo':{},'chars':{}}; arrays={}
def save(name,**k):
    np.savez(f'{OUT}/{name}.npz',**k)
for name,c in PEOPLE.items():
    kw=dict(c['b']); V=body(**kw); J=joints(V); NB=vnormals(V,BQ[bodyQ]); hs=headsize(V)/HB; ht=V[np.unique(BQ[bodyQ])][:,1].max(); s=ht/HTREF
    s=max(.7,min(1.15,s))
    o=proxy(c['suit']); sh=proxy(c['shoes']); dele=o.dele|sh.dele
    f=bodypart(dele); tn='skin_'+o.name+('_'+sh.name if o.name.startswith('female_e') else '')
    bp=mkpart(BQ[f],BUQ[f],BUV,BW); parts={}
    P=V[bp.src]; parts['skin']=dict(topo=tn,p=P,n=NB[bp.src])
    if tn not in OUTP: OUTP[tn]=dict(src=bp.src,uv=bp.uv,w=bp.w,q=bp.q,m={k:(MD[k][bp.src]) for k in MD}); 
    def put(key,pr,scale,noff=0):
        X=fit(pr,V,scale); n=vnormals(X,pr.Q); 
        if noff: X=X+n*noff
        tnm=pr.name
        if tnm not in OUTP: OUTP[tnm]=dict(tex=pr.dir,uv=pr.part.uv,w=pr.part.w,q=pr.part.q)
        parts[key]=dict(topo=tnm,p=X[pr.part.src],n=n[pr.part.src]); return X
    SX=put('suit',o,s); put('shoes',sh,s); put('eyes',EYEP,hs); put('lash',LASH,hs); put('brow',proxy('eyebrows/'+c['brow']),hs)
    # Zaehne+Zunge aus Helfern
    tq=np.isin(BM,[MN.index('helper-upper-teeth'),MN.index('helper-lower-teeth'),MN.index('helper-tongue')])
    tp=mkpart(BQ[tq],BUQ[tq],BUV,BW)
    if 'teeth' not in OUTP: 
        isT=np.isin(tp.src,np.unique(BQ[BM==MN.index('helper-tongue')])); OUTP['teeth']=dict(uv=np.stack([np.where(isT,.75,.25),np.full(len(isT),.5)],1),w=tp.w,q=tp.q,m={k:MD[k][tp.src] for k in MD})
    parts['teeth']=dict(topo='teeth',p=V[tp.src],n=vnormals(V,BQ[tq])[tp.src])
    if c.get('hair','').startswith('hair/'): put('hair',proxy(c['hair']),hs)
    elif c.get('hair'):
        g=hair_cards(V,NB,c['hair']); parts['cards']=dict(own=1,**g)
    if c.get('vest'): parts['vest']=dict(own=1,**vest(o,SX,J))
    if c.get('apron'): parts['vest']=dict(own=1,**vest(o,SX,J,'apron'))
    L=[]
    for k in (c.get('shell') or '').split('+')+([c['beard']] if c.get('beard') else []):
        z=RV[:,2];y=RV[:,1];ax=np.abs(RV[:,0]);up=y-EYE[1]
        if k=='buzz': L.append((fur(V,NB,SCALP*(.45+.55*sstep(.02,.07,up)),4,.0062),0))
        if k=='grey': L.append((fur(V,NB,SCALP*(.6+.4*sstep(.0,.05,up)),4,.012,comb=(0,-.002,-.004)),0))
        if k=='sides': L.append((fur(V,NB,SCALP*(1-sstep(.02,.05,up)),4,.007),0))
        if k=='mohawk': L.append((fur(V,NB,SCALP*(1-sstep(.012,.018,ax))*sstep(.03,.05,up),7,.055),0)); L.append((fur(V,NB,SCALP*.42,2,.002),0))
        if k=='goatee': L.append((fur(V,NB,face_density('goatee'),5,.0085,comb=(0,-.004,0)),1)); L.append((fur(V,NB,face_density('stubble')*.55,2,.0016),1))
        if k=='goateeL':
            L.append((fur(V,NB,face_density('goatee')*np.where(up<-.068,np.where(ax<.024,1.,.45),.55),14,.030,comb=(0,-.030,.002)),1)); L[-1][0]['tap']=.5; L.append((fur(V,NB,face_density('stubble')*.42,2,.0014),1))
        if k=='mustache': L.append((fur(V,NB,face_density('mustache'),5,.0095,comb=(0,-.005,.001)),1))
        if k=='fullbeard': L.append((fur(V,NB,face_density('full'),7,.024,comb=(0,-.016,.004)),1))
        if k=='stubble': L.append((fur(V,NB,face_density('stubble')*.62,2,.0022),1))
        if k=='evil': L.append((fur(V,NB,face_density('evil'),5,.010,comb=(0,-.006,.002)),1)); L.append((fur(V,NB,face_density('stubble')*.5,2,.0016),1))
        if k in('bandana','scarf'):
            line=EYE[1]+.052 if k=='bandana' else 0
            if k=='bandana': d=((y>EYE[1]+.030+.022*sstep(ZF-.13,ZF-.04,z))&RHD&~EARS)
            else: d=(((SCALP>.3)|EARS|((up<.0)&(z<(ZF+ZB)/2+.028)&(RHD|(BW[:,BI['neck']]>.6))&(up>-.13)))&~((z>(ZF+ZB)/2+.045)&(up<.055)))
            q=bodyQ&d[BQ].all(1); Q=BQ[q]; X=V+NB*(.0085 if k=='bandana' else .016)
            if k=='scarf':
                e=EARS; X=np.where(e[:,None],V+NB*.004,X)
            ids,inv=np.unique(Q,return_inverse=True); Q2=inv.reshape(-1,4); Xp=X[ids]
            # glaetten
            nb=[set() for _ in ids]
            for a in Q2:
                for i in range(4): nb[a[i]].add(a[(i+1)%4]); nb[a[(i+1)%4]].add(a[i])
            for it in range(8 if k=='scarf' else 3):
                Xp=np.array([Xp[i]*.4+.6*Xp[list(nb[i])].mean(0) if len(nb[i])>2 else Xp[i] for i in range(len(ids))])
            nn=vnormals(Xp,Q2); Xp=Xp+nn*(.006 if k=='scarf' else .001)
            cc=np.array([0,EYE[1],(ZF+ZB)/2]);R=RV[ids]-cc
            parts['cloth']=dict(own=1,p=Xp,n=nn,uv=np.stack([np.arctan2(R[:,0],R[:,2])/math.pi*2,R[:,1]*8],1),w=BW[ids],q=Q2)
        if k=='bald': pass
    if 'cards' in parts: L.append((fur(V,NB,SCALP*.98,2,.0045),0))
    hair=[g for g,t in L if t==0]; beard=[g for g,t in L if t==1]
    if hair: parts['fur']=dict(own=1,layers=hair)
    if beard: parts['beard']=dict(own=1,layers=beard)
    wr={}
    for sd_ in 'LR':
        a=J[BI['fore'+sd_]];b_=J[BI['hand'+sd_]];ax_=(b_-a)/np.linalg.norm(b_-a);c_=a+(b_-a)*.90;us=np.unique(BQ[bodyQ]);q_=V[us]-c_;al=q_@ax_;m_=(abs(al)<.012)&(np.linalg.norm(q_,axis=1)<.09);pp=q_[m_]-al[m_][:,None]*ax_;ctr=pp.mean(0);wr[sd_]=dict(c=(c_+ctr).tolist(),ax=ax_.tolist(),pts=(pp-ctr).tolist())
    wd=V[np.unique(BQ[bodyQ])]; ys=J[BI['chest']][1]; tw=wd[(abs(wd[:,1]-ys)<.12)&(BW[np.unique(BQ[bodyQ])][:,[BI['chest'],BI['spine'],BI['clavL'],BI['clavR']]].sum(1)>.5)]; girth=[float(np.ptp(tw[:,0])),float(np.ptp(tw[:,2]))]
    CH[name]=dict(girth=girth,wrist=wr,parts=parts,J=J,height=ht,eye=V[JI['eye.L____head']].mean(0),eyeR=V[JI['eye.R____head']].mean(0),mouth=V[JI['oris05____tail']].mean(0),nose=V[JI['special03____tail']].mean(0),hs=hs,skin=c['skin'],suit=o.name,shoes=sh.name,glasses=c.get('glasses',0),cap=c.get('cap',0))
    print(name,'h=%.2f'%ht,'spalle %.2f'%(J[BI['armL']][0]*2),'torace %.2f x %.2f'%tuple(girth),{k:len(v['p']) if 'p' in v else 'fur' for k,v in parts.items()})
import pickle
pickle.dump(dict(topo=OUTP,chars=CH,bones=BONES,par=PAR,masks=dict(scalp=SCALP,stubble=face_density('stubble'),goatee=face_density('goatee'),full=face_density('full'),mustache=face_density('mustache'),evil=face_density('evil')),BQ=BQ[bodyQ],BUQ=BUQ[bodyQ],BUV=BUV),open(f'{OUT}/people.pkl','wb'))
