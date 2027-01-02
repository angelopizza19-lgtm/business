"""Live-Rekorder: Orderbuecher (REST, 1-2 Hz), Trades, Abrechnungen, Kalshi 15m. Nur Lesen."""
import json,time,requests,gzip,threading,queue,os,sys,traceback
OUT=sys.argv[1]; DUR=float(sys.argv[2])
Q=queue.Queue(); STOP=time.time()+DUR
def sess():
    s=requests.Session(); s.headers['User-Agent']='paper-research/1.0'; return s
def writer():
    cur=None;f=None
    while time.time()<STOP+30 or not Q.empty():
        try: o=Q.get(timeout=2)
        except queue.Empty: continue
        h=time.strftime('%Y%m%d_%H',time.gmtime())
        if h!=cur:
            if f: f.close()
            f=gzip.open(f'{OUT}/rec_{h}.jsonl.gz','at',compresslevel=5); cur=h
        f.write(json.dumps(o,separators=(',',':'))+'\n')
        if Q.empty(): f.flush()
    if f: f.close()
SER=[('btc',300,'5m'),('btc',900,'15m'),('btc',3600,'1h'),('eth',300,'5m'),('eth',900,'15m'),('sol',300,'5m'),('xrp',300,'5m')]
MK={} # slug->info
lock=threading.Lock()
def markets_loop():
    s=sess()
    while time.time()<STOP:
        now=time.time()
        for coin,d,lab in SER:
            T=int(now)//d*d
            for st in (T,T+d):
                if st>T and st-now>90: continue
                sl=f'{coin}-updown-{lab}-{st}'
                if sl in MK: continue
                try:
                    r=s.get('https://gamma-api.polymarket.com/events',params={'slug':sl},timeout=10).json()
                    if not r: continue
                    m=r[0]['markets'][0]; tk=json.loads(m['clobTokenIds'])
                    with lock: MK[sl]=dict(slug=sl,coin=coin,dur=d,start=st,end=st+d,cid=m['conditionId'],up=tk[0],dn=tk[1],fee=m.get('feeSchedule'),done=False,seen=set())
                    Q.put(dict(k='mkt',t=time.time(),**{a:b for a,b in MK[sl].items() if a not in('seen','done')}))
                except Exception as e: Q.put(dict(k='err',t=time.time(),w='mkt',e=repr(e)[:200]))
        # settlement
        for sl,m in list(MK.items()):
            if m['end']+20<now and not m['done'] and now-m.get('chk',0)>20:
                m['chk']=now
                try:
                    r=s.get('https://gamma-api.polymarket.com/events',params={'slug':sl},timeout=10).json()
                    if r and r[0]['markets'][0]['closed']:
                        m['done']=True
                        Q.put(dict(k='res',t=time.time(),slug=sl,op=r[0]['markets'][0]['outcomePrices'],meta=r[0].get('eventMetadata'),vol=r[0]['markets'][0].get('volume')))
                except Exception as e: Q.put(dict(k='err',t=time.time(),w='res',e=repr(e)[:200]))
        time.sleep(2)
def comp(b):
    return dict(ts=int(b['timestamp']),b=[(float(x['price']),float(x['size'])) for x in b['bids'][-15:][::-1]],a=[(float(x['price']),float(x['size'])) for x in b['asks'][-15:][::-1]],l=b.get('last_trade_price'),tk=b.get('tick_size'))
def books_loop():
    s=sess(); n=0
    while time.time()<STOP:
        t0=time.time(); n+=1
        with lock: act=[m for m in MK.values() if m['start']-60<t0<m['end']+3]
        if n%2: act=[m for m in act if m['coin']=='btc' and m['dur']==300]
        req=[]; mp={}
        for m in act:
            req.append({'token_id':m['up']}); mp[m['up']]=(m['slug'],'U')
            if n%20==0: req.append({'token_id':m['dn']}); mp[m['dn']]=(m['slug'],'D')
        if req:
            try:
                r=s.post('https://clob.polymarket.com/books',json=req,timeout=8)
                t1=time.time()
                if r.status_code==200:
                    Q.put(dict(k='bk',t=t0,r=round(t1-t0,3),d=[(*mp[b['asset_id']],comp(b)) for b in r.json() if b['asset_id'] in mp]))
                else:
                    Q.put(dict(k='err',t=t0,w='bk',e=str(r.status_code))); time.sleep(3)
            except Exception as e: Q.put(dict(k='err',t=t0,w='bk',e=repr(e)[:200])); time.sleep(1)
        time.sleep(max(0,0.5-(time.time()-t0)))
def trades_loop():
    s=sess()
    while time.time()<STOP:
        t0=time.time()
        with lock: act=[m for m in MK.values() if m['start']-60<t0<m['end']+25]
        for m in act:
            cur=None
            for pg in range(6):
                p={'condition':m['cid'],'limit':500,'taker_only':'true'}
                if cur: p['cursor']=cur
                try:
                    r=s.get('https://data-api.polymarket.com/v2/trades',params=p,timeout=10)
                    if r.status_code!=200:
                        Q.put(dict(k='err',t=time.time(),w='tr',e=str(r.status_code))); time.sleep(float(r.headers.get('Retry-After') or 2)); break
                    d=r.json(); new=[]
                    for x in d['data']:
                        key=(x['transaction_hash'],x['proxy_wallet'],x['token_id'][-6:],x['side'],x['size'],x['price'])
                        if key in m['seen']: continue
                        m['seen'].add(key)
                        new.append((x['timestamp'],'U' if x['token_id']==m['up'] else 'D',x['side'][0],round(x['price'],5),x['size'],x['proxy_wallet']))
                    if new: Q.put(dict(k='tr',t=time.time(),slug=m['slug'],d=new))
                    cur=d['pagination'].get('next_cursor')
                    if len(new)<len(d['data']) or not cur: break
                except Exception as e: Q.put(dict(k='err',t=time.time(),w='tr',e=repr(e)[:200])); break
        time.sleep(max(0.5,5-(time.time()-t0)))
def kalshi_loop():
    s=sess(); tick=None; last=0; B='https://api.elections.kalshi.com/trade-api/v2'
    while time.time()<STOP:
        t0=time.time()
        try:
            if tick is None or t0>=tick[1]:
                r=s.get(B+'/markets',params={'series_ticker':'KXBTC15M','status':'open'},timeout=8).json()['markets']
                if not r: time.sleep(2); continue
                m=min(r,key=lambda x:x['close_time']); import calendar
                e=calendar.timegm(time.strptime(m['close_time'],'%Y-%m-%dT%H:%M:%SZ')); 
                if tick is None or tick[0]!=m['ticker']: Q.put(dict(k='kmk',t=t0,tick=m['ticker'],end=e,strike=m.get('floor_strike')))
                tick=(m['ticker'],e)
            r=s.get(B+f'/markets/{tick[0]}/orderbook',params={'depth':10},timeout=8); t1=time.time()
            o=r.json()['orderbook_fp']
            Q.put(dict(k='kbk',t=t0,r=round(t1-t0,3),tick=tick[0],y=[(float(a),float(b)) for a,b in o['yes_dollars'][-10:][::-1]],n=[(float(a),float(b)) for a,b in o['no_dollars'][-10:][::-1]]))
        except Exception as e: Q.put(dict(k='err',t=t0,w='kal',e=repr(e)[:200])); time.sleep(2)
        time.sleep(max(0,1-(time.time()-t0)))
def guard(f):
    while time.time()<STOP:
        try: f()
        except Exception: Q.put(dict(k='err',t=time.time(),w=f.__name__,e=traceback.format_exc()[-400:])); time.sleep(3)
ths=[threading.Thread(target=guard,args=(f,)) for f in (markets_loop,books_loop,trades_loop,kalshi_loop)]+[threading.Thread(target=writer)]
[t.start() for t in ths]; [t.join() for t in ths]
