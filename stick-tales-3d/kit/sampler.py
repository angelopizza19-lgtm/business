"""Real orchestra samples (VSCO-2 CE, CC0 public domain). Detects true pitch once, then plays notes by midi number."""
import os,re,json,glob,sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
SR=48000; _H=os.path.dirname(os.path.abspath(__file__)); B=os.environ.get('ST3D_DL',_H+'/../dl')+'/VSCO-2-CE/'; IDX=_H+'/snd/index.json'
INS=dict(vpizz='Strings/Violin Section/Pizz',vspic='Strings/Violin Section/Spic',vtrem='Strings/Violin Section/Trem',apizz='Strings/Viola Section/pizz',cpizz='Strings/Cello Section/pizzT',cspic='Strings/Cello Section/spic',
 bpizz='Strings/Solo Contrabass/Pizz',harp='Strings/Harp',bsn='Woodwinds/Bassoon/stac',clar='Woodwinds/Clarinet/stac',flute='Woodwinds/Flute/stac',oboe='Woodwinds/Oboe/Stacc',marimba='Percussion/Marimba',xylo='Percussion/Xylo',glock='Percussion/Glock',
 tuba='Brass/Tuba/stac',horn='Brass/F Horn/stac',tfall='Brass/OldTrombone/Fall')
PC=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
_c={}
def load(f):
    if f not in _c:
        sr,x=wavfile.read(f); x=x.astype(np.float32)/(32768 if x.dtype==np.int16 else 2147483648 if x.dtype==np.int32 else 1); x=x if x.ndim==2 else np.stack([x,x],1); x=x[:,:2]
        if sr!=SR:
            from math import gcd; g=gcd(sr,SR); x=resample_poly(x,SR//g,sr//g,axis=0).astype(np.float32)
        e=np.abs(x).max(1); pk=e.max()+1e-9; on=np.argmax(e>pk*.06); x=x[max(0,on-96):]; _c[f]=x/pk
    return _c[f]
def f0(x):
    m=x.mean(1)[2400:2400+9600]; m=m*np.hanning(len(m)); n=1<<16; S=np.fft.rfft(m,n); a=np.fft.irfft(np.abs(S)**2)[:2400]; lo=16
    d=a/(a[0]+1e-9); i=lo+np.argmax(d[lo:]); 
    for k in (2,3,4):                                   # prefer the shortest strong period
        j=i//k
        if j>lo and d[max(lo,j-2):j+3].max()>.86*d[i]: i=max(lo,j-2)+np.argmax(d[max(lo,j-2):j+3]); break
    return SR/i
def index():
    if os.path.exists(IDX): return json.load(open(IDX))
    I={}
    for k,d in INS.items():
        L=[]
        for f in sorted(glob.glob(B+d+'/*.wav')):
            m=re.search(r'_([A-G])(#?)(-?\d)(?:_|\.)',f)
            if not m: continue
            pc=(PC[m[1]]+(1 if m[2] else 0))%12; oc=int(m[3]); v=re.search(r'_v(\d)',f); L.append([f,pc,oc,int(v[1]) if v else 1])
        # one octave offset per instrument, by majority vote of detected pitches
        votes=[]
        for f,pc,oc,v in L[::max(1,len(L)//14)]:
            md=69+12*np.log2(f0(load(f))/440); votes.append(round((md-(pc+12*(oc+1)))/12))
        off={'bpizz':1,'glock':1}.get(k,int(np.median(votes))); I[k]=[[f,pc+12*(oc+1)+12*off,v] for f,pc,oc,v in L]; print(k,len(L),'octave offset',off,votes,'range',min(n[1] for n in I[k]),max(n[1] for n in I[k]))
    os.makedirs(os.path.dirname(IDX),exist_ok=True); json.dump(I,open(IDX,'w')); return I
I=index(); _r=np.random.default_rng(3)
def note(ins,m,vel=.7,dur=None):
    L=I[ins]; d=min(abs(n[1]-m) for n in L); C=[n for n in L if abs(n[1]-m)==d]; vs=sorted({n[2] for n in C}); v=vs[min(len(vs)-1,int(vel*len(vs)))]; C=[n for n in C if n[2]==v]; f,b,_=C[_r.integers(len(C))]
    x=load(f); r=2**((m-b)/12)
    if abs(r-1)>1e-4: q=np.arange(0,len(x)-1,r); x=np.stack([np.interp(q,np.arange(len(x)),x[:,c]) for c in(0,1)],1).astype(np.float32)
    if dur: n=int(dur*SR); x=x[:n+4800].copy(); k=min(4800,len(x)); x[-k:]*=np.linspace(1,0,k)[:,None]**1.5
    return x*(vel**1.3)
def one(path,vel=.8,pitch=0,dur=None):
    x=load(B+path if not path.startswith('/') else path)
    if pitch: q=np.arange(0,len(x)-1,2**(pitch/12)); x=np.stack([np.interp(q,np.arange(len(x)),x[:,c]) for c in(0,1)],1).astype(np.float32)
    if dur: n=int(dur*SR); x=x[:n].copy(); k=min(9600,len(x)); x[-k:]*=np.linspace(1,0,k)[:,None]
    return x*vel
