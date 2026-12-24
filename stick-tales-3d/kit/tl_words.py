import re,numpy as np
wt=lambda w: len(re.sub(r"[^a-z0-9]","",w.lower()))+1.6
def words_from(t,a,b,x=None,sr=24000):
    """word times inside one spoken line; clause pauses (after , : etc.) are snapped to real silences in the audio"""
    ws=t.split(); cl=[[]]
    for w in ws:
        cl[-1].append(w)
        if w[-1] in ',:;—' and w is not ws[-1]: cl.append([])
    spans=[(a,b)]
    if len(cl)>1 and x is not None:
        h=int(.01*sr); e=np.array([np.sqrt((x[i:i+h*2]**2).mean()) for i in range(0,len(x)-h*2,h)]); th=np.percentile(e,90)*.09; sil=[];i=0
        while i<len(e):
            if e[i]<th:
                j=i
                while j<len(e) and e[j]<th:j+=1
                if i>5 and j<len(e)-5 and j-i>=5: sil.append((i*.01,j*.01))
                i=j
            else:i+=1
        tot=sum(sum(wt(w) for w in c) for c in cl); acc=0; cuts=[]
        for c in cl[:-1]:
            acc+=sum(wt(w) for w in c); tgt=acc/tot*(b-a)
            if sil:
                s=min(sil,key=lambda q:abs((q[0]+q[1])/2-tgt)-(q[1]-q[0])*2)
                if abs((s[0]+s[1])/2-tgt)<.6: cuts.append(s);continue
            cuts.append((tgt,tgt))
        spans=[];s0=a
        off=a-.015
        for c in cuts: spans.append((s0,off+c[0])); s0=off+c[1]
        spans.append((s0,b))
    out=[]
    for c,(p,q) in zip(cl,spans):
        T=sum(wt(w) for w in c); z=p
        for w in c: d=(q-p)*wt(w)/T; out.append(dict(w=w,s=round(z,3),e=round(z+d,3))); z+=d
    return out
