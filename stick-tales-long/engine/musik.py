"""Musik- und Geraeuschplan fuer lange Videos. python3 musik.py videos/jump tags.json music.json
musik.txt im Videoordner:  'bpm 108', 'key D major', 'seed 3', 'motif 0 .5 0, .5 .5 2, ...',
  's <satz>[/wort[/versatz]] <stil> <akkorde,mit,komma> [mode=minor tr=2 g=.9 lead=clar]'  und  'x <satz>[/wort[/versatz]] <geraeusch> [laut]'.
Zettel bekommen automatisch ein leises Geraeusch, Ortswechsel einen Wischer, 'hits' einen Schlag. Handgesetzte Geraeusche haben Vorrang."""
import json,sys,os
V,tg,out=sys.argv[1:4]; tl=json.load(open(V+'/tl.json')); I={s['k']:i for i,s in enumerate(tl['sents'])}
import re
def cue(q):
    k,w,o=(q.split('/')+['',''])[:3]
    if re.match(r'^[\d.]+$',k): return float(k)
    ws=tl['sents'][I[k]]['words']; f=ws[0] if not w else next(x for x in ws if re.sub(r"[^a-z']",'',x['w'].lower()).startswith(w))
    return max(0,f['s']-.05+float(o or 0))
mu=dict(seed=1,music_db=-9.5,sfx_db=3,sections=[],hits=[],sfx=[]); hand=[]
for z in open(V+'/musik.txt',encoding='utf8'):
    z=z.split('#')[0].split()
    if not z: continue
    if z[0] in('bpm','seed','music_db','sfx_db'): mu[z[0]]=float(z[1]) if '.' in z[1] or z[0].endswith('db') else int(z[1])
    elif z[0]=='key': mu['key'],mu['mode']=z[1:3]
    elif z[0]=='motif': mu['motif']=[[float(x) for x in q.split()] for q in ' '.join(z[1:]).split(',')]
    elif z[0]=='s':
        op={}
        for e in z[4:]:
            k,v=e.split('='); op[k]=v if k in('mode','lead') else float(v) if '.' in v else int(v)
        mu['sections'].append([cue(z[1]),z[2],z[3].split(','),op])
    elif z[0]=='h': mu['hits'].append([cue(z[1]),z[2]]+z[3:4])
    elif z[0]=='x': hand.append([cue(z[1]),z[2],float(z[3]) if len(z)>3 else .6])
mu['sections'].sort(key=lambda s:s[0]); zu=lambda t,d=.35:any(abs(t-h[0])<d for h in hand); n=0
for t,art,s in json.load(open(tg)):
    if zu(t): continue
    if art=='tag': n+=1; hand.append([t,('pop','cork','wood','pop','clink')[n%5],(.34,.3,.22,.34,.26)[n%5]])
    elif art=='ink': hand.append([max(0,t-.12),'whoosh',.38])
    elif art=='hit': hand.append([t,'impact',.6])
mu['sfx']=sorted(hand); json.dump(mu,open(out,'w')); print(V,len(mu['sections']),'Abschnitte',len(hand),'Geraeusche')
