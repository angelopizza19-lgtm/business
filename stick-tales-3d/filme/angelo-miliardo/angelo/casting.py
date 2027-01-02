import sys;sys.path[:0]=['kit','angelo'];import numpy as np,torch,scipy.io.wavfile as w,scipy.signal as g,sherpa_onnx as s,librosa,json,os
from qw import DES,load
DES['C']="Voce maschile molto grave e profonda, basso, roca e graffiante, di un omone di 55 anni. Boss del Sud Italia con forte accento napoletano. Parla piano, lento, calmo e autoritario, sicurissimo di sé."
DES['M']="Voce maschile adulta, uomo italiano di 30 anni, timbro medio-basso, tono viscido, beffardo e minaccioso da cattivo di un film. Parla lentamente. Accento italiano."
DES['A']="Voce maschile giovane, ragazzo italiano di 22 anni, timbro chiaro da tenore, simpatico, entusiasta e spontaneo come uno youtuber italiano. Accento italiano naturale."
T=dict(N="Questa è la storia di Angelo. Consegna pizze con il sole, al tramonto, e perfino sotto la neve. Poi, una mattina, dieci milioni!",A="Ciao a tutti! Io sono Angelo, e oggi ho esattamente due euro. Ma vi giuro una cosa: io divento ricco!",M="Ciao, Angelo. Che bella montagna di soldi. Dammi un miliardo. No? Allora te lo chiedo un'altra volta.",C="Uagliò! Posa 'sta pistola. Statte quieto, Angelo. A chisto ce penso io. No, m'abbasta 'na pizza.")
D='dl/asr/multi/sherpa-onnx-whisper-base/base-';r=s.OfflineRecognizer.from_whisper(encoder=D+'encoder.int8.onnx',decoder=D+'decoder.int8.onnx',tokens=D+'tokens.txt',num_threads=4,language='it',task='transcribe')
def ear(x,sr=24000):
    y=np.concatenate([np.zeros(4800),g.resample_poly(x,2,3),np.zeros(4800)]).astype(np.float32);q=r.create_stream();q.accept_waveform(16000,y);r.decode_stream(q);return q.result.text.strip()
def pit(x):
    f,v,_=librosa.pyin(x,fmin=50,fmax=450,sr=24000);f=f[v];return np.median(f),12*np.log2(np.percentile(f,95)/np.percentile(f,5))
if __name__=='__main__':
    m=load();torch.manual_seed(int(sys.argv[1]));K=[k for k in T for _ in range(3)]
    ws,sr=m.generate_voice_design(text=[T[k] for k in K],language=['Italian']*12,instruct=[DES[k] for k in K],max_new_tokens=170)
    os.makedirs('prova/cast',exist_ok=True)
    for i,(k,x) in enumerate(zip(K,ws)): x=np.asarray(x,np.float32);w.write(f'prova/cast/{k}{i%3}.wav',sr,x);print(k,i%3,'%.1fs f0 %.0f range %.1f'%(len(x)/sr,*pit(x)),ear(x),flush=True)
    json.dump(T,open('prova/cast/t.json','w'))
