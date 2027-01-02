"""Erzaehlstimme fuer lange Texte: Kokoro-82M (Apache-2.0) mit echten Laut-Dauern, Aussprache ueber misaki.
python stimme.py <video-ordner>   liest skript.txt, schreibt vo.wav, tl.json, untertitel.srt
skript.txt:   id | Satz (1-2 Saetze) | gap=.3 sp=1.0 pitch=0        # Kommentar     == Kapitelname
Stellen wie {Wort|lautschrift} setzen eine eigene Aussprache."""
import sys, os, re, json, hashlib, subprocess, time
import numpy as np
from concurrent.futures import ProcessPoolExecutor
SR, HOP = 24000, 600
M = os.environ['STL_TTS']                      # Ordner mit model.onnx und voices-v1.0.bin
OV = {}                                        # eigene Aussprache, aus aussprache.json im Video-Ordner und im kit
def lies(d):
    L, ch, sp = [], None, None
    for n, z in enumerate(open(d + '/skript.txt', encoding='utf8'), 1):
        z = z.rstrip('\n')
        if not z.strip() or z.startswith('#'): continue
        if z.startswith('=='): ch = z.strip('= ').strip(); continue
        if z.startswith('@'): k, v = z[1:].split('=', 1); sp = {**(sp or {}), k.strip(): v.strip()}; continue
        p = [x.strip() for x in z.split('|')] if '{' not in z else [x.strip() for x in re.split(r'\|(?![^{]*\})', z)]
        if len(p) < 2: raise SystemExit(f'Zeile {n}: {z}')
        o = dict(x.split('=') for x in p[2].split()) if len(p) > 2 else {}
        L.append(dict(id=p[0], t=p[1], ch=ch, **{k: float(v) if re.match(r'-?[\d.]+$', v) else v for k, v in o.items()})); ch = None
    ids = [l['id'] for l in L]; dop = {i for i in ids if ids.count(i) > 1}
    if dop: raise SystemExit(f'Doppelte Zeilen: {dop}')
    return L, sp or {}
_g = None; FEHLT = set()
def g2p(t):
    """Liefert Liste (Wort, Laute inkl. Satzzeichen)."""
    global _g
    if _g is None:
        import warnings, logging; warnings.filterwarnings('ignore'); logging.disable(50)
        from misaki import en
        def fehlt(tk):
            k = re.sub(r"[^a-z']", '', tk.text.lower())
            if k in OV: return OV[k], 4
            FEHLT.add(tk.text); return 'ə', 1
        _g = en.G2P(trf=False, british=False, fallback=fehlt)
    _, tk = _g(re.sub(r'\{([^|}]*)\|([^}]*)\}', r'[\1](/\2/)', t)); out = []
    for x in tk:
        ph = x.phonemes or ''; k = re.sub(r"[^a-z']", '', x.text.lower())
        if k in OV: ph = OV[k]
        if out and not out[-1][2]: out[-1] = (out[-1][0] + x.text, out[-1][1] + ph, bool(x.whitespace))
        else: out.append((x.text, ph, bool(x.whitespace)))
    return [(w, p) for w, p, _ in out]
_s = None
def sprich(job):
    global _s, _v, _voc
    text, v, sp, pitch, cache = job; key = hashlib.md5(json.dumps([text, v, sp, pitch, OV, 5]).encode()).hexdigest(); f = f'{cache}/{key}.npz'
    if os.path.exists(f): z = np.load(f, allow_pickle=True); return z['x'], json.loads(str(z['w']))
    if _s is None:
        import onnxruntime as o; so = o.SessionOptions(); so.intra_op_num_threads = 2; _s = o.InferenceSession(M + '/model.onnx', so, providers=['CPUExecutionProvider']); _v = np.load(M + '/voices-v1.0.bin'); _voc = json.load(open(M + '/vocab.json'))
    W = g2p(text); ids, own = [], []
    for i, (w, p) in enumerate(W):
        for c in (' ' if i else '') + p:
            if c in _voc: ids.append(_voc[c]); own.append(-1 if c == ' ' else i)
    st = (_v[v.split('+')[0]] + _v[v.split('+')[1]]) / 2 if '+' in v else _v[v]
    x, du = _s.run(None, dict(input_ids=np.array([[0, *ids, 0]], np.int64), style=st[min(len(ids), len(st) - 1)].astype(np.float32).reshape(1, 256), speed=np.array([sp], np.float32))); x = x.reshape(-1); du = du.reshape(-1).astype(float)
    e = np.cumsum(du) * HOP / SR; a = np.concatenate([[0], e[:-1]]); ws = []
    for i, (w, p) in enumerate(W):
        k = [j + 1 for j, q in enumerate(own) if q == i]
        if not k: continue
        kl = [j for j in k if [c for c, n in _voc.items() if n == ids[j - 1]][0] not in '.,!?;:—…"“”'] or k
        ws.append(dict(w=w, s=float(a[kl[0]]), e=float(e[kl[-1]])))
    env = np.array([np.abs(x[i:i + 240]).max() for i in range(0, len(x), 240)]); on = np.where(env > .012)[0]; i0 = max(0, on[0] * 240 - 480); i1 = min(len(x), on[-1] * 240 + 1500); x = x[i0:i1]; off = i0 / SR
    for q in ws: q['s'] = max(0, q['s'] - off); q['e'] = max(q['s'] + .05, q['e'] - off)
    if pitch: p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=pitch={2 ** (pitch / 12)}:formant=preserved', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True); x = np.frombuffer(p.stdout, np.float32).copy()
    np.savez(f, x=x.astype(np.float32), w=json.dumps(ws)); return x, ws
def srt(L, f):
    z = lambda t: '%02d:%02d:%02d,%03d' % (t // 3600, t // 60 % 60, t % 60, round(t % 1 * 1000) % 1000); o = []; n = 1
    for l in L:
        W = l['words']; i = 0
        while i < len(W):
            j = i; s = ''
            while j < len(W) and len(s) + len(W[j]['w']) < 42 and not (s and re.search(r'[.!?]$', W[j - 1]['w'])): s += (' ' if s else '') + W[j]['w']; j += 1
            j = max(j, i + 1); s = ' '.join(q['w'] for q in W[i:j]); o.append(f"{n}\n{z(W[i]['s'])} --> {z(max(W[j - 1]['e'], W[i]['s'] + .4))}\n{s}\n"); n += 1; i = j
    open(f, 'w', encoding='utf8').write('\n'.join(o))
def main(d):
    t0 = time.time(); L, sp = lies(d); v0 = sp.get('voice', 'am_fenrir'); s0 = float(sp.get('speed', 1.0)); g0 = float(sp.get('gap', .28)); cache = d + '/bau/tts'; os.makedirs(cache, exist_ok=True)
    for l in L: g2p(l['t'])
    if FEHLT: raise SystemExit('Aussprache fehlt, in aussprache.json eintragen: ' + ', '.join(sorted(FEHLT)))
    jobs = [(l['t'], l.get('v', v0), round(s0 * l.get('sp', 1), 3), l.get('pitch', 0), cache) for l in L]
    with ProcessPoolExecutor(2) as ex: R = list(ex.map(sprich, jobs, chunksize=4))
    y, n, T = [np.zeros(int(.05 * SR), np.float32)], int(.05 * SR), []
    for l, (x, ws) in zip(L, R):
        r = np.sqrt((x[np.abs(x) > .01] ** 2).mean()); x = x / r * .1 * 10 ** (l.get('db', 0) / 20); a = n / SR; ws = [dict(w=q['w'], s=round(a + q['s'], 3), e=round(a + q['e'], 3)) for q in ws]
        T.append(dict(id=l['id'], t=re.sub(r'\{([^|}]*)\|[^}]*\}', r'\1', l['t']), ch=l.get('ch'), s=round(a, 3), e=round(a + len(x) / SR - .05, 3), words=ws)); y.append(x.astype(np.float32)); n += len(x); g = int(l.get('gap', g0) * SR); y.append(np.zeros(g, np.float32)); n += g
    y.append(np.zeros(int(float(sp.get('tail', 1.2)) * SR), np.float32)); y = np.concatenate(y); dur = round(len(y) / SR, 3)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'highpass=f=75,equalizer=f=240:t=q:w=1:g=-1.5,equalizer=f=3300:t=q:w=1.1:g=2.5,equalizer=f=9500:t=q:w=1:g=1.5,acompressor=threshold=-20dB:ratio=2.6:attack=8:release=110:makeup=2,deesser=i=0.22,alimiter=limit=0.89', '-ar', '48000', d + '/vo.wav'], input=y.tobytes(), check=True)
    e = np.array([np.sqrt((y[int(i * SR / 30):int(i * SR / 30) + 1200] ** 2).mean() + 1e-9) for i in range(int(dur * 30))]); e = np.clip(e / np.percentile(e, 93), 0, 1) ** .7
    json.dump(dict(dur=dur, lines=T, rms=[round(float(q), 2) for q in e]), open(d + '/tl.json', 'w')); srt(T, d + '/untertitel.srt'); nw = sum(len(l['words']) for l in T)
    print(f'Dauer {int(dur // 60)}:{dur % 60:04.1f}, {nw} Woerter, {nw / dur * 60:.0f} pro Minute, gerechnet in {time.time() - t0:.0f} s')
if __name__ == '__main__':
    d = os.path.abspath(sys.argv[1])
    for f in (os.path.dirname(os.path.abspath(__file__)) + '/aussprache.json', d + '/aussprache.json'):
        if os.path.exists(f): OV.update(json.load(open(f, encoding='utf8')))
    main(d)
