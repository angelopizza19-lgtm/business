"""Voci italiane: Piper paola/riccardo e Kokoro im_nicola, fonemi da espeak-ng (it). Testo o fonemi diretti con '/.../'."""
import ctypes,glob,json,os,re,numpy as np,onnxruntime as o,espeakng_loader as el
import scipy.signal as g
H=os.path.dirname(os.path.abspath(__file__));D=os.environ.get('ST3D_DL',H+'/../dl')+'/'
so=o.SessionOptions();so.intra_op_num_threads=1
_e=None
PAR={'Cumbandonio':'kumbandˈɔnjo','YouTube':'jutˈub','Easy Rider':'ˈizi rˈajder','Harley':'ˈarlej','trading':'trˈɛjdiŋɡ','motoclub':'mˌotoklˈɛb','Mattia':'matːˈia','Uagliò':'waʎːˈɔ'}
def esp():
    global _e
    if _e is None:
        _e=ctypes.CDLL(el.get_library_path());_e.espeak_Initialize(2,0,str(el.get_data_path()).encode(),0);assert _e.espeak_SetVoiceByName(b'it')==0
        _e.espeak_TextToPhonemes.restype=ctypes.c_char_p;_e.espeak_TextToPhonemes.argtypes=[ctypes.POINTER(ctypes.c_char_p),ctypes.c_int,ctypes.c_int]
    return _e
def fon(t):
    if t[0]=='/': return t.strip('/')
    if any(k in t for k in PAR):
        z=re.split('('+'|'.join(map(re.escape,PAR))+')',t);o=''
        for q in z:
            if q in PAR: o+=' '+PAR[q]
            elif q.strip(): o+=(' ' if q[0]==' ' else '')+fon(q.strip())
        return re.sub(r' +',' ',re.sub(r' ([.,!?])',r'\1',o)).strip()
    r=''
    for p in re.findall(r"[^.,:;!?…]+|[.,:;!?…]+",t):
        if re.match(r'[.,:;!?…]',p): r+=p[0]+' ';continue
        c=ctypes.c_char_p(p.strip().encode()); 
        while c.value: r+=esp().espeak_TextToPhonemes(ctypes.byref(c),1,2).decode()
    r=re.sub(r'\([a-z-]+\)','',r).strip()
    # espeak chiude le vocali finali all'inglese (ɪ ʊ): in italiano restano piene
    return r.replace('ɪ','i').replace('ʊ','u').replace('ʌ','a')
_m={}
def dire(v,t,sp=1.0,seed=0):
    f=fon(t)
    if v in('paola','riccardo'):
        if v not in _m:
            d=glob.glob(D+f'it/vits*{v}*/')[0];_m[v]=(o.InferenceSession(glob.glob(d+'*.onnx')[0],so,providers=['CPUExecutionProvider']),json.load(open(glob.glob(d+'*.onnx.json')[0])))
        s,c=_m[v];M=c['phoneme_id_map'];ids=list(M['^'])+M['_']
        for ch in f:
            if ch in M: ids+=M[ch]+M['_']
        ids+=M['$'];x=s.run(None,dict(input=np.array([ids],np.int64),input_lengths=np.array([len(ids)],np.int64),scales=np.array([.6,1/sp,.75],np.float32)))[0].reshape(-1);sr=c['audio']['sample_rate']
    else:
        if 'k' not in _m: _m['k']=(o.InferenceSession(D+'kokoro/kokoro-v1.0.onnx',so,providers=['CPUExecutionProvider']),np.load(D+'kokoro/voices-v1.0.bin'),json.load(open(D+'kokoro-onnx/src/kokoro_onnx/config.json'))['vocab'])
        s,V,vc=_m['k'];q=f
        for a,b in(('t͡ʃ','ʧ'),('d͡ʒ','ʤ'),('tʃ','ʧ'),('dʒ','ʤ'),('t͡s','ʦ'),('d͡z','ʣ'),('ts','ʦ'),('dz','ʣ')): q=q.replace(a,b)
        ids=[vc[c] for c in q if c in vc]
        st=sum(V[n]*float(k) for n,k in(z.split('*') for z in v.split('+')))
        x=s.run(None,dict(tokens=np.array([[0,*ids,0]],np.int64),style=st[len(ids)].astype(np.float32),speed=np.array([sp],np.float32)))[0].reshape(-1);sr=24000
    if sr!=24000: x=g.resample_poly(x,24000//np.gcd(24000,sr),sr//np.gcd(24000,sr))
    x=(x/np.abs(x).max()*.5).astype(np.float32);e=np.array([np.abs(x[i:i+240]).max() for i in range(0,len(x),240)]);on=np.where(e>.015)[0]
    return x[max(0,on[0]*240-360):min(len(x),on[-1]*240+1200)].copy()
