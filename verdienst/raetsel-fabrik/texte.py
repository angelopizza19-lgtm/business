"""Macht aus Hinweis-Daten Sätze auf Italienisch und Deutsch."""
from orte import CAST, OBJ, ORTE, SITZPLATZ


def it(f, h, nr):
    p = h['p']
    w = CAST[p][2] == 'f'
    z = ORTE[f['ort']]
    q = CAST[h['q']][0] if 'q' in h else ''
    t = h['t']
    v = (nr + ord(p)) % 3
    if t == 'zone':
        wo = z[h['z']][0]
        return [f'Era {wo}.', f'Si trovava {wo}.', f"L'hanno vist{'a' if w else 'o'} {wo}."][v]
    if t == 'nichtzone':
        return f"Non era {z[h['z']][0]}."
    if t == 'auf':
        return f"Era {SITZPLATZ[h['o']][2 if w else 1]}."
    if t == 'neben':
        o = OBJ[h['o']][0]
        return [f'Era accanto a {o}.', f'Stava accanto a {o}.', f'Si trovava accanto a {o}.'][v]
    if t == 'nebenzone':
        return f"Era accanto a {OBJ[h['o']][0]}, ma non {z[h['z']][0]}."
    if t == 'zoneobj':
        return f"Nella sua zona c'era {almeno(f, h, 'zone')}."
    if t == 'zeileobj':
        return f"Nella sua riga c'era {almeno(f, h, 'zeile')}."
    if t == 'spalteobj':
        return f"Nella sua colonna c'era {almeno(f, h, 'spalte')}."
    fest = {
        'oben': 'Era nella riga più in alto.', 'unten': 'Era nella riga più in basso.',
        'links': 'Era nella colonna più a sinistra.', 'rechts': 'Era nella colonna più a destra.',
        'ecke': 'Era in un angolo della mappa.', 'rand': 'Era in una casella sul bordo della mappa.',
        'nichtrand': 'Non era in una casella sul bordo.',
        'allein': 'Nella sua zona non c\'era nessun altro.',
        'nichts': ['«Io? Non ricordo proprio niente!»', 'Nessuno sa dove fosse.', '«Boh!» È tutto quello che dice.'][v],
        'hoeher': f'Era più in alto di {q}.', 'tiefer': f'Era più in basso di {q}.',
        'linksvon': f'Era più a sinistra di {q}.', 'rechtsvon': f'Era più a destra di {q}.',
        'direktueber': f'Era nella riga subito sopra quella di {q}.',
        'direktunter': f'Era nella riga subito sotto quella di {q}.',
        'direktlinks': f'Era nella colonna subito a sinistra di quella di {q}.',
        'direktrechts': f'Era nella colonna subito a destra di quella di {q}.',
        'gleichezone': f'Era nella stessa zona di {q}.',
    }
    return fest[t]


def mehrfach(f, h, art):
    """Gibt es irgendwo eine Zone/Zeile/Spalte, die den Gegenstand mehrmals enthält?"""
    n, zaehl = f['n'], {}
    for i, o in enumerate(f['objekte']):
        if o == h['o']:
            s = {'zone': f['zonen'][i], 'zeile': i // n, 'spalte': i % n}[art]
            zaehl[s] = zaehl.get(s, 0) + 1
    return max(zaehl.values()) > 1


def almeno(f, h, art):
    o = OBJ[h['o']][0]
    return ('almeno ' if mehrfach(f, h, art) else '') + o


def de(f, h, nr):
    p = h['p']
    er = 'Sie' if CAST[p][2] == 'f' else 'Er'
    ihr = 'ihrer' if CAST[p][2] == 'f' else 'seiner'
    ihrem = 'ihrem' if CAST[p][2] == 'f' else 'seinem'
    ihm = 'ihr' if CAST[p][2] == 'f' else 'ihm'
    z = ORTE[f['ort']]
    q = CAST[h['q']][1] if 'q' in h else ''
    qs = q + ("'" if q[-1:] in 'sxz' else 's')
    t = h['t']
    v = (nr + ord(p)) % 2
    mind = lambda art: ('mindestens ' if mehrfach(f, h, art) else '') + OBJ[h['o']][1]
    if t == 'zone':
        return f"{er} war {z[h['z']][2]}."
    if t == 'nichtzone':
        return f"{er} war nicht {z[h['z']][2]}."
    if t == 'auf':
        return f"{er} war {SITZPLATZ[h['o']][4]}."
    if t == 'neben':
        return [f"{er} war neben {OBJ[h['o']][2]}.", f"Neben {ihm} stand {OBJ[h['o']][1]}."][v if h['o'] not in ('gallina', 'mucca', 'palloncini', 'falo') else 0]
    if t == 'nebenzone':
        return f"{er} war neben {OBJ[h['o']][2]}, aber nicht {z[h['z']][2]}."
    if t == 'zoneobj':
        return f'In {ihrem} Bereich gab es {akk(mind("zone"))}.'
    if t == 'zeileobj':
        return f'In {ihr} Zeile gab es {akk(mind("zeile"))}.'
    if t == 'spalteobj':
        return f'In {ihr} Spalte gab es {akk(mind("spalte"))}.'
    return {
        'oben': f'{er} war in der obersten Zeile.', 'unten': f'{er} war in der untersten Zeile.',
        'links': f'{er} war in der Spalte ganz links.', 'rechts': f'{er} war in der Spalte ganz rechts.',
        'ecke': f'{er} war in einer Ecke des Plans.', 'rand': f'{er} war auf einem Feld am Rand des Plans.',
        'nichtrand': f'{er} war nicht auf einem Randfeld.',
        'allein': f'In {ihrem} Bereich war sonst niemand.',
        'nichts': ['„Ich? Ich erinnere mich an gar nichts!“', 'Niemand hat etwas gesehen.'][v],
        'hoeher': f'{er} war weiter oben als {q}.', 'tiefer': f'{er} war weiter unten als {q}.',
        'linksvon': f'{er} war weiter links als {q}.', 'rechtsvon': f'{er} war weiter rechts als {q}.',
        'direktueber': f'{er} war genau eine Zeile über {q}.',
        'direktunter': f'{er} war genau eine Zeile unter {q}.',
        'direktlinks': f'{er} war genau eine Spalte links von {q}.',
        'direktrechts': f'{er} war genau eine Spalte rechts von {q}.',
        'gleichezone': f'{er} war im selben Bereich wie {q}.',
    }[t]


def akk(nom):
    """«ein Tisch» -> «einen Tisch» (nur männliche Wörter ändern sich)."""
    MASK = {'Tisch', 'Globus', 'Spind', 'Automat', 'Ballkorb', 'Baum', 'Brunnen', 'Backofen', 'Kühlschrank', 'Karton',
            'Kleiderständer', 'Busch', 'Felsen', 'Abfalleimer', 'Sonnenschirm', 'Sarkophag', 'Kamin', 'Ziehbrunnen',
            'Anker', 'Koffer', 'Computer', 'Einkaufswagen', 'Teddybär', 'Traktor', 'Kürbis', 'Fernseher', 'Schrank',
            'Rucksack', 'Spiegel', 'Roboter'}
    teile = nom.split(' ')
    if teile[-1] in MASK:
        i = teile.index('ein')
        teile[i] = 'einen'
        if teile[-1] == 'Teddybär':
            teile[-1] = 'Teddybären'
    return ' '.join(teile)


def tipp_it(f):
    """Erster Denkschritt; bei schwierigeren Fällen zusätzlich, wer zuerst feststeht."""
    art, p, x = f['start']
    n = lambda k: CAST[k][0]
    dann = f" Il primo posto sicuro sarà quello di {n(f['reihenfolge'][0])}."
    if art == 'feld':
        return f'Comincia da {n(p)}: per il suo indizio resta una sola casella possibile.'
    if art == 'zeile':
        return f'Guarda la riga {x + 1}: soltanto una persona può stare lì. Chi?'
    if art == 'spalte':
        return f'Guarda la colonna {x + 1}: soltanto una persona può stare lì. Chi?'
    if art == 'paar':
        return f'Confronta gli indizi di {n(p)} e {n(x)}.' + dann
    if art == 'allein':
        return f"Parti da {n(p)}: nella sua zona non c'era nessun altro. Dove è possibile?" + dann
    if art == 'gruppe':
        namen = ' e '.join([', '.join(n(q) for q in p[:-1]), n(p[-1])])
        return f"Metti insieme {namen}: occupano sempre le stesse {x.replace('zeilen', 'righe').replace('spalten', 'colonne')}." + dann
    raise KeyError(art)


def tipp_de(f):
    art, p, x = f['start']
    n = lambda k: CAST[k][1]
    if art == 'feld':
        return f'Beginne mit {n(p)}: Zu diesem Hinweis passt nur ein einziges Feld.'
    if art == 'zeile':
        return f'Schau dir Zeile {x + 1} an: Nur eine Person kann dort sein.'
    if art == 'spalte':
        return f'Schau dir Spalte {x + 1} an: Nur eine Person kann dort sein.'
    if art == 'paar':
        return f'Vergleiche die Hinweise von {n(p)} und {n(x)}: Zusammen fallen viele Felder weg.'
    if art == 'allein':
        return f'Beginne mit {n(p)}: In diesem Bereich war sonst niemand. Wo geht das?'
    if art == 'gruppe':
        namen = ' und '.join([', '.join(n(q) for q in p[:-1]), n(p[-1])])
        return f"Denke {namen} zusammen: Sie teilen sich immer dieselben {x.replace('zeilen', 'Zeilen').replace('spalten', 'Spalten')}."
    raise KeyError(art)
