"""Erzaehlstimme fuer lange Videos: python stimme.py video/ -> vo.wav, tl.json, untertitel.srt
Nutzt die Stimme aus stick-tales-3d (Kokoro, Fenrir). Jeder Satz wird einzeln gesprochen, damit die Wortzeiten stimmen."""
import sys,os,json,re
K=os.environ.get('ST3D_KIT','st3d/kit'); sys.path.insert(0,K); import voice as V
V.OV.update(tv='tˌivˈi',skies='skˈIz',mariana='mˌɛɹiˈænə',forties='fˈɔɹTiz',shanidar='ʃˈænɪdɑɹ',wound='wˈund',close='klˈOs',lives='lˈɪvz',live='lˈɪv',use='jˈuz',does='dˈʌz',borneo='bˈɔɹniO',otzi='ˈɜtsi')
def main(d):
    S=json.load(open(d+'/vo.json')); 
    for l in S['lines']:
        P=[q.strip() for q in re.findall(r'[^.?!]+[.?!]+',l['t'].replace('Ö','O'))]
        if len(P)>1: l['parts']=[{'t':q,'gap':.24} for q in P]
    dur=V.build(S,d+'/vo.wav',d+'/tl.json'); T=json.load(open(d+'/tl.json'))
    for s,l in zip(T['sents'],S['lines']): s['k']=l['k']
    json.dump(T,open(d+'/tl.json','w')); srt(T,d+'/untertitel.srt'); print(d,'dur',dur)
def srt(T,out):
    f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t//60%60,t%60,round(t*1000)%1000); C=[]
    for s in T['sents']:
        cur=[]
        for w in s['words']:
            cur.append(w); n=sum(len(x['w'])+1 for x in cur)
            if re.search(r'[.?!]$',w['w']) or n>62 or (n>34 and w['w'][-1]==','): C.append(cur);cur=[]
        if cur: C.append(cur)
    with open(out,'w') as h:
        for i,c in enumerate(C):
            e=min(c[-1]['e']+.25,C[i+1][0]['s']-.02) if i+1<len(C) else c[-1]['e']+.4
            h.write(f"{i+1}\n{f(max(0,c[0]['s']-.03))} --> {f(e)}\n{' '.join(x['w'] for x in c)}\n\n")
if __name__=='__main__': [main(d) for d in sys.argv[1:]]
