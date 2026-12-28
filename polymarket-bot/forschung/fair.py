"""Fairer Wert P(Up) aus Chainlink (1.7 s Verzug) + Binance (Sekundenschluss, 1 s Verzug). Kein Blick in die Zukunft."""
import sys; sys.path.insert(0,'src')
from sim import *
from scipy.stats import norm
def build(e, K=3601, clag=1.7, blag=1.0, volw=600, vfac=1.0, extra=0.0):
    sec0=e['sec'][0]; bn=e['bn']; cl=e['cl']; lb=np.log(bn); r=np.diff(lb,prepend=lb[0]); r=np.nan_to_num(r)
    c2=np.cumsum(r*r); cl=np.where(np.isfinite(cl),cl,cl[np.isfinite(cl)][0]); lb=np.where(np.isfinite(lb),lb,lb[np.isfinite(lb)][0]); r=np.diff(lb,prepend=lb[0]); c2=np.cumsum(r*r); la=0.58*np.roll(lb,1)+0.42*np.roll(lb,2); la[:2]=lb[:2]; ccl=np.concatenate([[0],np.cumsum(cl)]); SH=-3 # ccl[i]=Summe cl[:i]
    # EWMA-Basis CL-BN (auf gleiche Sekunde), nur Vergangenheit
    N=len(e['op']); F=np.full((N,K),np.nan); Z=np.full((N,K),np.nan); SIG=np.full((N,K),np.nan)
    T=np.arange(K)*0.1-60
    for m in range(N):
        o=e['op'][m]/1000; tn=o+T+extra*0
        ib=np.floor(tn-blag-extra-sec0+1e-6).astype(int); ic=np.floor(tn-clag-extra-sec0+1e-6).astype(int)
        S=cl[ic]*np.exp(lb[ib]-la[ic])   # letzter Chainlink-Preis + Binance-Bewegung seither
        v=(c2[ib]-c2[ib-volw])/volw      # Varianz je Sekunde
        s=np.sqrt(np.maximum(v,1e-12))*vfac
        ot=int(o)-sec0+SH; end=ot+300
        # Startwert: price_to_beat = TWAP60 bei Oeffnung; bekannt sobald ic>=ot; vorher Schaetzung
        # TWAP60 zur Zeit x = Mittel cl[x-59..x]
        ptb=e['ptb'][m]
        known0=np.clip(ic+1,ot-59,ot+1); est0=((ccl[known0]-ccl[ot-59])+S*(ot+1-known0))/60.0
        K0=np.where(ic>=ot,ptb,est0)
        kn=np.clip(ic+1,end-59,end+1); rem=(end+1-kn)       # noch offene Sekunden im Schlussfenster
        A=((ccl[np.minimum(kn,ic+1).clip(end-59,end+1)]-ccl[end-59])+S*rem)/60.0
        tw=np.maximum(end-59-(tn-sec0),0)                    # Zeit bis Fensterbeginn
        rr=np.minimum(rem,60)
        var=(rr/60.0)**2*(tw+rr/3.0)+1e-3
        z=np.log(A/K0)/(s*np.sqrt(var)); Z[m]=z; F[m]=norm.cdf(z); SIG[m]=s
    return F,Z,SIG
