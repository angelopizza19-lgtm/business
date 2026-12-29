#!/usr/bin/env python3
"""Wett-Bot (NUR SPIELGELD) für die «Bitcoin Up or Down»-Märkte von Polymarket.

Geprüfte Idee: beide Seiten kaufen (z. B. «Up» für 45 und «Down» für 50 Cent).
Eine Seite zahlt am Ende immer 1 Dollar, also bleiben angeblich sicher 5 Cent.

Der Bot liest nur öffentliche Marktdaten. Er hat keine Anmeldung, kein Wallet
und keine Funktion, um echte Aufträge zu senden.

    python3 wett_bot.py live --minuten 60        Orderbücher beobachten, Spielgeld-Handel
    python3 wett_bot.py rueckblick --maerkte 500 vergangene Märkte mit echten Trades nachspielen
    python3 wett_bot.py bericht                  Zusammenfassung der Live-Daten

Es wird nur die Python-Standardbibliothek gebraucht.
"""
import argparse
import csv
import json
import math
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

GAMMA = "https://gamma-api.polymarket.com"
CLOB = "https://clob.polymarket.com"
DATA = "https://data-api.polymarket.com"

ORDNER = Path(__file__).resolve().parent
LAUFZEITEN = {"5m": 300, "15m": 900}
STARTGELD = 1000.0      # Spielgeld in Dollar
STUECK = 20.0           # Anteile pro Seite
VORLAUF = 120           # Sekunden vor Marktbeginn, ab denen unsere Limitaufträge liegen. Dann steht
                        # der Kurs noch bei rund 50 Cent, später läge ein Gebot oft über dem Markt.
GEBUEHR_ERSATZ = 0.05   # nur falls der Markt selbst keinen Satz liefert

# Gebotspaare (Up, Down) für die Variante «Limitaufträge auf beiden Seiten»
GEBOTE = [(0.49, 0.49), (0.48, 0.48), (0.45, 0.50), (0.50, 0.45),
          (0.45, 0.45), (0.40, 0.40), (0.30, 0.30)]


# ---------------------------------------------------------------- Rechnen

def gebuehr(stueck, preis, satz):
    """Taker-Gebühr in Dollar: Anteile x Satz x Preis x (1 - Preis)."""
    return round(stueck * satz * preis * (1 - preis), 5)


def paar_kosten(preis_up, preis_down, satz):
    """Kosten für je 1 Anteil Up und Down, inklusive Taker-Gebühr."""
    return (preis_up + preis_down
            + satz * preis_up * (1 - preis_up)
            + satz * preis_down * (1 - preis_down))


def paar_tiefe(asks_up, asks_down, satz):
    """Wie viele Paare sind sofort unter 1 Dollar (inkl. Gebühr) kaufbar?

    asks_*: Liste (Preis, Menge), bester Preis zuerst.
    Rückgabe: (Paare, Gewinn in Dollar, schlechtester Preis Up, schlechtester Preis Down)
    """
    i = j = 0
    rest_up = asks_up[0][1] if asks_up else 0
    rest_down = asks_down[0][1] if asks_down else 0
    paare = gewinn = 0.0
    limit_up = limit_down = None
    while i < len(asks_up) and j < len(asks_down):
        p_up, p_down = asks_up[i][0], asks_down[j][0]
        marge = 1 - paar_kosten(p_up, p_down, satz)
        if marge <= 1e-9:
            break
        menge = min(rest_up, rest_down)
        paare += menge
        gewinn += menge * marge
        limit_up, limit_down = p_up, p_down
        rest_up -= menge
        rest_down -= menge
        if rest_up <= 1e-9:
            i += 1
            rest_up = asks_up[i][1] if i < len(asks_up) else 0
        if rest_down <= 1e-9:
            j += 1
            rest_down = asks_down[j][1] if j < len(asks_down) else 0
    return paare, gewinn, limit_up, limit_down


def ausfuehren(stufen, menge, limit, kaufen=True):
    """Fill-or-kill gegen ein Orderbuch. Rückgabe: Durchschnittspreis oder None."""
    offen, summe = menge, 0.0
    for preis, vorhanden in stufen:
        if limit is not None and (preis > limit + 1e-9 if kaufen else preis < limit - 1e-9):
            break
        n = min(offen, vorhanden)
        summe += n * preis
        offen -= n
        if offen <= 1e-9:
            return summe / menge
    return None


def sofortkauf(buch_vorher, buch_nachher, satz, stueck=STUECK):
    """Beide Seiten sofort kaufen (Taker), mit realistischer Verzögerung.

    Entschieden wird auf `buch_vorher`, ausgeführt gegen `buch_nachher`.
    Geht nur eine Seite durch, wird sie sofort zum Geldkurs wieder verkauft.
    Rückgabe: None (keine Gelegenheit) oder dict mit Ergebnis.
    """
    paare, _, l_up, l_down = paar_tiefe(buch_vorher["up"]["asks"], buch_vorher["down"]["asks"], satz)
    n = math.floor(min(paare, stueck))
    if n < 5:                      # Mindestauftrag der Plattform
        return None
    preise = {"up": ausfuehren(buch_nachher["up"]["asks"], n, l_up),
              "down": ausfuehren(buch_nachher["down"]["asks"], n, l_down)}
    gekauft = {k: p for k, p in preise.items() if p is not None}
    if len(gekauft) == 2:
        kosten = sum(n * p + gebuehr(n, p, satz) for p in gekauft.values())
        return {"art": "beide", "stueck": n, "gewinn": n - kosten}
    if not gekauft:
        return {"art": "keine", "stueck": n, "gewinn": 0.0}
    seite, p = next(iter(gekauft.items()))
    kosten = n * p + gebuehr(n, p, satz)
    v = ausfuehren(buch_nachher[seite]["bids"], n, None, kaufen=False)
    erloes = 0.0 if v is None else n * v - gebuehr(n, v, satz)
    return {"art": "eine", "stueck": n, "gewinn": erloes - kosten}


def up_preis(trade):
    """Jeden Trade auf den Up-Preis und die Taker-Richtung umrechnen.

    Polymarket führt beide Seiten als ein Buch: ein Kauf von Down zu 55 Cent
    ist dasselbe wie ein Verkauf von Up zu 45 Cent.
    Rückgabe: (Up-Preis, True wenn der Taker Up kauft)
    """
    ist_up = trade["outcome"].lower() in ("up", "yes")
    kauf = trade["side"].upper() == "BUY"
    preis = float(trade["price"])
    return (preis if ist_up else 1 - preis), (kauf == ist_up)


def limitauftraege(trades, gebot_up, gebot_down, ab, bis, stueck=STUECK, streng=True):
    """Zwei ruhende Kaufaufträge (Maker, ohne Gebühr) gegen echte Trades prüfen.

    streng=True:  ausgeführt nur, wenn der Preis unter unser Gebot fällt.
    streng=False: ein Trade genau auf unserem Gebot reicht (wir wären zuerst in der Schlange).
    Rückgabe: (gefüllte Anteile Up, gefüllte Anteile Down)
    """
    # Halbe Preisstufe Abstand, weil die Schnittstelle Preise leicht gerundet liefert
    rand = -0.0005 if streng else 0.0005
    up = down = 0.0
    for t in trades:
        if not ab <= t["timestamp"] < bis:
            continue
        preis, taker_kauft_up = up_preis(t)
        menge = float(t["size"])
        if not taker_kauft_up and preis <= gebot_up + rand:
            up = min(stueck, up + menge)
        elif taker_kauft_up and (1 - preis) <= gebot_down + rand:
            down = min(stueck, down + menge)
    return up, down


def abrechnen(up, down, gebot_up, gebot_down, up_gewinnt):
    """Gewinn in Dollar, wenn alles bis zum Ende gehalten wird."""
    return (up if up_gewinnt else down) - up * gebot_up - down * gebot_down


def einteilen(up, down):
    if up <= 0 and down <= 0:
        return "keine"
    if up > 0 and down > 0 and abs(up - down) < 1e-6:
        return "beide"
    return "eine" if min(up, down) <= 0 else "ungleich"


# ---------------------------------------------------------------- Marktdaten

def hole(url, daten=None, versuche=4):
    """Öffentliche JSON-Daten lesen, bei Drosselung oder Netzfehler mit Pause wiederholen."""
    for v in range(versuche):
        try:
            anfrage = urllib.request.Request(
                url, data=None if daten is None else json.dumps(daten).encode(),
                headers={"User-Agent": "Mozilla/5.0 (paper-trading)", "Content-Type": "application/json"})
            with urllib.request.urlopen(anfrage, timeout=15) as antwort:
                return json.load(antwort)
        except urllib.error.HTTPError as fehler:
            if fehler.code not in (408, 425, 429) and fehler.code < 500:
                raise
            if v == versuche - 1:
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if v == versuche - 1:
                raise
        time.sleep(2 ** v)


def markt_laden(dauer, start):
    """Markt zum Startzeitpunkt laden. Rückgabe: dict oder None, wenn es ihn nicht gibt."""
    slug = f"btc-updown-{dauer}-{start}"
    try:
        m = hole(f"{GAMMA}/markets/slug/{slug}")
    except urllib.error.HTTPError as fehler:
        if fehler.code == 404:
            return None
        raise
    seiten = [s.lower() for s in json.loads(m["outcomes"])]
    token = dict(zip(seiten, json.loads(m["clobTokenIds"])))
    preise = dict(zip(seiten, map(float, json.loads(m.get("outcomePrices") or "[]"))))
    satz = (m.get("feeSchedule") or {}).get("rate")
    if satz is None:
        satz = GEBUEHR_ERSATZ if m.get("feesEnabled", True) else 0.0
    entschieden = bool(m.get("closed")) and sorted(preise.values()) == [0.0, 1.0]
    return {"slug": slug, "dauer": dauer, "start": start, "ende": start + LAUFZEITEN[dauer],
            "id": m["conditionId"], "token": token, "satz": float(satz),
            "up_gewinnt": preise["up"] == 1.0 if entschieden else None}


def buecher_laden(markt):
    """Beide Orderbücher in einer einzigen Anfrage holen."""
    antwort = hole(f"{CLOB}/books", [{"token_id": markt["token"][s]} for s in ("up", "down")], versuche=2)
    nach_id = {b["asset_id"]: b for b in antwort}
    buch = {}
    for seite in ("up", "down"):
        b = nach_id[markt["token"][seite]]
        stufen = {k: [(float(x["price"]), float(x["size"])) for x in b[k]] for k in ("asks", "bids")}
        buch[seite] = {"asks": sorted(stufen["asks"]), "bids": sorted(stufen["bids"], reverse=True)}
    return buch


def trades_laden(markt, ab=0, max_seiten=60):
    """Trades eines Marktes ab Zeitpunkt `ab`, neueste zuerst. Rückgabe: (Trades, vollständig?)"""
    alle, zeiger = [], ""
    for _ in range(max_seiten):
        antwort = hole(f"{DATA}/v2/trades?condition={markt['id']}&limit=1000{zeiger}")
        alle += antwort["data"]
        naechste = antwort["pagination"]["next_cursor"]
        if not naechste or (antwort["data"] and antwort["data"][-1]["timestamp"] < ab):
            return alle, True
        zeiger = "&cursor=" + urllib.parse.quote(naechste)
    return alle, False


# ---------------------------------------------------------------- Rückblick

def rueckblick(args):
    jetzt = int(time.time())
    laenge = LAUFZEITEN[args.dauer]
    letzter = (jetzt - 1800) // laenge * laenge
    starts = [letzter - i * laenge * args.abstand for i in range(args.maerkte)]

    def laden(start):
        try:
            markt = markt_laden(args.dauer, start)
            if markt is None or markt["up_gewinnt"] is None:
                return None
            trades, komplett = trades_laden(markt, markt["start"] - VORLAUF)
            return markt, trades, komplett
        except (OSError, ValueError, KeyError) as fehler:
            print(f"{start}: {fehler}", file=sys.stderr)
            return None

    zeilen, geladen, unvollstaendig = [], 0, 0
    with ThreadPoolExecutor(10) as pool:
        for ergebnis in pool.map(laden, starts):
            if ergebnis is None:
                continue
            markt, trades, komplett = ergebnis
            if not komplett:
                unvollstaendig += 1
                continue
            geladen += 1
            for g_up, g_down in GEBOTE:
                for streng in (True, False):
                    up, down = limitauftraege(trades, g_up, g_down, markt["start"] - VORLAUF,
                                              markt["ende"], streng=streng)
                    zeilen.append({
                        "slug": markt["slug"], "gebot_up": g_up, "gebot_down": g_down,
                        "fuellung": "streng" if streng else "optimistisch",
                        "up": round(up, 4), "down": round(down, 4),
                        "up_gewinnt": int(markt["up_gewinnt"]), "art": einteilen(up, down),
                        "gewinn": round(abrechnen(up, down, g_up, g_down, markt["up_gewinnt"]), 4)})
    if not zeilen:
        sys.exit("Keine auswertbaren Märkte geladen.")
    pfad = ORDNER / f"rueckblick_{args.dauer}.csv"
    csv_schreiben(pfad, zeilen)
    print(f"{geladen} Märkte ausgewertet, {unvollstaendig} wegen unvollständiger Trades weggelassen. {pfad.name}\n")
    print(rueckblick_tabelle(zeilen))


def rueckblick_tabelle(zeilen):
    kopf = ("| Gebote Up/Down | Füllung | beide voll | nur eine | ungleich | keine | "
            "einzelne Seite gewinnt | Gewinn pro Markt | 95-%-Bereich | Summe |\n"
            "|---|---|---|---|---|---|---|---|---|---|\n")
    text = kopf
    for g_up, g_down in GEBOTE:
        for fuellung in ("streng", "optimistisch"):
            z = [x for x in zeilen if (float(x["gebot_up"]), float(x["gebot_down"]), x["fuellung"])
                 == (g_up, g_down, fuellung)]
            if not z:
                continue
            anteil = {a: sum(x["art"] == a for x in z) / len(z) for a in ("beide", "eine", "ungleich", "keine")}
            einzeln = [x for x in z if x["art"] == "eine"]
            treffer = (sum((float(x["up"]) > 0) == bool(int(x["up_gewinnt"])) for x in einzeln) / len(einzeln)
                       if einzeln else float("nan"))
            g = [float(x["gewinn"]) for x in z]
            mittel, rand = statistics.mean(g), fehlerrand(g)
            text += (f"| {g_up:.2f} / {g_down:.2f} | {fuellung} | {anteil['beide']:.0%} | {anteil['eine']:.0%} | "
                     f"{anteil['ungleich']:.0%} | {anteil['keine']:.0%} | {treffer:.0%} | {mittel:+.2f} $ | "
                     f"{mittel - rand:+.2f} bis {mittel + rand:+.2f} $ | {sum(g):+.0f} $ |\n")
    return text


def fehlerrand(werte):
    return 1.96 * statistics.stdev(werte) / math.sqrt(len(werte)) if len(werte) > 1 else float("nan")


# ---------------------------------------------------------------- Live

def live(args):
    """Laufende Märkte beobachten und beide Varianten mit Spielgeld handeln."""
    ende = time.time() + args.minuten * 60
    maerkte, vorher, offen, handel = {}, {}, [], []
    geboten = {dauer: set() for dauer in LAUFZEITEN}
    guthaben = {"sofortkauf": STARTGELD, "limitauftraege": STARTGELD}
    pfad = ORDNER / "live_buecher.csv"
    felder = ["zeit", "slug", "rest_s", "ask_up", "ask_down", "menge_up", "menge_down",
              "summe", "summe_mit_gebuehr", "paare_unter_1", "gewinn_moeglich"]
    with pfad.open("w", newline="") as datei, ThreadPoolExecutor(4) as pool:
        schreiber = csv.DictWriter(datei, felder)
        schreiber.writeheader()
        while time.time() < ende:
            runde = time.time()
            for dauer, laenge in LAUFZEITEN.items():
                start = int(runde) // laenge * laenge
                if (dauer, start) not in maerkte:
                    try:
                        maerkte[dauer, start] = markt_laden(dauer, start)
                    except (OSError, ValueError, KeyError) as fehler:
                        print(f"{dauer} {start}: {fehler}", file=sys.stderr)
                naechster = start + laenge           # Limitaufträge kurz vor Beginn des nächsten Marktes,
                                                    # sofern er noch in diesem Lauf endet
                if naechster not in geboten[dauer] and 60 < naechster - runde <= VORLAUF and naechster + laenge <= ende:
                    geboten[dauer].add(naechster)
                    try:
                        markt = markt_laden(dauer, naechster)
                    except (OSError, ValueError, KeyError) as fehler:
                        print(f"{dauer} {naechster}: {fehler}", file=sys.stderr)
                        continue
                    if markt:
                        offen.append((markt, int(runde) + 1))
            aktiv = [m for m in maerkte.values() if m and m["start"] <= runde < m["ende"]]
            for markt, buch in zip(aktiv, pool.map(versuche_buecher, aktiv)):
                slug = markt["slug"]
                if buch is None or not buch["up"]["asks"] or not buch["down"]["asks"]:
                    vorher.pop(slug, None)
                    continue
                satz = markt["satz"]
                (au, mu), (ad, md) = buch["up"]["asks"][0], buch["down"]["asks"][0]
                paare, gewinn, _, _ = paar_tiefe(buch["up"]["asks"], buch["down"]["asks"], satz)
                schreiber.writerow(dict(zip(felder, [
                    round(time.time(), 2), slug, round(markt["ende"] - time.time(), 1), au, ad, mu, md,
                    round(au + ad, 4), round(paar_kosten(au, ad, satz), 5), round(paare, 2), round(gewinn, 4)])))
                if slug in vorher:
                    e = sofortkauf(vorher.pop(slug), buch, satz)
                    if e:
                        guthaben["sofortkauf"] += e["gewinn"]
                        handel.append({"variante": "sofortkauf", "slug": slug, **e})
                        continue                     # dasselbe Buch nicht doppelt handeln
                vorher[slug] = buch
            offen = abrechnen_faellige(offen, guthaben, handel)
            datei.flush()
            stand_speichern(guthaben, handel, offen)
            time.sleep(max(0, args.takt - (time.time() - runde)))
    # Auf die Abrechnung der letzten Märkte warten
    schluss = time.time() + 600
    while offen and time.time() < schluss:
        time.sleep(30)
        offen = abrechnen_faellige(offen, guthaben, handel)
        stand_speichern(guthaben, handel, offen)
    bericht(args)


def stand_speichern(guthaben, handel, offen):
    csv_schreiben(ORDNER / "live_handel.csv", handel, ["variante", "slug", "art", "stueck", "gewinn"])
    (ORDNER / "live_stand.json").write_text(json.dumps(
        {"startgeld": STARTGELD, "guthaben": {k: round(v, 2) for k, v in guthaben.items()},
         "nicht_abgerechnet": [m["slug"] for m, _ in offen]}, indent=2) + "\n")


def versuche_buecher(markt):
    try:
        return buecher_laden(markt)
    except (OSError, ValueError, KeyError) as fehler:
        print(f"{markt['slug']}: {fehler}", file=sys.stderr)
        return None


def abrechnen_faellige(offen, guthaben, handel, gebot=(0.45, 0.50)):
    """Limitaufträge abrechnen, sobald der Markt entschieden ist."""
    bleibt = []
    for markt, ab in offen:
        # 90 s Reserve, danach höchstens alle ca. 30 s nachfragen
        if time.time() < max(markt["ende"] + 90, markt.get("naechste", 0)):
            bleibt.append((markt, ab))
            continue
        markt["naechste"] = time.time() + 30
        try:
            neu = markt_laden(markt["dauer"], markt["start"])
            if neu is None or neu["up_gewinnt"] is None:
                bleibt.append((markt, ab))
                continue
            trades, komplett = trades_laden(neu, ab)
            if not komplett:
                raise ValueError("Trades unvollständig")
        except (OSError, ValueError, KeyError) as fehler:
            print(f"{markt['slug']}: {fehler}", file=sys.stderr)
            bleibt.append((markt, ab))
            continue
        up, down = limitauftraege(trades, *gebot, ab, markt["ende"])
        gewinn = abrechnen(up, down, *gebot, neu["up_gewinnt"])
        guthaben["limitauftraege"] += gewinn
        handel.append({"variante": "limitauftraege", "slug": markt["slug"], "art": einteilen(up, down),
                       "stueck": up + down, "gewinn": gewinn})
    return bleibt


def bericht(_args):
    with (ORDNER / "live_buecher.csv").open() as f:
        z = list(csv.DictReader(f))
    if not z:
        sys.exit("Keine Live-Daten.")
    summen = [float(x["summe"]) for x in z]
    netto = [float(x["summe_mit_gebuehr"]) for x in z]
    treffer = [x for x in z if float(x["paare_unter_1"]) > 0]
    print(f"Momentaufnahmen: {len(z)} aus {len({x['slug'] for x in z})} Märkten")
    print(f"Summe beider Kaufpreise: Median {statistics.median(summen):.3f}, tiefster Wert {min(summen):.3f}")
    print(f"Mit Gebühr:              Median {statistics.median(netto):.3f}, tiefster Wert {min(netto):.3f}")
    print(f"Unter 1 Dollar vor Gebühr:  {sum(s < 1 - 1e-9 for s in summen)} ({sum(s < 1 - 1e-9 for s in summen) / len(z):.2%})")
    print(f"Unter 1 Dollar mit Gebühr:  {len(treffer)} ({len(treffer) / len(z):.2%})")
    if treffer:
        print(f"Dann verfügbar: Median {statistics.median(float(x['paare_unter_1']) for x in treffer):.0f} Paare, "
              f"möglicher Gewinn Median {statistics.median(float(x['gewinn_moeglich']) for x in treffer):.2f} $")
    pfad = ORDNER / "live_handel.csv"
    if pfad.exists():
        with pfad.open() as f:
            h = list(csv.DictReader(f))
        for variante in ("sofortkauf", "limitauftraege"):
            v = [x for x in h if x["variante"] == variante]
            arten = {a: sum(x["art"] == a for x in v) for a in ("beide", "eine", "ungleich", "keine")}
            print(f"{variante}: {len(v)} Versuche {arten}, Ergebnis {sum(float(x['gewinn']) for x in v):+.2f} $ Spielgeld")


def csv_schreiben(pfad, zeilen, felder=None):
    with pfad.open("w", newline="") as f:
        w = csv.DictWriter(f, felder or list(zeilen[0]), extrasaction="ignore")
        w.writeheader()
        w.writerows(zeilen)


def main():
    p = argparse.ArgumentParser(description="Wett-Bot, nur Spielgeld")
    u = p.add_subparsers(dest="befehl", required=True)
    a = u.add_parser("live")
    a.add_argument("--minuten", type=float, default=60)
    a.add_argument("--takt", type=float, default=1.0, help="Sekunden zwischen zwei Abfragen")
    a.set_defaults(f=live)
    a = u.add_parser("rueckblick")
    a.add_argument("--dauer", choices=LAUFZEITEN, default="5m")
    a.add_argument("--maerkte", type=int, default=500)
    a.add_argument("--abstand", type=int, default=1, help="nur jeden n-ten Markt nehmen")
    a.set_defaults(f=rueckblick)
    a = u.add_parser("bericht")
    a.set_defaults(f=bericht)
    args = p.parse_args()
    args.f(args)


if __name__ == "__main__":
    main()
