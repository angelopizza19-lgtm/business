import sys; sys.path.insert(0,'src')
from sim import *; import pandas as pd
D=Data(['2026-12-21','2026-12-22','2026-12-23'])
m=np.repeat(np.arange(len(D.out)),np.diff(D.ptr)); o=D.out[m]; pu=D.pu/1000; dr=D.dr; s=D.sz
tk=np.where(dr>0,o-pu,pu-o)*s; fee=0.05*pu*(1-pu)*s
df=pd.DataFrame(dict(m=m,day=D.day[m],tk=tk,fee=fee,s=s,t=(D.t-60000)/1000,p=np.where(dr>0,pu,1-pu),pu=pu,dr=dr,no=np.where(dr>0,pu,1-pu)*s,k=np.minimum((D.t//100).astype(int),3600)))
print('Taker brutto $/Tag',df.tk.sum()/3,'Gebuehren $/Tag',df.fee.sum()/3,'Maker $/Tag',-df.tk.sum()/3,'Umsatz $/Tag',df.no.sum()/3,'Anteile/Tag',s.sum()/3)
g=df.groupby('day')[['tk','fee','no']].sum(); print(g)
x=df.groupby('m').tk.sum().reindex(range(len(D.out))).fillna(0).values; print('Maker je Markt',-x.mean(),'CI',ci(-x),'in ct/Anteil',-100*x.sum()/s.sum())
df['tb']=pd.cut(df.t,[-61,0,1,5,15,60,120,180,240,270,290,300,400]); a=df.groupby('tb',observed=True).agg(maker=('tk',lambda v:-v.sum()/3),fee=('fee',lambda v:v.sum()/3),sh=('s',lambda v:v.sum()/3)); a['maker_ct']=100*a.maker/a.sh; print(a)
df['pb']=pd.cut(df.p,[0,.03,.1,.2,.35,.5,.65,.8,.9,.97,1]); a=df.groupby('pb',observed=True).agg(maker=('tk',lambda v:-v.sum()/3),fee=('fee',lambda v:v.sum()/3),sh=('s',lambda v:v.sum()/3)); a['maker_ct']=100*a.maker/a.sh; print(a)
# Markout: Mitte nach 1s,5s,30s gegenueber Fill-Preis aus Maker-Sicht (ct/Anteil, volumengewichtet), nur Handel im Fenster
mid=(D.bb+D.ba)/2000
w=df[(df.t>=0)&(df.t<295)]
for lag in (0,1,2,5,10,30,60,100,300):
    k=np.minimum(w.k.values+1+lag,3600); f=mid[w.m.values,k]; mo=np.where(w.dr>0,w.pu-f,f-w.pu); print('Markout Maker nach',lag/10,'s:',round(100*np.average(mo,weights=w.s),3),'ct')
w2=w[(w.pu>.1)&(w.pu<.9)]
for lag in (0,1,2,5,10,30,60,100,300):
    k=np.minimum(w2.k.values+1+lag,3600); f=mid[w2.m.values,k]; mo=np.where(w2.dr>0,w2.pu-f,f-w2.pu); print(' 10-90%: nach',lag/10,'s:',round(100*np.average(mo,weights=w2.s),3),'ct')
print('groessenklassen'); df['sb']=pd.cut(df.s,[0,5,20,50,100,250,1000,1e9]); a=df.groupby('sb',observed=True).agg(maker=('tk',lambda v:-v.sum()/3),fee=('fee',lambda v:v.sum()/3),sh=('s',lambda v:v.sum()/3)); a['maker_ct']=100*a.maker/a.sh; print(a)
