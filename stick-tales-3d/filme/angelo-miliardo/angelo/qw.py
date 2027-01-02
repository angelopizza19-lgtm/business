import sys,os,time,json;sys.path.insert(0,'kit');import numpy as np,torch,scipy.io.wavfile as w
from qwen_tts import Qwen3TTSModel
from huggingface_hub import snapshot_download as d
from voice_alt import f0
DES=dict(
N="Narratore italiano madrelingua, uomo sui 45 anni, voce calda e naturale da doppiatore di documentari e film d'animazione. Racconta una storia divertente con ritmo vivace, sorriso nella voce, pause naturali. Accento italiano standard.",
A="Ragazzo italiano madrelingua di circa 20 anni, voce giovane, chiara e simpatica, molto entusiasta ed espressivo come uno youtuber italiano. Parla in modo spontaneo e naturale. Accento italiano.",
M="Uomo italiano madrelingua di circa 30 anni, voce leggermente nasale, furba e minacciosa, da cattivo arrogante di un film. Parla lentamente con tono beffardo. Accento italiano.",
C="Boss campano di 55 anni, uomo grosso, voce molto profonda, roca e graffiante, forte accento napoletano e irpino. Parla lento, calmo, sicurissimo di sé, autoritario, come il capo di un motoclub.")
def load():
    torch.set_num_threads(4)
    return Qwen3TTSModel.from_pretrained(d('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign',local_files_only=True),device_map='cpu',dtype=torch.bfloat16)
if __name__=='__main__':
    m=load();torch.manual_seed(5);t=time.time()
    T=dict(N="Questa è la storia di Angelo. Occhiali neri, capelli marroni, e il portafoglio vuoto.",A="Ciao a tutti! Io sono Angelo, e oggi ho esattamente due euro.",M="Ciao, Angelo. Che bella montagna di soldi. Dammi un miliardo.",C="Uagliò! Posa 'sta pistola. Mo', mo'! Io so' Cumbandonio. E mo' te porto a fa' nu giro.")
    ws,sr=m.generate_voice_design(text=list(T.values()),language=['Italian']*4,instruct=[DES[k] for k in T],max_new_tokens=160)
    print('calc',time.time()-t);os.makedirs('prova/qw',exist_ok=True)
    for k,x in zip(T,ws): x=np.asarray(x,np.float32);w.write(f'prova/qw/{k}.wav',sr,x);print(k,sr,round(len(x)/sr,1),'f0 %.0f range %.1f'%f0(x/np.abs(x).max()*.8,sr))
