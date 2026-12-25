"""Scored-to-picture music + SFX + mix. python3 score.py music.json tl.json voice.wav silent.mp4 final.mp4
music.json: {"bpm":126,"key":"D","mode":"minor","motif":[[beat,dur,degree],...],"seed":1,
 "sections":[[cue,"style",["i","VI","iv","V"], {opts}],...], "hits":[[cue,"stab|soft|rim"],...], "sfx":[[cue,"type",vol],...]}   cue=[sentence,"word",offset] or seconds"""
import json,sys,re,subprocess,os
import numpy as np
from scipy.signal import fftconvolve,butter,sosfilt
from scipy.io import wavfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import sampler as S
from sampler import SR,note,one
KEY=dict(C=0,Db=1,D=2,Eb=3,E=4,F=5,Gb=6,G=7,Ab=8,A=9,Bb=10,B=11)
MIN=[0,2,3,5,7,8,11]; MAJ=[0,2,4,5,7,9,11]
CH={'i':(0,'m'),'I':(0,'M'),'ii':(2,'m'),'II':(2,'M'),'bII':(1,'M'),'iio':(2,'d'),'III':(3,'M'),'iii':(4,'m'),'iv':(5,'m'),'IV':(5,'M'),'V':(7,'M'),'V7':(7,'7'),'v':(7,'m'),'VI':(8,'M'),'vi':(9,'m'),'VII':(10,'M'),'viio':(11,'d')}
Q=dict(m=[0,3,7],M=[0,4,7],d=[0,3,6]); Q['7']=[0,4,7,10]
class Mix:
    def __init__(s,dur): s.n=int((dur+3)*SR); s.dry=np.zeros((s.n,2),np.float32); s.wet=np.zeros((s.n,2),np.float32)
    def add(s,x,t,g=1,pan=0,rev=.25):
        i=int(t*SR)
        if i<0: x=x[-i:]; i=0
        if i>=s.n or len(x)==0: return
        x=x[:s.n-i]; l,r=np.cos((pan+1)*np.pi/4)*1.414,np.sin((pan+1)*np.pi/4)*1.414; y=x*np.array([l,r],np.float32)*g; s.dry[i:i+len(y)]+=y; s.wet[i:i+len(y)]+=y*rev
    def out(s,seed=5):
        r=np.random.default_rng(seed); n=int(1.5*SR); t=np.arange(n)/SR; ir=r.normal(size=(n,2))*np.exp(-t*4.6)[:,None]; ir[:int(.012*SR)]=0
        ir=sosfilt(butter(2,[180,5200],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0)); return s.dry+np.stack([fftconvolve(s.wet[:,c],ir[:,c])[:s.n] for c in(0,1)],1)*.9
def voic(root,q,lo): # closed chord voicing from lo upward
    o=[]
    for iv in Q[q]:
        m=root+iv
        while m<lo: m+=12
        while m>=lo+12: m-=12
        o.append(m)
    return sorted(o)
def deg(d,tonic,sc): o,k=divmod(int(d),7); return tonic+12*o+sc[k]
def render(mu,tl,cue):
    M=Mix(tl['dur']); bt=60/mu['bpm']; key=KEY[mu['key']]; R=np.random.default_rng(mu.get('seed',1)); hum=lambda:R.normal(0,.006); vel=lambda v:float(np.clip(v+R.normal(0,.05),.15,1))
    secs=[(cue(s[0]),s[1],s[2],s[3] if len(s)>3 else {}) for s in mu['sections']]
    for si,(t0,sty,chs,op) in enumerate(secs):
        t1=secs[si+1][0] if si+1<len(secs) else tl['dur']; sc=MIN if op.get('mode',mu['mode'])=='minor' else MAJ; g=op.get('g',1); mot=op.get('motif',mu['motif']); tr=op.get('tr',0); sw=op.get('swing',.08)
        nb=int(np.ceil((t1-t0)/(4*bt)))
        ok=lambda t:t0-.02<=t<t1-.05
        def P(ins,m,t,v,d=None,pan=0,rev=.25,gg=1):
            if ok(t): M.add(note(ins,m,vel(v),d),max(0,t+hum()),g*gg,pan,rev)
        def D(path,t,v,pan=0,gg=1,dur=None):
            if ok(t): M.add(one(path,1,dur=dur),max(0,t+hum()*.5),g*gg*vel(v),pan,.2)
        for b in range(nb):
            T=t0+b*4*bt; r,q=CH[chs[b%len(chs)]]; root=key+tr+r; bass=36+root%12; bass=bass if bass>=33 else bass+12; bass=bass-12 if bass>43 else bass
            up=voic(root,q,57); hi=voic(root,q,64); B=lambda k:T+k*bt+(sw*bt if abs(k%1-.5)<.01 else 0)
            if sty=='tiptoe':
                for k,m in((0,bass),(2,bass+7 if bass+7<50 else bass-5)): P('bpizz',m,B(k),.8,None,-.1,.15,1.15); P('cpizz',m+12,B(k),.6,None,-.15,.2,.55)
                for k in(1,3):
                    for j,m in enumerate(up): P('apizz',m,B(k)+j*.006,.55,None,.25,.25,.5)
                for k in(.5,1.5,2.5,3.5): D('VSCO 1 Percussion/varWood/maraca%d.wav'%(1+int(k)%4+1),B(k),.35,.4,.35)
                if b%2==1: D('Percussion/Triangle3-HitM_v1_rr1_Sum.wav',B(3),.35,-.4,.25)
                for a,d,dg in mot:
                    if a//4==b%2: P(op.get('lead','bsn'),deg(dg,48+key+tr+(12 if op.get('lead','bsn') in('clar','flute','oboe') else 0),sc),B(a%4),.75,None,-.05,.3,.95)
            elif sty=='bounce':
                for k,m in((0,bass),(2,bass+7 if bass+7<50 else bass-5)): P('tuba',m if m>=34 else m+12,B(k),.7,.22,0,.2,.6); P('bpizz',m,B(k),.8,None,-.1,.15,.9)
                for k in(1,3):
                    for j,m in enumerate(up): P('apizz',m,B(k)+j*.005,.7,None,.2,.25,.55)
                    D('VSCO 1 Percussion/varWood/tambourine_down_2.wav',B(k),.5,.35,.3)
                for k in(0,2): D('Percussion/BDrumNewhit_v3_rr1_Sum.wav',B(k),.6,0,.35)
                for a,d,dg in mot:
                    if a//4==b%2:
                        m=deg(dg,60+key+tr,sc); P(op.get('lead','marimba'),m,B(a%4),.85,None,-.1,.25,1.0); P('glock',m+24 if m+24<106 else m+12,B(a%4),.4,None,.25,.35,.16); P('vpizz',m+12 if m+12<87 else m,B(a%4),.6,None,-.35,.3,.35)
            elif sty=='panic':
                seq=[0,2,1,2]
                for k in range(16):
                    m=up[seq[k%4]%len(up)]; P('vspic',m+12 if m+12<86 else m,T+k*bt/4,.62 if k%4 else .9,.16,-.3,.2,.5)
                for k in range(8): P('cspic',bass+12*(k%2),T+k*bt/2,.8 if k%2==0 else .55,.2,.2,.2,.7)
                for k,m in((0,bass),(1.5,bass),(3,bass+7 if bass<43 else bass-5)): P('tuba',m if m>=34 else m+12,T+k*bt,.8,.2,0,.2,.6)
                for k in range(8): D('Percussion/Snare2-taps_v%d_rr%d_Sum.wav'%(3 if k%4==2 else 1,1+k%2),T+k*bt/2,.6,.1,.4)
                D('Percussion/Timpani/Timpani1_Hit_v3_rr1_Sum.wav',T,.7,0,.5)
                for a,d,dg in mot:
                    if a//4==b%2: P(op.get('lead','xylo'),deg(dg,72+key+tr,sc),T+(a%4)*bt,.8,None,.1,.25,.55); P('clar',deg(dg,60+key+tr,sc),T+(a%4)*bt,.7,.2,-.1,.25,.45)
            elif sty=='float':
                ar=[bass+12]+voic(root,q,55)+voic(root,q,67)
                for k in range(8):
                    m=(ar+ar[-2:0:-1])[k%(2*len(ar)-2)]; P('harp',m,T+k*bt/2,.55,None,-.25+.07*k,.45,.8)
                for j,m in enumerate(hi): P('vtrem',m,T,.4,4*bt,(-.4,.1,.4,.2)[j],.4,.2)
                for a,d,dg in mot:
                    if a//4==b%2: P('flute',min(95,deg(dg,72+key+tr,sc)),T+(a%4)*bt,.6,None,.05,.45,.6); P('glock',min(106,deg(dg,84+key+tr,sc)),T+(a%4)*bt,.45,None,.3,.5,.2)
            elif sty=='hold':
                for j,m in enumerate(up): P('vtrem',m,T,.5,4*bt,(-.4,.1,.4,.2)[j],.35,.33)
                for k in range(0,4,2): P('bpizz',bass,T+k*bt,.6,None,0,.25,.8)
            elif sty=='tick':
                for k in range(4): D('Percussion/Claves1_Hit_v%d_rr1_Sum.wav'%(2 if k%2==0 else 1),T+k*bt,.45,.15,.35)
                P('bpizz',bass,T,.7,None,0,.25,.9)
        # pickup into next section: short scale run
        if si+1<len(secs) and secs[si+1][1] not in('stop','hold') and sty!='stop' and op.get('run',1) and t1-t0>1.2:
            for k in range(4): M.add(note('clar' if sty!='bounce' else 'marimba',deg(3+k,60+key+tr,sc),.5),t1-(4-k)*bt/4,.4*g,-.2,.3)
    for h in mu.get('hits',[]):
        t=cue(h[0]); k=h[1]; r,q=CH[h[2] if len(h)>2 else ('i' if mu['mode']=='minor' else 'I')]; root=key+r; b=36+root%12; b=b-12 if b>43 else b
        if k=='stab':
            for m in voic(root,q,60): M.add(note('vpizz',m,.95),t,.7,-.2); M.add(note('horn',m-12,.9,.3),t,.5,.2,.35)
            M.add(note('tuba',max(34,b),.95,.3),t,.8); M.add(one('Percussion/Timpani/Timpani1_Hit_v3_rr2_Sum.wav'),t,.8); M.add(one('Percussion/BDrumNewhit_v6_rr1_Sum.wav'),t,.8); M.add(one('Percussion/cymbal-crash1_mf_rr1.wav',dur=1.4),t,.28,.2)
        elif k=='soft':
            M.add(note('bpizz',b,.9),t,1); [M.add(note('apizz',m,.8),t,.6,.1) for m in voic(root,q,55)]
    x=M.out(); 
    return x[:int(tl['dur']*SR)]
# ---- real + synth effects
REAL=dict(crash=('Percussion/cymbal-crash1_ff_rr1.wav',0,1.6),boom=('Percussion/BDrumNewhit_v7_rr1_Sum.wav',0,None),glass=('Miscellania Raw/Misc 1/glass_break3.wav',0,None),glass2=('Miscellania Raw/Misc 1/glass_break6.wav',0,None),
 slap=('VSCO 1 Percussion/varWood/slapstick1.wav',0,None),vibra=('VSCO 1 Percussion/varWood/vibraslap2.wav',0,1.5),ratchet=('VSCO 1 Percussion/varWood/ratchet1.wav',0,.7),guiro=('VSCO 1 Percussion/varWood/guiro_short2.wav',0,None),gong=('Percussion/gongHit_mf.wav',0,2.2),
 up=('Miscellania Raw/Misc 2/glock_glisses/glock_fx_up_pentatonic_med_01.wav',0,1.4),down=('Miscellania Raw/Misc 2/glock_glisses/glock_fx_down_chromatic_fast_02.wav',0,1.2),bell=('Percussion/TB_hit_C4_v4_rr1.wav',0,2.0),wood=('VSCO 1 Percussion/varWood/wood_click_f.wav',0,None),swell=('Percussion/susCymb1-cresc-Short_v1.wav',0,None),
 wah=('Brass/OldTrombone/Fall/Trombone_Fall_A#2_1.wav',0,None),sleigh=('Percussion/Sleighbells_Hit_v1_rr1_Mid.wav',0,None),cork=('VSCO 1 Percussion/varWood/wood_click3_loud.wav',4,None))
def slide(a,b,d): # slide whistle
    n=int(d*SR); t=np.arange(n)/SR; f=a*(b/a)**(t/d)*(1+.012*np.sin(2*np.pi*6.5*t)); ph=2*np.pi*np.cumsum(f)/SR; x=(np.sin(ph)+.18*np.sin(2*ph)+.05*np.sin(3*ph)+np.random.default_rng(1).normal(size=n)*.02)*np.minimum(1,np.minimum(t/.03,(d-t)/.05)); return np.stack([x,x],1).astype(np.float32)*.5
def sfx(mu,tl,cue):
    import stsound as Z
    M=Mix(tl['dur']); r=np.random.default_rng(mu.get('seed',1))
    for c in mu.get('sfx',[]):
        t=cue(c[0]); k=c[1]; v=c[2] if len(c)>2 else .7
        if k in REAL: p,pt,d=REAL[k]; M.add(one(p,1,pt,d),t,v,0,.12)
        elif k.startswith('slide'): _,a,b,d=k.split(':'); M.add(slide(float(a),float(b),float(d)),t,v*.6,0,.3)
        else: x,h=Z.make_sfx(dict(type=k),r,'funny'); x=np.asarray(x).T.astype(np.float32); M.add(x/(np.abs(x).max()+1e-9),t-h,v*.7,0,.1)
    return M.out()[:int(tl['dur']*SR)]
def main(mf,tf,vf,vid,out):
    import stsound as Z
    mu=json.load(open(mf)); tl=json.load(open(tf))
    def cue(q):
        if not isinstance(q,list): return float(q)
        si,w,o=(q+[None,0])[:3] if len(q)<3 else q; ws=tl['sents'][si]['words']; f=ws[0] if w is None else next(x for x in ws if re.sub(r"[^a-z']","",x['w'].lower()).startswith(w)); return max(0,f['s']-.05+(o or 0))
    n=int(tl['dur']*SR); sr,v=wavfile.read(vf); v=v.astype(np.float64); v=v/(32768 if np.abs(v).max()>2 else 1); v=v if v.ndim==1 else v.mean(1); v=np.pad(v,(0,max(0,n-len(v))))[:n]
    m=render(mu,tl,cue); s=sfx(mu,tl,cue); s=np.pad(s,((0,n-len(s)),(0,0)))[:n]; m=np.pad(m,((0,n-len(m)),(0,0)))[:n]
    rms=lambda x:np.sqrt((x**2).mean()+1e-12); act=np.abs(v)>.01; V=np.stack([v,v],1)
    e=np.convolve(np.abs(v),np.ones(2400)/2400,'same'); e=np.clip(e/np.percentile(e[act],70),0,1); from_=int(.05*SR); e=np.convolve(e,np.ones(from_)/from_,'same')
    vr=rms(v[act]); m=np.tanh(m/ (np.percentile(np.abs(m),99.5)+1e-9)*.9); m*=vr*10**(mu.get('music_db',-7)/20)/rms(m); 
    dip=sosfilt(butter(2,[1200,4200],'band',fs=SR,output='sos'),m,axis=0); m=(m-dip*.45*e[:,None])*(1-.32*e)[:,None]          # duck + make room for speech
    s*=vr*10**(mu.get('sfx_db',4)/20); mo=wavfile.read(os.path.dirname(os.path.abspath(tf))+'/moto.wav')[1][:n]/32768.; mo=np.pad(mo,(0,n-len(mo))); s=s+mo[:,None]; 
    x=V+m+s; import instruments
    roh=x.T*10**((-14-Z.integrated(x.T))/20); k=int(.012*SR)
    for nm,q in(('music',m),('sfx',s)): wavfile.write(f'{out}.{nm}.wav',SR,(np.clip(q,-1,1)*32767).astype(np.int16))
    for dach in(-1.5,-2,-2.5,-3,-3.5):                    # AAC hebt Spitzen an: Limiter so weit senken, bis die fertige Datei unter -1 dBTP bleibt
        x=Z.limiter(roh,dach); x=Z.limiter(x*10**((-14-Z.integrated(x))/20),dach); x[:,-k:]*=np.linspace(1,0,k); wavfile.write(out+'.wav',SR,(np.clip(x.T,-1,1)*32767).astype(np.int16))
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',vid,'-i',out+'.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k','-shortest','-movflags','+faststart',out],check=True)
        y=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',out,'-vn','-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout,np.float32).reshape(-1,2).T.astype(np.float64); tp=float(Z.true_peak(y))
        if tp<=-1.1: break
    db=lambda q:round(20*np.log10(rms(q)),1); print('voice',db(v[act]),'music',db(m),'sfx',db(s),'LUFS',round(float(Z.integrated(y)),1),'TP Datei',round(tp,2),'Limiter',dach)
if __name__=='__main__': main(*sys.argv[1:])
