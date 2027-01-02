from sim import *; import itertools,json,time,pandas as pd
D=Data(['2026-12-21','2026-12-22','2026-12-23']); F=np.load('feat/fair.npy').astype(np.float64); TR=D.day<2
rows=[]; t0=time.time()
def go(name,kw,fair=None):
    R=D.run(par(**kw),F if kw.get('use_f') else None); a=R[TR,0]; b=R[~TR,0]; sh=(R[:,1]+R[:,2])
    l,h=ci(a); l2,h2=ci(b)
    rows.append(dict(name=name,**kw,tr=a.mean(),tr_lo=l,tr_hi=h,te=b.mean(),te_lo=l2,te_hi=h2,sh=sh[TR].mean(),ct=100*a.sum()/max(sh[TR].sum(),1),ct_te=100*b.sum()/max(sh[~TR].sum(),1),both=(np.minimum(R[TR,1],R[TR,2])>0).mean(),nk=(np.abs(R[TR,1]-R[TR,2])>1e-6).mean()))
# A) statisch mit Ergaenzung/Stop
for (a,b,rel) in ((500,450,0),(480,480,0),(15,15,1),(25,25,1),(45,45,1),(95,95,1)):
    for cw,cc in ((1e9,9e9),(2,9e9),(10,9e9),(30,9e9),(0,1000),(0,1010),(0,990)):
        for st in (9e9,30,60,120):
            for t1 in (299,120,240):
                go('stat',dict(mode=0,rel=rel,a=a,b=b,cwait=cw,ccap=cc,stop=st,t1=t1))
print('stat',len(rows),time.time()-t0,flush=True)
# B) Dauer-Quoting
for uf in (0,1):
    for h in (0,5,10,20,35,60):
        for sk in (0,5,15,30):
            for im in (20,60,200):
                for vm in (9e9,60):
                    for t1 in (299,200):
                        go('mm',dict(mode=1,use_f=uf,h=h,skew=sk,imax=im,volmax=vm,t1=t1,thr=10,cyc=1e9))
print('mm',len(rows),time.time()-t0,flush=True)
d=pd.DataFrame(rows); d.to_pickle('feat/run4.pkl')
pd.set_option('display.width',300,'display.max_columns',60,'display.max_rows',200)
for n,g in d.groupby('name'):
    print(n,len(g),'positiv im Train',(g.tr>0).sum(),'signifikant',(g.tr_lo>0).sum(),'positiv Test',(g.te>0).sum()); print(g.sort_values('tr',ascending=False).head(12).dropna(axis=1,how='all').round(3).to_string())
