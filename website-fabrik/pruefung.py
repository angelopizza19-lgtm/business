"""Prüfbericht für fertige Websites. Liest nur die Ausgabe, nie die Kunden-Datei."""
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlparse

GOOGLE = ("google.com", "google.ch", "maps.app.goo.gl", "goo.gl", "g.page", "g.co", "share.google")
INSTAGRAM = ("instagram.com",)
FACEBOOK = ("facebook.com", "fb.com")
ERLAUBT = GOOGLE + INSTAGRAM + FACEBOOK + ("wa.me",)
BAND = "Entwurf von Baselbiet Digital"
MAX_CSS, MAX_BILD = 30 * 1024, 250 * 1024
BILDER = {".jpg", ".jpeg", ".png", ".webp", ".svg", ".gif"}
LADEN = {"img", "script", "source", "iframe", "video", "audio", "embed", "object", "track", "input"}
LEERE = {"img", "br", "meta", "link", "source", "input", "hr", "area", "base", "col", "embed", "track", "wbr"}


def host_erlaubt(host, liste):
    return any(host == h or host.endswith("." + h) for h in liste)


class Seite(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.links, self.laden, self.ids, self.jsonld, self.meta, self.fehler = [], [], set(), [], {}, []
        self.titel, self.lang, self.art, self.band, self.h1, self.markiert, self.eager = "", "", "", "", 0, 0, 0
        self.canonical, self._ziel, self._bandtiefe = "", None, 0
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = {k: v or "" for k, v in attrs}
        klassen = a.get("class", "").split()
        if self._bandtiefe and tag not in LEERE:
            self._bandtiefe += 1
        if "band" in klassen:
            self._bandtiefe = 1
        if "fehlt" in klassen:
            self.markiert += 1
        if "id" in a:
            if a["id"] in self.ids:
                self.fehler.append(f"id «{a['id']}» kommt doppelt vor")
            self.ids.add(a["id"])
        if tag == "html":
            self.lang, self.art = a.get("lang", ""), a.get("data-art", "")
        elif tag == "a":
            self.links.append(a.get("href", ""))
        elif tag == "h1":
            self.h1 += 1
        elif tag == "title":
            self._ziel = "titel"
        elif tag == "meta":
            self.meta[a.get("name") or a.get("property", "")] = a.get("content", "")
        elif tag == "link":
            if a.get("rel") == "canonical":
                self.canonical = a.get("href", "")
            else:
                self.laden.append(a.get("href", ""))
        elif tag in ("form", "iframe"):
            self.fehler.append(f"<{tag}> ist nicht erlaubt")
        elif tag == "script" and a.get("type") == "application/ld+json":
            self._ziel = "jsonld"
            self.jsonld.append("")
        if tag == "img":
            if not a.get("alt", "").strip():
                self.fehler.append(f"Bild ohne alt-Text: {a.get('src')}")
            self.eager += a.get("loading") != "lazy"
        if tag in LADEN:
            self.laden += [a[k] for k in ("src", "data", "poster") if a.get(k)]
            self.laden += [x.split()[0] for x in a.get("srcset", "").split(",") if x.strip()]
        if "style" in a:
            self.laden += css_adressen(a["style"])

    def handle_endtag(self, tag):
        self._ziel = None
        if self._bandtiefe and tag not in LEERE:
            self._bandtiefe -= 1

    def handle_data(self, text):
        if self._ziel == "titel":
            self.titel += text
        elif self._ziel == "jsonld":
            self.jsonld[-1] += text
        if self._bandtiefe:
            self.band += text


def css_adressen(text):
    return [x.strip("'\" ") for x in re.findall(r"url\(([^)]*)\)", text)] + re.findall(r"@import\s+['\"]([^'\"]+)", text)


def _kontrast(a, b):
    def hell(h):
        w = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        w = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in w]
        return .2126 * w[0] + .7152 * w[1] + .0722 * w[2]
    x, y = sorted((hell(a), hell(b)), reverse=True)
    return (x + .05) / (y + .05)


def website_pruefen(ordner):
    """Gibt (Fehlerliste, Art) einer einzelnen Website zurück."""
    fehler, seiten = [], {}
    for p in sorted(ordner.glob("*.html")):
        text = p.read_text("utf-8")
        s = seiten[p.name] = Seite(text)
        s.text = text
        if re.search(r"\$\{?[a-z_]+\}?|\{(ort|name)\}", text):
            fehler.append(f"{p.name}: Platzhalter aus der Vorlage wurde nicht ersetzt")
    for n in ("index.html", "leistungen.html", "ueber-uns.html", "kontakt.html", "impressum.html", "datenschutz.html"):
        if n not in seiten:
            fehler.append(f"Seite {n} fehlt")
    if "index.html" not in seiten:
        return fehler, "?"
    art = seiten["index.html"].art
    demo = art == "demo" or "demos" in ordner.resolve().parts
    domain = urlparse(seiten["index.html"].canonical).hostname

    def ziel_da(adresse, von):
        """None = in Ordnung, sonst Fehlertext"""
        u = urlparse(adresse)
        pfad = unquote(u.path)
        if pfad.startswith("/"):  # nur auf der 404-Seite
            pfad = pfad.removeprefix(f"/{ordner.resolve().name}/") if demo else pfad[1:]
        datei = (ordner / pfad) if pfad else ordner / von
        if not datei.resolve().is_relative_to(ordner.resolve()) or not datei.is_file():
            return f"{von}: Link ins Leere: {adresse}"
        if u.fragment and u.fragment != "zu" and datei.suffix == ".html" and u.fragment not in seiten[datei.name].ids:
            return f"{von}: Sprungziel fehlt: {adresse}"

    titel, beschreibungen = {}, {}
    for n, s in seiten.items():
        fehler += [f"{n}: {f}" for f in s.fehler]
        if s.lang != "de-CH":
            fehler.append(f'{n}: lang="de-CH" fehlt')
        if s.h1 != 1:
            fehler.append(f"{n}: {s.h1} Hauptüberschriften (h1) statt 1")
        if not s.titel.strip() or not s.meta.get("description"):
            fehler.append(f"{n}: Titel oder Beschreibung fehlt")
        for wert, liste in ((s.titel, titel), (s.meta.get("description"), beschreibungen)):
            if wert in liste:
                fehler.append(f"{n}: gleicher Titel/gleiche Beschreibung wie {liste[wert]}")
            liste[wert] = n
        if s.markiert:
            fehler.append(f"{n}: {s.markiert} gelb markierte Angabe(n) fehlen noch")
        if s.eager > 1:
            fehler.append(f'{n}: mehr als ein Bild ohne loading="lazy"')
        for link in s.links:
            u = urlparse(link)
            if u.scheme in ("tel", "mailto"):
                if not u.path:
                    fehler.append(f"{n}: leerer Link {link}")
            elif u.scheme or u.netloc:
                if u.scheme != "https" or not host_erlaubt(u.hostname or "", ERLAUBT):
                    fehler.append(f"{n}: Link zu fremder Adresse: {link}")
            elif not link:
                fehler.append(f"{n}: leerer Link")
            elif f := ziel_da(link, n):
                fehler.append(f)
        for quelle in s.laden:
            if urlparse(quelle).scheme or quelle.startswith("//"):
                fehler.append(f"{n}: lädt von fremdem Server: {quelle}")
            elif f := ziel_da(quelle, n):
                fehler.append(f)
        for recht in ("impressum.html", "datenschutz.html"):
            if not any(x.endswith(recht) for x in s.links):
                fehler.append(f"{n}: kein Link zu {recht}")
        noindex = "noindex" in s.meta.get("robots", "")
        if demo and (not noindex or "nofollow" not in s.meta.get("robots", "")):
            fehler.append(f"{n}: Demo ohne noindex,nofollow")
        if demo and BAND not in s.band:
            fehler.append(f"{n}: Demo ohne Entwurf-Band")
        if art == "kunde" and n != "404.html":
            if noindex:
                fehler.append(f"{n}: Kundenseite ist für Google gesperrt")
            if not s.canonical:
                fehler.append(f"{n}: canonical fehlt")
            if ".example" in s.text or "000 00 00" in s.text:
                fehler.append(f"{n}: enthält noch Beispiel-Angaben (.example oder 000 00 00)")
        for j in s.jsonld:
            try:
                daten = json.loads(j)
                if not daten.get("@type") or not daten.get("name"):
                    fehler.append(f"{n}: JSON-LD ohne @type oder name")
            except (json.JSONDecodeError, AttributeError) as e:
                fehler.append(f"{n}: JSON-LD ungültig: {e}")
    if not seiten["index.html"].jsonld:
        fehler.append("index.html: JSON-LD fehlt")
    for n in ("impressum.html", "datenschutz.html"):
        if n in seiten and "Vorlage – vor Go-live prüfen lassen" not in seiten[n].text:
            fehler.append(f"{n}: Kommentar «Vorlage – vor Go-live prüfen lassen» fehlt")

    robots = ordner / "robots.txt"
    robots = robots.read_text("utf-8") if robots.is_file() else ""
    if demo and "Disallow: /\n" not in robots:
        fehler.append("robots.txt sperrt die Demo nicht")
    if art == "kunde":
        if not (ordner / "sitemap.xml").is_file() or f"https://{domain}/" not in (ordner / "sitemap.xml").read_text("utf-8"):
            fehler.append("sitemap.xml fehlt oder hat die falsche Domain")
        if "Disallow: /\n" in robots or "Sitemap:" not in robots:
            fehler.append("robots.txt passt nicht zu einer Kundenseite")
    if art not in ("demo", "kunde", "vorschau", "beispiel"):
        fehler.append("Art der Website ist nicht erkennbar (data-art)")

    for p in sorted(x for x in ordner.rglob("*") if x.is_file()):
        rel, gross, endung = p.relative_to(ordner), p.stat().st_size, p.suffix.lower()
        if endung == ".css" and gross > MAX_CSS:
            fehler.append(f"{rel}: CSS zu gross ({gross // 1024} KB, erlaubt 30 KB)")
        if endung in BILDER and gross > MAX_BILD:
            fehler.append(f"{rel}: Bild zu gross ({gross // 1024} KB, erlaubt 250 KB)")
        if endung in (".css", ".svg", ".js"):
            text = p.read_text("utf-8")
            fremd = [x for x in css_adressen(text) if not x.startswith("#")]
            fremd += re.findall(r'(?:href|src)="(?!#)([^"]*)"', text) if endung == ".svg" else []
            fremd += re.findall(r"https?://[^\s'\"]+|fetch\(|XMLHttpRequest|document\.cookie|localStorage", text) if endung == ".js" else []
            fehler += [f"{rel}: lädt etwas nach: {x}" for x in fremd]
        if endung == ".css":
            v = dict(re.findall(r"--([a-z-]+):(#[0-9a-f]{6})", text))
            for vorne, hinten in (("haupt", "#ffffff"), ("haupt", v.get("ton")), ("haupt-tief", "#ffffff"), ("text", v.get("ton")),
                                  ("leise", "#ffffff"), ("leise", v.get("ton"))):
                if vorne not in v or not hinten or _kontrast(v[vorne], hinten) < 4.5:
                    fehler.append(f"{rel}: Kontrast von «{vorne}» auf {hinten} unter 4.5:1")
    return fehler, art


def pruefen(ordner):
    ordner = Path(ordner)
    websites = sorted(p.parent for p in ordner.rglob("impressum.html")) if ordner.is_dir() else []
    if not websites and ordner.is_dir() and (ordner / "index.html").is_file():
        websites = [ordner]
    if not websites:
        print(f"FIX: In «{ordner}» ist keine Website.")
        return False
    alles_gut = True
    for w in websites:
        fehler, art = website_pruefen(w)
        kb = sum(x.stat().st_size for x in w.rglob("*") if x.is_file()) // 1024
        print(f"Prüfbericht {w.name} ({art}, {len(list(w.glob('*.html')))} Seiten, {kb} KB)")
        for f in fehler:
            print(f"  FIX  {f}")
        print("  PASS" if not fehler else f"  => {len(fehler)} Punkt(e) zu beheben")
        alles_gut &= not fehler
    return alles_gut
