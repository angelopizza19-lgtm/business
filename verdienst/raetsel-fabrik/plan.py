"""Zeichnet den Tatort-Plan als SVG."""
from kunst import K, in_grau, kopf, symbol
from orte import CAST, ORTE

FARBE = {'holz': '#f6e3c5', 'fliesen': '#e6f1f7', 'gras': '#dcf0cf', 'sand': '#fbefc4', 'wasser': '#cfe8f7',
         'stein': '#e9e6e0', 'punkte': '#f3e2ef', 'glatt': '#fdf6ec', 'metall': '#dfe5ec'}
GRAU = {'holz': '#ffffff', 'fliesen': '#ffffff', 'gras': '#ededed', 'sand': '#fafafa', 'wasser': '#e4e4e4',
        'stein': '#f1f1f1', 'punkte': '#ffffff', 'glatt': '#ffffff', 'metall': '#e9e9e9'}


LINIE = {'holz': '#e2c497', 'fliesen': '#bcd7e6', 'gras': '#a9d692', 'sand': '#e5cf86', 'wasser': '#93c8e8',
         'stein': '#cfcac0', 'punkte': '#dcb6d3', 'glatt': '#efe2cc', 'metall': '#b9c3cf'}
# Bodenmuster je Feld (100x100), damit im PDF alles Vektor bleibt
MUSTER = {
    'holz': 'M0 25h100M0 50h100M0 75h100M30 0v25M75 25v25M20 50v25M60 75v25',
    'fliesen': 'M0 25h100M0 50h100M0 75h100M25 0v100M50 0v100M75 0v100',
    'gras': 'M14 40l4-10 4 10M74 30l4-10 4 10M44 62l4-10 4 10M12 90l4-10 4 10M80 84l4-10 4 10',
    'sand': 'M15 35h.1M48 22h.1M82 40h.1M30 62h.1M66 68h.1M14 88h.1M90 88h.1M50 92h.1',
    'wasser': 'M4 34q8-7 16 0t16 0M58 46q8-7 16 0t16 0M10 70q8-7 16 0t16 0M56 88q8-7 16 0t16 0',
    'stein': 'M0 34h38l10-14h52M38 34l8 30h54M46 64l-14 36M0 72h30',
    'punkte': 'M20 40h.1M50 20h.1M80 40h.1M20 80h.1M50 60h.1M80 80h.1',
    'glatt': '', 'metall': 'M0 50L50 0M0 100L100 0M50 100L100 50',
}


def schild_platz(f, z):
    """Längster waagrechter Lauf der Zone: dort hat das Schild am meisten Platz."""
    n, best = f['n'], None
    for r in range(n):
        c = 0
        while c < n:
            if f['zonen'][r * n + c] != z:
                c += 1
                continue
            e = c
            while e < n and f['zonen'][r * n + e] == z:
                e += 1
            if best is None or e - c > best[2]:
                best = (r, c, e - c)
            c = e
    return best


def plan(f, sprache='it', grau=True, breite='5in', loesung=False, klein=False, nummern=True):
    n, g = f['n'], 100
    ort = ORTE[f['ort']]
    rand = 26 if nummern else 4
    s, boden = [], {}
    zliste = sorted(set(f['zonen']))
    for i, z in enumerate(f['zonen']):
        r, c = divmod(i, n)
        if klein:
            fill = ('#d5d5d5' if grau else '#ffe08a') if z == f['tatzone'] else '#ffffff'
        else:
            art = ort[z][4]
            fill = (GRAU if grau else FARBE)[art]
            if MUSTER[art]:
                boden.setdefault(art, []).append(f'<path d="{MUSTER[art]}" transform="translate({c * g} {r * g})"/>')
        s.append(f'<rect x="{c * g}" y="{r * g}" width="{g}" height="{g}" fill="{fill}"/>')
    for art, teile in boden.items():
        dicke = 5 if art in ('punkte', 'sand') else 1.8
        s.append(f'<g fill="none" stroke="{"#c4c4c4" if grau else LINIE[art]}" stroke-width="{dicke}" stroke-linecap="round">{"".join(teile)}</g>')
    s.append(f'<path d="{"".join(f"M{i * g} 0V{n * g}M0 {i * g}H{n * g}" for i in range(1, n))}" stroke="{"#8d8d8d" if grau else "#8b8794"}" '
             f'stroke-width="2" stroke-dasharray="{"none" if klein else "7 6"}" fill="none"/>')
    if not klein:
        for i, o in enumerate(f['objekte']):
            if o:
                r, c = divmod(i, n)
                s.append(symbol(o, c * g + 13, r * g + 22, 74, grau, 5))
    # Mauern
    w = ''
    for i, z in enumerate(f['zonen']):
        r, c = divmod(i, n)
        if c < n - 1 and f['zonen'][i + 1] != z:
            w += f'M{(c + 1) * g} {r * g}v{g}'
        if r < n - 1 and f['zonen'][i + n] != z:
            w += f'M{c * g} {(r + 1) * g}h{g}'
    s.append(f'<path d="{w}" stroke="{K}" stroke-width="{9 if not klein else 8}" stroke-linecap="round" fill="none"/>')
    s.append(f'<rect x="0" y="0" width="{n * g}" height="{n * g}" fill="none" stroke="{K}" stroke-width="{11 if not klein else 9}" rx="6"/>')
    if not klein:
        for z in zliste:
            r, c, lauf = schild_platz(f, z)
            text = ort[z][1 if sprache == 'it' else 3].upper()
            platz = lauf * g - 10
            fs = min(19, (platz - 14) / (len(text) * 0.63))
            br = min(platz, len(text) * fs * 0.63 + 16)
            tat = z == f['tatzone']
            s.append(f'<rect x="{c * g + 5}" y="{r * g + 5}" width="{br:.1f}" height="21" rx="6" fill="{K if tat else "#fff"}" stroke="{K}" stroke-width="2"/>'
                     f'<text x="{c * g + 5 + br / 2:.1f}" y="{r * g + 15.5 + fs * 0.36:.1f}" font-family="Baloo 2" font-weight="700" font-size="{fs:.1f}" '
                     f'text-anchor="middle" fill="{"#fff" if tat else K}">{text}</text>')
    if loesung:
        for p, i in f['loesung'].items():
            r, c = divmod(i, n)
            tat = f['zonen'][i] == f['tatzone']
            if klein:
                s.append(f'<circle cx="{c * g + 50}" cy="{r * g + 50}" r="36" fill="{K if tat else "#fff"}" stroke="{K}" stroke-width="5"/>'
                         f'<text x="{c * g + 50}" y="{r * g + 70}" font-family="Baloo 2" font-weight="800" font-size="56" text-anchor="middle" fill="{"#fff" if tat else K}">{CAST[p][0 if sprache == "it" else 1][0]}</text>')
            else:
                s.append(kopf(p, c * g + 14, r * g + 24, 72, grau))
    if nummern:
        for i in range(n):
            s.append(f'<text x="{i * g + 50}" y="-9" font-family="Baloo 2" font-weight="600" font-size="20" text-anchor="middle" fill="#666">{i + 1}</text>'
                     f'<text x="-16" y="{i * g + 57}" font-family="Baloo 2" font-weight="600" font-size="20" text-anchor="middle" fill="#666">{i + 1}</text>')
    v = f'{-rand - 4} {-rand - 4} {n * g + rand + 10} {n * g + rand + 10}'
    return f'<svg class="plan" xmlns="http://www.w3.org/2000/svg" viewBox="{v}" style="width:{breite}">{"".join(s)}</svg>'
