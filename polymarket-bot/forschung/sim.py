"""Millisekunden-Simulator fuer Maker/Taker-Strategien auf BTC-5m (UP-Buch; DOWN = Spiegel).
Zeitachse: ms ab Oeffnung-60s (open = 60000). Preise in Promille (int)."""
import numpy as np
from numba import njit
PRE=60000
# Parameter-Indizes
P=dict(mode=0,t0=1,t1=2,a=3,b=4,q=5,L=6,fm=7,cwait=8,ccap=9,stop=10,cyc=11,h=12,skew=13,imax=14,thr=15,volmax=16,mlo=17,mhi=18,fee=19,tend=20,rel=21,comp=22,use_f=23,edge=24,volwin=25)
NP=26
DEF=np.zeros(NP)
def par(**k):
    p=np.zeros(NP); p[P['t0']]=1;p[P['t1']]=299;p[P['q']]=20;p[P['L']]=250;p[P['fm']]=1;p[P['cwait']]=1e9;p[P['ccap']]=9e9;p[P['stop']]=9e9
    p[P['cyc']]=1;p[P['imax']]=1e9;p[P['volmax']]=9e9;p[P['mhi']]=1000;p[P['fee']]=0.05;p[P['tend']]=299;p[P['volwin']]=300
    for a,b in k.items(): p[P[a]]=b
    return p
@njit(cache=True)
def sim1(bb,ba,LB,LA,tt,tp,td,ts,fair,out,p):
    """ein Markt. Rueckgabe: pnl,qU,qD,cU,cD,fees,t_first,leg_first,taker_q,n_orders, mid_at_fill_sum(UP-Sicht), maker_q"""
    mode=int(p[0]); t0=p[1]*1000+PRE; t1=p[2]*1000+PRE; Q=p[5]; L=p[6]; fm=int(p[7]); fee=p[19]
    pr=np.zeros(2); rem=np.zeros(2); act=np.full(2,1e18); can=np.full(2,1e18); que=np.full(2,-1.0)  # aktive Orders
    q=np.zeros(2); c=np.zeros(2); f=0.0; tf=-1.0; lf=-1; tq=0.0; no=0; mk=0.0; cyc=0; placed=False
    tkpend=np.zeros(2); tkt=np.full(2,1e18); mlead=0.0
    j=0; n=len(tt); K=len(bb)
    mids=np.zeros(K)
    for k in range(K): mids[k]=(bb[k]+ba[k])/2.0
    vw=int(p[25])
    for k in range(K):
        T=k*100.0  # Gitterzeit
        # --- Trades im Intervall (T-100, T]
        while j<n and tt[j]<=T:
            for s in range(2):
                if rem[s]<=1e-9 or tt[j]<act[s] or tt[j]>=can[s]: continue
                # Preis in Sicht der Order: s=0 UP-Bid pr, s=1 DOWN-Bid => UP-Ask 1000-pr
                x=tp[j] if s==0 else 1000-tp[j]; hit=(td[j]==-1) if s==0 else (td[j]==1)
                g=0.0
                if fm==0:
                    if x<=pr[s]+1e-6: g=rem[s]
                elif hit:
                    if x<pr[s]-1e-6: g=min(rem[s],ts[j]); que[s]=0.0
                    elif fm==1 and x<pr[s]+9.5 and x>=pr[s]-1e-6 and abs(x-pr[s])<1e-6:
                        a=ts[j]; d=min(max(que[s],0.0),a); que[s]-=d; a-=d; g=min(rem[s],a)
                if g>0:
                    rem[s]-=g; q[s]+=g; c[s]+=g*pr[s]/1000; mk+=g
                    if tf<0: tf=tt[j]; lf=s
            j+=1
        # --- Aktivierung / Queue / Buch-Durchlauf
        for s in range(2):
            if rem[s]>1e-9 and T>=can[s]: rem[s]=0; act[s]=1e18; can[s]=1e18
            if rem[s]>1e-9 and T>=act[s]:
                opp=ba[k] if s==0 else 1000-bb[k]
                k5=min(int(T//500),LB.shape[0]-1); cc=int(round(pr[s]/10))
                lvl=(LB[k5,cc] if s==0 else LA[k5,100-cc]) if 0<cc<100 else 0.0
                if que[s]<0:  # gerade aktiv geworden: Post-Only pruefen
                    if opp<=pr[s]: rem[s]=0; act[s]=1e18; no-=1; 
                    else: que[s]=lvl
                else:
                    if lvl<que[s]: que[s]=lvl
                    if fm>=1 and opp<=pr[s]:  # Gegenseite laege auf/unter meinem Gebot -> ich waere gefuellt
                        g=rem[s]; rem[s]=0; q[s]+=g; c[s]+=g*pr[s]/1000; mk+=g
                        if tf<0: tf=T; lf=s
        # --- Taker-Ausfuehrung
        for s in range(2):
            if T>=tkt[s] and tkpend[s]>0:
                px=ba[k] if s==0 else 1000-bb[k]
                if px<1000 and px>0:
                    g=tkpend[s]; q[s]+=g; c[s]+=g*px/1000; f+=g*fee*(px/1000)*(1-px/1000); tq+=g
                tkpend[s]=0; tkt[s]=1e18
        if T<t0 or T>PRE+300000: continue
        mid=mids[k]; ok=bb[k]>0 and ba[k]<1000
        inv=q[0]-q[1]
        live=(rem[0]>1e-9) or (rem[1]>1e-9)
        # --- Strategie
        if mode==0:
            if not placed and ok and T<t1:
                v=0.0
                if k>=vw: v=mids[k-vw:k+1].max()-mids[k-vw:k+1].min()
                if v<=p[16] and mid>=p[17] and mid<=p[18]:
                    if p[21]>0: a=np.floor((mid-p[3])/10+1e-9)*10; b=np.floor((1000-mid-p[4])/10+1e-9)*10
                    else: a=p[3]; b=p[4]
                    if a>=10 and b>=10 and a<ba[k] and b<1000-bb[k]:
                        pr[0]=a;pr[1]=b; rem[0]=Q;rem[1]=Q; act[0]=T+L;act[1]=T+L;can[0]=1e18;can[1]=1e18;que[0]=-1;que[1]=-1;placed=True;no+=2;cyc+=1
                        cq0=q[0];cq1=q[1];ctf=-1.0
            elif placed:
                g0=q[0]-cq0;g1=q[1]-cq1
                if (g0>1e-9 or g1>1e-9) and ctf<0: ctf=T
                if T>=t1 and live:  # Restorders streichen
                    for s in range(2):
                        if rem[s]>1e-9 and can[s]>1e17: can[s]=T+L
                d=g0-g1
                if abs(d)>1e-9 and tkpend[0]==0 and tkpend[1]==0 and ok:
                    s=1 if d>0 else 0    # fehlendes Bein
                    px=ba[k] if s==0 else 1000-bb[k]
                    have=(c[1-s]/max(q[1-s],1e-9))*1000
                    cost=have+px+1000*fee*(px/1000)*(1-px/1000)
                    trig=False
                    if T-ctf>=p[8]*1000 and cost<=p[9]: trig=True
                    if cost-1000>=p[10]: trig=True
                    if T>=p[20]*1000+PRE and p[22]>0: trig=True
                    if trig and px<1000:
                        # fehlende Order streichen und Taker schicken (beides wirkt nach L)
                        tkpend[s]=abs(d)-0.0; tkt[s]=T+L; rem[s]=0; act[s]=1e18; rem[1-s]=0
                if abs(d)<1e-9 and g0>=Q-1e-9 and cyc<p[11] and tkpend[0]==0 and tkpend[1]==0: placed=False
        else:
            # Dauer-Quoting um fairen Wert
            fv=fair[k]*1000 if p[23]>0 else mid
            quoting=ok and T<t1 and mid>=p[17] and mid<=p[18]
            if quoting and p[16]<1e8 and k>=vw:
                if mids[k-vw:k+1].max()-mids[k-vw:k+1].min()>p[16]: quoting=False
            for s in range(2):
                f0=fv if s==0 else 1000-fv; iv=inv if s==0 else -inv
                want=np.floor((f0-p[12]-p[13]*iv/max(Q,1e-9))/10+1e-9)*10
                opp=ba[k] if s==0 else 1000-bb[k]
                want=min(want,opp-10)
                w=quoting and want>=10 and want<=980 and iv<p[14]-1e-9
                if rem[s]>1e-9:
                    if can[s]>1e17 and (not w or abs(want-pr[s])>=p[15]): can[s]=T+L
                elif w and tkpend[s]==0:
                    pr[s]=want; rem[s]=min(Q,p[14]-iv); act[s]=T+L; can[s]=1e18; que[s]=-1; no+=1
            if p[22]>0 and abs(inv)>1e-9 and T>=p[20]*1000+PRE and tkpend[0]==0 and tkpend[1]==0 and ok:
                s=1 if inv>0 else 0; tkpend[s]=abs(inv); tkt[s]=T+L; rem[0]=0; rem[1]=0
    pnl=q[0]*out+q[1]*(1-out)-c[0]-c[1]-f
    return pnl,q[0],q[1],c[0],c[1],f,tf,float(lf),tq,float(no),mk,0.0
@njit(cache=True)
def simall(bb,ba,LB,LA,tt,tp,td,ts,ptr,fair,out,p):
    N=len(out); R=np.zeros((N,12))
    for m in range(N):
        a,b=ptr[m],ptr[m+1]
        r=sim1(bb[m],ba[m],LB[m],LA[m],tt[a:b],tp[a:b],td[a:b],ts[a:b],fair[m],out[m],p)
        for i in range(12): R[m,i]=r[i]
    return R
class Data:
    def __init__(s,days,root='feat'):
        Z=[np.load(f'{root}/grid_{d}.npz') for d in days]; E=[np.load(f'{root}/ev_{d}.npz') for d in days]
        c=lambda k:np.concatenate([z[k] for z in Z]); s.bb=c('bb');s.ba=c('ba');s.bs=c('bs');s.as_=c('as_');s.LB=c('LB');s.LA=c('LA')
        s.t=np.concatenate([e['t'] for e in E]).astype(float); s.pu=np.rint(np.concatenate([e['pu'] for e in E])*1000); s.dr=np.concatenate([e['dr'] for e in E]); s.sz=np.concatenate([e['sz'] for e in E])
        off=0;pt=[0]
        for e in E: pt+=list(e['ptr'][1:]+off); off+=len(e['t'])
        s.ptr=np.array(pt); s.out=np.concatenate([e['out'] for e in E]).astype(float); s.op=np.concatenate([e['op'] for e in E]); s.ptb=np.concatenate([e['ptb'] for e in E]); s.sp=np.concatenate([e['sp'] for e in E])
        s.E=E; s.fair=np.zeros((len(s.out),1),np.float64)+np.zeros((1,s.bb.shape[1])); s.day=np.concatenate([[i]*len(e['out']) for i,e in enumerate(E)])
    def run(s,p,fair=None): return simall(s.bb,s.ba,s.LB,s.LA,s.t,s.pu,s.dr,s.sz,s.ptr,s.fair if fair is None else fair,s.out,p)
def ci(x,blk=12,B=2000,seed=1):
    """Block-Bootstrap (Bloecke = 12 Maerkte = 1 h)"""
    r=np.random.default_rng(seed); n=len(x)//blk*blk; y=x[:n].reshape(-1,blk).sum(1); k=len(y)
    s=y[r.integers(0,k,(B,k))].sum(1)/n; return np.percentile(s,[2.5,97.5])
