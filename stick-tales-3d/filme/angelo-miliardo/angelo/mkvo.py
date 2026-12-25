import json,sys,os
Z=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,Z+'../kit')
# solo voci italiane (Nicola, Sara) + una goccia di timbro diverso per Mattia; fonemi sempre italiani
V=dict(N=('im_nicola*.85+if_sara*.15',0,.97),A=('im_nicola*.6+if_sara*.4',1,1.0),M=('im_nicola*.7+hm_omega*.3',0,.92),C=('im_nicola*1',-2.5,.92))
IRP={"Uagliò! Posa sta pistola. Mo mo!":"/waʎʎˈɔ! pˈɔza sta pistˈɔla! mˈɔ, mˈɔ!/","Io so Cumbandonio. E mo te porto a fà nu giro.":"/ˈio sˈɔ kumbandˈɔnjə. e mˈɔ, te pˈɔrtə a fˈa nu dʒˈirə./","Statte quieto, Angelo. A chisto ce penzo io.":"/stˈatte kwjˈetə, ˈandʒelo. a kkˈistə, tʃe pˈɛndzə ˈio./","No. A me m'abbasta na birra Peroni.":"/nˈɔ! m abbˈasta, na pˈittsa./"}
L=[ # id, chi, testo, pausa dopo, extra
('s1','N',"Questa è la storia di Angelo.",.15),
('s2','N',"Occhiali neri, capelli marroni, e il portafoglio vuoto.",.45),
('s3','A',"Ciao a tutti! Io sono Angelo, e oggi ho esattamente due euro.",.4),
('s4','A',"Ma vi giuro una cosa: io divento ricco!",.5),
('w1','N',"Così Angelo comincia a lavorare. Consegna pizze.",.2),
('w2','N',"Con il sole, al tramonto,",.12),
('w3','N',"e perfino sotto la neve.",.4),
('w4','A',"Cento euro! È un inizio.",.5),
('t1','N',"Poi scopre il trading.",.25),
('t2','A',"Compro!",.35),
('t3','A',"No, no, no! Perché scende?",.45),
('t4','N',"La prima volta perde quasi tutto. Però lui studia, sbaglia, e riprova.",.35),
('t5','A',"Sale! Sale! Guardate come sale!",.6),
('y1','N',"E ogni sera racconta tutto su YouTube.",.3),
('y2','A',"Ragazzi, benvenuti sul mio canale! Iscrivetevi!",.4),
('y3','N',"Il primo video fa dodici visualizzazioni. Undici sono di sua mamma.",.5),
('y4','N',"Poi, una mattina, dieci milioni!",.7),
('r1','N',"E arrivano i soldi. Tanti soldi.",.3),
('r2','N',"La villa, la piscina, la macchina d'oro.",.35),
('r3','A',"Mamma! Ce l'ho fatta!",.45),
('r4','N',"Cento milioni. Cinquecento milioni. E alla fine, un miliardo!",1.0),
('c1','N',"Ma proprio in quel momento arriva un signore. Si chiama Mattia.",.5),
('c2','M',"Ciao, Angelo. Che bella montagna di soldi.",.35),
('c3','M',"Dammi un miliardo.",.6),
('c4','A',"Un miliardo? No!",.6),
('c5','M',"No? Allora te lo chiedo un'altra volta.",.9),
('c6','N',"Angelo ha paura.",.4),
('c7','N',"Angelo guarda a destra.",.6),
('c8','N',"Poi guarda a sinistra.",.6),
('c9','N',"Non c'è nessuno.",.4),
('c10','A',"Aiuto! Qualcuno mi aiuti!",1.3),
('c11','M',"Che cos'è questo rumore?",1.0),
('h1','N',"È lui. Cumbandonio!",.3),
('h2','N',"Il presidente del motoclub Easy Rider!",1.5),
('h3','C',"Uagliò! Posa sta pistola. Mo mo!",.5),
('h4','M',"E tu, chi saresti?",.4),
('h5','C',"Io so Cumbandonio. E mo te porto a fà nu giro.",.6),
('h6','M',"No, no! Mettimi giù!",.9),
('h7','C',"Statte quieto, Angelo. A chisto ce penzo io.",.4),
('h8','A',"Grazie, Cumbandonio! Vuoi un milione?",.4),
('h9','C',"No. A me m'abbasta na birra Peroni.",.9),
('e1','N',"E così Cumbandonio porta via Mattia, e Angelo è salvo.",.6),
('e2','N',"Perché i soldi vanno e vengono.",.3),
('e3','N',"Ma un amico con una Harley vale più di un miliardo.",.4)]
import voice,hashlib,numpy as np
from concurrent.futures import ProcessPoolExecutor as P
os.makedirs(Z+'cache',exist_ok=True)
def raw(a):
    import voce_it as I
    t,v,q=a;f=Z+'cache/it_'+hashlib.md5(repr((a,I.fon(IRP.get(t,t)))).encode()).hexdigest()+'.npy'
    if os.path.exists(f): return np.load(f)
    x=I.dire(v,IRP.get(t,t),q);np.save(f,x);return x
if __name__!='__main__': L=[]
voice.say=lambda t,v,q: raw((t,v,q))
if __name__=="__main__":
    with P(4) as ex: list(ex.map(raw,[(t,V[w][0],V[w][2]*1.0) for _,w,t,g in L]))
def main():
    sp=dict(narrator='im_nicola*.85+if_sara*.15',speed=1.0,tail=3.2,lines=[dict(t=t,v=V[w][0],pitch=V[w][1],sp=V[w][2],gap=g,db=1 if w=='C' else 0) for _,w,t,g in L])
    json.dump(sp,open(Z+'vo.json','w'),ensure_ascii=False,indent=0)
    print('dur',voice.build(sp,Z+'vo.wav',Z+'tl.json'))
    T=json.load(open(Z+'tl.json'))
    for s,l in zip(T['sents'],L): s['id'],s['who']=l[0],l[1]
    json.dump(T,open(Z+'tl.json','w'),ensure_ascii=False)
    for s in T['sents']: print(s['id'],s['who'],s['s'],round(s['e']-s['s'],2),s['p'])
if __name__=='__main__': main()
