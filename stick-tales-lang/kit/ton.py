"""Musik, Geraeusche und Mischung fuer lange Videos. Nutzt die Orchester-Maschine aus stick-tales-3d/kit.
ST3D_DL=<ordner mit VSCO-2-CE> python kit/ton.py videos/<v>     liest vo.wav, tl.json, musik.json, sfx.json, bau/stumm.mp4 -> bau/final.mp4
musik.json: sections [[cue,stil,[akkorde],{opts}]..], cue = "zeile" | ["zeile","wort",versatz] | sekunden"""
import sys, os, json, re, numpy as np
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'stick-tales-3d', 'kit'); sys.path.insert(0, K)
import score as C, stsound as Z, subprocess
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
SR = C.SR
def main(d, nur=None):
    mu = json.load(open(d + '/musik.json')); tl = json.load(open(d + '/tl.json')); mu['sfx'] = json.load(open(d + '/sfx.json')); L = {l['id']: l for l in tl['lines']}
    def cue(q):
        if isinstance(q, (int, float)): return float(q)
        if isinstance(q, str): return max(0, L[q]['s'] - .06)
        i, w, o = (list(q) + [None, 0])[:3] if len(q) < 3 else q[:3]
        if w == 'end': return L[i]['e'] + (o or 0)
        return max(0, (L[i]['s'] if w is None else next(x['s'] for x in L[i]['words'] if re.sub(r"[^a-z']", '', x['w'].lower()).startswith(w))) - .06 + (o or 0))
    n = int(tl['dur'] * SR); sr, v = wavfile.read(d + '/vo.wav'); assert sr == SR, sr
    v = v.astype(np.float64); v = v / (32768 if np.abs(v).max() > 2 else 1); v = v if v.ndim == 1 else v.mean(1); v = np.pad(v, (0, max(0, n - len(v))))[:n]
    m = C.render(mu, tl, cue).astype(np.float64); s = C.sfx(mu, tl, cue).astype(np.float64)
    fit = lambda x: np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]; m, s = fit(m), fit(s)
    rms = lambda x: np.sqrt((x ** 2).mean() + 1e-12); act = np.abs(v) > .01
    e = np.convolve(np.abs(v), np.ones(2400) / 2400, 'same'); e = np.clip(e / np.percentile(e[act], 70), 0, 1); k = int(.05 * SR); e = np.convolve(e, np.ones(k) / k, 'same')
    vr = rms(v[act]); m = np.tanh(m / (np.percentile(np.abs(m), 99.5) + 1e-9) * .9); m *= vr * 10 ** (mu.get('music_db', -9) / 20) / rms(m)
    dip = sosfilt(butter(2, [1200, 4200], 'band', fs=SR, output='sos'), m, axis=0); m = (m - dip * .45 * e[:, None]) * (1 - .34 * e)[:, None]
    s *= vr * 10 ** (mu.get('sfx_db', 2) / 20)
    x = np.stack([v, v], 1) + m + s; roh = x.T * 10 ** ((-14 - Z.integrated(x.T)) / 20); q = int(.6 * SR); out = d + '/bau/final.mp4'
    for dach in (-1.5, -2, -2.5, -3, -3.5):
        y = Z.limiter(roh, dach); y = Z.limiter(y * 10 ** ((-14 - Z.integrated(y)) / 20), dach); y[:, -q:] *= np.linspace(1, 0, q) ** 2
        wavfile.write(d + '/bau/mix.wav', SR, (np.clip(y.T, -1, 1) * 32767).astype(np.int16))
        if nur == 'ton': subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/bau/mix.wav', '-c:a', 'aac', '-b:a', '256k', d + '/bau/mix.m4a'], check=True); f = d + '/bau/mix.m4a'
        else: subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/stumm.mp4', '-i', d + '/bau/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out], check=True); f = out
        z = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).T.astype(np.float64); tp = float(Z.true_peak(z))
        if tp <= -1.05: break
    db = lambda a: round(20 * np.log10(a), 1); on = act
    print(f, '| Stimme', db(vr), 'Musik unter Stimme', db(rms(m[on])), 'Musik in Pausen', db(rms(m[~on])), 'SFX-Spitze', db(np.abs(s).max()), '| LUFS', round(float(Z.integrated(z)), 1), 'TP', round(tp, 2))
if __name__ == '__main__': main(sys.argv[1].rstrip('/'), sys.argv[2] if len(sys.argv) > 2 else None)
