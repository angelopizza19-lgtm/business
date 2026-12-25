"""Versteht eine Spracherkennung jedes Wort im fertigen Mix?  python hoer.py datei.mp4 tl.json
Prueft in Haeppchen von 3-8 s (Saetze aus tl.json) und nennt jede Abweichung. Modell: Whisper base.en (MIT) ueber sherpa-onnx."""
import sys,json,re,subprocess,difflib,os,numpy as np
H=os.path.dirname(os.path.abspath(__file__));D=os.environ.get('ST3D_DL',H+'/../dl')+'/asr/multi/sherpa-onnx-whisper-base/base-'
if not os.path.exists(D+'tokens.txt'): print('Hoerprobe uebersprungen: Modell fehlt (setup.sh nochmals starten)');sys.exit(0)
import sherpa_onnx as s
r=s.OfflineRecognizer.from_whisper(encoder=D+'encoder.int8.onnx',decoder=D+'decoder.int8.onnx',tokens=D+'tokens.txt',num_threads=4,language='it',task='transcribe')
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
T=json.load(open(sys.argv[2]));S=T['sents'];Z=dict(zip('1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 30 40 50 60 70 80 90 100 1000'.split(),'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand'.split()))
w=lambda t:[Z.get(q,q) for q in re.findall(r"[a-zàèéìòù0-9]+",t.lower().replace("'",'').replace('-',''))]
G=[];c=[]
for i,q in enumerate(S):
    c.append(i);b=S[i+1]['s'] if i+1<len(S) else T['dur']
    if b-S[c[0]]['s']>3.2 or i==len(S)-1: G.append(c);c=[]
ok=n=0
for c in G:
    a=max(0,S[c[0]]['s']-.18);b=S[c[-1]+1]['s']-.06 if c[-1]+1<len(S) else T['dur'];y=np.concatenate([np.zeros(4800,np.float32),x[int(a*16000):int(b*16000)],np.zeros(4800,np.float32)])
    st=r.create_stream();st.accept_waveform(16000,y);r.decode_stream(st);h=w(st.result.text);k=w(' '.join(v['w'] for i in c for v in S[i]['words']));m=difflib.SequenceMatcher(None,k,h,autojunk=False);g=sum(q.size for q in m.get_matching_blocks());ok+=g;n+=len(k)
    for t,i,j,p,q in m.get_opcodes():
        if t!='equal': print(f"  {a:5.1f} s  soll «{' '.join(k[i:j])}»  gehoert «{' '.join(h[p:q])}»")
print(f'HOERPROBE {ok}/{n} Woerter verstanden')
