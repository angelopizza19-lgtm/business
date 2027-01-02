# tl.json + vo.wav dalle prese registrate, senza cambiare velocita' ne' tono
import sys,re,json,difflib,glob;sys.path[:0]=['kit','angelo'];import numpy as np,voice,mkvo
src=open('angelo/mkvo.py').read();i=src.index("L=[");ns={};exec(src[i:src.index("\nimport voice,",i)],ns);L=ns['L']
nz=lambda t:re.sub(r"[^a-zàèéìòù0-9]","",t.lower().replace('cinquecento','500').replace('cento','100').replace('dieci','10').replace('dodici','12').replace('undici','11'))
P={}
for f,wh in(('angelo/prese.log','AM'),('angelo/prese4.log','NC')):
    for l in open(f):
        m=re.match(r'([NAMC]) (\w+) (\d+) ([\d.]+)s ([\d.]+) (?:<([\d.]+)> )?(.*)',l)
        if m and m[1] in wh: P.setdefault(m[2],[]).append((int(m[3]),m[7],float(m[6] or 3.6)))
G={}
for i,w,t,_ in L:
    best=None
    for n,h,q in P.get(i,[]):
        x=np.load(f'angelo/prese/{i}_{n}.npy');x=x/np.abs(x).max();e=np.array([np.abs(x[k:k+240]).max() for k in range(0,len(x),240)]);on=np.where(e>.025)[0];x=x[max(0,on[0]*240-300):on[-1]*240+1600].copy();x[:120]*=np.linspace(0,1,120);x[-500:]*=np.linspace(1,0,500)
        # pause interne oltre 0.32 s accorciate (solo silenzio, voce intatta)
        o=[];run=0
        for k in range(0,len(x),240):
            run=run+1 if np.abs(x[k:k+240]).max()<.012 else 0
            if run<=32:o.append(x[k:k+240])
        x=np.concatenate(o);r=difflib.SequenceMatcher(None,nz(t),nz(h)).ratio();s=r+.25*q-.05*len(x)/24000
        if best is None or s>best[0]: best=(s,n,r,x)
    if best is None: print('MANCA',i);continue
    print(i,w,'presa',best[1],'%.2f %.2fs'%(best[2],len(best[3])/24000),'<<<' if best[2]<.8 else '');x=best[3];G[t]=(x/np.sqrt((x[np.abs(x)>.03]**2).mean())*.1).astype(np.float32)
if len(sys.argv)>1:
    voice.say=lambda t,v,q:G[t]*(.5/max(.5,np.abs(G[t]).max()))
    Z='angelo/';sp=dict(narrator='x',speed=1.0,tail=3.2,crisp=False,caldo=True,lines=[dict(t=t,v='x',pitch=0,sp=1.0,gap=g,db=1 if w=='C' else 0) for _,w,t,g in L]);json.dump(sp,open(Z+'vo.json','w'),ensure_ascii=False,indent=0)
    print('dur',voice.build(sp,Z+'vo.wav',Z+'tl.json'));T=json.load(open(Z+'tl.json'))
    for s,l in zip(T['sents'],L): s['id'],s['who']=l[0],l[1]
    json.dump(T,open(Z+'tl.json','w'),ensure_ascii=False)
