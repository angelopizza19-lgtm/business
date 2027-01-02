import sys;sys.path[:0]=['kit','angelo'];import numpy as np,torch,scipy.io.wavfile as w,json,os
from casting import ear,pit;from qw import load;from mos import mos
I=dict(C=["Uomo di 55 anni dell'Irpinia, in Campania, omone grosso. Voce vera, naturale, molto grave, di petto, un po' roca. Parla in dialetto campano stretto, serissimo, calmo, minaccioso, senza alzare la voce, come un vero boss di paese. Registrazione cinematografica pulita.",
 "Attore campano maturo, voce maschile bassa e ruvida da fumatore, forte cadenza dialettale irpina. Tono serio, asciutto, autoritario, frasi secche. Recitazione realistica da film di malavita, niente caricatura."],
 N=["Doppiatore italiano professionista, uomo di 45 anni, voce calda, piena e naturale. Racconta con ritmo svelto e scorrevole, come in un audiolibro divertente. Registrazione pulita da studio."])
T=dict(C="Uagliò! Posa 'sta pistola. Statte quiet', Angelo. A chist' ce penz' io. A me m'abbasta 'na birra.",N="Questa è la storia di Angelo. Così comincia a lavorare. Consegna pizze con il sole, al tramonto, e perfino sotto la neve.")
if __name__=='__main__':
    m=load();torch.manual_seed(21);K=[('C',i) for i in(0,1) for _ in range(4)]+[('N',0)]*4
    ws,sr=m.generate_voice_design(text=[T[k] for k,_ in K],language=['Italian']*len(K),instruct=[I[k][i] for k,i in K],max_new_tokens=230)
    for j,((k,i),x) in enumerate(zip(K,ws)):
        x=np.asarray(x,np.float32);w.write(f'prova/cast/{k}b{j}.wav',sr,(x/np.abs(x).max()*.8*32767).astype(np.int16));print(k,j,'%.1fs f0 %.0f range %.1f SIG %.2f OVR %.2f'%(len(x)/sr,*pit(x),*mos(x)),ear(x),flush=True)
