"""script.txt -> vo.json.  Zeile: schluessel | Text | gap=.4 sp=1.0 pitch=.5   python script2vo.py video/"""
import sys,json,os
d=sys.argv[1]; L=[]
for z in open(os.path.join(d,'script.txt'),encoding='utf-8'):
    if not z.strip() or z[0]=='#': continue
    p=[q.strip() for q in z.split('|')]; o={'k':p[0],'t':p[1]}
    for q in (p[2].split() if len(p)>2 else []): a,b=q.split('='); o[a]=float(b) if a!='v' else b
    L.append(o)
json.dump(dict(narrator='am_fenrir',speed=.96,gap=.34,tail=1.6,lines=L),open(os.path.join(d,'vo.json'),'w'),indent=0)
print(len(L),'Saetze',sum(len(l['t'].split()) for l in L),'Woerter')
