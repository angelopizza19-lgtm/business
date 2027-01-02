#!/usr/bin/env python3
"""Backtest "Up und Down zusammen unter $1 kaufen" auf 149 Tagen echter Orderbuecher.

DATEN  HuggingFace RabbitGo777/polymarket-updown-10s (keydata.shop, CC BY 4.0), 01.08.-27.12.2026,
       10-Sekunden-Bars: bestes Gebot/Angebot beider Seiten, Handelspreise, Ausgang, Binance, Chainlink.
AUFRUF python3 backtest.py laden   --daten ORDNER   (ca. 3.4 GB, dauert)
       python3 backtest.py bauen   --daten ORDNER   (Parquet -> kleine .npz)
       python3 backtest.py rechnen --daten ORDNER   (-> ergebnisse/*.csv, *.json)
BRAUCHT numpy pandas pyarrow numba requests   (der Bot selbst braucht nichts davon)

REGELN * Training 14.08.-15.11., Test 16.11.-27.12.2026. Parameter werden NUR im Training gewaehlt.
         (14.08. = Beginn der heutigen Abrechnung ueber den 60-Sekunden-Durchschnitt.)
       * Entscheidung am Ende von Bar k, Fuellung fruehestens in Bar k+1 -> kein Blick in die Zukunft.
       * Vorsichtiges Fuellmodell: eine wartende Order gilt nur als gefuellt, wenn der Preis DURCH das Limit
         handelt oder die Gegenseite das Limit erreicht. Optimistisch: blosse Beruehrung genuegt.
       * Es gelten ueberall die HEUTIGEN Gebuehren (BTC 5m/15m 0.05, uebrige 0.01), Maker 0, Rebate 0.
"""
import argparse, calendar, glob, json, os, time
import numpy as np
from numba import njit

REPO = "RabbitGo777/polymarket-updown-10s"
SERIEN = [("btc", 5), ("btc", 15), ("eth", 5), ("eth", 15), ("sol", 5), ("sol", 15), ("xrp", 5)]
VOR = 6                      # Bars vor der Eroeffnung im Gitter (Index 6 = erste 10 s des Marktes)
Q = 20                       # Anteile je Seite
tag = lambda s: calendar.timegm(tuple(map(int, s.split("-"))) + (0, 0, 0)) // 86400
TRAIN, TEST = (tag("2026-08-14"), tag("2026-11-15")), (tag("2026-11-16"), tag("2026-12-27"))


def gebuehr(p, rate):
    """Taker-Gebuehr je Anteil: rate * p * (1-p)."""
    return rate * p * (1 - p)


# ---------------------------------------------------------------- Strategien (Preise 0..1, UP-Buch)
@njit(cache=True)
def _ruhig(bid, ask, m, k, vmax):
    if vmax > 5: return True
    lo, hi = 9.0, -9.0
    for i in range(max(k - 5, 0), k + 1):
        if np.isfinite(bid[m, i]) and np.isfinite(ask[m, i]):
            z = (bid[m, i] + ask[m, i]) / 2; lo = min(lo, z); hi = max(hi, z)
    return hi - lo <= vmax


@njit(cache=True)
def statisch(bid, ask, lo, hi, o, k0, k1, rel, a, b, tc, warte, deckel, stop, rate, q, vmax, durch):
    """Je ein Gebot auf Up (a) und Down (b), dann warten. rel=True: a/b = Abstand zur Mitte.
    k0..k1: erster Bar, an dem beide Gebote unter dem Markt liegen. tc: Restorder nach tc Bars streichen.
    warte/deckel: fehlende Seite nach `warte` Bars als Taker dazukaufen, falls Gesamtkosten <= deckel.
    stop: fehlende Seite dazukaufen, sobald das Paar mindestens stop ueber $1 kostet (= Verlustbegrenzung).
    -> je Markt [pnl, up gefuellt, down gefuellt, eingesetzt, taker benutzt, aktiv, gefuellt vor Taker]"""
    N, B = bid.shape; R = np.zeros((N, 7)); eps = 0.0005 if durch else -0.0005
    for m in range(N):
        if not np.isfinite(o[m]): continue
        ks = -1
        for k in range(k0, min(k1, B - 1) + 1):
            x, y = bid[m, k], ask[m, k]
            if not (np.isfinite(x) and np.isfinite(y)) or x <= 0.02 or y >= 0.98: continue
            z = (x + y) / 2
            if rel: pa = np.floor((z - a) * 100 + 1e-6) / 100; pb = np.floor((1 - z - b) * 100 + 1e-6) / 100
            else: pa, pb = a, b
            if pa < 0.01 or pb < 0.01 or pa >= y - 1e-9 or pb >= 1 - x - 1e-9: continue   # Post-Only
            if not _ruhig(bid, ask, m, k, vmax): continue
            ks = k; break
        if ks < 0: continue
        R[m, 5] = 1; fu = -1; fd = -1; kost = 0.0; geb = 0.0
        for k in range(ks + 1, B):
            if k - ks <= tc:
                if fu < 0 and (lo[m, k] < pa - eps or ask[m, k] <= pa): fu = k; kost += pa
                if fd < 0 and (hi[m, k] > 1 - pb + eps or bid[m, k] >= 1 - pb): fd = k; kost += pb
            if R[m, 6] == 0 and (fu >= 0 or fd >= 0): R[m, 6] = 1
            if fu >= 0 and fd >= 0: break
            if (fu >= 0) != (fd >= 0) and np.isfinite(bid[m, k]) and np.isfinite(ask[m, k]):
                px = 1 - bid[m, k] if fu >= 0 else ask[m, k]; hab = pa if fu >= 0 else pb
                seit = k - max(fu, fd); c = hab + px + rate * px * (1 - px)
                if 0 < px < 0.9995 and ((seit >= warte and c <= deckel) or c - 1 >= stop):
                    kost += px; geb += rate * px * (1 - px); R[m, 4] = 1
                    if fu >= 0: fd = k
                    else: fu = k
                    break
        R[m, 0] = q * ((o[m] if fu >= 0 else 0.0) + ((1 - o[m]) if fd >= 0 else 0.0) - kost - geb)
        R[m, 1] = fu >= 0; R[m, 2] = fd >= 0; R[m, 3] = q * (kost + geb)
    return R


@njit(cache=True)
def dauer(bid, ask, lo, hi, o, k0, k1, h, imax, q, vmax, durch):
    """Dauernd beidseitig bieten: alle 10 s neue Gebote h unter dem fairen Preis, Schieflage hoechstens imax."""
    N, B = bid.shape; R = np.zeros((N, 7)); eps = 0.0005 if durch else -0.0005
    for m in range(N):
        if not np.isfinite(o[m]): continue
        U = D = kost = 0.0
        for k in range(k0, min(k1, B - 2) + 1):
            x, y = bid[m, k], ask[m, k]
            if not (np.isfinite(x) and np.isfinite(y)) or x <= 0.02 or y >= 0.98 or not _ruhig(bid, ask, m, k, vmax): continue
            z = (x + y) / 2; R[m, 5] = 1
            pa = min(np.floor((z - h) * 100 + 1e-6) / 100, y - 0.01); pb = min(np.floor((1 - z - h) * 100 + 1e-6) / 100, 1 - x - 0.01)
            j = k + 1; d0 = U - D
            if pa >= 0.01 and d0 + q <= imax and (lo[m, j] < pa - eps or ask[m, j] <= pa): U += q; kost += q * pa
            if pb >= 0.01 and -d0 + q <= imax and (hi[m, j] > 1 - pb + eps or bid[m, j] >= 1 - pb): D += q; kost += q * pb
        R[m, 0] = U * o[m] + D * (1 - o[m]) - kost; R[m, 1] = U > 0; R[m, 2] = D > 0; R[m, 3] = kost
    return R


def taker(x, k, waehle, rate, verz=0):
    """Kauft an Bar k die Seite, die `waehle` bestimmt (+1 Up, -1 Down, 0 nichts), zum Ask von Bar k+verz."""
    s = waehle(x, k); a, b = x.ask[:, k + verz], x.bid[:, k + verz]; px = np.where(s > 0, a, 1 - b)
    tiefe = np.where(s > 0, x.asz[:, k + verz], x.bsz[:, k + verz] / np.maximum(b, 1e-6) * (1 - b))   # USDC am Angebot
    ok = (s != 0) & np.isfinite(px) & (px > 0.005) & (px < 0.9995) & np.isfinite(x.o) & (tiefe >= Q * px)
    R = np.zeros((len(x.o), 7)); g = np.where(s > 0, x.o, 1 - x.o)
    R[ok, 0] = Q * (g - px - gebuehr(px, rate))[ok]; R[ok, 3] = (Q * px)[ok]; R[ok, 4] = 1; R[ok, 5] = 1
    return R


# ---------------------------------------------------------------- Daten
class Serie:
    def __init__(s, coin, iv, d):
        z = np.load(f"{d}/long_{coin}_{iv}.npz")
        for k in z.files: setattr(s, k, z[k] if k == "st" else z[k].astype(np.float64))
        s.coin, s.iv, s.tag, s.rate = coin, iv, s.st // 86400, (0.05 if coin == "btc" else 0.01)
        s.B = s.bid.shape[1]; s.mid = (s.bid + s.ask) / 2; s.name = f"{coin}-{iv}m"


def laden(d):
    import requests
    os.makedirs(d + "/roh", exist_ok=True); s = requests.Session(); s.headers["User-Agent"] = "paper-research/1.0"
    f = [x["rfilename"] for x in s.get(f"https://huggingface.co/api/datasets/{REPO}", timeout=60).json()["siblings"]]
    m = [f"polymarket.{c}.{i}m_" for c, i in SERIEN] + ["binance.btc_", "chainlink.btc_"]
    for x in [x for x in f if any("/" + y in x for y in m)]:
        p = f"{d}/roh/" + x.replace("/", "__")
        while not os.path.exists(p):
            r = s.get(f"https://huggingface.co/datasets/{REPO}/resolve/main/{x}", timeout=120)
            if r.status_code == 200:
                with open(p + ".part", "wb") as o: o.write(r.content)
                os.rename(p + ".part", p)
            else: time.sleep(float(r.headers.get("Retry-After") or 30))   # Drosselung respektieren
        time.sleep(0.5)


def bauen(d):
    import pandas as pd
    sek = lambda t: t.astype("datetime64[ns, UTC]").astype("int64") // 10**9
    for coin, iv in SERIEN:
        nb = iv * 6 + VOR; teile = []
        for f in sorted(glob.glob(f"{d}/roh/*__polymarket.{coin}.{iv}m_*.parquet")):
            t = pd.read_parquet(f, columns=["ts", "condition_id", "outcome", "market_start_ts", "winning_outcome", "bid_price", "ask_price", "bid_size", "ask_size", "low", "high"])
            t["st"] = sek(t.market_start_ts); t["b"] = (sek(t.ts) - t.st) // 10 + VOR; t = t[(t.b >= 0) & (t.b < nb)]
            u = t[t.outcome == "Up"].set_index(["condition_id", "b"]); w = t[t.outcome == "Down"].set_index(["condition_id", "b"])[["low", "high"]]
            u = u.join(w, rsuffix="_d", how="left"); u["lo"] = np.fmin(u.low, 1 - u.high_d); u["hi"] = np.fmax(u.high, 1 - u.low_d); teile.append(u.reset_index())
        t = pd.concat(teile).drop_duplicates(["condition_id", "b"]); mk = t.groupby("condition_id").agg(st=("st", "first"), o=("winning_outcome", "first")).sort_values("st")
        ix = t.condition_id.map({c: i for i, c in enumerate(mk.index)}).values; R = {}
        for k, c in dict(bid="bid_price", ask="ask_price", bsz="bid_size", asz="ask_size", lo="lo", hi="hi").items():
            a = np.full((len(mk), nb), np.nan, np.float32); a[ix, t.b.values] = t[c].astype(float).values; R[k] = a
        np.savez_compressed(f"{d}/long_{coin}_{iv}.npz", st=mk.st.values, o=mk.o.map({"Up": 1.0, "Down": 0.0}).values.astype(float), **R); print(coin, iv, len(mk))
    lies = lambda p, c: pd.concat([pd.read_parquet(f, columns=c) for f in sorted(glob.glob(f"{d}/roh/*__{p}_*.parquet"))])
    b = lies("binance.btc", ["ts", "instrument_class", "mid_close"]); b = b[b.instrument_class == "spot"].drop_duplicates("ts").set_index("ts").sort_index()
    j = b.join(lies("chainlink.btc", ["ts", "price", "twap_60s"]).drop_duplicates("ts").set_index("ts"))
    np.savez_compressed(f"{d}/long_cex_btc.npz", ts=sek(j.index.to_series()).values, mid=j.mid_close.values, cl=j.price.astype(float).values, tw=j.twap_60s.astype(float).values)


def fairer_wert(x, d):
    """P(Up) nach Brownscher Bewegung: Chainlink-Preis des VORIGEN Bars + Binance-Bewegung seither,
    Schwankung = letzte 10 Minuten Binance, Zielpreis = 60-s-Durchschnitt bei Eroeffnung."""
    from math import erf
    z = np.load(f"{d}/long_cex_btc.npz"); ts, bn, cl, tw = z["ts"], np.log(z["mid"]), z["cl"], z["tw"]
    r = np.diff(bn, prepend=bn[0]) ** 2; c = np.cumsum(r); F = np.full(x.bid.shape, np.nan); start = (x.st - ts[0]) // 10
    phi = np.vectorize(lambda v: 0.5 * (1 + erf(v / 2 ** 0.5)))
    for k in range(VOR, x.B - 7):                       # letzte 70 s auslassen (Durchschnitt laeuft schon)
        i = start + (k - VOR); ok = (i > 61) & (i < len(ts)); j = np.where(ok, i, 62)
        S = cl[j - 1] * np.exp(bn[j] - bn[j - 1]); K = tw[np.where(ok, start, 62) - 1]
        s2 = np.maximum((c[j] - c[j - 60]) / 600, 1e-12); rest = x.iv * 60 - (k - VOR + 1) * 10 - 40
        F[:, k] = np.where(ok, phi(np.nan_to_num(np.log(S / K) / np.sqrt(s2 * rest), nan=0.0)), np.nan); F[~np.isfinite(S / K), k] = np.nan
    return F


# ---------------------------------------------------------------- Auswertung
def kennzahlen(R, tage, B=2000, seed=1):
    """Mittel je aktivem Markt mit 95 %-Intervall (Bootstrap ueber ganze Tage), t-Wert, Drawdown, Pechstraehne."""
    akt = R[:, 5] > 0; p, t = R[akt, 0], tage[akt]
    if akt.sum() < 50: return None
    _, i = np.unique(t, return_inverse=True); s, n = np.bincount(i, p), np.bincount(i); rg = np.random.default_rng(seed)
    w = rg.integers(0, len(s), (B, len(s))); v = s[w].sum(1) / n[w].sum(1); lo, hi = np.percentile(v, [2.5, 97.5])
    u, d = R[akt, 1] > 0, R[akt, 2] > 0; ein = u != d; kum = np.cumsum(p); dd = (np.maximum.accumulate(np.r_[0, kum]) - np.r_[0, kum]).max()
    lauf = best = 0
    for g in p[p != 0]:
        lauf = lauf + 1 if g < 0 else 0; best = max(best, lauf)
    return dict(maerkte=int(akt.sum()), pnl=p.mean(), lo=lo, hi=hi, t=p.mean() / max(v.std(), 1e-9), einsatz=R[akt, 3].mean(), beide=(u & d).mean(), eine=ein.mean(), keine=(~u & ~d).mean(),
                pnl_eine=p[ein].mean() if ein.any() else 0.0, pnl_beide=p[u & d].mean() if (u & d).any() else 0.0, gewinnquote=(p > 0).mean(), je_tag=p.sum() / len(s), tage=len(s), tage_plus=(s > 0).mean(), drawdown=dd, pechstraehne=best)


def varianten(x, d):
    """Alle geprueften Varianten einer Serie: (Familie, Parameter, Funktion(durch) -> R)."""
    v = []; K0, n = VOR, x.iv * 6; E = x.B - 1; A = (x.bid, x.ask, x.lo, x.hi, x.o)
    def st(fam, **p):
        g = dict(k0=K0, k1=K0 + n // 2, rel=True, a=.025, b=.025, tc=999, warte=999, deckel=9., stop=9., vmax=9.); g.update(p)
        v.append((fam, p, lambda durch, g=g: statisch(*A, g["k0"], g["k1"], g["rel"], g["a"], g["b"], g["tc"], g["warte"], g["deckel"], g["stop"], x.rate, Q, g["vmax"], durch)))
    for a, b in ((.50, .45), (.45, .50), (.48, .48), (.49, .49), (.45, .45), (.40, .40)): st("fix", rel=False, a=a, b=b)
    regeln = [dict(), dict(tc=6), dict(warte=1), dict(warte=0, deckel=1.0), dict(stop=.06), dict(stop=.12)]
    for h in (.005, .015, .025, .045, .095):
        for k0 in (K0, K0 + n // 3):
            for r in regeln:
                for vm in (9., .08): st("statisch", k0=k0, k1=k0, a=h, b=h, vmax=vm, **r)
    for h in (.005, .01, .02, .04, .08):
        for im in (20, 60, 200):
            for vm in (9., .08):
                for ke in (E, K0 + n * 2 // 3): v.append(("dauer", dict(h=h, imax=im, vmax=vm, k1=ke), lambda durch, h=h, im=im, vm=vm, ke=ke: dauer(*A, K0, ke, h, im, Q, vm, durch)))
    def seite(lo, hi):          # Kauf der Seite, deren Ask im Bereich [lo, hi) liegt
        return lambda x, k: np.where((x.ask[:, k] >= lo) & (x.ask[:, k] < hi), 1, np.where((1 - x.bid[:, k] >= lo) & (1 - x.bid[:, k] < hi), -1, 0))
    gr = [.03, .10, .20, .30, .40, .50, .60, .70, .80, .90, .97]
    for f in (.2, .4, .6, .8, .9):
        for lo, hi in zip(gr[:-1], gr[1:]): v.append(("preisband", dict(zeit=f, von=lo, bis=hi), lambda durch, k=K0 + int(n * f) - 1, w=seite(lo, hi): taker(x, k, w, x.rate)))
    for s in (.03, .06, .12):
        for ri in (1, -1):
            for f in (.2, .5): v.append(("trend" if ri > 0 else "gegentrend", dict(sprung=s, zeit=f), lambda durch, k=K0 + int(n * f) - 1, s=s, ri=ri: taker(x, k, lambda x, k: ri * np.where(x.mid[:, k] - x.mid[:, k - 1] > s, 1, np.where(x.mid[:, k] - x.mid[:, k - 1] < -s, -1, 0)), x.rate)))
    if x.coin == "btc":
        F = fairer_wert(x, d); x.F = F
        for kante in (0., .02, .04, .08):
            for f in (.05, .2, .4, .6):
                for vz in (0, 1):
                    w = lambda x, k, e=kante: np.where(F[:, k] - x.ask[:, k] - gebuehr(x.ask[:, k], x.rate) > e, 1, np.where((1 - F[:, k]) - (1 - x.bid[:, k]) - gebuehr(x.bid[:, k], x.rate) > e, -1, 0))
                    v.append(("modell", dict(kante=kante, zeit=f, verzug_bars=vz), lambda durch, k=K0 + max(int(n * f) - 1, 0), w=w, vz=vz: taker(x, k, w, x.rate, vz)))
    return v


def rechnen(d, ziel):
    import pandas as pd
    os.makedirs(ziel, exist_ok=True); zeilen = []; behalten = {}
    for coin, iv in SERIEN:
        x = Serie(coin, iv, d); tr = (x.tag >= TRAIN[0]) & (x.tag <= TRAIN[1]); te = (x.tag >= TEST[0]) & (x.tag <= TEST[1]); vs = varianten(x, d)
        for fam, p, fn in vs:
            for durch in ((True, False) if fam in ("fix", "statisch", "dauer") else (True,)):
                R = fn(durch); a, b = kennzahlen(R[tr], x.tag[tr]), kennzahlen(R[te], x.tag[te])
                if not a or not b: continue
                zeilen.append(dict(serie=x.name, familie=fam, parameter=json.dumps(p), fuellmodell=("vorsichtig" if durch else "optimistisch") if fam in ("fix", "statisch", "dauer") else "taker",
                                   **{"train_" + k: w for k, w in a.items()}, **{"test_" + k: w for k, w in b.items()}))
                if durch: behalten[(x.name, fam, json.dumps(p))] = (R[te][:, 0], x.st[te], R[te][:, 5])
        print(x.name, len(vs), "Varianten", flush=True)
    t = pd.DataFrame(zeilen); t.round(4).to_csv(f"{ziel}/alle_varianten.csv", index=False)
    real = t[t.fuellmodell != "optimistisch"]; wahl = real.sort_values("train_t", ascending=False)
    je_fam = wahl.groupby("familie").head(1); je_fam.round(4).to_csv(f"{ziel}/beste_je_familie.csv", index=False)
    b = wahl.iloc[0]; top = wahl.head(20)
    z = dict(daten=REPO, training="2026-08-14..2026-11-15", test="2026-11-16..2026-12-27", anteile=Q, varianten_real=len(real), varianten_mit_optimistisch=len(t),
             train_positiv=int((real.train_pnl > 0).sum()), train_signifikant=int((real.train_lo > 0).sum()), test_positiv=int((real.test_pnl > 0).sum()), test_signifikant=int((real.test_lo > 0).sum()),
             train_und_test_signifikant=int(((real.train_lo > 0) & (real.test_lo > 0)).sum()), top20_train_im_test_positiv=int((top.test_pnl > 0).sum()),
             paar_strategien_test_positiv=int((real[real.familie.isin(["fix", "statisch", "dauer"])].test_pnl > 0).sum()), paar_strategien=int(real.familie.isin(["fix", "statisch", "dauer"]).sum()),
             beste={k: (float(w) if isinstance(w, (float, np.floating)) else int(w) if isinstance(w, np.integer) else w) for k, w in b.items()})
    json.dump(z, open(f"{ziel}/zusammenfassung.json", "w"), indent=1, ensure_ascii=False)
    kurve = {}
    for name, key in (("beste", (b.serie, b.familie, b.parameter)), ("45+50", ("btc-5m", "fix", json.dumps(dict(rel=False, a=.50, b=.45))))):
        p, st, akt = behalten[key]; g = pd.Series(p).groupby(st // 86400).sum(); kurve[name] = g
    k = pd.DataFrame(kurve).fillna(0); k.index = pd.to_datetime(k.index * 86400, unit="s").strftime("%Y-%m-%d"); k.round(3).to_csv(f"{ziel}/tageskurve_test.csv", index_label="tag")
    pd.set_option("display.width", 250, "display.max_columns", 40, "display.max_colwidth", 70); print(json.dumps(z, indent=1, ensure_ascii=False))
    print(je_fam[["serie", "familie", "parameter", "train_maerkte", "train_pnl", "train_lo", "train_hi", "test_maerkte", "test_pnl", "test_lo", "test_hi"]].round(3).to_string())


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("schritt", choices=["laden", "bauen", "rechnen"]); a.add_argument("--daten", required=True)
    a.add_argument("--ziel", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "ergebnisse")); g = a.parse_args()
    {"laden": lambda: laden(g.daten), "bauen": lambda: bauen(g.daten), "rechnen": lambda: rechnen(g.daten, g.ziel)}[g.schritt]()
