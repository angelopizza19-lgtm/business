#!/usr/bin/env python3
"""Papier-Bot fuer Polymarket "Up or Down" - NUR SPIELGELD.

Liest die oeffentlichen Orderbuecher und laesst mehrere Spielkonten (je $1'000) gegeneinander antreten.
Es gibt hier absichtlich KEIN Wallet, KEINEN Schluessel und KEINEN Code, der echte Orders senden kann.

  python3 bot.py --minuten 60     60 Minuten laufen (0 = endlos, 24/7)
  python3 bot.py --stand          Zwischenstand zeigen
  Datei "STOP" in den Ordner daten/ legen = Notaus (offene Orders weg, Stand gesichert, Ende)
Nach einem Absturz einfach neu starten: der Stand liegt in daten/stand.json. Braucht nur Python 3.9+.
"""
import argparse, csv, json, os, time, urllib.error, urllib.request

GAMMA, CLOB, DATA = "https://gamma-api.polymarket.com", "https://clob.polymarket.com", "https://data-api.polymarket.com/v2"
START, STUECK, VERZUG = 1000.0, 20, 0.25          # Spielgeld je Konto, Anteile je Seite, Verzoegerung in s
KETTE = 3                                         # Zeitstempel der Geschaefte kommen von der Blockchain, bis ca. 3 s zu spaet
NOTBREMSE = 0.70                                  # Konto pausiert, wenn weniger als 70 % uebrig sind

# Die Konten. "fix" = feste Gebote, "abstand" = Gebote unter der Mitte, "favorit" = eine Seite sofort kaufen.
KONTEN = {
    "45+50 BTC-5m":      dict(coin="btc", dauer=300, art="fix", up=.50, down=.45),
    "45+50 ETH-5m":      dict(coin="eth", dauer=300, art="fix", up=.50, down=.45),
    "Bestes Paar BTC-15m": dict(coin="btc", dauer=900, art="abstand", abstand=.095, ruhig=.08, streichen=60),
    "Favorit ETH-15m":   dict(coin="eth", dauer=900, art="favorit", zeit=360, von=.80, bis=.90),
    "Nichts tun":        dict(coin="btc", dauer=300, art="nichts"),
}


# ------------------------------------------------------------------ reine Rechenregeln (werden getestet)
def gebuehr(preis, anteile, satz):
    """Taker-Gebuehr in USDC: Anteile * Satz * Preis * (1-Preis), auf 5 Stellen. Maker zahlen 0."""
    return round(anteile * satz * preis * (1 - preis), 5)


def auszahlung(up, down, up_wert):
    """Up-Anteile zahlen up_wert (1, 0 oder 0.5 bei Annullierung), Down-Anteile den Rest zu $1."""
    return up * up_wert + down * (1 - up_wert)


def gebote(konto, bid, ask):
    """Preise der beiden wartenden Kaufgebote (Up, Down) oder None. Post-Only: beide muessen unter dem Markt liegen."""
    if konto["art"] == "fix": u, d = konto["up"], konto["down"]
    else:
        m = (bid + ask) / 2; ab = konto["abstand"]
        u, d = int((m - ab) * 100 + 1e-6) / 100, int((1 - m - ab) * 100 + 1e-6) / 100
    return (u, d) if .01 <= u < ask - 1e-9 and .01 <= d < 1 - bid - 1e-9 else None


def neue_order(seite, preis, jetzt, schlange):
    """seite 'U' = Gebot auf Up, 'D' = Gebot auf Down. schlange = Anteile, die am selben Preis vor uns warten."""
    return dict(s=seite, p=preis, rest=float(STUECK), ab=jetzt + VERZUG, bis=None, q=schlange, voll=0.0)


def fuelle_mit_handel(o, zeit, up_preis, taker_kauft_up, menge):
    """Vorsichtiges Fuellmodell. Gibt die gefuellte Menge zurueck.
    Nur Handel NACH dem Aktivwerden zaehlt. Handelt es durch unser Limit -> gefuellt (hoechstens die gehandelte Menge).
    Handelt es genau am Limit -> zuerst wird die Schlange vor uns bedient."""
    if o["rest"] <= 0 or zeit <= o["ab"] or (o["bis"] is not None and zeit >= o["bis"]): return 0.0
    trifft = (not taker_kauft_up) if o["s"] == "U" else taker_kauft_up       # Verkauf von Up trifft Up-Gebote; Kauf von Up trifft Down-Gebote
    if not trifft: return 0.0
    x = up_preis if o["s"] == "U" else 1 - up_preis
    if x > o["p"] + 1e-4: return 0.0
    if x >= o["p"] - 1e-4:
        weg = min(o["q"], menge); o["q"] -= weg; menge -= weg
    else: o["q"] = 0.0
    g = min(o["rest"], menge); o["rest"] -= g; o["voll"] += g
    return g


def fuelle_mit_buch(o, jetzt, bid, ask):
    """Hat die Gegenseite unser Limit erreicht, waeren wir sicher gefuellt."""
    if o["rest"] <= 0 or jetzt <= o["ab"] or (o["bis"] is not None and jetzt >= o["bis"]): return 0.0
    gegen = ask if o["s"] == "U" else 1 - bid
    if gegen > o["p"] + 1e-9: return 0.0
    g = o["rest"]; o["rest"] = 0.0; o["voll"] += g
    return g


# ------------------------------------------------------------------ Netz (nur lesen)
def hole(url, daten=None, versuche=3):
    for i in range(versuche):
        try:
            r = urllib.request.Request(url, headers={"User-Agent": "paper-research/1.0", "Content-Type": "application/json"}, data=json.dumps(daten).encode() if daten is not None else None)
            with urllib.request.urlopen(r, timeout=10) as a: return json.load(a)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(min(30, float(e.headers.get("Retry-After") or 2 * (i + 1))))
        except (OSError, ValueError): time.sleep(1 + i)
    return None


def markt_laden(slug):
    e = hole(f"{GAMMA}/events?slug={slug}")
    if not e: return None
    m = e[0]["markets"][0]; t = json.loads(m["clobTokenIds"]); g = m.get("feeSchedule") or {}
    return dict(slug=slug, cid=m["conditionId"], up=t[0], satz=float(g.get("rate", .05)), start=int(slug.split("-")[-1]))


def ausgang(slug):
    """Wert eines Up-Anteils nach der Abrechnung (1/0/0.5) oder None, solange der Markt offen ist."""
    e = hole(f"{GAMMA}/events?slug={slug}")
    if not e or not e[0]["markets"][0].get("closed"): return None
    m = e[0]["markets"][0]; p = json.loads(m["outcomePrices"]); i = json.loads(m["outcomes"]).index("Up")
    return float(p[i]) if m.get("resolutionStatus", "resolved") == "resolved" else None


def buecher(tokens):
    r = {}
    for b in hole(f"{CLOB}/books", [{"token_id": t} for t in tokens], 1) or []:
        B = {round(float(x["price"]), 3): float(x["size"]) for x in b["bids"]}; A = {round(float(x["price"]), 3): float(x["size"]) for x in b["asks"]}
        if B and A: r[b["asset_id"]] = dict(bid=max(B), ask=min(A), B=B, A=A)
    return r


def handel_seit(m, seit):
    """Alle Taker-Geschaefte eines Marktes ab Zeit `seit` (Sekunden), aelteste zuerst: (Zeit, Up-Preis, Taker kauft Up?, Menge, Schluessel)."""
    out, cur = [], None
    for _ in range(12):
        d = hole(f"{DATA}/trades?condition={m['cid']}&limit=500&taker_only=true" + (f"&cursor={cur}" if cur else ""))
        if not d: break
        for x in d["data"]:
            up = x["token_id"] == m["up"]; p = x["price"] if up else 1 - x["price"]
            out.append((x["timestamp"], p, up == (x["side"] == "BUY"), x["size"], x["transaction_hash"][-16:] + x["proxy_wallet"][-4:]))
        cur = d["pagination"].get("next_cursor")
        if not cur or not d["data"] or d["data"][-1]["timestamp"] < seit: break
    return sorted(x for x in out if x[0] >= seit)


# ------------------------------------------------------------------ Bot
class Bot:
    def __init__(s, ordner):
        s.d = ordner; os.makedirs(ordner, exist_ok=True); s.datei = f"{ordner}/stand.json"; s.mitte = {}; s.buch = {}
        s.z = dict(beginn=time.time(), konten={}, offen={}, maerkte={})
        if os.path.exists(s.datei):
            with open(s.datei) as f: s.z = json.load(f)
        for n in KONTEN: s.z["konten"].setdefault(n, dict(geld=START, spitze=START, tief=0.0, n=0, beide=0, eine=0, keine=0, plus=0, minus=0, gebuehr=0.0, pech=0, pech_max=0))

    def sichern(s):
        with open(s.datei + ".tmp", "w") as f: json.dump(s.z, f)
        os.replace(s.datei + ".tmp", s.datei)            # erst fertig schreiben, dann tauschen: nie eine halbe Datei

    def maerkte_pflegen(s, jetzt):
        for k in KONTEN.values():
            for st in (int(jetzt) // k["dauer"] * k["dauer"], int(jetzt + 65) // k["dauer"] * k["dauer"]):
                slug = f"{k['coin']}-updown-{k['dauer'] // 60}m-{st}"
                if slug not in s.z["maerkte"] and jetzt < st + k["dauer"] - 5:
                    m = markt_laden(slug)
                    if m: m["ende"] = st + k["dauer"]; s.z["maerkte"][slug] = m
        halten = {p["slug"] for p in s.z["offen"].values()}
        for slug in [a for a, m in s.z["maerkte"].items() if m["ende"] < jetzt - 5 and a not in halten]: del s.z["maerkte"][slug]

    def entscheiden(s, jetzt):
        """Jedes Konto sieht nur das Buch von jetzt. Neue Orders gelten erst nach VERZUG Sekunden."""
        for name, k in KONTEN.items():
            c = s.z["konten"][name]
            for slug, m in s.z["maerkte"].items():
                if not slug.startswith(f"{k['coin']}-updown-{k['dauer'] // 60}m-") or f"{name}|{slug}" in s.z["offen"] or name in m.get("fertig", []): continue
                b = s.buch.get(slug); t = jetzt - m["start"]
                if not b or jetzt - b["zeit"] > 2 or k["art"] == "nichts" or c["geld"] < START * NOTBREMSE: continue
                pos = dict(konto=name, slug=slug, up=0.0, down=0.0, kosten=0.0, geb=0.0, orders=[], zeit=jetzt, gesehen=[], taker=None, letzte=int(jetzt))
                if k["art"] in ("fix", "abstand"):
                    if not (10 <= t < (k["dauer"] / 2 if k["art"] == "fix" else 14)): continue
                    if "ruhig" in k:
                        h = [x for z, x in s.mitte.get(slug, []) if z > jetzt - 60]
                        if len(h) < 20 or max(h) - min(h) > k["ruhig"]: continue
                    g = gebote(k, b["bid"], b["ask"])
                    if not g or not .02 < b["bid"] or b["ask"] >= .98: continue
                    pos["orders"] = [neue_order("U", g[0], jetzt, b["B"].get(g[0], 0.0)), neue_order("D", g[1], jetzt, b["A"].get(round(1 - g[1], 3), 0.0))]
                    for o in pos["orders"]: o["bis"] = jetzt + k["streichen"] if "streichen" in k else m["ende"]
                else:
                    if not k["zeit"] <= t < k["zeit"] + 4: continue
                    s_ = "U" if k["von"] <= b["ask"] < k["bis"] else "D" if k["von"] <= 1 - b["bid"] < k["bis"] else None
                    m.setdefault("fertig", []).append(name)
                    if not s_: continue
                    pos["taker"] = dict(s=s_, ab=jetzt + VERZUG, limit=round((b["ask"] if s_ == "U" else 1 - b["bid"]) + .01, 3))
                s.z["offen"][f"{name}|{slug}"] = pos; print(f"{time.strftime('%H:%M:%S')} {name}: {slug} " + (" + ".join(f"{'Up' if o['s'] == 'U' else 'Down'} {o['p']:.2f}" for o in pos["orders"]) or "Kauf Favorit"), flush=True)

    def buchen(s, pos, seite, menge, preis, geb=0.0):
        pos["up" if seite == "U" else "down"] += menge; pos["kosten"] += menge * preis; pos["geb"] += geb; s.z["konten"][pos["konto"]]["geld"] -= menge * preis + geb

    def fuellen(s, jetzt, mit_handel):
        cache = {}
        for pos in s.z["offen"].values():
            m = s.z["maerkte"][pos["slug"]]; b = s.buch.get(pos["slug"]); t = pos["taker"]
            if t and b and b["zeit"] >= t["ab"]:                              # Taker: erst das naechste Buch nach der Verzoegerung zaehlt
                px = b["ask"] if t["s"] == "U" else round(1 - b["bid"], 3); menge = b["A"].get(b["ask"], 0) if t["s"] == "U" else b["B"].get(b["bid"], 0)
                if px <= t["limit"] and menge >= STUECK: s.buchen(pos, t["s"], STUECK, px, gebuehr(px, STUECK, m["satz"]))
                pos["taker"] = None
            if not any(o["rest"] > 0 for o in pos["orders"]): continue
            if mit_handel:                                                    # echte Geschaefte zuerst (genauer Zeitpunkt), dann das Buch
                if pos["slug"] not in cache: cache[pos["slug"]] = handel_seit(m, min(p["letzte"] for p in s.z["offen"].values() if p["slug"] == pos["slug"]) - 15)
                bekannt = set(pos["gesehen"])
                for z, p, up, n, key in cache[pos["slug"]]:
                    if key in bekannt or z < pos["letzte"] - 15: continue
                    bekannt.add(key); pos["gesehen"].append(key)
                    for o in pos["orders"]:
                        g = fuelle_mit_handel(o, z - KETTE, p, up, n)      # sonst zaehlten Geschaefte VOR unserer Order
                        if g: s.buchen(pos, o["s"], g, o["p"])
                if cache[pos["slug"]]: pos["letzte"] = max(pos["letzte"], cache[pos["slug"]][-1][0])
                pos["gesehen"] = pos["gesehen"][-4000:]
            if b and jetzt - b["zeit"] < 2 and jetzt < m["ende"]:
                for o in pos["orders"]:
                    g = fuelle_mit_buch(o, b["zeit"], b["bid"], b["ask"])
                    if g: s.buchen(pos, o["s"], g, o["p"])

    def abrechnen(s, jetzt):
        for key, pos in list(s.z["offen"].items()):
            m = s.z["maerkte"][pos["slug"]]
            if jetzt < m["ende"] + 25 or jetzt < pos.get("naechste", 0): continue
            pos["naechste"] = jetzt + 15; w = ausgang(pos["slug"])
            if w is None: continue
            c = s.z["konten"][pos["konto"]]; zahl = auszahlung(pos["up"], pos["down"], w); g = zahl - pos["kosten"] - pos["geb"]; c["geld"] += zahl
            u, d = pos["up"] > 0, pos["down"] > 0; art = "beide" if u and d and abs(pos["up"] - pos["down"]) < 1e-6 else "eine" if u or d else "keine"
            c["n"] += 1; c[art] += 1; c["gebuehr"] += pos["geb"]; c["plus"] += g > 0; c["minus"] += g < 0
            if g: c["pech"] = c["pech"] + 1 if g < 0 else 0; c["pech_max"] = max(c["pech_max"], c["pech"])
            wert = c["geld"] + sum(p["kosten"] + p["geb"] for q, p in s.z["offen"].items() if p["konto"] == pos["konto"] and q != key)   # offene Einsaetze sind noch kein Verlust
            c["spitze"] = max(c["spitze"], wert); c["tief"] = max(c["tief"], c["spitze"] - wert)
            neu = not os.path.exists(f"{s.d}/maerkte.csv")
            with open(f"{s.d}/maerkte.csv", "a", newline="") as f:
                w_ = csv.writer(f)
                if neu: w_.writerow("zeit konto markt up_anteile down_anteile kosten gebuehr up_wert gewinn geld gefuellt".split())
                w_.writerow([time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(jetzt)), pos["konto"], pos["slug"], round(pos["up"], 2), round(pos["down"], 2), round(pos["kosten"], 3), pos["geb"], w, round(g, 3), round(c["geld"], 2), art])
            print(f"{time.strftime('%H:%M:%S')} {pos['konto']}: {pos['slug']} {art} gefuellt, {g:+.2f} $ -> {c['geld']:.2f} $", flush=True)
            m.setdefault("fertig", []).append(pos["konto"]); del s.z["offen"][key]

    def lauf(s, minuten):
        ende = time.time() + minuten * 60 if minuten else float("inf"); i = 0
        while True:
            jetzt = time.time()
            if os.path.exists(f"{s.d}/STOP"):
                for p in s.z["offen"].values():
                    for o in p["orders"]: o["bis"] = min(o["bis"] or jetzt, jetzt)
                    p["taker"] = None
                s.sichern(); print("STOP gefunden: offene Orders gestrichen, Stand gesichert, Ende."); return
            if jetzt > ende and not s.z["offen"] or jetzt > ende + 1200: s.sichern(); print("Zeit um."); return
            try:
                if i % 5 == 0: s.maerkte_pflegen(jetzt)
                akt = {m["up"]: a for a, m in s.z["maerkte"].items() if m["start"] - 62 < jetzt < m["ende"]}
                if akt:
                    for t, b in buecher(list(akt)).items():
                        b["zeit"] = jetzt; s.buch[akt[t]] = b; h = s.mitte.setdefault(akt[t], []); h.append((jetzt, (b["bid"] + b["ask"]) / 2)); del h[:-120]
                s.fuellen(jetzt, i % 5 == 0)
                if jetzt < ende: s.entscheiden(time.time())
                s.abrechnen(jetzt)
                if i % 10 == 0: s.sichern()
                if i % 600 == 0: s.buch = {a: b for a, b in s.buch.items() if a in s.z["maerkte"]}; s.mitte = {a: b for a, b in s.mitte.items() if a in s.z["maerkte"]}
            except (KeyError, IndexError, TypeError, ValueError) as e: print("Datenfehler, weiter:", repr(e)[:160], flush=True)
            i += 1; time.sleep(max(0.05, 1 - (time.time() - jetzt)))

    def stand(s):
        print(f"Papier-Bot (SPIELGELD) - laeuft seit {(time.time() - s.z['beginn']) / 3600:.1f} h, offene Maerkte: {len(s.z['offen'])}\n{'Konto':22s}{'Geld $':>10s}{'Gewinn $':>10s}{'Maerkte':>9s}{'beide':>7s}{'eine':>6s}{'keine':>7s}{'Gebuehr':>9s}{'Tief $':>8s}{'Pech':>6s}")
        for n, c in sorted(s.z["konten"].items(), key=lambda x: -x[1]["geld"]):
            offen = sum(p["kosten"] for p in s.z["offen"].values() if p["konto"] == n)
            print(f"{n:22s}{c['geld'] + offen:10.2f}{c['geld'] + offen - START:+10.2f}{c['n']:9d}{c['beide']:7d}{c['eine']:6d}{c['keine']:7d}{c['gebuehr']:9.2f}{c['tief']:8.2f}{c['pech_max']:6d}")


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--minuten", type=float, default=60); a.add_argument("--stand", action="store_true"); a.add_argument("--daten", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "daten"))
    g = a.parse_args(); b = Bot(g.daten)
    try: b.stand() if g.stand else (b.lauf(g.minuten), b.stand())
    except KeyboardInterrupt: b.sichern(); print("\nGesichert."); b.stand()
