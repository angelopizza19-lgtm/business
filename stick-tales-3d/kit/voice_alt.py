"""Other free voices, same line texts. supertonic 3 (weights OpenRAIL-M) and Kitten TTS mini 0.8 (Apache-2.0)."""
import sys,glob,json,unicodedata,wave,time
import numpy as np, onnxruntime as o
import os; _H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,_H)
R=os.environ.get('ST3D_DL',_H+'/../dl')+'/tts/'; so=o.SessionOptions(); so.intra_op_num_threads=2
def S(f): return o.InferenceSession(f,so,providers=['CPUExecutionProvider'])
class Super:
    sr=44100
    def __init__(s):
        d=glob.glob(R+'x_*supertonic*/*/')[0]; s.dp,s.te,s.ve,s.vo=[S(d+n+'.int8.onnx') for n in('duration_predictor','text_encoder','vector_estimator','vocoder')]
        s.ix=np.fromfile(d+'unicode_indexer.bin',np.int32); b=open(d+'voice.bin','rb').read(); h=np.frombuffer(b[:48],np.int64); s.h=h
        nt=int(h[1]*h[2]); nd=int(h[4]*h[5]); n=int(h[0]); a=np.frombuffer(b[48:],np.float32); s.ttl=a[:n*nt].reshape(n,h[1],h[2]); s.dps=a[n*nt:n*(nt+nd)].reshape(n,h[4],h[5]); s.n=n
    def say(s,t,v=0,sp=1.05,steps=16,seed=3):
        t='<en>'+unicodedata.normalize('NFKD',t)+'</en>'; ids=np.array([[s.ix[ord(c)] for c in t]],np.int64); m=np.ones((1,1,ids.shape[1]),np.float32); tt=s.ttl[v:v+1]; dd=s.dps[v:v+1]
        d=s.dp.run(None,dict(text_ids=ids,style_dp=dd,text_mask=m))[0]/sp; e=s.te.run(None,dict(text_ids=ids,style_ttl=tt,text_mask=m))[0]
        L=int((d[0]*s.sr+3071)//3072); x=np.random.default_rng(seed).standard_normal((1,144,L)).astype(np.float32); lm=np.ones((1,1,L),np.float32)
        for k in range(steps): x=s.ve.run(None,dict(noisy_latent=x,text_emb=e,style_ttl=tt,text_mask=m,latent_mask=lm,current_step=np.array([k],np.float32),total_step=np.array([steps],np.float32)))[0]
        return s.vo.run(None,dict(latent=x))[0].reshape(-1)[:int(d[0]*s.sr)]
class Kitten:
    sr=24000
    def __init__(s):
        d=glob.glob(R+'x_kitten*/*/')[0]; s.m=S(d+'model.onnx'); s.st=np.fromfile(d+'voices.bin',np.float32).reshape(8,400,256); s.tk={}
        for l in open(d+'tokens.txt',encoding='utf8'):
            l=l.rstrip('\n'); c,i=l.rsplit(' ',1); s.tk[c if c else ' ']=int(i)
    def say(s,t,v=0,sp=1.0):
        import voice; voice.sess(); g2p=voice.g2p
        p=g2p(t)
        for a,b in dict(A='eɪ',I='aɪ',O='oʊ',W='aʊ',Y='ɔɪ',ʤ='dʒ',ʧ='tʃ',ᵊ='ə',ᵻ='ɪ',T='ɾ').items(): p=p.replace(a,b)
        ids=[0]+[s.tk[c] for c in p if c in s.tk]+[10,0]; x=s.m.run(None,dict(input_ids=np.array([ids],np.int64),style=s.st[v][min(len(p),399)][None],speed=np.array([sp],np.float32)))[0].reshape(-1); return x[:-5000]
def f0(x,sr):
    import scipy.signal as g
    x=g.resample_poly(x,16000,sr) if sr!=16000 else x; F=[]
    for i in range(0,len(x)-1024,320):
        w=x[i:i+1024]*np.hanning(1024)
        if np.sqrt((w**2).mean())<.015: continue
        a=np.fft.irfft(np.abs(np.fft.rfft(w,2048))**2); a/=a[0]; k=40+np.argmax(a[40:230])
        if a[k]>.45:F.append(16000/k)
    F=np.array(F); return np.median(F),12*np.log2(np.percentile(F,95)/np.percentile(F,5))
if __name__=='__main__':
    T="In this town, gravity turns off every night at nine. But I forgot to tie down my bed!"
    for nm,E in(('super',Super()),('kitten',Kitten())):
        for v in range(E.n if nm=='super' else 8):
            t0=time.time(); x=E.say(T,v); a,b=f0(x/np.abs(x).max()*.8,E.sr); print(nm,v,'dur %.2f f0 %.0f range %.1f peak %.2f took %.1fs'%(len(x)/E.sr,a,b,np.abs(x).max(),time.time()-t0))
            import scipy.io.wavfile as w; w.write(f'{nm}{v}.wav',E.sr,(x/np.abs(x).max()*.8*32767).astype(np.int16))
