import onnxruntime as o,numpy as np,scipy.signal as g
_s=None
def mos(x,sr=24000):
    # DNSMOS (Microsoft): qualita' del parlato 1-5: SIG voce, OVR totale
    global _s
    _s=_s or o.InferenceSession('dl/mos/sig.onnx',providers=['CPUExecutionProvider']);y=g.resample_poly(x,16000//8000,sr//8000).astype(np.float32);y=y/np.abs(y).max()*.6;n=int(9.01*16000)
    while len(y)<n:y=np.concatenate([y,y])
    r=np.array([_s.run(None,{_s.get_inputs()[0].name:y[i:i+n][None]})[0][0] for i in range(0,len(y)-n+1,16000)]).mean(0)
    p=lambda c,v:np.polyval(c,v);return p([-.08397278,1.22083953,.0052439],r[0]),p([-.06766283,1.11546468,.04602535],r[2])
