"""Own free narrator: Kokoro-82M (Apache-2.0) through onnxruntime. python3 voice.py spec.json out.wav tl.json
spec: {"narrator":"am_puck","speed":1.08,"lines":[{"t":"In this town, ...","v":"voice?","sp":1.0,"pitch":0,"gap":0.3}, ...]}
A line may be split in parts: {"parts":[{"t":"She said:"},{"t":"You're late for dinner.","v":"bf_emma","pitch":-2}]}  -> one sentence, two voices."""
import json,re,sys,subprocess,os
import numpy as np
SR=24000; H=os.path.dirname(os.path.abspath(__file__))+'/snd/'; K=os.environ.get('ST3D_DL',H+'../../dl')+'/kokoro/'
_s=None
def sess():
    global _s,_v,_voc,_g,_si
    if _s is None:
        import onnxruntime as o; so=o.SessionOptions(); so.intra_op_num_threads=2
        _s=o.InferenceSession(K+'kokoro-v1.0.onnx',so,providers=['CPUExecutionProvider']); _v=np.load(K+'voices-v1.0.bin')
        _voc=json.load(open(K+'../kokoro-onnx/src/kokoro_onnx/config.json'))['vocab']; _g=json.load(open(H+'us_gold.json')); _si=json.load(open(H+'us_silver.json'))
    return _s
OV={'so':'sˈO','pluto':'pʰlˈutO','phobos':'fˈObOs','achoo':'ɑʧˈu','choo':'ʧˈu','ah':'ˈɑ','a':'ɐ','an':'ɐn','and':'ænd','to':'tə','pleh':'plˈɛ','i':'ˌI','for':'fɔɹ','my':'mI','his':'hɪz','was':'wʌz','of':'ʌv','on':'ˌɔn','at':'æt','in':'ɪn','it':'ɪt'}
VOW='aeiouAIOWYɑɐɒæɔəɚɛɜɪʊʌᵻ'
def look(w):
    for d in (_g,_si):
        for k in (w,w.capitalize()):
            if k in d:
                p=d[k]; return p if isinstance(p,str) else p.get('DEFAULT') or next(x for x in p.values() if x)
def word(w,nxt=''):
    l=w.lower()
    if l=='the': return 'ði' if nxt[:1].lower() in 'aeiou' and nxt else 'ðə'
    if l in OV: return OV[l]
    p=look(l)
    if p: return p
    for suf,f in (("'s",'s'),('s','s'),('ed','d'),('d','d'),('ing','ɪŋ')):
        if l.endswith(suf):
            b=look(l[:-len(suf)]) or look(l[:-len(suf)]+'e')
            if b:
                if f=='s': return b+('ᵻz' if b[-1] in 'szʃʒʧʤ' else 's' if b[-1] in 'ptkfθ' else 'z')
                if f=='d': return b+('ᵻd' if b[-1] in 'td' else 't' if b[-1] in 'pkfsʃʧθ' else 'd')
                return b+f
    raise SystemExit(f'no phonemes for "{w}" - add to OV in voice.py')
def g2p(t):
    tk=re.findall(r"[A-Za-z']+|[.,:;!?…—]",t); o=''
    for i,w in enumerate(tk):
        if re.match(r"[A-Za-z']",w): o+=(' ' if o else '')+word(w,tk[i+1] if i+1<len(tk) else '')
        else: o+=w
    return o
_alt={}
def say(t,v,sp):
    # other engines: 'kit:0..7' = Kitten TTS mini 0.8 (Apache-2.0), 'sup:0..9' = Supertonic 3 (OpenRAIL-M). Even kit = male, sup 0-4 higher, 5-9 lower
    if v[:4] in('kit:','sup:'):
        import voice_alt as A, scipy.signal as g
        if v[:3] not in _alt: _alt[v[:3]]=A.Kitten() if v[0]=='k' else A.Super()
        E=_alt[v[:3]]; x=E.say(t,int(v[4:]),sp); x=x if E.sr==SR else g.resample_poly(x,SR//300,E.sr//300).astype(np.float32); x=x/np.abs(x).max()*.5
        e=np.array([np.abs(x[i:i+240]).max() for i in range(0,len(x),240)]); on=np.where(e>.02)[0]; return x[max(0,on[0]*240-360):min(len(x),on[-1]*240+1200)].copy()
    s=sess(); ids=[_voc[c] for c in g2p(t) if c in _voc]
    if '+' in v: a,b=v.split('+'); st=(_v[a]+_v[b])/2
    else: st=_v[v]
    x=s.run(None,dict(tokens=np.array([[0,*ids,0]],np.int64),style=st[len(ids)].astype(np.float32),speed=np.array([sp],np.float32)))[0].reshape(-1)
    e=np.array([np.abs(x[i:i+240]).max() for i in range(0,len(x),240)]); on=np.where(e>.012)[0]
    return x[max(0,on[0]*240-360):min(len(x),on[-1]*240+1200)]
def pitch(x,st,formant=False):
    if not st: return x
    r=2**(st/12); p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af',f'rubberband=pitch={r}'+(':formant=preserved' if formant else ''),'-f','f32le','-'],input=x.astype(np.float32).tobytes(),capture_output=True); return np.frombuffer(p.stdout,np.float32).copy()
def crisp(wav,sents,out=None,ziel=-31,mx=11):
    """Leise Anfangskonsonanten (f s sh h p t k ch) am Satzanfang bis zum Vokal anheben. Timing bleibt gleich."""
    from scipy.io import wavfile; from scipy.signal import butter,sosfilt
    sr,x=wavfile.read(wav); dt=x.dtype; x=x.astype(np.float32)/32768; m=x if x.ndim==1 else x.mean(1); h=int(.005*sr); log=[]
    hp=sosfilt(butter(4,2200/(sr/2),'high',output='sos'),m); lo=sosfilt(butter(4,900/(sr/2),'low',output='sos'),m); db=lambda y,i: 20*np.log10(np.sqrt((y[i*h:i*h+h]**2).mean())+1e-6)
    g=np.ones(len(m),np.float32)
    for S in sents:
        w=S['words'][0]
        if not re.match(r"[^a-z]*(ph|f|s|h|p|t|k|ch|c)",w['w'].lower()) or re.match(r"[^a-z]*th[aeiu]",w['w'].lower()): continue
        i0=max(0,int((w['s']-.09)*sr/h)); a=next((i for i in range(i0,i0+60) if db(m,i)>-66),None)
        if a is None: continue
        b=next((i for i in range(a,a+60) if db(lo,i)>-30),None)
        if b is None or b-a<2: continue
        lv=10*np.log10(np.mean([10**(db(hp,i)/10) for i in range(max(a,b-10),b)])); z=-23 if re.match(r"[^a-z]*(s|ch)",w['w'].lower()) else ziel; G=float(np.clip(z-lv,0,mx+3)); log.append((w['w'],round(a*h/sr,3),round(b*h/sr,3),round(lv,1),round(G,1)))
        if G<1: continue
        k=10**(G/20); p,q=a*h,b*h; r=min(h,(q-p)//3); g[p:q]=k; g[p:p+r]=np.linspace(1,k,r); g[q-r:q]=np.linspace(k,1,r)
    y=x*(g if x.ndim==1 else g[:,None]); y=y/max(1,np.abs(y).max()/.97); wavfile.write(out or wav,sr,(y*32767).astype(np.int16)); return log
def build(spec,out,tl=None):
    from tl_words import words_from
    y=[np.zeros(int(.04*SR),np.float32)]; n=len(y[0]); S=[]
    for L in spec['lines']:
        parts=L.get('parts') or [L]; ws=[]; a0=None; txt=''
        for k,p in enumerate(parts):
            x=pitch(say(p['t'],p.get('v',L.get('v',spec['narrator'])),spec.get('speed',1.05)*p.get('sp',L.get('sp',1))),p.get('pitch',0),p.get('formant',False)); x=x/ (np.sqrt((x**2).mean())+1e-9)*.09*10**(p.get('db',0)/20)
            a=n/SR; ws+=words_from(p['t'],a+.015,a+len(x)/SR-.05,x,SR); a0=a if a0 is None else a0; txt+=(' ' if txt else '')+p['t']
            y.append(x.astype(np.float32)); n+=len(x); g=p.get('gap',.12) if k<len(parts)-1 else L.get('gap',spec.get('gap',.26)); y.append(np.zeros(int(g*SR),np.float32)); n+=int(g*SR)
        S.append(dict(p=txt,s=round(a0,3),e=ws[-1]['e'],words=ws))
    y=np.concatenate(y); dur=round(S[-1]['e']+spec.get('tail',.22),2); y=y[:int(dur*SR)]; y=np.pad(y,(0,int(dur*SR)-len(y)))
    # gentle broadcast chain: low cut, presence, compression, de-ess
    p=subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af',('highpass=f=55,equalizer=f=180:t=q:w=1:g=1,acompressor=threshold=-18dB:ratio=2:attack=12:release=140:makeup=1.5,alimiter=limit=0.89' if spec.get('caldo') else 'highpass=f=85,equalizer=f=260:t=q:w=1:g=-2,equalizer=f=3400:t=q:w=1.1:g=3,acompressor=threshold=-20dB:ratio=3:attack=6:release=90:makeup=2,deesser=i=0.25,alimiter=limit=0.89'),'-ar','48000',out],input=y.astype(np.float32).tobytes())
    if spec.get('crisp',True): crisp(out,S)
    if tl:
        raw=np.abs(y); e=np.array([np.sqrt((y[int(i*SR/30):int(i*SR/30)+1200]**2).mean()) if i*SR/30<len(y) else 0 for i in range(int(dur*30)+3)]); e=np.clip(e/np.percentile(e,93),0,1)**.7
        json.dump(dict(dur=dur,sents=S,rms=[round(float(v),3) for v in e]),open(tl,'w'))
    return dur
if __name__=='__main__': print('dur',build(json.load(open(sys.argv[1])),sys.argv[2],sys.argv[3] if len(sys.argv)>3 else None))
