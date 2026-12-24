"""python3 -m unittest discover -s tests   (braucht ffmpeg, kein Netz)"""
import contextlib, io, json, subprocess, sys, tempfile, unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import yt_upload as y

JETZT = datetime(2026, 12, 23, 15, 35, tzinfo=timezone.utc)   # Mittwoch 16:35 Schweiz


def ff(out, bild="testsrc2=s=1080x1920:r=30", ton="sine=frequency=330", d=5, extra=()):
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"{bild}:d={d}"]
    if ton:
        cmd += ["-f", "lavfi", "-i", ton, "-c:a", "aac"]
    subprocess.run(cmd + ["-t", str(d), "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
                          *extra, str(out)], check=True)
    return out


class Zeit(unittest.TestCase):
    def test_winter_sommer(self):
        for s, soll in {
            "morgen 17:00": "2026-12-24T16:00:00Z", "heute 21 Uhr": "2026-12-23T20:00:00Z",
            "heute um 21:00": "2026-12-23T20:00:00Z",
            "freitag 17:00": "2026-12-25T16:00:00Z", "mittwoch 16:00": "2026-12-30T15:00:00Z",
            "24.12. 17:00": "2026-12-24T16:00:00Z", "3.1. 21:00": "2027-01-03T20:00:00Z",
            "24.12.2026, 17.30": "2026-12-24T16:30:00Z", "2027-07-01 17:00": "2027-07-01T15:00:00Z",
            "2026-12-24T16:00:00Z": "2026-12-24T16:00:00Z", "2026-12-24T17:00+01:00": "2026-12-24T16:00:00Z",
        }.items():
            self.assertEqual(y.utc(y.parse_zeit(s, JETZT)), soll, s)

    def test_heute_nach_mitternacht_schweiz(self):
        # 23:30 UTC ist in der Schweiz schon der naechste Tag
        j = datetime(2026, 12, 23, 23, 30, tzinfo=timezone.utc)
        self.assertEqual(y.utc(y.parse_zeit("heute 17:00", j)), "2026-12-24T16:00:00Z")

    def test_ungueltig(self):
        for s in ("17:00", "irgendwann", "31.2. 17:00", "morgen 25:00", "28.03.2027 02:30", "31.10.2027 02:30", ""):
            with self.assertRaises(y.Eingabe, msg=s):
                y.parse_zeit(s, JETZT)

    def test_termin_regeln(self):
        z = lambda s: y.pruefe_zeit(y.parse_zeit(s, JETZT), JETZT, [])
        self.assertIn("vorbei", z("heute 12:00")[0])
        self.assertIn("nötig sind 30", z("heute 17:00")[0])
        self.assertEqual(z("heute 21:00"), [])
        self.assertTrue(z("24.12.2028 17:00"))


class Belegt(unittest.TestCase):
    def lade(self, d):
        with tempfile.TemporaryDirectory() as t:
            p = Path(t, "b.json"); p.write_text(json.dumps(d)); return y.lade_belegt([p])

    def test_vidiq_formate(self):
        posts = self.lade({"destinations": [
            {"title": "A", "status": "scheduled", "scheduledFor": "2026-12-23T20:00:00Z"},
            {"title": "B", "status": "cancelled", "scheduledFor": "2026-12-24T16:00:00Z"}]})
        self.assertEqual([t for t, _ in posts], ["A"])
        vids = self.lade({"videos": [
            {"title": "S", "privacyStatus": "private", "scheduledPublishAt": "2026-12-24T16:00:00Z", "publishedAt": "2026-12-20T10:00:00Z"},
            {"title": "P", "privacyStatus": "private", "scheduledPublishAt": None, "publishedAt": "2026-12-24T20:00:00Z"}]})
        self.assertEqual([y.utc(z) if z else None for _, z in vids], ["2026-12-24T16:00:00Z", None])
        self.assertEqual([y.utc(t) for t in y.freie_slots(JETZT, posts + vids, 3)],
                         ["2026-12-24T20:00:00Z", "2026-12-25T16:00:00Z", "2026-12-25T20:00:00Z"])

    def test_falsche_datei(self):
        with self.assertRaises(y.Eingabe):
            self.lade({"error": "x"})

    def test_termin_bei_youtube(self):
        """So antwortet vidIQ wirklich, wenn YouTube das Video schon hat (24.12.2026)."""
        post = {"status": "completed", "text": "FICTION. In this town, ...", "scheduledFor": None,
                "completedAt": "2026-12-24T11:48:41Z", "platformPostId": "abc"}
        with self.assertRaisesRegex(y.Eingabe, "unbekannt"):        # allein: nie als frei melden
            self.lade({"destinations": [post]})
        with self.assertRaisesRegex(y.Eingabe, "gerade hochgeladen"):
            self.lade({"destinations": [{**post, "status": "inProgress"}]})
        with tempfile.TemporaryDirectory() as t:                    # mit Videoliste: Termin von YouTube gilt
            a, b = Path(t, "a.json"), Path(t, "b.json")
            a.write_text(json.dumps({"destinations": [post]}))
            b.write_text(json.dumps({"videos": [{"videoId": "abc", "title": "V", "privacyStatus": "private",
                                                 "scheduledPublishAt": "2026-12-24T16:00:00Z"}]}))
            for reihe in ([a, b], [b, a]):
                self.assertEqual([(n, y.utc(z)) for n, z in y.lade_belegt(reihe)], [("V", "2026-12-24T16:00:00Z")])


class Texte(unittest.TestCase):
    def test_fehler(self):
        p = lambda t, d="ok", g=(), b=(): y.pruefe_texte(t, d, list(g), list(b))[0]
        self.assertEqual(p("Every Snowman Comes ALIVE ☃️"), [])
        self.assertTrue(p("")); self.assertTrue(p("x" * 101)); self.assertTrue(p("a <b>"))
        self.assertTrue(p("ok", "")); self.assertTrue(p("ok", "ä" * 2501)); self.assertTrue(p("ok", "TODO"))
        self.assertTrue(p("ok", g=["x" * 60] * 9)); self.assertTrue(p("ok", g=["a"] * 31))
        self.assertTrue(p("i got LOCKED, inside!", b=[("I Got Locked Inside 🍪", None)]))


class Video(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.td = tempfile.TemporaryDirectory(); cls.d = Path(cls.td.name)
        cls.gut = ff(cls.d / "gut.mp4", extra=("-movflags", "+faststart"))

    @classmethod
    def tearDownClass(cls):
        cls.td.cleanup()

    def f(self, p, lang=False):
        return " / ".join(y.pruefe_video(p, lang)[0])

    def test_gut(self):
        self.assertEqual(self.f(self.gut), "")

    def test_schlecht(self):
        d = self.d
        self.assertIn("nicht gefunden", self.f(d / "x.mp4"))
        self.assertIn("keine Tonspur", self.f(ff(d / "s.mp4", ton=None)))
        self.assertIn("stumm", self.f(ff(d / "a.mp4", ton="anullsrc")))
        self.assertIn("schwarz", self.f(ff(d / "b.mp4", bild="color=black:s=1080x1920:r=30")))
        quer = ff(d / "q.mp4", bild="testsrc2=s=640x360:r=30")
        self.assertIn("Querformat", self.f(quer)); self.assertEqual(self.f(quer, True), "")
        lang = ff(d / "l.mp4", bild="testsrc2=s=108x192:r=5", d=190)
        self.assertIn("zu lang", self.f(lang)); self.assertEqual(self.f(lang, True), "")
        self.assertIn("Nur 1", self.f(ff(d / "k.mp4", d=1)))

    def test_abgebrochen(self):
        roh = self.gut.read_bytes()
        halb = self.d / "halb.mp4"; halb.write_bytes(roh[:len(roh) // 2])
        self.assertIn("beschädigt", self.f(halb))
        muell = self.d / "m.mp4"; muell.write_bytes(b"kein video")
        self.assertIn("beschädigt", self.f(muell))

    def test_ablauf(self):
        (self.d / "t.txt").write_text("FICTION. A short story.", encoding="utf-8")
        (self.d / "b.json").write_text('{"videos": []}')
        base = ["check", "--video", str(self.gut), "--titel", "In This Town ☃️", "--text", str(self.d / "t.txt"),
                "--out", str(self.d / "o"), "--belegt", str(self.d / "b.json"), "--zeit"]
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            self.assertEqual(y.main(base + ["heute 12:00"], JETZT), 1)
            self.assertFalse((self.d / "o/plan.json").exists())
            self.assertEqual(y.main(base + ["quatsch"], JETZT), 2)
            self.assertEqual(y.main(base + ["morgen 17:00"], JETZT), 0, buf.getvalue())
        plan = json.loads((self.d / "o/plan.json").read_text(encoding="utf-8"))
        self.assertEqual(plan["ziel"]["publishAt"], "2026-12-24T16:00:00Z")
        self.assertEqual(plan["upload"]["localFile"]["sizeBytes"], self.gut.stat().st_size)
        self.assertTrue((self.d / "o/first_frame.png").exists())


if __name__ == "__main__":
    unittest.main()
