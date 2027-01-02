"""Erzeugt zu einer Fall-Liste die Rätsel (mehrere Kandidaten, der abwechslungsreichste gewinnt)."""
import importlib.util
import json
import sys
import time

import motor
from orte import CAST, ORTE


def lade(pfad):
    spec = importlib.util.spec_from_file_location('inhalt', pfad)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def guete(f, zaehler):
    arten = [h['t'] for h in f['hinweise']]
    s = 2.0 * len(set(arten))
    s += 0.8 * sum(a in ('auf', 'neben', 'nebenzone') for a in arten)
    s -= 0.7 * sum(a in ('zeileobj', 'spalteobj', 'nichtrand', 'rand') for a in arten)
    s -= 1.0 * max(0, sum('q' in h for h in f['hinweise']) - 3)
    s -= 0.15 * sum(zaehler.get(p, 0) for p in f['personen'])
    return s


def erzeuge(faelle, kandidaten=20, seed0=1000):
    aus, zaehler = [], {}
    for i, (stufe, ort, tat, taeter, *_t) in enumerate(faelle):
        assert tat in ORTE[ort] and taeter in CAST, (i, ort, tat, taeter)
        od = {z: (d[5], d[6]) for z, d in ORTE[ort].items()}
        t = time.time()
        k = kandidaten if stufe != '8' else max(3, kandidaten // 2)
        kand = [motor.baue_fall(seed0 + i * 100 + j, stufe, od, list(od), tat, taeter, list(CAST)) for j in range(k)]
        f = max(kand, key=lambda f: guete(f, zaehler))
        for p in f['personen']:
            zaehler[p] = zaehler.get(p, 0) + 1
        f['ort'] = ort
        f['nr'] = i + 1
        aus.append(f)
        print(i + 1, stufe, ort, tat, f['punkte'], f['technik'], round(time.time() - t, 1), 's', flush=True)
    print('Auftritte:', dict(sorted(zaehler.items())))
    return aus


if __name__ == '__main__':
    quelle, ziel = sys.argv[1:3]
    m = lade(quelle)
    faelle = erzeuge(m.CASI if hasattr(m, 'CASI') else m.FAELLE, seed0=getattr(m, 'SEED', 1000))
    json.dump(faelle, open(ziel, 'w'), ensure_ascii=False)
