"""Baut Innenteil, Umschlag und Titelbild. Aufruf: python3 buch.py <bilder> <schriften> <ziel> <de|it> [guete]"""
import io, math, os, sys
from PIL import Image
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from texte import AUSGABEN, R, SEITEN

BILD, SCHRIFT, ZIEL, SPR = sys.argv[1:5]
Q = int(sys.argv[5]) if len(sys.argv) > 5 else 90
T = AUSGABEN[SPR]; E = .72; HELL, DUNKEL, GOLD, ROT = '#fff5dc', '#2a2350', '#ffd76a', '#c8433f'
for n in ('AveriaR', 'AveriaB', 'AveriaI', 'Chelsea'):
    pdfmetrics.registerFont(TTFont(n, f'{SCHRIFT}/{n}.ttf'))
W = pdfmetrics.stringWidth
SEITENZAHL = 32
RUECKEN = SEITENZAHL * .2347                                   # 1/100 Zoll, weisses Farbpapier 0.002347 Zoll je Blattseite


def bild(name):
    for e in ('png', 'jpg'):
        if os.path.exists(f'{BILD}/{name}.{e}'):
            return Image.open(f'{BILD}/{name}.{e}').convert('RGB')


def jpg(im):
    b = io.BytesIO(); im.save(b, 'JPEG', quality=Q, subsampling=2, optimize=True, dpi=(300, 300)); b.seek(0); return ImageReader(b)


FEHLER = []


class Blatt:
    """Zeichnet auf eine Seite; ox = linker Rand der Seite in Doppelseiten-Einheiten."""
    def __init__(s, c, ox, rand, nr, h=875): s.c, s.ox, s.rand, s.nr, s.h = c, ox, rand, nr, h
    def xy(s, x, y): return (x - s.ox) * E, (s.h - y) * E

    def pruefe(s, x0, x1, y0, y1, was):
        """Schrift muss 0.25 Zoll vom Schnitt und 0.375 Zoll vom Falz entfernt bleiben."""
        l, r = s.rand
        if x0 < l or x1 > r or y0 < 37.5 or y1 > 850: FEHLER.append(f'{s.nr}: {was!r} {x0:.0f}..{x1:.0f} / {y0:.0f}..{y1:.0f} erlaubt {l:.0f}..{r:.0f}')

    def zeile(s, x, y, t, font, pt, farbe, mitte=False):
        t = t.replace('\u00a0', ' '); b_ = W(t, font, pt) / E; l_ = x - b_ / 2 if mitte else x; s.pruefe(l_, l_ + b_, y - pt * .72 / E, y + pt * .2 / E, t)
        a, b = s.xy(x, y); s.c.setFillColor(farbe); s.c.setFont(font, pt)
        (s.c.drawCentredString if mitte else s.c.drawString)(a, b, t)

    def umbruch(s, t, font, pt, w):
        aus, z = [], ''
        for wort in t.split(' '):
            v = (z + ' ' + wort).strip()
            if W(v, font, pt) > w * E and z: aus.append(z); z = wort
            else: z = v
        return aus + [z]

    def kasten(s, x, y, w, abs_, farbe, pt=20.5, fett='AveriaB', akzent=GOLD, zl=1.36, luft=.42, mitte=False):
        y += pt / E * .8
        for a in abs_:
            ref = isinstance(a, tuple); t = a[1] if ref else a; f = 'Chelsea' if ref else fett; p = pt * (1.02 if ref else 1)
            zeilen = s.umbruch(t, f, p, w)
            if len(zeilen) > 1 and len(zeilen[-1].split()) == 1 and len(zeilen[-1]) < 14:      # kein einzelnes Wort in der letzten Zeile
                for enger in range(int(w) - 10, int(w * .84), -10):
                    v = s.umbruch(t, f, p, enger)
                    if len(v) > len(zeilen): break
                    if len(v[-1].split()) > 1: zeilen = v; break
            for z in zeilen:
                s.zeile(x + (w / 2 if mitte else 0), y, z, f, p, akzent if ref else farbe, mitte); y += p / E * zl
            y += p / E * luft
        return y

    def laut(s, t, P, farbe, schatten):
        (x0, y0), (xm, ym), (x1, y1), g0, g1 = P[0], P[1], P[2], P[3], P[4]; n = len(t)
        B = lambda u: ((1-u)**2*x0 + 2*u*(1-u)*(2*xm-(x0+x1)/2) + u*u*x1, (1-u)**2*y0 + 2*u*(1-u)*(2*ym-(y0+y1)/2) + u*u*y1)
        N = 600; pts = [B(i / N) for i in range(N + 1)]; L = [0]
        for a, b in zip(pts, pts[1:]): L.append(L[-1] + math.dist(a, b))
        gr = [g0 + (g1 - g0) * i / (n - 1) for i in range(n)]; br = [W(c, 'Chelsea', g) / E * 1.02 for c, g in zip(t, gr)]
        k = L[-1] / sum(br); gr = [g * min(k, 1.15) for g in gr]; br = [b * min(k, 1.15) for b in br]; d = (L[-1] - sum(br)) / 2
        for c, g, b in zip(t, gr, br):
            m = d + b / 2; d += b; i = min(range(N), key=lambda j: abs(L[j] - m)); (px, py), (qx, qy) = pts[max(0, i - 4)], pts[min(N, i + 4)]; w = -math.atan2(qy - py, qx - px); s.pruefe(pts[i][0] - b / 2, pts[i][0] + b / 2, pts[i][1] - g * .76 / E, pts[i][1] + g * .1 / E, t)
            for dx, dy, f in ((4, 5, schatten), (0, 0, farbe)):
                a, h = s.xy(pts[i][0] + dx, pts[i][1] + dy); s.c.saveState(); s.c.translate(a, h); s.c.rotate(math.degrees(w)); s.c.setFillColor(f); s.c.setFont('Chelsea', g); s.c.drawCentredString(0, 0, c); s.c.restoreState()

    def titel(s, mx, y, z, gr, abst):
        for t, g, h in zip(z, gr, abst):
            y += h
            for dx, dy, f in ((0, 7, '#1b2458'), (0, 0, GOLD if t == z[0] else HELL)): s.zeile(mx + dx, y + dy, t, 'Chelsea', g, f, True)
        return y


def innenteil():
    c = canvas.Canvas(f'{ZIEL}/1_innenteil.pdf', pagesize=(862.5 * E, 875 * E), pageCompression=1, initialFontName='AveriaR'); c.setTitle(' '.join(T['titel'])); c.setAuthor(T['autor']); c.setSubject(T['unter'])
    nr = [0]

    def seite(im, rechts, fn=None):
        nr[0] += 1; assert (nr[0] % 2 == 1) == rechts, nr
        w, h = im.size; k = round(w / 2 + .01) if rechts else 0; b = round(w / 2 + .6)
        teil = im.crop((w - b, 0, w, h)) if rechts else im.crop((0, 0, b, h))
        c.drawImage(jpg(teil), 0, 0, 862.5 * E, 875 * E)
        x0 = 0 if rechts else 12.5; c.setTrimBox((x0 * E, 12.5 * E, (x0 + 850) * E, 862.5 * E)) if hasattr(c, 'setTrimBox') else None
        if fn: fn(Blatt(c, 862.5 if rechts else 0, (900, 1687.5) if rechts else (37.5, 825), nr[0]))
        c.showPage()
    # 1 Titel
    def f1(b):
        m = 862.5 + 425; y = b.titel(m, 40, T['titel'], (76, 40, 40) if SPR == 'de' else (76, 44, 44), (112, 66, 60)); b.zeile(m, 336, T['unter'], 'AveriaB', 16, HELL, True); b.zeile(m, 838 + 4, T['autor'], 'AveriaB', 15, HELL, True)
    seite(bild('titel'), True, f1)
    # 2-3 Vorsatz
    v = bild('vorsatz')
    def f2(b):
        y = 550
        for i, z in enumerate(T['impressum']): b.zeile(430, y, z, 'AveriaB' if i == 0 else 'AveriaR', 14 if i == 0 else 12.5, DUNKEL, True); y += 42 if i == 0 else 34
    def f3(b):
        b.zeile(1297, 276, T['gehoert'], 'Chelsea', 27, ROT, True); b.zeile(1297, 468, T['anleitung_titel'], 'Chelsea', 21, ROT, True); b.kasten(1025, 494, 545, T['anleitung'], DUNKEL, 16, 'AveriaR', luft=.5, mitte=True)
    seite(v, False, f2); seite(v, True, f3)
    # 4-31 Geschichte
    for (name, art, K, laut), txt in zip(SEITEN, T['seiten']):
        im = bild(name); farbe = HELL if art == 'hell' else DUNKEL
        def male(b, links):
            for (x, y, w), a in zip(K, txt):
                if (x < 862) == links:
                    u = b.kasten(x, y, w, a, farbe, 22 if name in ('schlaf', 'umarmung') else 20.5, akzent=GOLD if art == 'hell' else ROT); print(f'{SPR} {name:10} Text bis y={u:.0f}')
            if laut and (laut[0][0] < 862) == links: b.laut(T['laute'][name], laut, '#fff5dc' if art == 'dunkel' else GOLD, '#2f5f73' if art == 'dunkel' else '#232a66')
            if name == 'hasen':
                for i, (x, y, g) in enumerate(((400, 552, 32), (640, 478, 28), (1030, 444, 24), (1262, 494, 20), (1484, 536, 16))):
                    if (x < 862) == links: b.laut(T['hasen'], ((x - g * 2.6, y), (x, y - 14), (x + g * 2.6, y), g, g * 1.15), GOLD, '#2c3576')
        seite(im, False, lambda b: male(b, True)); seite(im, True, lambda b: male(b, False))
    # 32 Ende
    def fe(b):
        b.zeile(430, 158, T['ende_titel'], 'Chelsea', 44, GOLD, True); b.kasten(90, 640, 680, T['ende'], HELL, 19.5, mitte=True, luft=.12)
    seite(bild('ende'), False, fe); assert nr[0] == SEITENZAHL; c.save()


def umschlag():
    B = 1725 + RUECKEN; f = B - 862.5; c = canvas.Canvas(f'{ZIEL}/2_umschlag.pdf', pagesize=(B * E, 875 * E), initialFontName='AveriaR'); c.setTitle(' '.join(T['titel']) + ' – Umschlag'); im = bild('umschlag'); c.drawImage(jpg(im), 0, 0, B * E, 875 * E); b = Blatt(c, 0, (37.5, B - 37.5), 'U'); m = f + 425
    b.zeile(m, 58, T['unter'], 'AveriaB', 15, HELL, True); b.titel(m, 60, T['titel'], (100, 45, 62) if SPR == 'de' else (100, 54, 60), (124, 76, 82)); b.zeile(m, 842, T['autor'], 'AveriaB', 16, HELL, True)
    y = b.zeile(437, 128, T['rueck_titel'], 'Chelsea', 27 if SPR == 'de' else 24, GOLD, True)
    y = b.kasten(98, 172, 678, T['rueck'], HELL, 17.5, mitte=True, luft=.55); b.zeile(437, max(y + 26, 530), T['rueck_fuss'], 'Chelsea', 16.5, GOLD, True); print(SPR, 'Rückseite Text bis', y)
    c.showPage(); c.save()


innenteil(); umschlag(); print(SPR, 'Schrift ausserhalb des sicheren Bereichs:', len(FEHLER)); print('\n'.join(FEHLER)); sys.exit(1 if FEHLER else 0)
