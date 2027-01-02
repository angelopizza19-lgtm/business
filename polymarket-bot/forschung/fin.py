import sys; sys.path.insert(0,'src')
from sim import *; import pandas as pd, json
T=pd.read_csv('../ergebnisse/alle_varianten.csv')
pd.set_option('display.width',250,'display.max_columns',40,'display.max_rows',100)
f=T[(T.familie=='fix')&T.parameter.str.contains('0.5, "b": 0.45')]; c=['serie','fuellmodell','test_maerkte','test_pnl','test_lo','test_hi','test_beide','test_eine','test_keine','test_pnl_eine','test_pnl_beide','test_gewinnquote','test_je_tag','test_tage_plus','test_drawdown','test_pechstraehne']; print(f[c].round(3).to_string())
p=T[T.familie.isin(['fix','statisch','dauer'])]; print('optimistisch: Test positiv',(p[p.fuellmodell=='optimistisch'].test_pnl>0).sum(),'von',(p.fuellmodell=='optimistisch').sum(), 'signif', (p[p.fuellmodell=='optimistisch'].test_lo>0).sum())
print(p[p.fuellmodell=='vorsichtig'].sort_values('train_t',ascending=False).head(5)[['serie','parameter','train_pnl','test_pnl','test_lo','test_hi','test_beide','test_eine']].to_string())
print('bestes Test-Ergebnis Paare',p[p.fuellmodell=='vorsichtig'].sort_values('test_pnl',ascending=False).head(3)[['serie','parameter','test_pnl','test_lo','test_hi']].to_string())
D=Data(['2026-12-21','2026-12-22','2026-12-23']); out={}
for n,kw in {'45+50':dict(a=500,b=450),'48+48':dict(a=480,b=480),'Mitte-2.5ct':dict(rel=1,a=25,b=25)}.items():
    for fm,L,l in ((0,0,'Beruehrung'),(1,250,'Warteschlange 250ms'),(2,250,'nur Durchhandel 250ms'),(1,1000,'Warteschlange 1s')):
        R=D.run(par(fm=fm,L=L,**kw)); a=(R[:,1]+R[:,2])>0; nk=np.abs(R[:,1]-R[:,2])>1e-6; h=ci(R[:,0]); u=np.minimum(R[:,1],R[:,2])>=19.9
        out[f'{n} | {l}']=dict(pnl_je_markt=round(R[:,0].mean(),3),ci=[round(float(x),3) for x in h],beide=round(u.mean(),3),unausgeglichen=round(nk.mean(),3),keine=round(1-a.mean(),3),verlust_wenn_unausgeglichen=round(R[nk,0].mean(),2)); print(n,l,out[f'{n} | {l}'])
# Markouts sauber: nur Fills bis 240 s, 10-90 ct
m=np.repeat(np.arange(len(D.out)),np.diff(D.ptr)); pu=D.pu/1000; w=(D.t>=60000)&(D.t<300000)&(pu>.1)&(pu<.9); mid=(D.bb+D.ba)/2000; k0=(D.t[w]//100).astype(int); mk={}
for lag in (0,1,2,5,10,50,300):
    fz=mid[m[w],np.minimum(k0+1+lag,3600)]; mk[lag/10]=round(100*np.average(np.where(D.dr[w]>0,pu[w]-fz,fz-pu[w]),weights=D.sz[w]),3)
print('Markout',mk)
tk=np.where(D.dr>0,D.out[m]-pu,pu-D.out[m])*D.sz; fee=.05*pu*(1-pu)*D.sz
W=[]
for d in ('2026-12-21','2026-12-22','2026-12-23'):
    x=pd.read_parquet(f'dl_millibook/data__wallet_fills__{d}.parquet',columns=['slug','outcome_label','taker_side','price','size','proxy_wallet']); q=pd.read_parquet(f'dl_millibook/data__markets__{d}.parquet',columns=['slug','settlement_outcome']); W.append(x.merge(q,on='slug'))
W=pd.concat(W); g=np.where(W.outcome_label=='Up',W.settlement_outcome,1-W.settlement_outcome); s=np.where(W.taker_side=='BUY',1,-1); W['pnl']=s*(g-W.price)*W['size']-.05*W.price*(1-W.price)*W['size']; W['v']=W.price*W['size']
G=W.groupby('proxy_wallet').agg(pnl=('pnl','sum'),v=('v','sum'),n=('pnl','size')); G=G[G.n>=20]; srt=G.sort_values('pnl',ascending=False)
wal=dict(wallets_ab_20_kaeufen=len(G),anteil_im_plus=round((G.pnl>0).mean(),3),median=round(G.pnl.median(),2),summe=round(G.pnl.sum()),top1pct_summe=round(srt.pnl.head(max(1,len(G)//100)).sum()),bester=round(srt.pnl.iloc[0]),schlechtester=round(srt.pnl.iloc[-1])); print(wal)
json.dump(dict(daten='millibook/polymarket-btc-5m-l2-3d, 21.-23.12.2026, 864 Maerkte',ms_simulation=out,buch_unter_1_dollar_ms=0,gesamt_ms=3*103680000,taker_brutto_je_tag=round(tk.sum()/3),gebuehren_je_tag=round(fee.sum()/3),maker_brutto_je_tag=round(-tk.sum()/3),maker_vorteil_ct_nach_sekunden=mk,taker_wallets=wal),open('../ergebnisse/ms_3tage.json','w'),indent=1,ensure_ascii=False)
