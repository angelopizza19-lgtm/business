#!/usr/bin/env python3
"""
TRADING BOT v5 "SQUADRA" - SOLO SOLDI FINTI (nessun conto, nessuna chiave, nessun ordine vero)

Non serve installare niente oltre a Python 3.8 o piu' recente.

  python3 trading_bot.py             controlla oggi e, se serve, compra/vende (1 volta al giorno)
  python3 trading_bot.py --loop      resta acceso e controlla ogni ora
  python3 trading_bot.py --stato     mostra i conti
  python3 trading_bot.py --backtest  scarica lo storico e prova la strategia dal 2008

Per metterlo in pausa: crea un file vuoto chiamato STOP nella stessa cartella.

LA STRATEGIA "SQUADRA": 8 mercati che lavorano nello stesso momento
  45% azioni USA (SPY)   10% azioni Europa/Giappone (EFA)   15% oro (GLD)   15% titoli di Stato USA (IEF)
  15% fondo di tendenza (DBMF): puo' guadagnare anche quando le borse scendono
   0-16% Bitcoin, deciso ogni giorno      0-8% Ethereum, deciso una volta al mese
  il resto in titoli di Stato USA a brevissimo termine (BIL): i contanti fermi prendono interessi

  1. Un quarto di ogni parte resta sempre investito, il resto solo se il prezzo sale.
  2. I soldi liberi vanno ai mercati che stanno salendo (mai piu' del 50% in uno solo, 25% nel fondo di tendenza).
  3. Bitcoin ed Ethereum: zero quando non salgono; piu' sono agitati, meno se ne compra.
  4. Mai soldi a prestito.

CINQUE CONTI IN GARA, 10'000 $ finti ciascuno
  squadra    la strategia qui sopra
  mix_v4     il mix della versione 4
  azioni     compra SPY e non toccare piu'  <- il confronto onesto
  solo_btc   la regola Bitcoin della versione 3
  tieni_btc  compra Bitcoin e non toccare piu'
"""
import csv
import json
import math
import os
import ssl
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

# ---------------- impostazioni ----------------
CAPITALE = 10_000.0
STRATEGIE = {
    "squadra": {
        "pesi": {"SPY": 0.45, "EFA": 0.10, "GLD": 0.15, "IEF": 0.15, "DBMF": 0.15},
        "sempre": ("DBMF",),         # queste parti restano sempre investite
        "fissa": 0.25,               # quota delle altre parti che resta sempre investita
        "ridai": True, "tetto": 0.50,  # soldi liberi ai mercati che salgono, massimo 50% ciascuno
        "tetti": {"DBMF": 0.25},     # un solo gestore: mai piu' di un quarto dei soldi
        "btc": (0.085, 0.16), "eth": (0.040, 0.08),  # (rischio annuo portato, tetto)
        "interessi": True,           # i contanti fermi vanno in BIL
    },
    "mix_v4": {
        "pesi": {"SPY": 0.50, "EFA": 0.15, "GLD": 0.20, "IEF": 0.15},
        "sempre": (), "fissa": 0.50, "ridai": False, "tetto": 1.0,
        "btc": (0.0625, 0.15), "eth": (0.0, 0.0), "interessi": False,
    },
}
CONTI = ("squadra", "mix_v4", "azioni", "solo_btc", "tieni_btc")
FONDI = ("SPY", "EFA", "GLD", "IEF", "DBMF", "BIL")
CRIPTO = {"BTC": "XBTUSD", "ETH": "ETHUSD"}
MEDIE = (4, 6, 8, 10, 12)              # mesi, per i fondi
MEDIE_ETH = (1, 2, 3, 4, 6)            # mesi, per Ethereum
CANALI = (30, 60, 90, 150, 250, 360)   # giorni, per Bitcoin
SALE = 0.6                             # almeno 3 medie su 5 = "sta salendo"
SOGLIA = 0.03                          # differenze sotto i 3 punti: non si muove, risparmia commissioni
COSTI = {"BTC": 0.0085, "ETH": 0.0085, "BIL": 0.001}  # cripto: 0,80% Kraken Pro + 0,05% scarto
COSTO_FONDI = 0.002                    # 0,20% per ordine sugli altri fondi
TASSA_DIVIDENDI = 0.15                 # trattenuta USA
ALLARME = 0.25                         # -25% dal massimo: peggio di ogni prova, avvisa

CARTELLA = os.path.dirname(os.path.abspath(__file__))
F_STATO = os.path.join(CARTELLA, "bot5_stato.json")
F_OPERAZIONI = os.path.join(CARTELLA, "bot5_operazioni.csv")
F_GIORNI = os.path.join(CARTELLA, "bot5_giorni.csv")
F_STOP = os.path.join(CARTELLA, "STOP")


class NonOperare(Exception):
    """Qualcosa non torna: meglio non fare niente."""


# ================= SEGNALI (usano solo giorni e mesi gia' chiusi) =================
def vola(p, n, periodi):
    """Oscillazione annua degli ultimi n periodi."""
    if len(p) < n + 1:
        return None
    r = [p[i] / p[i - 1] - 1 for i in range(len(p) - n, len(p))]
    m = sum(r) / n
    return math.sqrt(sum((x - m) ** 2 for x in r) / (n - 1)) * math.sqrt(periodi)


def canale(p, n):
    """1 se il canale a n giorni sale. Entra sul massimo, esce sotto uno stop che puo' solo salire."""
    dentro, stop = False, 0.0
    for t in range(n - 1, len(p)):
        f = p[t - n + 1:t + 1]
        alto = max(f)
        meta = (alto + min(f)) / 2
        if dentro:
            if p[t] < stop:
                dentro = False
            else:
                stop = max(stop, meta)
        elif p[t] >= alto:
            dentro, stop = True, meta
    return 1 if dentro else 0


def tendenza(m, medie=MEDIE):
    """m = chiusure mensili. Quota di medie superate dal prezzo: 0 = scende, 1 = sale. None = storico corto."""
    if len(m) < max(medie):
        return None
    return sum(m[-1] > sum(m[-n:]) / n for n in medie) / len(medie)


def forza_btc(p):
    """Voti dei canali (0-1) diviso l'oscillazione: piu' e' agitato, meno se ne compra."""
    v = vola(p, 90, 365)
    if not v or len(p) <= max(CANALI):
        return 0.0
    return sum(canale(p, n) for n in CANALI) / len(CANALI) / v


def forza_eth(m):
    v, t = vola(m, 6, 12), tendenza(m, MEDIE_ETH)
    return t / v if v and t else 0.0


def obiettivi(cfg, tend, btc, eth):
    """Pesi voluti per tutto il conto. La somma non supera mai 1."""
    ok = {a: w for a, w in cfg["pesi"].items() if tend.get(a) is not None}
    tot = sum(ok.values())
    pesi = {}
    for a, w in ok.items():
        fissa = 1.0 if a in cfg["sempre"] else cfg["fissa"]
        pesi[a] = w / tot * (fissa + (1 - fissa) * tend[a])
    if cfg["ridai"]:
        liberi = 1 - sum(pesi.values())
        sale = {a: ok[a] * tend[a] for a in ok if tend[a] >= SALE}
        for a, x in sale.items():
            pesi[a] = max(pesi[a], min(cfg.get("tetti", {}).get(a, cfg["tetto"]), pesi[a] + liberi * x / sum(sale.values())))
    pesi = {a: w * (1 - btc - eth) for a, w in pesi.items()}
    if cfg["btc"][1]:
        pesi["BTC"] = btc
    if cfg["eth"][1]:
        pesi["ETH"] = eth
    if cfg["interessi"]:
        resto = 1 - sum(pesi.values())
        pesi["BIL"] = resto if resto > SOGLIA else 0.0
    return pesi


# ================= CONTI FINTI =================
def costo(a):
    return COSTI.get(a, COSTO_FONDI)


def valore(c, prezzi):
    return c["contanti"] + sum(q * sum(prezzi[a]) / 2 for a, q in c["pezzi"].items())


def peso(c, a, prezzi):
    if a not in c["pezzi"]:
        return 0.0
    return c["pezzi"][a] * sum(prezzi[a]) / 2 / valore(c, prezzi)


def ordine(c, a, dollari, prezzi):
    """dollari > 0 compra, < 0 vende. Mai piu' dei contanti, mai piu' dei pezzi posseduti."""
    compra, vendi = prezzi[a]
    if dollari > 0:
        spesa = min(dollari, c["contanti"])
        if spesa < 1:
            return None
        c["pezzi"][a] = c["pezzi"].get(a, 0.0) + spesa * (1 - costo(a)) / compra
        c["contanti"] -= spesa
        c["operazioni"] += 1
        c["costi"] += spesa * costo(a)
        return "COMPRA", spesa
    ho = c["pezzi"].get(a, 0.0)
    q = min(ho, -dollari / vendi)
    if q >= ho * (1 - 1e-9):
        q = ho
        c["pezzi"].pop(a, None)
    else:
        c["pezzi"][a] = ho - q
    lordo = q * vendi
    c["contanti"] += lordo * (1 - costo(a))
    c["operazioni"] += 1
    c["costi"] += lordo * costo(a)
    return "VENDE", lordo


def porta_a(c, pesi, prezzi, soglia):
    """Prima vende, poi compra. Restituisce la lista degli ordini fatti."""
    tot, fatti = valore(c, prezzi), []
    mossi = {}
    for a, w in pesi.items():
        d = w - peso(c, a, prezzi)
        if abs(d) > soglia or (w == 0 and a in c["pezzi"]):
            mossi[a] = d
    for a, d in sorted(mossi.items(), key=lambda x: x[1]):
        r = ordine(c, a, -float("inf") if pesi[a] == 0 and d < 0 else d * tot, prezzi)
        if r:
            fatti.append((a,) + r)
    return fatti


def stato_nuovo():
    return {"versione": 5, "inizio": None, "ultimo_giorno": None, "mese": None,
            "tendenze": {}, "forza_eth": 0.0, "eventi": {},
            "conti": {n: {"contanti": CAPITALE, "pezzi": {}, "operazioni": 0, "costi": 0.0, "massimo": CAPITALE}
                      for n in CONTI}}


# ================= DECISIONI DI UN GIORNO =================
def gestisci(c, cfg, s, f_btc, prezzi, nuovo_mese):
    """Fondi ed Ethereum una volta al mese; Bitcoin ogni giorno."""
    btc = min(cfg["btc"][1], cfg["btc"][0] * f_btc) if "BTC" in prezzi else 0.0
    eth = min(cfg["eth"][1], cfg["eth"][0] * s["forza_eth"]) if "ETH" in prezzi else 0.0
    pesi = {a: w for a, w in obiettivi(cfg, s["tendenze"], btc, eth).items() if a in prezzi}
    if nuovo_mese:
        return porta_a(c, pesi, prezzi, SOGLIA)
    if "BTC" not in prezzi:
        return []
    manca = btc - peso(c, "BTC", prezzi)
    if not (abs(manca) > SOGLIA or (btc == 0 and "BTC" in c["pezzi"])):
        return []
    liberi = c["contanti"] / valore(c, prezzi)
    if manca > liberi:
        riserva = peso(c, "BIL", prezzi)
        if liberi + riserva * 0.99 < manca:
            return porta_a(c, pesi, prezzi, SOGLIA)      # servono soldi dagli altri: riordina tutto
        return porta_a(c, {"BIL": max(0.0, riserva - (manca - liberi) * 1.01), "BTC": btc}, prezzi, 0.0)
    oggi = {"BTC": btc}
    if manca < 0 and cfg["interessi"] and "BIL" in prezzi and liberi - manca > SOGLIA:
        oggi["BIL"] = peso(c, "BIL", prezzi) + (liberi - manca) * 0.99   # il ricavato prende interessi
    return porta_a(c, oggi, prezzi, 0.0)


def decidi(s, mensili, btc_giorni, prezzi, mese):
    """Un giorno di lavoro per tutti i conti.
    mensili = {mercato: chiusure dei mesi finiti}; btc_giorni = chiusure fino a ieri; prezzi = {mercato: (compra, vendi)}."""
    fatte, k = [], s["conti"]
    nuovo_mese = s["mese"] != mese
    if nuovo_mese:
        s["tendenze"] = {}
        for a in FONDI:
            if a in prezzi and a != "BIL":
                sempre = any(a in cfg["sempre"] for cfg in STRATEGIE.values())
                s["tendenze"][a] = 1.0 if sempre and mensili.get(a) else tendenza(mensili.get(a, []))
        s["forza_eth"] = forza_eth(mensili.get("ETH", []))
        s["mese"] = mese
    f_btc = forza_btc(btc_giorni) if "BTC" in prezzi else 0.0
    for nome, cfg in STRATEGIE.items():
        fatte += [(nome,) + x for x in gestisci(k[nome], cfg, s, f_btc, prezzi, nuovo_mese)]
    if "SPY" in prezzi and not k["azioni"]["pezzi"]:
        fatte += [("azioni",) + x for x in porta_a(k["azioni"], {"SPY": 1.0}, prezzi, 0)]
    if "BTC" in prezzi and len(btc_giorni) > max(CANALI):
        fatte += [("solo_btc",) + x for x in porta_a(k["solo_btc"], {"BTC": min(1.0, 0.25 * f_btc)}, prezzi, 0.10)]
        if not k["tieni_btc"]["pezzi"]:
            fatte += [("tieni_btc",) + x for x in porta_a(k["tieni_btc"], {"BTC": 1.0}, prezzi, 0)]
    for c in k.values():
        c["massimo"] = max(c["massimo"], valore(c, prezzi))
    return fatte


# ================= DATI DAL VIVO =================
def scarica(*indirizzi):
    errore = None
    for tentativo in range(3):
        for url in indirizzi:
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (paper-bot 5)"})
                with urllib.request.urlopen(req, timeout=20) as r:
                    return json.load(r)
            except (urllib.error.URLError, OSError, ValueError) as e:
                if isinstance(getattr(e, "reason", None), ssl.SSLCertVerificationError):
                    raise NonOperare("certificati mancanti. Su Mac: Applicazioni > Python > doppio clic su "
                                     "'Install Certificates.command'")
                errore = e
        if tentativo < 2:
            time.sleep(4 * (tentativo + 1))
    raise NonOperare("internet o sito non raggiungibile (%s): %s" % (indirizzi[0].split("/")[2], errore))


def kraken(nome):
    r = scarica("https://api.kraken.com/0/public/" + nome)
    if r.get("error"):
        raise NonOperare("Kraken risponde: %s" % r["error"])
    return next(v for k, v in r["result"].items() if k != "last")


def leggi_cripto(a, oggi):
    """Chiusure giornaliere controllate e prezzo attuale, confrontato con Coinbase."""
    try:
        candele = [(datetime.fromtimestamp(int(k[0]), timezone.utc).date(), float(k[4]))
                   for k in kraken("OHLC?pair=%s&interval=1440" % CRIPTO[a])]
        t = kraken("Ticker?pair=" + CRIPTO[a])
        compra, vendi = float(t["a"][0]), float(t["b"][0])
        altro = float(scarica("https://api.coinbase.com/v2/prices/%s-USD/spot" % a)["data"]["amount"])
    except (KeyError, IndexError, TypeError, ValueError, StopIteration) as e:
        raise NonOperare("%s: risposta strana (%r)" % (a, e))
    candele = [x for x in candele if x[0] < oggi]
    if len(candele) < max(CANALI) + 30:
        raise NonOperare("%s: storico troppo corto (%d giorni)" % (a, len(candele)))
    for (d0, p0), (d1, p1) in zip(candele, candele[1:]):
        if (d1 - d0).days != 1:
            raise NonOperare("%s: mancano giorni tra %s e %s" % (a, d0, d1))
        if min(p0, p1) <= 0 or abs(p1 / p0 - 1) > 0.6:
            raise NonOperare("%s: prezzo assurdo il %s" % (a, d1))
    if candele[-1][0] != oggi - timedelta(days=1):
        raise NonOperare("%s: dati fermi al %s" % (a, candele[-1][0]))
    if not 0 < vendi <= compra or altro <= 0 or abs((compra + vendi) / 2 / altro - 1) > 0.02:
        raise NonOperare("%s: Kraken (%.0f) e Coinbase (%.0f) non concordano" % (a, compra, altro))
    return candele, (compra, vendi)


def yahoo(simbolo, intervallo, anni):
    """[(data, chiusura con dividendi)], prezzo attuale, eventi (dividendi e frazionamenti)."""
    adesso = int(time.time())
    q = "/v8/finance/chart/%s?period1=%d&period2=%d&interval=%s&events=div%%2Csplits" % (
        simbolo, adesso - int(anni * 365.25 * 86400), adesso, intervallo)
    try:
        r = scarica("https://query1.finance.yahoo.com" + q, "https://query2.finance.yahoo.com" + q)
        r = r["chart"]["result"][0]
        fuso = r["meta"].get("gmtoffset", 0)
        chi = (r["indicators"].get("adjclose") or [{"adjclose": r["indicators"]["quote"][0]["close"]}])[0]["adjclose"]
        # +12 ore: con l'ora legale la mezzanotte di New York puo' cadere nel giorno prima
        serie = [(datetime.fromtimestamp(t + fuso + 43200, timezone.utc).date(), float(x))
                 for t, x in zip(r["timestamp"], chi) if x]
        ev, eventi = r.get("events") or {}, []
        for d in (ev.get("dividends") or {}).values():
            eventi.append((int(d["date"]), "dividendo", float(d["amount"])))
        for d in (ev.get("splits") or {}).values():
            eventi.append((int(d["date"]), "frazionamento", float(d["numerator"]) / float(d["denominator"])))
        return serie, float(r["meta"]["regularMarketPrice"]), sorted(eventi)
    except (KeyError, IndexError, TypeError, ValueError, AttributeError) as e:
        raise NonOperare("Yahoo ha risposto in modo strano per %s (%r)" % (simbolo, e))


def mese_prima(oggi):
    d = oggi.replace(day=1) - timedelta(days=1)
    return d.year, d.month


def mesi_finiti(serie, oggi):
    fine = {}
    for d, x in serie:
        if (d.year, d.month) < (oggi.year, oggi.month):
            fine[(d.year, d.month)] = x
    k = sorted(fine)
    if any((b[0] - a[0]) * 12 + b[1] - a[1] != 1 for a, b in zip(k, k[1:])):
        raise NonOperare("mancano dei mesi nello storico")
    return k, [fine[x] for x in k]


def leggi_fondo(a, oggi):
    serie, adesso, eventi = yahoo(a, "1d", 2)
    if not serie or (oggi - serie[-1][0]).days > 6:
        raise NonOperare("%s: dati vecchi" % a)
    for (d0, p0), (d1, p1) in zip(serie, serie[1:]):
        if min(p0, p1) <= 0 or abs(p1 / p0 - 1) > 0.25 or (d1 - d0).days > 6:
            raise NonOperare("%s: dati strani intorno al %s" % (a, d1))
    if adesso <= 0 or abs(adesso / serie[-1][1] - 1) > 0.15:
        raise NonOperare("%s: prezzo attuale strano (%.2f)" % (a, adesso))
    k, chiusure = mesi_finiti(serie, oggi)
    if len(k) < max(MEDIE) or k[-1] != mese_prima(oggi):
        raise NonOperare("%s: manca l'ultimo mese" % a)
    return chiusure, (adesso, adesso), eventi


def leggi_mercato(oggi):
    """Tutto o niente: se un dato non e' buono, oggi non si opera."""
    prezzi, mensili, eventi = {}, {}, {}
    candele, prezzi["BTC"] = leggi_cripto("BTC", oggi)
    candele_eth, prezzi["ETH"] = leggi_cripto("ETH", oggi)
    mensili["ETH"] = mesi_finiti(candele_eth, oggi)[1]
    for a in FONDI:
        mensili[a], prezzi[a], eventi[a] = leggi_fondo(a, oggi)
        time.sleep(0.4)
    return [x[1] for x in candele], mensili, prezzi, eventi


def applica_eventi(s, eventi):
    """Accredita dividendi e corregge i pezzi dopo un frazionamento, una volta sola."""
    for a, lista in eventi.items():
        da = s["eventi"].get(a)
        for quando, tipo, x in lista:
            if da is None or quando <= da:
                continue
            for c in s["conti"].values():
                q = c["pezzi"].get(a, 0.0)
                if tipo == "dividendo":
                    c["contanti"] += q * x * (1 - TASSA_DIVIDENDI)
                elif q:
                    c["pezzi"][a] = q * x
        s["eventi"][a] = max([da or 0] + [e[0] for e in lista] + ([int(time.time())] if da is None else []))


# ================= MEMORIA =================
def carica():
    if not os.path.exists(F_STATO):
        return stato_nuovo()
    try:
        with open(F_STATO, encoding="utf-8") as f:
            s = json.load(f)
        if s["versione"] != 5 or set(s["conti"]) != set(CONTI):
            raise ValueError("formato sconosciuto")
        return s
    except (ValueError, KeyError, TypeError) as e:
        raise NonOperare("bot5_stato.json e' rovinato (%s). Non riparto da zero da solo: rinomina "
                         "bot5_stato.json.bak in bot5_stato.json" % e)


def salva(s):
    """Scrive su un file provvisorio e poi scambia: se il PC si spegne a meta', non si perde niente."""
    if os.path.exists(F_STATO):
        with open(F_STATO, "rb") as a, open(F_STATO + ".bak", "wb") as b:
            b.write(a.read())
    with open(F_STATO + ".tmp", "w", encoding="utf-8") as f:
        json.dump(s, f, indent=1)
        f.flush()
        os.fsync(f.fileno())
    os.replace(F_STATO + ".tmp", F_STATO)


def scrivi(file, testa, righe):
    nuovo = not os.path.exists(file)
    with open(file, "a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if nuovo:
            w.writerow(testa)
        w.writerows(righe)


# ================= COMANDI =================
def mostra(s, prezzi, oggi):
    print("\nGara iniziata il %s | tutti i soldi sono FINTI" % s["inizio"])
    print("%-10s %9s %8s %7s %8s  %s" % ("conto", "valore $", "totale", "ordini", "costi $", "dentro"))
    for n in CONTI:
        c = s["conti"][n]
        v = valore(c, prezzi)
        parti = sorted(((peso(c, a, prezzi), a) for a in c["pezzi"]), reverse=True)
        dentro = ", ".join("%s %.0f%%" % (a, w * 100) for w, a in parti)
        if c["contanti"] / v > 0.005:
            dentro += (", " if dentro else "") + "contanti %.0f%%" % (c["contanti"] / v * 100)
        print("%-10s %9.0f %+7.1f%% %7d %8.0f  %s" % (
            n, v, (v / CAPITALE - 1) * 100, c["operazioni"], c["costi"], dentro))
    for n in STRATEGIE:
        c = s["conti"][n]
        if valore(c, prezzi) < c["massimo"] * (1 - ALLARME):
            print("ALLARME: %s e' sceso piu' del %d%% dal massimo, peggio di ogni prova. Fermati e controlla."
                  % (n, ALLARME * 100))
    if s["inizio"]:
        g = (oggi - datetime.strptime(s["inizio"], "%Y-%m-%d").date()).days
        print("Giorni di prova: %d.%s" % (g, " Sotto i 365 il risultato e' quasi solo fortuna." if g < 365 else ""))


def giornata():
    if os.path.exists(F_STOP):
        print("In pausa: c'e' il file STOP.")
        return
    s = carica()
    ora = datetime.now(timezone.utc)
    oggi = ora.date()
    if s["ultimo_giorno"] == str(oggi):
        print("Oggi ho gia' controllato. Prossima volta domani (dopo le 01:00/02:00 ora svizzera).")
        return
    btc, mensili, prezzi, eventi = leggi_mercato(oggi)
    applica_eventi(s, eventi)
    fatte = decidi(s, mensili, btc, prezzi, "%d-%02d" % (oggi.year, oggi.month))
    s["inizio"] = s["inizio"] or str(oggi)
    s["ultimo_giorno"] = str(oggi)
    salva(s)
    if fatte:
        scrivi(F_OPERAZIONI, ["ora_utc", "conto", "cosa", "azione", "dollari", "prezzo"],
               [[ora.strftime("%Y-%m-%d %H:%M"), n, a, x, "%.2f" % d, "%.2f" % prezzi[a][0 if x == "COMPRA" else 1]]
                for n, a, x, d in fatte])
    scrivi(F_GIORNI, ["giorno"] + list(CONTI), [[str(oggi)] + ["%.2f" % valore(s["conti"][n], prezzi) for n in CONTI]])
    tend = dict(s["tendenze"])
    tend.pop("DBMF", None)
    tend["ETH"] = tendenza(mensili["ETH"], MEDIE_ETH)
    tend["BTC"] = sum(canale(btc, n) for n in CANALI) / len(CANALI)
    print("Tendenza (0% scende, 100% sale): " + ", ".join("%s %.0f%%" % (a, (t or 0) * 100) for a, t in tend.items()))
    for n, a, x, d in fatte:
        print("  %-9s %s %.0f $ di %s" % (n, x, d, a))
    if not fatte:
        print("  Nessuna operazione oggi.")
    mostra(s, prezzi, oggi)


# ================= PROVA SUL PASSATO =================
def simula(mensili, btc, dal):
    """mensili = {mercato: {(anno, mese): chiusura}}, btc = {data: (apertura, chiusura)}.
    Usa le stesse funzioni dell'uso dal vivo. I fondi cambiano prezzo solo a fine mese."""
    s, storia, giorno = stato_nuovo(), [], dal
    fine = max(btc)
    chiusure, prima, serie = [], sorted(btc), {}
    while prima and prima[0] < dal:
        chiusure.append(btc[prima.pop(0)][1])
    while giorno <= fine:
        m, finiti, prezzi = mese_prima(giorno), {}, {}
        if giorno.day == 1 or giorno == dal:
            serie = {a: [x for k, x in sorted(d.items()) if k <= m] for a, d in mensili.items()}
        for a, d in mensili.items():
            if m in d:
                finiti[a], prezzi[a] = serie[a], (d[m], d[m])
        if giorno in btc:
            prezzi["BTC"] = (btc[giorno][0],) * 2
        decidi(s, finiti, chiusure[-720:], prezzi, "%d-%02d" % (giorno.year, giorno.month))
        if giorno in btc:
            prezzi["BTC"] = (btc[giorno][1],) * 2
            chiusure.append(btc[giorno][1])
        storia.append((giorno, [valore(s["conti"][n], prezzi) for n in CONTI]))
        giorno += timedelta(days=1)
    return storia, s


def statistiche(v, giorni):
    alto, dd = v[0], 0.0
    for x in v:
        alto = max(alto, x)
        dd = min(dd, x / alto - 1)
    return v[-1] / v[0] - 1, (v[-1] / v[0]) ** (365.25 / giorni) - 1, dd


def rapporto(storia, inizi):
    for nome, da in inizi:
        h = [x for x in storia if x[0] >= da]
        print("\nDAL %s (%s)\n%-10s %10s %9s %9s" % (da, nome, "conto", "totale", "all'anno", "caduta"))
        for i, n in enumerate(CONTI):
            if n.endswith("btc") and da.year < 2018:
                continue
            v = [x[1][i] for x in h]
            a, b, c = statistiche(v, (h[-1][0] - h[0][0]).days)
            print("%-10s %+9.0f%% %+8.1f%% %8.0f%%" % (n, a * 100, b * 100, c * 100))


def unisci(vecchio, nuovo):
    """Allunga all'indietro 'nuovo' con i rendimenti di 'vecchio' (fondo simile, piu' anziano)."""
    primo = min(nuovo)
    if primo not in vecchio:
        return nuovo
    k = nuovo[primo] / vecchio[primo]
    lungo = {m: x * k for m, x in vecchio.items() if m < primo}
    lungo.update(nuovo)
    return lungo


def backtest():
    oggi = datetime.now(timezone.utc).date()
    print("Scarico lo storico, poi calcolo per circa un minuto...")

    def mesi(simbolo, anni):
        k, v = mesi_finiti(yahoo(simbolo, "1mo", anni)[0], oggi)
        return dict(zip(k, v))

    mensili = {a: mesi(a, 23) for a in FONDI}
    mensili["DBMF"] = unisci(mesi("AQMIX", 23), mensili["DBMF"])  # DBMF esiste dal 2019
    mensili["ETH"] = mesi("ETH-USD", 9.1)
    serie = [x for x in yahoo("BTC-USD", "1d", 9.4)[0] if x[0] < oggi]
    btc = {d: (serie[max(0, i - 1)][1], x) for i, (d, x) in enumerate(serie)}
    storia, _ = simula(mensili, btc, datetime(2008, 1, 1).date())
    rapporto(storia, [("crisi 2008 compresa", datetime(2008, 1, 1).date()), ("con cripto", datetime(2018, 9, 1).date()),
                      ("ultimi 2 anni", oggi - timedelta(days=730))])
    print("\nIl passato non garantisce il futuro.")


def main(a):
    try:
        if "--backtest" in a:
            backtest()
        elif "--stato" in a:
            oggi = datetime.now(timezone.utc).date()
            mostra(carica(), leggi_mercato(oggi)[2], oggi)
        elif "--loop" in a:
            print("Acceso (soldi finti). Per spegnere: Ctrl+C")
            while True:
                try:
                    giornata()
                except Exception as e:  # il ciclo non deve morire per un problema passeggero
                    print("Per ora non opero:", e)
                time.sleep(3600)
        else:
            giornata()
    except NonOperare as e:
        print("Non opero:", e)
        return 1
    except KeyboardInterrupt:
        print("\nSpento.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
