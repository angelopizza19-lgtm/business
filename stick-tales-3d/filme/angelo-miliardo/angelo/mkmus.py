# musica + effetti: scrive music.json; motore Harley sintetizzato in vo-separato
import json,os,numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt
Z=os.path.dirname(os.path.abspath(__file__))+'/'; T=json.load(open(Z+'tl.json')); S={s['id']:s for s in T['sents']}
c=lambda i,o=0: round(max(0,S[i]['s']-.05+o),3); e=lambda i,o=0: round(S[i]['e']+o,3)
w=lambda i,k,o=0: round(next(q['s'] for q in S[i]['words'] if k in q['w'].lower())+o,3)
m=dict(bpm=120,key='C',mode='major',seed=31,music_db=-9,sfx_db=4.5,motif=[[0,.5,0],[.5,.5,2],[1,1,4],[2.5,.5,5],[3,1,4],[4,.5,3],[4.5,.5,1],[5,1,2],[6.5,.5,1],[7,1,0]],
sections=[[0,'bounce',['I','IV','V','I'],{'g':.9}],[w('s2','portafoglio',-.1),'tiptoe',['vi','ii'],{'lead':'bsn'}],[c('s3'),'bounce',['I','IV','ii','V'],{'g':.85}],
[c('w1'),'bounce',['I','vi','IV','V'],{'tr':2}],[c('t1'),'tiptoe',['i','VI'],{'mode':'minor','lead':'clar'}],[c('t3',-.12),'panic',['i','iv'],{'mode':'minor','g':.75}],[c('t4'),'tiptoe',['i','iv','V'],{'mode':'minor','lead':'bsn'}],[c('t5'),'bounce',['I','V','IV','V'],{'tr':3}],
[c('y1'),'tiptoe',['I','IV','V','I'],{'lead':'clar'}],[c('y2'),'bounce',['I','IV'],{'g':.85}],[c('y3'),'tiptoe',['ii','V'],{'lead':'bsn'}],[w('y4','dieci',-.1),'bounce',['I','V'],{'tr':4}],
[c('r1'),'bounce',['I','V','vi','IV'],{'tr':4}],[c('r4'),'float',['I','IV'],{'tr':4,'g':1.1}],[w('r4','miliardo',-.1),'bounce',['I'],{'tr':4}],
[c('c1'),'tiptoe',['i','VI','iv','V'],{'mode':'minor','tr':-3,'lead':'bsn','g':1.1,'run':0}],[c('c3'),'hold',['i','iv'],{'mode':'minor','tr':-3,'g':1.1}],[c('c5',1.2),'panic',['i'],{'mode':'minor','tr':-3,'g':.7}],[c('c6'),'hold',['i','iio','V'],{'mode':'minor','tr':-3,'g':1.15}],[c('c9'),'tick',['i'],{'mode':'minor'}],[c('c10'),'hold',['V'],{'mode':'minor','g':1.2}],
[c('h1'),'panic',['i','VI','VII','i'],{'mode':'minor','g':.95}],[c('h3'),'tick',['i','iv'],{'mode':'minor','g':1.1}],[c('h6'),'panic',['i','VI'],{'mode':'minor','g':.8}],[c('h7'),'tiptoe',['I','IV','V','I'],{'lead':'clar'}],[c('e1',-.2),'bounce',['I','V','vi','IV'],{'tr':2}],[c('e2'),'float',['I','IV','V'],{'tr':2,'g':1.1}],[e('e3',.3),'bounce',['I','I'],{'tr':2}]],
hits=[[c('t3',-.1),'stab','iv'],[w('y4','dieci',-.1),'stab','I'],[w('r4','miliardo',-.1),'stab','I'],[c('c1',.2),'stab','i'],[c('c5',1.2),'stab','i'],[c('h1'),'stab','i'],[c('h2',2.3),'stab','i'],[e('e3',.35),'stab','I']],
sfx=[[c('s2',.3),'pop',.5],[w('s2','portafoglio',-.35),'pop',.6],[w('s2','vuoto',.1),'slide:900:1500:0.7',.2],[w('s3','due',-.5),'ding',.6],[w('s1','angelo',-.05),'pop',.6],[c('w1'),'whoosh',.45],[c('w2'),'whoosh',.4],[w('w2','tramonto',-.25),'whoosh',.4],[c('w3'),'sleigh',.5],[c('w4'),'up',.6],
[c('t2',.2),'click' if False else 'cork',.8],[c('t3',-.1),'down',.8],[c('t4',.5),'thump',.7],[w('t4','riprova',.18),'cork',.8],[c('t5',.1),'up',.7],[c('t5',1.6),'ding',.5],[c('y1'),'ding',.4],[w('y2','iscrivetevi',.1),'pop',.6]]+[[w('y3','undici',-.2+.42*i),'pop',.5] for i in range(4)]+[[w('y4','dieci',-.6),'swell',.5],[w('y4','dieci',-.1),'crash',.5],[w('y4','dieci'),'up',.7],
[c('r1',.1),'sleigh',.4],[c('r2'),'whoosh',.4],[w('r2','piscina',-.1),'splash',.5],[w('r2','macchina',-.1),'whoosh',.6],[w('r4','cento'),'thump',.6],[w('r4','cinquecento'),'thump',.7],[w('r4','miliardo',-.1),'crash',.55],[w('r4','miliardo'),'bell',.6],
[c('c1',.2),'gong',.3],[w('c1','mattia'),'boom',.5],[c('c3'),'boom',.5],[w('c4','no',-.05),'slap',1.0],[c('c5',1.2),'ratchet',.8],[c('c5',1.35),'slide:900:350:0.4',.25],[c('c7',.45),'whoosh',.35],[c('c8',.45),'whoosh',.35],[c('c9',.1),'guiro',.5],[c('h2',.75),'boom',.7],
[c('h4',.55),'clink',.7],[c('h6'),'whoosh',.6],[c('h6',.05),'boing',.6],[e('h6',.8),'thump',.8],[c('h8',1.35),'pop',.6],[w('h9','peroni'),'ding',.6],[e('e3',.35),'bell',.6],[e('e3',.35),'crash',.35]])
json.dump(m,open(Z+'music.json','w'))
# V2: due scoppi irregolari per giro (45 gradi)
sr=48000; n=int(T['dur']*sr); t=np.arange(n)/sr; def_=lambda P:np.interp(t,[p[0] for p in P],[p[1] for p in P])
h1,h2,h3,e1=c('h1'),c('h2'),c('h3'),c('e1',-.2)
rpm=def_([(0,9),(c('c10',1.9),8),(h1,15),(h1+1.2,19),(h2,21),(h2+1.6,11),(h2+2.4,6.5),(e1,6.5),(e1+.35,9),(e1+1.4,20),(e1+1.6,14),(e1+3.4,22),(c('e2'),15),(T['dur'],15)])
vol=def_([(0,0),(e('c10',.1),0),(c('c11'),.14),(h1,.35),(h1+1.4,.75),(h2,1),(h2+2.2,.45),(h3-.1,.3),(h3+.2,.07),(c('h7'),.06),(e1-.05,.08),(e1+.35,.7),(e1+1.4,.85),(e1+4,.12),(c('e2'),.4),(c('e2')+.5,.3),(e('e3'),.3),(T['dur']-.1,.0)])
ph=np.cumsum(rpm)/sr; r=np.random.default_rng(2); nz=sosfilt(butter(2,[60,1400],'band',fs=sr,output='sos'),r.normal(size=n)); x=np.zeros(n)
for off,g in((0,1),(.39,.82)):
    p=(ph+off)%1; x+=g*np.exp(-p*9)*(np.sin(TAU:=2*np.pi*p*5.2)*1.0+nz*2.2*np.exp(-p*6))
x=sosfilt(butter(2,[38,2600],'band',fs=sr,output='sos'),np.tanh(x*1.7)); x=x/np.percentile(np.abs(x),99)*vol*.16
wavfile.write(Z+'moto.wav',sr,(np.clip(x,-1,1)*32767).astype(np.int16)); print('ok',len(m['sfx']))
