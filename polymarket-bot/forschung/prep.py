"""Baut je Tag: Trades in UP-Preisen, Ausgang, Binance/Chainlink-Sekunden relativ zur Marktöffnung."""
import numpy as np,pandas as pd,sys
D='dl_millibook/data__'
for day in ['2026-12-21','2026-12-22','2026-12-23']:
    mk=pd.read_parquet(f'{D}markets__{day}.parquet').sort_values('open_ts_ms').reset_index(drop=True)
    ix={m:i for i,m in enumerate(mk.market_id)}; op=mk.open_ts_ms.values
    t=pd.read_parquet(f'{D}trades__{day}.parquet',columns=['market_id','exchange_ts_ms','recv_ts_ns','token_side','taker_side','price','size'])
    t=t[t.market_id.isin(ix)]; m=t.market_id.map(ix).values
    up=(t.token_side=='UP').values; buy=(t.taker_side=='BUY').values
    pu=np.where(up,t.price,1-t.price); dr=np.where(up==buy,1,-1)  # +1 Taker kauft UP (trifft Asks), -1 Taker verkauft UP (trifft Bids)
    rel=t.exchange_ts_ms.values-op[m]+60000
    o=np.lexsort((t.recv_ts_ns.values,rel,m)); m,rel,pu,dr,sz=m[o],rel[o],np.round(pu[o],4),dr[o],t['size'].values[o]
    ptr=np.searchsorted(m,np.arange(len(mk)+1))
    c=pd.concat([pd.read_parquet(f'{D}cex_leadlag_dvol__{d}.parquet',columns=['ts_s','recv_ts_ns','bn_spot_bid','bn_spot_ask','bn_perp_bid','bn_perp_ask','cb_bid','cb_ask']) for d in ['2026-12-21','2026-12-22','2026-12-23']]).set_index('ts_s').sort_index()
    q=pd.concat([pd.read_parquet(f'{D}oracle_prices__{d}.parquet',columns=['ts_s','spot_or_oracle_price','twap_60s']) for d in ['2026-12-21','2026-12-22','2026-12-23']]).drop_duplicates('ts_s').set_index('ts_s').sort_index()
    full=np.arange(op[0]//1000-3600,op[-1]//1000+400)
    c=c[~c.index.duplicated()].reindex(full).ffill(); q=q.reindex(full).ffill()
    np.savez_compressed(f'feat/ev_{day}.npz',t=rel.astype(np.int64),pu=pu,dr=dr.astype(np.int64),sz=sz,ptr=ptr,ids=mk.market_id.values.astype(str),op=op,out=mk.settlement_outcome.values.astype(np.int64),
       ptb=mk.price_to_beat.values,sp=mk.settlement_price.values,sec=full,bn=((c.bn_spot_bid+c.bn_spot_ask)/2).values,perp=((c.bn_perp_bid+c.bn_perp_ask)/2).values,cb=((c.cb_bid+c.cb_ask)/2).values,cl=q.spot_or_oracle_price.values,tw=q.twap_60s.values)
    print(day,len(mk),len(rel),'Up-Quote',mk.settlement_outcome.mean(), 'cex lag ms', np.nanmedian(c.recv_ts_ns/1e6-c.index*1000))
