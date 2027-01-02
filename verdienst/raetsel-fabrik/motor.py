"""Rätsel-Motor: erzeugt Detektiv-Raster (eine Person pro Zeile und Spalte) mit genau einer Lösung.

Ein Fall ist nur gültig, wenn (1) der Technik-Löser ihn ohne Raten schafft und
(2) ein davon unabhängiger Brute-Force-Zähler genau eine Lösung findet.
"""
import itertools
import random


def bits(m):
    while m:
        b = m & -m
        yield b.bit_length() - 1
        m ^= b


class Karte:
    """Quadratischer Plan mit Zonen und Gegenständen."""

    def __init__(self, n, zonen, objekte, sperrt):
        self.n = n
        self.zonen = zonen          # Liste n*n mit Zonen-Schlüssel
        self.objekte = objekte      # Liste n*n mit Objekt-Schlüssel oder None
        self.sperrt = sperrt        # Menge der Objekte, auf denen niemand stehen kann
        self.alle = (1 << (n * n)) - 1
        self.frei = sum(1 << i for i in range(n * n)
                        if not (objekte[i] and objekte[i] in sperrt))
        self.zeile = [sum(1 << (r * n + c) for c in range(n)) for r in range(n)]
        self.spalte = [sum(1 << (r * n + c) for r in range(n)) for c in range(n)]
        self.zmaske = {}
        for i, z in enumerate(zonen):
            self.zmaske[z] = self.zmaske.get(z, 0) | 1 << i
        self._paar = {}

    def nachbarn(self, i):
        n = self.n
        r, c = divmod(i, n)
        if r:
            yield i - n
        if r < n - 1:
            yield i + n
        if c:
            yield i - 1
        if c < n - 1:
            yield i + 1

    def maske(self, h):
        """Erlaubte Felder eines Hinweises, der nur eine Person betrifft."""
        n, t = self.n, h['t']
        if t == 'zone':
            m = self.zmaske[h['z']]
        elif t == 'nichtzone':
            m = self.alle & ~self.zmaske[h['z']]
        elif t == 'auf':
            m = sum(1 << i for i, o in enumerate(self.objekte) if o == h['o'])
        elif t == 'neben':
            m = 0
            for i, o in enumerate(self.objekte):
                if o == h['o']:
                    for j in self.nachbarn(i):
                        m |= 1 << j
        elif t == 'nebenzone':      # neben ..., aber nicht in Zone z
            m = self.maske({'t': 'neben', 'o': h['o']}) & ~self.zmaske[h['z']]
        elif t == 'zoneobj':
            m = 0
            for i, o in enumerate(self.objekte):
                if o == h['o']:
                    m |= self.zmaske[self.zonen[i]]
        elif t == 'zeileobj':
            m = 0
            for i, o in enumerate(self.objekte):
                if o == h['o']:
                    m |= self.zeile[i // n]
        elif t == 'spalteobj':
            m = 0
            for i, o in enumerate(self.objekte):
                if o == h['o']:
                    m |= self.spalte[i % n]
        elif t == 'oben':
            m = self.zeile[0]
        elif t == 'unten':
            m = self.zeile[n - 1]
        elif t == 'links':
            m = self.spalte[0]
        elif t == 'rechts':
            m = self.spalte[n - 1]
        elif t == 'ecke':
            m = 1 | 1 << (n - 1) | 1 << (n * (n - 1)) | 1 << (n * n - 1)
        elif t == 'rand':
            m = self.zeile[0] | self.zeile[-1] | self.spalte[0] | self.spalte[-1]
        elif t == 'nichtrand':
            m = self.alle & ~(self.zeile[0] | self.zeile[-1] | self.spalte[0] | self.spalte[-1])
        else:
            m = self.alle
        return m & self.frei

    def neben_eindeutig(self, o):
        """«Neben» darf nicht davon abhängen, ob man über Zonengrenzen schaut."""
        a = b = 0
        for i, x in enumerate(self.objekte):
            if x == o:
                for j in self.nachbarn(i):
                    a |= 1 << j
                    if self.zonen[j] == self.zonen[i]:
                        b |= 1 << j
        return a & self.frei == b & self.frei

    def paar_ok(self, t, a, b):
        """Gilt Beziehung t zwischen Feld a (Person p) und Feld b (Person q)?"""
        n = self.n
        ra, ca = divmod(a, n)
        rb, cb = divmod(b, n)
        if t == 'hoeher':
            return ra < rb
        if t == 'tiefer':
            return ra > rb
        if t == 'linksvon':
            return ca < cb
        if t == 'rechtsvon':
            return ca > cb
        if t == 'direktueber':
            return ra == rb - 1
        if t == 'direktunter':
            return ra == rb + 1
        if t == 'direktlinks':
            return ca == cb - 1
        if t == 'direktrechts':
            return ca == cb + 1
        if t == 'gleichezone':
            return self.zonen[a] == self.zonen[b]
        raise KeyError(t)


    def paarmaske(self, t):
        if t in self._paar:
            return self._paar[t]
        n = self.n
        if t != 'gleichezone' and (n, t) in PAAR_SPEICHER:
            return PAAR_SPEICHER[n, t]
        hin, her = [0] * (n * n), [0] * (n * n)
        for a in range(n * n):
            for b in range(n * n):
                if a // n != b // n and a % n != b % n and self.paar_ok(t, a, b):
                    hin[a] |= 1 << b
                    her[b] |= 1 << a
        if t == 'gleichezone':
            self._paar[t] = (hin, her)
        else:
            PAAR_SPEICHER[n, t] = (hin, her)
        return hin, her


PAAR_SPEICHER = {}
PAAR = {'hoeher', 'tiefer', 'linksvon', 'rechtsvon', 'direktueber', 'direktunter',
        'direktlinks', 'direktrechts', 'gleichezone'}


def loese_mit_technik(k, personen, hinweise, max_technik=4):
    """Löst wie ein Mensch. Gibt (gelöst, Punkte, höchste Technik, Protokoll, Rest) zurück."""
    n = k.n
    cand = {p: k.frei for p in personen}
    paare, allein = [], []
    for h in hinweise:
        if h['t'] in PAAR:
            paare.append((h['t'], h['p'], h['q']))
        elif h['t'] == 'allein':
            allein.append(h['p'])
        elif h['t'] != 'nichts':
            cand[h['p']] &= k.maske(h)
    # vorab: jedes erlaubte Zielfeld je Beziehung
    paarmaske = {t: k.paarmaske(t) for t, _, _ in paare}
    gesetzt, prot, punkte, hoch = {}, [], 0, 0

    def setze(p, wie):
        i = cand[p].bit_length() - 1
        gesetzt[p] = i
        m = k.zeile[i // n] | k.spalte[i % n]
        for q in personen:
            if q != p:
                cand[q] &= ~m
        prot.append((wie, p, i))

    while len(gesetzt) < n:
        if any(c == 0 for c in cand.values()):
            return False, punkte, hoch, prot, 999
        # Technik 1: nur noch ein Feld für eine Person
        nackt = [p for p in personen if p not in gesetzt and cand[p] & (cand[p] - 1) == 0]
        if nackt:
            punkte += 1
            hoch = max(hoch, 1)
            setze(nackt[0], 'feld')
            continue
        # Technik 2: Zeile/Spalte hat nur noch eine Person
        fund = False
        for art, linien in (('zeile', k.zeile), ('spalte', k.spalte)):
            for li, m in enumerate(linien):
                ps = [p for p in personen if cand[p] & m]
                if len(ps) == 1 and cand[ps[0]] & ~m:
                    cand[ps[0]] &= m
                    prot.append((art, ps[0], li))
                    punkte += 2
                    hoch = max(hoch, 2)
                    fund = True
                    break
            if fund:
                break
        if fund:
            continue
        # Technik 2: Beziehungen zwischen Personen, «allein»
        for t, p, q in paare:
            hin, her = paarmaske[t]
            np = sum(1 << a for a in bits(cand[p]) if hin[a] & cand[q])
            nq = sum(1 << b for b in bits(cand[q]) if her[b] & np)
            if np != cand[p] or nq != cand[q]:
                cand[p], cand[q] = np, nq
                prot.append(('paar', p, q))
                punkte += 2
                hoch = max(hoch, 2)
                fund = True
                break
        if fund:
            continue
        for p in allein:
            np = cand[p]
            for q in personen:
                if q != p:
                    for z, zm in k.zmaske.items():
                        if cand[q] & ~zm == 0:
                            np &= ~zm
            zs = {k.zonen[i] for i in bits(np)}
            neu = {p: np}
            if len(zs) == 1:
                zm = k.zmaske[next(iter(zs))]
                for q in personen:
                    if q != p:
                        neu[q] = cand[q] & ~zm
            if any(cand[x] != m for x, m in neu.items()):
                cand.update(neu)
                prot.append(('allein', p, None))
                punkte += 2
                hoch = max(hoch, 2)
                fund = True
                break
        if fund:
            continue
        # Technik 3/4: Paare und Trios teilen sich Zeilen/Spalten
        offen = [p for p in personen if p not in gesetzt]
        for g in (2, 3):
            if g + 1 > max_technik or len(offen) <= g:
                break
            for art, linien in (('zeilen', k.zeile), ('spalten', k.spalte)):
                belegt = {p: {li for li, m in enumerate(linien) if cand[p] & m} for p in offen}
                for gruppe in itertools.combinations(offen, g):
                    ls = set().union(*(belegt[p] for p in gruppe))
                    if len(ls) == g:
                        m = 0
                        for li in ls:
                            m |= linien[li]
                        aenderung = False
                        for q in offen:
                            if q not in gruppe and cand[q] & m:
                                cand[q] &= ~m
                                aenderung = True
                        if aenderung:
                            prot.append(('gruppe', gruppe, art))
                            fund = True
                            break
                if fund:
                    break
                # umgekehrt: g Linien, die nur g Personen erreichen
                freie = [li for li, m in enumerate(linien)
                         if any(cand[p] & m for p in offen)]
                for ls in itertools.combinations(freie, g):
                    m = 0
                    for li in ls:
                        m |= linien[li]
                    ps = [p for p in offen if cand[p] & m]
                    if len(ps) == g and any(cand[p] & ~m for p in ps):
                        for p in ps:
                            cand[p] &= m
                        prot.append(('gruppe', tuple(ps), art))
                        fund = True
                        break
                if fund:
                    break
            if fund:
                punkte += 4 if g == 2 else 7
                hoch = max(hoch, g + 1)
                break
        if not fund:
            return False, punkte, hoch, prot, sum(bin(cand[p]).count('1') for p in offen)
    ok = all(k.paar_ok(t, gesetzt[p], gesetzt[q]) for t, p, q in paare)
    for p in allein:
        ok = ok and sum(k.zonen[gesetzt[q]] == k.zonen[gesetzt[p]] for q in personen) == 1
    return ok, punkte, hoch, prot, 0


def zaehle_loesungen(k, personen, hinweise, grenze=2):
    """Unabhängige Prüfung: probiert alles durch, ohne Techniken."""
    n = k.n
    einzel = {p: k.frei for p in personen}
    paare, allein = [], []
    for h in hinweise:
        if h['t'] in PAAR:
            paare.append(h)
        elif h['t'] == 'allein':
            allein.append(h['p'])
        elif h['t'] != 'nichts':
            einzel[h['p']] &= k.maske(h)
    reihen = sorted(personen, key=lambda p: bin(einzel[p]).count('1'))
    gefunden = []

    def suche(i, zeilen, spalten, ort):
        if len(gefunden) >= grenze:
            return
        if i == n:
            for p in allein:
                if sum(k.zonen[x] == k.zonen[ort[p]] for x in ort.values()) != 1:
                    return
            gefunden.append(dict(ort))
            return
        p = reihen[i]
        for a in bits(einzel[p]):
            r, c = divmod(a, n)
            if zeilen >> r & 1 or spalten >> c & 1:
                continue
            ort[p] = a
            if all(h['p'] not in ort or h['q'] not in ort
                   or k.paar_ok(h['t'], ort[h['p']], ort[h['q']]) for h in paare):
                suche(i + 1, zeilen | 1 << r, spalten | 1 << c, ort)
            del ort[p]

    suche(0, 0, 0, {})
    return gefunden


def baue_zonen(rng, n, schluessel):
    """Zusammenhängende, möglichst kompakte Zonen."""
    k = len(schluessel)
    for _ in range(500):
        zelle = [None] * (n * n)
        start = rng.sample(range(n * n), k)
        for z, s in zip(schluessel, start):
            zelle[s] = z
        groesse = {z: 1 for z in schluessel}
        while None in zelle:
            optionen = []
            for i in range(n * n):
                if zelle[i] is not None:
                    continue
                r, c = divmod(i, n)
                nb = [j for j in (i - n if r else -1, i + n if r < n - 1 else -1,
                                  i - 1 if c else -1, i + 1 if c < n - 1 else -1) if j >= 0]
                for z in sorted({zelle[j] for j in nb if zelle[j]}):
                    beruehr = sum(zelle[j] == z for j in nb)
                    optionen.append((beruehr * 3 - groesse[z] * 0.9 + rng.random() * 1.5, i, z))
            _, i, z = max(optionen)
            zelle[i] = z
            groesse[z] += 1
        if min(groesse.values()) >= max(2, n * n // k // 2) and max(groesse.values()) <= n * n / k * 1.8:
            return zelle
    return zelle


STUFEN = {
    # n, Zonen, Sperr-Objekte, Sitz-Objekte, max. Technik, Punkte von-bis
    '4': dict(n=4, zonen=3, sperr=(4, 5), sitz=(3, 4), technik=2, punkte=(4, 9)),
    '5': dict(n=5, zonen=4, sperr=(6, 8), sitz=(4, 5), technik=2, punkte=(5, 13)),
    '6': dict(n=6, zonen=5, sperr=(9, 11), sitz=(5, 7), technik=2, punkte=(10, 22)),
    '6b': dict(n=6, zonen=5, sperr=(9, 11), sitz=(5, 7), technik=3, punkte=(17, 34), hart=True),
    '7': dict(n=7, zonen=6, sperr=(12, 15), sitz=(7, 9), technik=3, punkte=(19, 45), hart=True),
    '7b': dict(n=7, zonen=6, sperr=(12, 15), sitz=(7, 9), technik=4, punkte=(25, 60), hart=True),
    '8': dict(n=8, zonen=6, sperr=(16, 19), sitz=(9, 11), technik=4, punkte=(25, 80), hart=True),
}


def alle_hinweise(k, personen, ort, p, rng, tabu_zone, gewichte):
    """Alle wahren Hinweise über p, die nicht zu viel verraten."""
    n, a = k.n, ort[p]
    aus = []

    def dazu(h, w):
        h['p'] = p
        if h['t'] not in PAAR and h['t'] not in ('allein', 'nichts'):
            m = k.maske(h)
            if not m >> a & 1:
                return
            anz = bin(m).count('1')
            if anz < gewichte.get('min', 1) or anz > gewichte.get('max', 99):
                return
        aus.append((w, h))

    objs = {o for o in k.objekte if o}
    dazu({'t': 'zone', 'z': k.zonen[a]}, 3)
    for z in k.zmaske:
        if z != k.zonen[a]:
            dazu({'t': 'nichtzone', 'z': z}, 0.25)
    if k.objekte[a]:
        dazu({'t': 'auf', 'o': k.objekte[a]}, 5)
    for o in sorted(objs & k.sperrt):
        if k.neben_eindeutig(o):
            dazu({'t': 'neben', 'o': o}, 4)
            for z in k.zmaske:
                m1, m2 = k.maske({'t': 'neben', 'o': o}), k.maske({'t': 'nebenzone', 'o': o, 'z': z})
                if m1 != m2:
                    dazu({'t': 'nebenzone', 'o': o, 'z': z}, 1.2)
        dazu({'t': 'zoneobj', 'o': o}, 1)
        dazu({'t': 'zeileobj', 'o': o}, 1)
        dazu({'t': 'spalteobj', 'o': o}, 1)
    for t in ('oben', 'unten', 'links', 'rechts'):
        dazu({'t': t}, 1)
    dazu({'t': 'ecke'}, 1.5)
    dazu({'t': 'rand'}, 0.6)
    dazu({'t': 'nichtrand'}, 0.6)
    if sum(k.zonen[x] == k.zonen[a] for x in ort.values()) == 1:
        dazu({'t': 'allein'}, 1.5)
    for q in personen:
        if q != p:
            for t in sorted(PAAR):
                if k.paar_ok(t, a, ort[q]):
                    dazu({'t': t, 'q': q}, gewichte.get(t, 0.35))
    # wer am Tatort war, darf nicht direkt dabeistehen
    return [(w, h) for w, h in aus
            if not (h['t'] == 'zone' and h['z'] == tabu_zone)]


def baue_fall(seed, stufe, ort_def, zonen_alle, tatzone, taeter, cast, versuche=4000):
    """Sucht einen gültigen Fall. ort_def: {zone: ([sperr-objekte],[sitz-objekte])}"""
    rng = random.Random(seed)
    s = STUFEN[stufe]
    n = s['n']
    sperrt = {o for z in zonen_alle for o in ort_def[z][0]}
    for v in range(versuche):
        andere = [z for z in zonen_alle if z != tatzone]
        zs = [tatzone] + rng.sample(andere, s['zonen'] - 1)
        rng.shuffle(zs)
        zonen = baue_zonen(rng, n, zs)
        personen = [taeter] + rng.sample([c for c in cast if c != taeter], n - 1)
        # Lösung würfeln: genau eine Person am Tatort
        ok = False
        for _ in range(60):
            sp = rng.sample(range(n), n)
            felder = [r * n + c for r, c in enumerate(sp)]
            am_tatort = [f for f in felder if zonen[f] == tatzone]
            if len(am_tatort) == 1:
                ok = True
                break
        if not ok:
            continue
        rest = [f for f in felder if f != am_tatort[0]]
        rng.shuffle(rest)
        ort = dict(zip(personen, am_tatort + rest))
        # Gegenstände verteilen
        objekte = [None] * (n * n)
        besetzt = set(ort.values())
        zellen = list(range(n * n))
        rng.shuffle(zellen)
        a_sperr, a_sitz = rng.randint(*s['sperr']), rng.randint(*s['sitz'])
        anz = {}
        for i in zellen:
            sp_o, si_o = ort_def[zonen[i]]
            if i in besetzt:
                if a_sitz and si_o and rng.random() < 0.55:
                    objekte[i] = rng.choice(si_o)
                    a_sitz -= 1
            elif a_sperr and sp_o:
                # jede Zone behält mindestens ein freies Feld
                frei = [j for j in zellen if zonen[j] == zonen[i] and j != i
                        and not (objekte[j] in sperrt)]
                if not frei:
                    continue
                o = min(rng.sample(sp_o, min(2, len(sp_o))), key=lambda o: anz.get(o, 0))
                objekte[i] = o
                anz[o] = anz.get(o, 0) + 1
                a_sperr -= 1
            elif a_sitz and si_o:
                objekte[i] = rng.choice(si_o)
                a_sitz -= 1
        if a_sperr > 1:
            continue
        # kein Zonenteil darf komplett ohne Gegenstand bleiben
        if any(not any(objekte[i] for i in bits(m)) for m in
               Karte(n, zonen, objekte, sperrt).zmaske.values()):
            continue
        k = Karte(n, zonen, objekte, sperrt)
        gew = {'min': 1 if n <= 5 else 2, 'max': 99}
        if s.get('hart'):
            gew.update({t: 0.6 for t in PAAR})
            gew['min'] = 3
        pool = {p: alle_hinweise(k, personen, ort, p, rng, tatzone, gew) for p in personen}
        fall = klettere(k, s, personen, pool, ort, taeter, rng)
        if not fall:
            continue
        hinweise, pkt, hoch, prot, reihe = fall
        reihenfolge = list(range(n))
        rng.shuffle(reihenfolge)
        return dict(n=n, stufe=stufe, zonen=zonen, objekte=objekte,
                    personen=[personen[i] for i in reihenfolge],
                    hinweise=[hinweise[i] for i in reihenfolge], loesung=ort,
                    tatzone=tatzone, taeter=taeter, punkte=pkt, technik=hoch,
                    reihenfolge=reihe, start=list(prot[0][:3]), sperrt=sorted(sperrt),
                    seed=seed, versuch=v)
    raise RuntimeError(f'kein Fall gefunden: {stufe} {tatzone} {seed}')


def waehle(pool, p, arten, rng):
    w = [(g / (1 + 1.5 * arten.get(h['t'], 0)), h) for g, h in pool[p]]
    x = rng.random() * sum(g for g, _ in w)
    for g, h in w:
        x -= g
        if x <= 0:
            break
    return dict(h)


def klettere(k, s, personen, pool, ort, taeter, rng):
    """Tauscht einzelne Hinweise, bis der Fall lösbar und passend schwer ist."""
    n = k.n
    lo, hi = s['punkte']
    if any(not pool[p] for p in personen):
        return None

    def wert(hs):
        sig = [(h['t'], h.get('z'), h.get('o'), h.get('q')) for h in hs if h['t'] != 'nichts']
        if len(set(sig)) < len(sig) or sum(h['t'] == 'nichts' for h in hs) > 1:
            return None
        bez = [frozenset((h['p'], h['q'])) for h in hs if 'q' in h]
        if len(set(bez)) < len(bez) or len(bez) > n // 2 + 1:
            return None
        arten = {}
        for h in hs:
            arten[h['t']] = arten.get(h['t'], 0) + 1
        if max(arten.values()) > max(2, n // 2):
            return None
        ok, pkt, hoch, prot, rest = loese_mit_technik(k, personen, hs, s['technik'])
        if not ok:
            return -1000 - rest, None
        return -max(lo - pkt, pkt - hi, 0), (pkt, hoch, prot)

    arten = {}
    hs = []
    for p in personen:
        hs.append(waehle(pool, p, arten, rng))
        arten[hs[-1]['t']] = arten.get(hs[-1]['t'], 0) + 1
    akt = wert(hs)
    for schritt in range(70 + 25 * n):
        if akt and akt[0] == 0:
            pkt, hoch, prot = akt[1]
            reihe = [e[1] for e in prot if e[0] == 'feld']
            gut = (n < 5 or reihe.index(taeter) >= n // 2) and not (s.get('hart') and hoch < 2)
            if gut and n >= 6:
                ueber = 0
                for i in range(n):
                    if hs[i]['t'] != 'nichts':
                        test = [h if j != i else {'t': 'nichts', 'p': h['p']} for j, h in enumerate(hs)]
                        ueber += len(zaehle_loesungen(k, personen, test)) == 1
                gut = ueber <= (1 if n == 6 else 2)
            if gut:
                loes = zaehle_loesungen(k, personen, hs)
                if len(loes) != 1 or loes[0] != ort:
                    raise AssertionError('Löser widersprechen sich')
                return hs, pkt, hoch, prot, reihe
        i = rng.randrange(n)
        neu = list(hs)
        if s.get('hart') and rng.random() < 0.12:
            neu[i] = {'t': 'nichts', 'p': personen[i]}
        else:
            arten = {}
            for j, h in enumerate(hs):
                if j != i:
                    arten[h['t']] = arten.get(h['t'], 0) + 1
            neu[i] = waehle(pool, personen[i], arten, rng)
        w = wert(neu)
        if w and (akt is None or w[0] >= akt[0] or rng.random() < 0.03):
            hs, akt = neu, w
    return None
