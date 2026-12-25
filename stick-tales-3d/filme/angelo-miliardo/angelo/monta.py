# mette le battute registrate (prese/) nei tempi del video gia' renderizzato
import sys,json,re,glob,subprocess,difflib;sys.path[:0]=['kit','angelo'];import numpy as np,scipy.io.wavfile as w
P={}
nz=lambda t:re.sub(r"[^a-zàèéìòù0-9]","",t.lower().replace('cento','100').replace('dieci','10').replace('dodici','12').replace('undici','11').replace('cinque100','500'))
for f in('angelo/prese.log','angelo/prese2.log','angelo/prese3.log'):
    try: L=open(f).read().split('\n')
    except OSError: continue
    for l in L:
        m=re.match(r'([NAMC]) (\w+) (\d+) ([\d.]+)s ([\d.]+) (.*)',l)
        if m and not(f.endswith('prese.log') and m[1] in 'NC'): P.setdefault(m[2],{})[int(m[3])]=m[6]
T=json.load(open('angelo/tl.json'));S=T['sents'];sr=24000;y=np.zeros(int(T['dur']*sr)+sr,np.float32);bad=[]
def trim(x):
    x=x/np.abs(x).max();h=240;e=np.array([np.abs(x[i:i+h]).max() for i in range(0,len(x),h)]);on=np.where(e>.025)[0];x=x[max(0,on[0]*h-300):min(len(x),on[-1]*h+1400)].copy();x[:120]*=np.linspace(0,1,120);x[-600:]*=np.linspace(1,0,600);return x
def corta(x,mx=.13):
    # accorcia le pause interne
    h=240;e=np.array([np.abs(x[i:i+h]).max() for i in range(0,len(x),h)]);o=[];run=0
    for i,v in enumerate(e):
        run=run+1 if v<.03 else 0
        if run*.01<=mx:o.append(x[i*h:i*h+h])
    return np.concatenate(o)
def rb(x,t):
    r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar','24000','-ac','1','-i','-','-af',f'rubberband=tempo={t}:formant=preserved','-f','f32le','-'],input=x.astype(np.float32).tobytes(),capture_output=True);return np.frombuffer(r.stdout,np.float32).copy()
for i,s in enumerate(S):
    d=s['e']-s['s'];room=(S[i+1]['s'] if i+1<len(S) else T['dur'])-s['s']-.07;t=' '.join(q['w'] for q in s['words']);C=[]
    for n,h in P.get(s['id'],{}).items():
        x=trim(np.load(f"angelo/prese/{s['id']}_{n}.npy"));x=corta(x) if len(x)/sr>d*1.12 else x;l=len(x)/sr;q=difflib.SequenceMatcher(None,nz(t),nz(h)).ratio()
        C.append((q*1.0-.35*abs(np.log(l/d)),q,l,n,x,h))
    if not C: bad.append((s['id'],'manca'));continue
    _,q,l,n,x,h=max(C,key=lambda c:c[0])
    # punta alla durata originale, ma non deformare piu' del 18%; puo' usare la pausa dopo
    k=np.clip(l/d,.9,1.18);k=max(k,l/room)
    if abs(k-1)>.02: x=rb(x,k)
    a=int(s['s']*sr);v=x/np.sqrt((x[np.abs(x)>.03]**2).mean())*.09*dict(C=1.12).get(s['who'],1);y[a:a+len(v)]+=v[:len(y)-a]
    print(s['id'],s['who'],'presa',n,'q %.2f slot %.2f/%.2f presa %.2f tempo %.2f'%(q,d,room,l,k),'<<<' if q<(.8 if s['who']!='C' else .75) or k>1.25 else '')
    if q<(.8 if s['who']!='C' else .75) or k>1.25: bad.append((s['id'],h))
y=np.tanh(y[:int(T['dur']*sr)]*1.15)/1.15;import scipy.signal as g;y=g.resample_poly(y/np.abs(y).max()*.8,2,1);w.write('angelo/vo_nuova.wav',48000,(np.clip(y,-1,1)*32767).astype(np.int16));print('DA RIFARE',bad)
