"""Tests ohne Netz: python3 -m unittest"""
import unittest

import wett_bot as w


def buch(up_ask, down_ask, menge=100, up_bid=0.40, down_bid=0.40):
    return {"up": {"asks": [(up_ask, menge)], "bids": [(up_bid, menge)]},
            "down": {"asks": [(down_ask, menge)], "bids": [(down_bid, menge)]}}


def trade(seite, richtung, preis, menge=50, zeit=10):
    return {"outcome": seite, "side": richtung, "price": preis, "size": menge, "timestamp": zeit}


class Rechnen(unittest.TestCase):
    def test_gebuehr(self):
        self.assertAlmostEqual(w.gebuehr(100, 0.5, 0.05), 1.25)

    def test_gebuehr_frisst_kleine_marge(self):
        # 49 + 49 Cent sieht nach 2 Cent Gewinn aus, kostet mit Gebühr aber mehr als 1 Dollar
        self.assertGreater(w.paar_kosten(0.49, 0.49, 0.05), 1)
        self.assertLess(w.paar_kosten(0.45, 0.50, 0.05), 1)

    def test_tiefe_ueber_mehrere_stufen(self):
        paare, gewinn, l_up, l_down = w.paar_tiefe([(0.45, 10), (0.47, 10), (0.60, 99)], [(0.50, 15), (0.52, 99)], 0)
        self.assertAlmostEqual(paare, 20)
        self.assertAlmostEqual(gewinn, 10 * 0.05 + 5 * 0.03 + 5 * 0.01)
        self.assertEqual((l_up, l_down), (0.47, 0.52))

    def test_leeres_buch(self):
        self.assertEqual(w.paar_tiefe([], [(0.5, 1)], 0)[0], 0)


class Sofortkauf(unittest.TestCase):
    def test_beide(self):
        e = w.sofortkauf(buch(0.45, 0.50), buch(0.45, 0.50), 0)
        self.assertEqual(e["art"], "beide")
        self.assertAlmostEqual(e["gewinn"], 20 * 0.05)

    def test_nur_eine_seite_macht_verlust(self):
        e = w.sofortkauf(buch(0.45, 0.50), buch(0.45, 0.60), 0)
        self.assertEqual(e["art"], "eine")
        self.assertAlmostEqual(e["gewinn"], 20 * (0.40 - 0.45))

    def test_keine_gelegenheit(self):
        self.assertIsNone(w.sofortkauf(buch(0.50, 0.51), buch(0.50, 0.51), 0.05))


class Limit(unittest.TestCase):
    def test_kauf_von_down_ist_verkauf_von_up(self):
        preis, kauft_up = w.up_preis(trade("Down", "BUY", 0.56))
        self.assertAlmostEqual(preis, 0.44)
        self.assertFalse(kauft_up)
        self.assertEqual(w.limitauftraege([trade("Down", "BUY", 0.56)], 0.45, 0.50, 0, 99), (20, 0))

    def test_streng_und_optimistisch(self):
        t = [trade("Up", "SELL", 0.45)]
        self.assertEqual(w.limitauftraege(t, 0.45, 0.50, 0, 99), (0, 0))
        self.assertEqual(w.limitauftraege(t, 0.45, 0.50, 0, 99, streng=False), (20, 0))

    def test_kauf_von_up_fuellt_unser_up_gebot_nicht(self):
        self.assertEqual(w.limitauftraege([trade("Up", "BUY", 0.44)], 0.45, 0.50, 0, 99), (0, 0))

    def test_zeitfenster(self):
        self.assertEqual(w.limitauftraege([trade("Up", "SELL", 0.30, zeit=100)], 0.45, 0.50, 0, 99), (0, 0))

    def test_abrechnung(self):
        self.assertAlmostEqual(w.abrechnen(20, 20, 0.45, 0.50, True), 1.0)
        self.assertAlmostEqual(w.abrechnen(20, 0, 0.45, 0.50, False), -9.0)
        self.assertAlmostEqual(w.abrechnen(20, 0, 0.45, 0.50, True), 11.0)
        self.assertEqual([w.einteilen(*x) for x in [(0, 0), (20, 0), (20, 20), (20, 5)]],
                         ["keine", "eine", "beide", "ungleich"])


if __name__ == "__main__":
    unittest.main()
