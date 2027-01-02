"""python3 -m unittest discover -s tests     (ohne Internet; Backtest-Tests nur, wenn numpy+numba da sind)"""
import os, sys, tempfile, time, unittest
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bot
try: import numpy as np, backtest as bt
except ImportError: bt = None


class Regeln(unittest.TestCase):
    def test_gebuehr(s):
        s.assertAlmostEqual(bot.gebuehr(.5, 100, .05), 1.25); s.assertAlmostEqual(bot.gebuehr(.5, 100, .01), .25)
        s.assertAlmostEqual(bot.gebuehr(.9, 20, .05), .09); s.assertAlmostEqual(bot.gebuehr(.3, 7, .05), bot.gebuehr(.7, 7, .05))
        s.assertEqual(bot.gebuehr(1.0, 100, .05), 0)

    def test_abrechnung(s):
        s.assertEqual(bot.auszahlung(20, 20, 1), 20); s.assertEqual(bot.auszahlung(20, 20, 0), 20)      # Paar zahlt immer $1
        s.assertEqual(bot.auszahlung(20, 0, 0), 0); s.assertEqual(bot.auszahlung(0, 20, 0), 20); s.assertEqual(bot.auszahlung(20, 0, .5), 10)

    def test_post_only(s):
        k = dict(art="fix", up=.50, down=.45)
        s.assertEqual(bot.gebote(k, .52, .53), (.50, .45)); s.assertIsNone(bot.gebote(k, .55, .56)); s.assertIsNone(bot.gebote(k, .49, .50))
        s.assertEqual(bot.gebote(dict(art="abstand", abstand=.095), .50, .51), (.41, .40))


class Fuellmodell(unittest.TestCase):
    def o(s, seite="U", p=.50, q=0.0): return bot.neue_order(seite, p, 1000.0, q)

    def test_erst_nach_verzoegerung(s):
        o = s.o(); s.assertEqual(bot.fuelle_mit_handel(o, 1000.1, .40, False, 99), 0); s.assertEqual(bot.fuelle_mit_buch(o, 1000.2, .39, .40), 0)
        s.assertEqual(bot.fuelle_mit_handel(o, 1001, .40, False, 99), 20)

    def test_schlange_wird_zuerst_bedient(s):
        o = s.o(q=100); s.assertEqual(bot.fuelle_mit_handel(o, 1002, .50, False, 90), 0); s.assertEqual(bot.fuelle_mit_handel(o, 1003, .50, False, 15), 5); s.assertEqual(o["rest"], 15)

    def test_durchhandel_und_richtung(s):
        o = s.o(q=1e6); s.assertEqual(bot.fuelle_mit_handel(o, 1002, .49, True, 50), 0)     # Taker KAUFT Up: trifft kein Up-Gebot
        s.assertEqual(bot.fuelle_mit_handel(o, 1002, .49, False, 8), 8)                     # nie mehr als wirklich gehandelt wurde
        d = s.o("D", .45); s.assertEqual(bot.fuelle_mit_handel(d, 1002, .54, True, 50), 0); s.assertEqual(bot.fuelle_mit_handel(d, 1002, .56, True, 50), 20)

    def test_nicht_nach_streichung(s):
        o = s.o(); o["bis"] = 1005; s.assertEqual(bot.fuelle_mit_handel(o, 1005, .10, False, 99), 0); s.assertEqual(bot.fuelle_mit_buch(o, 1006, .1, .2), 0)

    def test_buch(s):
        s.assertEqual(bot.fuelle_mit_buch(s.o(), 1002, .50, .51), 0); s.assertEqual(bot.fuelle_mit_buch(s.o(), 1002, .49, .50), 20)
        s.assertEqual(bot.fuelle_mit_buch(s.o("D", .45), 1002, .54, .55), 0); s.assertEqual(bot.fuelle_mit_buch(s.o("D", .45), 1002, .55, .56), 20)


class Ablauf(unittest.TestCase):
    """Ein ganzer Markt ohne Internet: Netzfunktionen werden durch feste Daten ersetzt."""
    def spiel(s, handel, wert):
        d = tempfile.mkdtemp(); b = bot.Bot(d); t0 = int(time.time()) - 100; slug = f"btc-updown-5m-{t0}"; alt = bot.handel_seit, bot.ausgang
        b.z["maerkte"][slug] = dict(slug=slug, cid="x", up="1", satz=.05, start=t0, ende=t0 + 300); jetzt = t0 + 20.0
        b.buch[slug] = dict(bid=.52, ask=.53, B={.52: 10, .50: 30.0}, A={.53: 10, .55: 5.0}, zeit=jetzt)
        try:
            b.entscheiden(jetzt); bot.handel_seit = lambda m, seit: [(jetzt + a, p, up, n, str(i)) for i, (a, p, up, n) in enumerate(handel)]; bot.ausgang = lambda x: wert
            b.fuellen(jetzt + 200, True); b.fuellen(jetzt + 201, True)                       # zweimal: Handel darf nicht doppelt zaehlen
            b.sichern(); b = bot.Bot(d); b.abrechnen(t0 + 400)                               # Neustart dazwischen
        finally: bot.handel_seit, bot.ausgang = alt
        return b.z["konten"]["45+50 BTC-5m"], d

    def test_beide_seiten(s):
        c, _ = s.spiel([(5, .48, False, 40), (9, .57, True, 40)], 0.0); s.assertAlmostEqual(c["geld"], 1001.0); s.assertEqual(c["beide"], 1)

    def test_nur_ein_bein_verliert(s):
        c, _ = s.spiel([(5, .48, False, 40)], 0.0); s.assertAlmostEqual(c["geld"], 990.0); s.assertEqual((c["eine"], c["minus"], c["tief"]), (1, 1, 10.0))

    def test_handel_kurz_vor_der_order_zaehlt_nicht(s):
        c, _ = s.spiel([(2, .48, False, 40)], 0.0); s.assertEqual(c["keine"], 1)             # Stempel +2 s = in Wahrheit schon vorher gehandelt

    def test_nichts_gefuellt(s):
        c, _ = s.spiel([(5, .51, False, 40)], 1.0); s.assertEqual((c["geld"], c["keine"]), (1000.0, 1))

    def test_notaus(s):
        d = tempfile.mkdtemp(); open(d + "/STOP", "w").close(); b = bot.Bot(d); b.lauf(1); s.assertTrue(os.path.exists(d + "/stand.json"))

    def test_kein_echtgeld_code(s):
        with open(bot.__file__, encoding="utf-8") as f: q = f.read().lower()
        for w in ("private_key", "privatekey", "eth_account", "web3", "/order\"", "post_order", "api_key"): s.assertNotIn(w, q)


@unittest.skipIf(bt is None, "numpy/numba fehlen")
class Backtest(unittest.TestCase):
    def markt(s, mitten, o):
        m = np.array([mitten]); return m - .005, m + .005, m - .005, m + .005, np.array([o])

    def lauf(s, mitten, o, durch=True, **k):
        g = dict(tc=999, warte=999, deckel=9., stop=9.); g.update(k)
        return bt.statisch(*s.markt(mitten, o), 0, 0, False, .50, .45, g["tc"], g["warte"], g["deckel"], g["stop"], .05, 20, 9., durch)[0]

    def test_gebuehr_wie_bot(s):
        for p in (.05, .37, .5, .93): s.assertAlmostEqual(bt.gebuehr(p, .05) * 100, bot.gebuehr(p, 100, .05), 4)

    def test_paar_gewinnt_5_cent(s):
        for o in (0., 1.): s.assertAlmostEqual(s.lauf([.525, .48, .58, .58], o)[0], 1.0)

    def test_ein_bein(s):
        s.assertAlmostEqual(s.lauf([.525, .48, .30, .10], 0.)[0], -10.0); s.assertAlmostEqual(s.lauf([.525, .48, .50, .50], 1.)[0], 10.0)

    def test_stop_zahlt_gebuehr(s):
        r = s.lauf([.525, .48, .30, .10], 0., stop=.06); px = 1 - .295; s.assertAlmostEqual(r[0], 20 * (1 - .50 - px - .05 * px * (1 - px)))

    def test_beruehrung_ist_optimistischer(s):
        w = [.525, .505, .54, .54]; s.assertEqual(s.lauf(w, 0., True)[1], 0); s.assertEqual(s.lauf(w, 0., False)[1], 1)

    def test_kein_blick_in_die_zukunft(s):
        """Zufallspfade: Aendert man alles NACH Bar k, darf sich an Entscheidung und Fuellungen bis k nichts aendern."""
        r = np.random.default_rng(0); m = np.clip(.52 + np.cumsum(r.normal(0, .02, (200, 36)), 1), .05, .95); o = r.integers(0, 2, 200).astype(float); k = 15
        kurz = lambda a: (a - .005, a + .005, a - .005, a + .005); n = m.copy(); n[:, k + 1:] = r.uniform(.05, .95, n[:, k + 1:].shape)
        f = lambda a: bt.statisch(*kurz(a[:, :k + 1]), o, 6, 6, True, .025, .025, 999, 999, 9., 9., .05, 20, .08, True); s.assertTrue(np.array_equal(f(m), f(n)))
        voll = lambda a: bt.statisch(*kurz(a), o, 6, 6, True, .025, .025, 999, 999, 9., 9., .05, 20, .08, True)
        s.assertTrue(np.array_equal(voll(m)[:, 5], voll(n)[:, 5]))                            # ob gehandelt wird, haengt nicht von der Zukunft ab
        s.assertFalse((bt.statisch(*kurz(m[:, :7]), o, 6, 6, True, .025, .025, 999, 999, 9., 9., .05, 20, 9., True)[:, 1:3]).any())   # im Entscheidungs-Bar selbst keine Fuellung

    def test_fairer_zufall_bringt_nichts(s):
        """Preis = faire Zufallsbewegung, Ausgang passend dazu -> Strategie muss im Mittel um 0 liegen (kein eingebauter Gewinn)."""
        r = np.random.default_rng(1); z = np.cumsum(r.normal(0, 1, (40000, 60)), 1); from_ = np.vectorize(__import__("math").erf); m = .5 * (1 + from_(z[:, :-1] / np.sqrt(60 - np.arange(1, 60)) / 2 ** .5))
        o = (z[:, -1] > 0).astype(float); R = bt.statisch(m - .005, m + .005, m - .005, m + .005, o, 0, 0, True, .025, .025, 999, 999, 9., 9., 0., 20, 9., True); s.assertLess(R[:, 0].mean(), .05); s.assertGreater(R[:, 0].mean(), -1.5)


if __name__ == "__main__": unittest.main()
