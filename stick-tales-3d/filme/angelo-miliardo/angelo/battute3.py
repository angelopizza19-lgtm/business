import sys;sys.path[:0]=['kit','angelo'];import numpy as np,torch,json,os,time,difflib,re
from casting import ear,T as REF;from qwen_tts import Qwen3TTSModel;from huggingface_hub import snapshot_download as d
PICK=dict(N='Nb11',C='Cb3')
from casting2 import T as T2
from mos import mos
REF.update(T2)
DET={"Con il sole, al tramonto,":"Con il sole, al tramonto...","Uagliò! Posa sta pistola. Mo mo!":"Uagliò! Posa 'sta pistola. Mò mò!","Io so Cumbandonio. E mo te porto a fà nu giro.":"Io so' Cumbandonio. E mò te port' a fà nu gir'.","Statte quieto, Angelo. A chisto ce penzo io.":"Statte quiet', Angelo. A chist' ce penz' io.","No. A me m'abbasta na birra Peroni.":"No. A me m'abbasta 'na birra Peroni."}
os.makedirs('angelo/prese',exist_ok=True)
src=open('angelo/mkvo.py').read();i=src.index("L=[");j=src.index("\nimport voice,",i);ns={};exec(src[i:j],ns);L=ns['L']
torch.set_num_threads(4);m=Qwen3TTSModel.from_pretrained(d('Qwen/Qwen3-TTS-12Hz-1.7B-Base',local_files_only=True),device_map='cpu',dtype=torch.bfloat16)
only=sys.argv[2].split(',') if sys.argv[2]!='-' else None
nz=lambda t:re.sub(r"[^a-zàèéìòù0-9]","",t.lower().replace('cento','100').replace('dieci','10'))
for k in sys.argv[3]:
    p=m.create_voice_clone_prompt(ref_audio=f'prova/cast/{PICK[k]}.wav',ref_text=REF[k])
    Q=[(i,t,n) for n in map(int,sys.argv[1].split('-')) for i,w,t,_ in L if w==k and (not only or i in only) and not os.path.exists(f'angelo/prese/{i}_{n}.npy')]
    for b in range(0,len(Q),12):
        q=Q[b:b+12];t0=time.time();torch.manual_seed(100*q[0][2]+b)
        ws,sr=m.generate_voice_clone(text=[DET.get(t,t) for _,t,_ in q],language=['Italian']*len(q),voice_clone_prompt=p*len(q) if isinstance(p,list) else [p]*len(q),max_new_tokens=110)
        for (i,t,n),x in zip(q,ws):
            x=np.asarray(x,np.float32);np.save(f'angelo/prese/{i}_{n}.npy',x);h=ear(x);print(k,i,n,'%.1fs %.2f'%(len(x)/sr,difflib.SequenceMatcher(None,nz(t),nz(h)).ratio()),'<%.2f>'%mos(x)[0],h,flush=True)
        print('batch %.0fs'%(time.time()-t0),flush=True)
