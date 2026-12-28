"""book_deltas (nur UP-Token; DOWN ist exakter Spiegel) -> kompaktes Buchgitter je Markt."""
import pyarrow.parquet as pq, pyarrow as pa, pyarrow.compute as pc, numpy as np, pandas as pd, sys, time
from numba import njit
day=sys.argv[1]; D='dl_millibook/'
mk=pd.read_parquet(f'{D}data__markets__{day}.parquet').sort_values('open_ts_ms').reset_index(drop=True)
ids=mk.market_id.tolist(); idx={m:i for i,m in enumerate(ids)}; op=mk.open_ts_ms.values
N=len(ids); PRE=60000; DUR=300000; G=100; NG=(PRE+DUR)//G+1; G2=500; NG2=(PRE+DUR)//G2+1
bb=np.zeros((N,NG),np.int16); ba=np.full((N,NG),1000,np.int16); bs=np.zeros((N,NG),np.float32); as_=np.zeros((N,NG),np.float32)
LB=np.zeros((N,NG2,100),np.float32); LA=np.zeros((N,NG2,100),np.float32)
book=np.zeros((N,2,1001),np.float64); ptr=np.zeros((N,2),np.int64)  # naechster Gitterindex
stat=np.zeros((N,8),np.int64); XD=[]; last=np.zeros((N,3),np.int64); stat[:,2]=1000000 # events, crossed, min_spread, snapshots, ms_crossed, last_t
@njit(cache=True)
def best(b):
    x=0
    for i in range(1000,0,-1):
        if b[0,i]>1e-9: x=i;break
    y=1000
    for i in range(0,1000):
        if b[1,i]>1e-9: y=i;break
    return x,y
@njit(cache=True)
def flush(m,t,book,ptr,bb,ba,bs,as_,LB,LA,G,G2,NG,NG2):
    # Zustand VOR dem Ereignis bei t gilt fuer alle Gitterpunkte < t
    if ptr[m,0]*G<t and ptr[m,0]<NG:
        x,y=best(book[m])
        while ptr[m,0]<NG and ptr[m,0]*G<t:
            k=ptr[m,0]; bb[m,k]=x; ba[m,k]=y; bs[m,k]=book[m,0,x] if x>0 else 0; as_[m,k]=book[m,1,y] if y<1000 else 0; ptr[m,0]+=1
        while ptr[m,1]<NG2 and ptr[m,1]*G2<t:
            k=ptr[m,1]
            for c in range(1,100):
                s=0.;q=0.
                for j in range(c*10,c*10+10): s+=book[m,0,j]      # Bids in [c, c+0.9]
                for j in range(c*10-9,c*10+1): q+=book[m,1,j]     # Asks in [c-0.9, c]
                LB[m,k,c]=s; LA[m,k,c]=q
            ptr[m,1]+=1
@njit(cache=True)
def run(mi,t,kind,sd,px,sz,o1,b1p,b1s,o2,a1p,a1s,book,ptr,bb,ba,bs,as_,LB,LA,stat,last,G,G2,NG,NG2):
    for i in range(len(mi)):
        m=mi[i]; flush(m,t[i],book,ptr,bb,ba,bs,as_,LB,LA,G,G2,NG,NG2)
        if last[m,1]>0 and t[i]>last[m,0]:   # gekreuzt/verriegelt am Ende von ms last -> Dauer
            stat[m,4]+=1; stat[m,5]+=t[i]-last[m,0]
            if last[m,1]>=2: stat[m,6]+=1; stat[m,7]+=t[i]-last[m,0]
        last[m,0]=t[i]
        if kind[i]==0: book[m,sd[i],px[i]]=sz[i]; stat[m,0]+=1
        else:
            if o1[i+1]>o1[i] or o2[i+1]>o2[i]:
                book[m]=0.0; stat[m,3]+=1
                for j in range(o1[i],o1[i+1]): book[m,0,int(round(b1p[j]*1000))]=b1s[j]
                for j in range(o2[i],o2[i+1]): book[m,1,int(round(a1p[j]*1000))]=a1s[j]
        x,y=best(book[m])
        last[m,1]=0
        if y-x<=0 and x>0 and y<1000: stat[m,1]+=1; last[m,1]=1 if y==x else 2
        if y-x<stat[m,2] and x>0 and y<1000: stat[m,2]=y-x
t0=time.time(); f=pq.ParquetFile(f'{D}data__book_deltas__{day}.parquet',read_dictionary=['market_id','event_type','token_side','side'])
cols=['market_id','event_type','exchange_ts_ms','token_side','side','price','new_size','bid_prices','bid_sizes','ask_prices','ask_sizes']
nrg=f.metadata.num_row_groups; step=40
def off(c):
    c=c.combine_chunks(); c=c.chunk(0) if isinstance(c,pa.ChunkedArray) else c
    n=pc.fill_null(pc.list_value_length(c),0).to_numpy(zero_copy_only=False).astype(np.int64)
    return np.concatenate([[0],np.cumsum(n)]), pc.list_flatten(c).to_numpy(zero_copy_only=False).astype(np.float64)
for g in range(0,nrg,step):
    tb=f.read_row_groups(list(range(g,min(nrg,g+step))),columns=cols,use_threads=False)
    s_=lambda c: pc.cast(tb[c],pa.string())
    ev=s_('event_type')
    tb=tb.filter(pc.and_(pc.equal(s_('token_side'),'UP'),pc.or_(pc.equal(ev,'DELTA'),pc.equal(ev,'SNAPSHOT'))))
    if len(tb)==0: continue
    kind=pc.equal(s_('event_type'),'SNAPSHOT').to_numpy(zero_copy_only=False).astype(np.int64)
    dic=s_('market_id').combine_chunks(); dic=(dic.chunk(0) if isinstance(dic,pa.ChunkedArray) else dic).dictionary_encode()
    lut=np.array([idx.get(x,-1) for x in dic.dictionary.to_pylist()]); mi=lut[dic.indices.to_numpy(zero_copy_only=False)]
    rel=tb['exchange_ts_ms'].to_numpy()-op[np.maximum(mi,0)]+PRE
    ok=(mi>=0)&(rel>=-600000)&(rel<=PRE+DUR+3000)
    if not ok.all():
        tb=tb.filter(pa.array(ok)); kind=kind[ok]; mi=mi[ok]; rel=rel[ok]
        if len(tb)==0: continue
    sd=pc.fill_null(pc.equal(s_('side'),'ASK'),False).to_numpy(zero_copy_only=False).astype(np.int64)
    px=np.rint(np.nan_to_num(tb['price'].to_numpy())*1000).astype(np.int64); sz=np.nan_to_num(tb['new_size'].to_numpy()).astype(np.float64)
    o1,b1p=off(tb['bid_prices']); _,b1s=off(tb['bid_sizes']); o2,a1p=off(tb['ask_prices']); _,a1s=off(tb['ask_sizes'])
    run(mi,rel,kind,sd,px,sz,o1,b1p,b1s,o2,a1p,a1s,book,ptr,bb,ba,bs,as_,LB,LA,stat,last,G,G2,NG,NG2)
    if (g//step)%30==0: print(day,g,nrg,round(time.time()-t0),'s',flush=True)
np.savez_compressed(f'feat/grid_{day}.npz',bb=bb,ba=ba,bs=bs,as_=as_,LB=LB,LA=LA,stat=stat,ptr=ptr,ids=np.array(ids),op=op)
print('fertig',round(time.time()-t0),'s', 'crossed events',stat[:,1].sum(),'min spread (0.001)',stat[:,2].min(),'snaps',stat[:,3].sum(),'locked/crossed ms-states',stat[:,4].sum(),'ms',stat[:,5].sum(),'davon gekreuzt',stat[:,6].sum(),'ms',stat[:,7].sum(),'gesamt ms',N*(PRE+DUR))
