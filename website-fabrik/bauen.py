#!/usr/bin/env python3
"""Website-Fabrik von Baselbiet Digital.

  python3 website-fabrik/bauen.py demo --name "Salon Rosa" --ort Pratteln --branche coiffeur
  python3 website-fabrik/bauen.py kunde <slug>
  python3 website-fabrik/bauen.py pruefen <ordner>
  python3 website-fabrik/bauen.py alle
"""
import argparse
import colorsys
import json
import re
import shutil
import sys
import tomllib
import unicodedata
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import quote, quote_plus, urlparse

import illustrationen
import pruefung
from symbole import icon, icon_fuer, STERN

try:
    from PIL import Image, ImageDraw, ImageFont, ImageOps
except ImportError:
    Image = None

HIER = Path(__file__).resolve().parent
AUSGABE = HIER / "ausgabe"
DEMOS = AUSGABE / "demos"
FERTIG = AUSGABE / "kunden"
VORSCHAU = AUSGABE / "vorschau"
KUNDEN = HIER / "kunden"
DEMO_LISTE = HIER / "demos.json"
DEMO_ADRESSE = "https://bd-demos.pages.dev"  # anpassen, falls Cloudflare einen anderen Namen vergibt

TAGE = ["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"]
TAGE_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
BILD_ENDUNGEN = {".jpg", ".jpeg", ".png", ".webp"}
MAX_BILD = 240_000
PLZ = {
    "aesch": "4147", "allschwil": "4123", "arlesheim": "4144", "augst": "4302", "basel": "4051", "binningen": "4102",
    "birsfelden": "4127", "bottmingen": "4103", "bubendorf": "4416", "ettingen": "4107", "frenkendorf": "4402",
    "füllinsdorf": "4414", "gelterkinden": "4460", "itingen": "4452", "laufen": "4242", "lausen": "4415",
    "liestal": "4410", "münchenstein": "4142", "muttenz": "4132", "oberwil": "4104", "pratteln": "4133",
    "reinach": "4153", "riehen": "4125", "sissach": "4450", "therwil": "4106", "waldenburg": "4437",
}
BEKANNT = {
    "beispiel", "branche", "firmenname", "inhaber", "uid", "seit_jahr", "domain_wunsch", "telefon", "whatsapp", "email",
    "ueber_uns", "google_link", "instagram", "facebook", "titel", "untertitel", "adresse", "geo", "farben",
    "oeffnungszeiten", "leistungen", "bewertungen", "fotos",
}


class Fehler(Exception):
    """Fehler mit einer Meldung, die Angelo direkt versteht."""


# ------------------------------------------------------------ kleine Helfer

def slug_aus(text):
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss"), ("&", " und ")):
        text = text.lower().replace(a, b)
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def tel_international(nummer):
    """'061 821 00 00' -> '+41618210000', None wenn ungültig"""
    z = re.sub(r"\(0\)|[^\d+]", "", nummer)
    if z.startswith("00"):
        z = "+" + z[2:]
    elif z.startswith("0"):
        z = "+41" + z[1:]
    if not re.fullmatch(r"\+\d{9,15}", z) or (z.startswith("+41") and len(z) != 12):
        return None
    return z


def preis_text(e):
    p = e["preis"]
    if isinstance(p, str):
        return p
    zahl = (f"{int(p):,}.–" if p == int(p) else f"{p:,.2f}").replace(",", "’")
    return ("ab " if e.get("ab") else "") + "CHF " + zahl


def kontrast(a, b):
    def hell(h):
        w = [x / 255 for x in illustrationen.rgb(h)]
        w = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in w]
        return .2126 * w[0] + .7152 * w[1] + .0722 * w[2]
    x, y = sorted((hell(a), hell(b)), reverse=True)
    return (x + .05) / (y + .05)


def farbwelt(farbe):
    """Macht eine Farbe so dunkel, dass sie auf Weiss und auf dem Hintergrundton gut lesbar ist."""
    ton = illustrationen.mix(farbe, "#f7f6f4", .93)
    h, l, s = colorsys.rgb_to_hls(*[x / 255 for x in illustrationen.rgb(farbe)])
    while kontrast(farbe, ton) < 5:
        l -= .01
        farbe = "#" + "".join(f"{round(max(0, x) * 255):02x}" for x in colorsys.hls_to_rgb(h, max(l, 0), s))
    return farbe, illustrationen.mix(farbe, "#000000", .28), ton


def zeiten_lesen(text, tag):
    """'08:30-12:00, 13:30-18:30' -> [('08:30','12:00'), ...]; 'geschlossen' -> []"""
    if text.strip().lower() == "geschlossen":
        return []
    spannen = []
    for teil in text.split(","):
        m = re.fullmatch(r"\s*(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})\s*", teil)
        if not m or int(m[1]) > 23 or int(m[3]) > 24 or int(m[2]) > 59 or int(m[4]) > 59:
            raise Fehler(f'Öffnungszeiten {tag}: «{text}» verstehe ich nicht. Richtig: "08:30-12:00, 13:30-18:30" oder "geschlossen".')
        von, bis = f"{int(m[1]):02d}:{m[2]}", f"{int(m[3]):02d}:{m[4]}"
        if von >= bis:
            raise Fehler(f"Öffnungszeiten {tag}: {von} ist nicht vor {bis}.")
        spannen.append((von, bis))
    return spannen


def farbe_pruefen(f):
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", f):
        raise Fehler(f"Farbe «{f}» ist ungültig. Richtig ist zum Beispiel \"#1f4b73\".")
    return f.lower()


def netz_link(wert, basis, erlaubt, feld):
    """Name oder Link -> geprüfter https-Link"""
    wert = wert.strip()
    if not wert:
        return ""
    if not re.match(r"https?://", wert):
        if basis is None or "/" in wert:
            raise Fehler(f"{feld}: Bitte den ganzen Link mit https:// eintragen.")
        return basis + quote(wert.lstrip("@"))
    if not pruefung.host_erlaubt(urlparse(wert).hostname or "", erlaubt):
        raise Fehler(f"{feld}: «{wert}» führt nicht zu {' / '.join(erlaubt)}.")
    return wert.replace("http://", "https://", 1)


# ------------------------------------------------------------ Kunden-Datei

def kunde_lesen(slug):
    pfad = KUNDEN / slug / "kunde.toml"
    if not re.fullmatch(r"[a-z0-9-]+", slug) or not pfad.is_file():
        da = ", ".join(sorted(p.parent.name for p in KUNDEN.glob("*/kunde.toml"))) or "keine"
        raise Fehler(f"Kunde «{slug}» nicht gefunden (erwartet: kunden/{slug}/kunde.toml). Vorhanden: {da}")
    try:
        return tomllib.loads(pfad.read_text("utf-8-sig"))
    except tomllib.TOMLDecodeError as e:
        raise Fehler(f"Schreibfehler in {pfad.relative_to(HIER)}: {e}\n  Meist fehlt ein Anführungszeichen oder ein Komma.")


def normalisieren(roh, art):
    """Rohdaten -> einheitliche Daten. Fehlende Pflichtangaben landen in d['fehlt']."""
    d, fehlt, hinweise = {"art": art}, [], []

    for k in sorted(set(roh) - BEKANNT):
        hinweise.append(f"Unbekanntes Feld «{k}» wird ignoriert (Tippfehler?)")

    def text(quelle, feld, bezeichnung, pflicht=True):
        w = str(quelle.get(feld, "") or "").strip()
        if not w and pflicht:
            fehlt.append(bezeichnung)
        return w

    d["branche"] = str(roh.get("branche", "")).strip().lower()
    vorhanden = sorted(p.stem for p in (HIER / "branchen").glob("*.toml"))
    if d["branche"] not in vorhanden:
        raise Fehler(f"Branche «{d['branche']}» gibt es nicht. Möglich: {', '.join(vorhanden)}")
    b = d["b"] = tomllib.loads((HIER / "branchen" / f"{d['branche']}.toml").read_text("utf-8"))

    d["name"] = text(roh, "firmenname", "Firmenname")
    d["inhaber"] = text(roh, "inhaber", "Inhaber (Vor- und Nachname, für das Impressum)")
    adr = roh.get("adresse", {})
    if not isinstance(adr, dict):
        raise Fehler("adresse: Bitte als Abschnitt [adresse] mit strasse, plz und ort schreiben (siehe Beispiel).")
    d["strasse"] = text(adr, "strasse", "Strasse und Nummer")
    d["plz"] = text(adr, "plz", "PLZ", art != "demo")
    d["ort"] = text(adr, "ort", "Ort")
    d["email"] = text(roh, "email", "E-Mail")
    if d["email"] and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", d["email"]):
        raise Fehler(f"E-Mail «{d['email']}» ist ungültig.")
    d["telefon"] = text(roh, "telefon", "Telefon")
    d["whatsapp"] = text(roh, "whatsapp", "WhatsApp", False)
    for feld in ("telefon", "whatsapp"):
        d[feld + "_int"] = tel_international(d[feld]) if d[feld] else ""
        if d[feld + "_int"] is None:
            raise Fehler(f"{feld}: «{d[feld]}» ist keine gültige Nummer. Richtig: \"061 821 00 00\".")
    d["uid"] = text(roh, "uid", "", False)
    if d["uid"] and not re.fullmatch(r"CHE-\d{3}\.\d{3}\.\d{3}( MWST)?", d["uid"]):
        raise Fehler(f"UID «{d['uid']}» ist ungültig. Richtig: \"CHE-123.456.789\" (oder mit \" MWST\").")
    d["ueber_uns"] = text(roh, "ueber_uns", "Über uns (2 bis 3 Sätze)")
    d["seit"] = text(roh, "seit_jahr", "", False)
    d["domain"] = re.sub(r"^https?://|/.*$", "", text(roh, "domain_wunsch", "Domain (z. B. salon-rosa.ch)", art != "demo").lower())
    if d["domain"] and not re.fullmatch(r"([a-z0-9-]+\.)+[a-z]{2,}", d["domain"]):
        raise Fehler(f"Domain «{d['domain']}» ist ungültig. Richtig: \"salon-rosa.ch\" (Umlaute als xn--…).")
    d["google"] = netz_link(text(roh, "google_link", "", False), None, pruefung.GOOGLE, "google_link")
    d["instagram"] = netz_link(text(roh, "instagram", "", False), "https://www.instagram.com/", pruefung.INSTAGRAM, "instagram")
    d["facebook"] = netz_link(text(roh, "facebook", "", False), "https://www.facebook.com/", pruefung.FACEBOOK, "facebook")

    ort = d["ort"] or "Ihrer Region"
    fuell = lambda t: t.replace("{ort}", ort).replace("{name}", d["name"])
    d["titel"] = text(roh, "titel", "", False) or fuell(b["titel"])
    d["untertitel"] = text(roh, "untertitel", "", False) or fuell(b["untertitel"])

    d["zeiten"], offen = {}, []
    for tag in TAGE:
        w = str(roh.get("oeffnungszeiten", {}).get(tag, "")).strip()
        if not w:
            offen.append(tag.capitalize())
        d["zeiten"][tag] = zeiten_lesen(w, tag.capitalize()) if w else None
    if offen:
        fehlt.append("Öffnungszeiten " + ("(alle Tage)" if len(offen) == 7 else ", ".join(offen)))

    d["leistungen"] = []
    for g in roh.get("leistungen", []):
        eintraege = []
        for e in g.get("eintraege", []):
            if not e.get("name"):
                raise Fehler(f"Leistungen «{g.get('gruppe', '')}»: Ein Eintrag hat keinen Namen.")
            if e.get("preis", "") == "":
                fehlt.append(f"Preis für «{e['name']}»")
                e = {**e, "preis": None}
            eintraege.append(e)
        if eintraege:
            d["leistungen"].append({"gruppe": g.get("gruppe") or "Leistungen", "eintraege": eintraege})
    if not d["leistungen"]:
        fehlt.append("Leistungen mit Preisen")

    d["bewertungen"] = []
    for r in roh.get("bewertungen", []):
        if not str(r.get("text", "")).strip():
            continue
        s = r.get("sterne", 5)
        if not isinstance(s, int) or not 1 <= s <= 5:
            raise Fehler("Bewertungen: sterne muss eine ganze Zahl von 1 bis 5 sein.")
        d["bewertungen"].append({"text": r["text"].strip(), "name": str(r.get("name", "")).strip() or "Google-Bewertung", "sterne": s})

    d["geo"] = roh.get("geo") if {"breite", "laenge"} <= set(roh.get("geo", {})) else None
    farbe = str(roh.get("farben", {}).get("haupt", "") or b["farbe"])
    d["haupt"], d["haupt_tief"], d["ton"] = farbwelt(farbe_pruefen(farbe))
    d["foto_texte"] = roh.get("fotos", {})

    if art == "kunde":
        for feld, was in (("whatsapp", "WhatsApp"), ("uid", "UID"), ("google", "Google-Link"), ("seit", "Gründungsjahr")):
            if not d[feld]:
                hinweise.append(f"{was} nicht angegeben (optional)")
        if not d["bewertungen"]:
            hinweise.append("Keine Bewertungen angegeben (Abschnitt wird weggelassen)")
    d["fehlt"], d["hinweise"] = fehlt, hinweise
    return d


# ------------------------------------------------------------ Bilder

def _speichern(bild, pfad, form):
    for q in (82, 74, 66, 58, 50, 42):
        bild.save(pfad, form, quality=q, **({"method": 5} if form == "WEBP" else {"progressive": True, "optimize": True}))
        if pfad.stat().st_size <= MAX_BILD:
            return


def foto_uebernehmen(quelle, ziel, name, alt):
    """Verkleinert ein Foto (ohne EXIF/GPS) zu WebP + JPEG in zwei Breiten."""
    if Image is None:
        datei = f"{name}{quelle.suffix.lower()}"
        shutil.copyfile(quelle, ziel / datei)
        return {"src": f"bilder/{datei}", "alt": alt}
    try:
        with Image.open(quelle) as roh:
            bild = ImageOps.exif_transpose(roh)
            if bild.mode in ("RGBA", "LA", "P"):
                bild = bild.convert("RGBA")
                grund = Image.new("RGBA", bild.size, "#ffffff")
                grund.alpha_composite(bild)
                bild = grund
            bild = bild.convert("RGB")
    except OSError as e:
        raise Fehler(f"Foto {quelle.name} lässt sich nicht öffnen: {e}")
    breiten = [w for w in (800, 1600) if w < bild.width] or [bild.width]
    if bild.width < 1600 and breiten[-1] != bild.width:
        breiten.append(bild.width)
    webp = []
    for w in breiten:
        h = round(bild.height * w / bild.width)
        klein = bild.resize((w, h), Image.LANCZOS)
        _speichern(klein, ziel / f"{name}-{w}.webp", "WEBP")
        _speichern(klein, ziel / f"{name}-{w}.jpg", "JPEG")
        webp.append(w)
    return {"src": f"bilder/{name}-{w}.jpg", "alt": alt, "w": w, "h": h, "breiten": webp, "name": name}


def bilder_bauen(d, ziel, foto_ordner):
    ziel.mkdir(parents=True, exist_ok=True)
    bilder, fotos = {}, {}
    if foto_ordner and foto_ordner.is_dir():
        for p in sorted(foto_ordner.iterdir()):
            if p.name.startswith("."):
                continue
            if p.suffix.lower() in BILD_ENDUNGEN:
                n = slug_aus(p.stem)
                if n in fotos:
                    raise Fehler(f"Zwei Fotos ergeben denselben Namen «{n}»: {fotos[n].name} und {p.name}. Bitte eines umbenennen.")
                fotos[n] = p
            else:
                d["hinweise"].append(f"Foto {p.name} übersprungen: nur JPG, PNG oder WebP"
                                     + (" (auf dem iPhone als JPG exportieren)" if p.suffix.lower() in (".heic", ".heif") else ""))
        texte = {slug_aus(k): v for k, v in d["foto_texte"].items()}
        standard = {"titel": f"Einblick bei {d['name']}", "team": f"Das Team von {d['name']}", "detail": f"Detail aus der Arbeit von {d['name']}"}
        for n, p in fotos.items():
            alt = texte.get(n)
            if not alt:
                alt = standard.get(n) or f"{n.replace('-', ' ').capitalize()}: Arbeit von {d['name']}"
                d["hinweise"].append(f"Foto {p.name}: Bildbeschreibung fehlt (Abschnitt [fotos]), Standardtext verwendet")
            bilder[n] = foto_uebernehmen(p, ziel, n, alt)
        if fotos and Image is None:
            d["hinweise"].append("Pillow fehlt: Fotos sind NICHT verkleinert und enthalten evtl. GPS-Daten (pip install pillow)")
    paare = any(re.fullmatch(r"(vorher|nachher)-\d+", n) for n in fotos)
    for n, (svg, alt) in illustrationen.erzeuge(d["branche"], d["haupt"], d["name"] or "Firmenname").items():
        if n in bilder or (paare and n.startswith(("vorher", "nachher"))) or (n.startswith(("vorher", "nachher")) and d["art"] == "kunde"):
            continue  # beim echten Kunden nie ein erfundenes Vorher/Nachher zeigen
        (ziel / f"{n}.svg").write_text(svg, "utf-8")
        bilder[n] = {"src": f"bilder/{n}.svg", "alt": alt, "w": 1200, "h": 1000}
        if d["art"] == "kunde" and n in ("titel", "team"):
            d["hinweise"].append(f"Kein Foto «{n}.jpg»: Illustration als Ersatz")
    d["bilder"], d["fotos_da"] = bilder, fotos
    if Image:
        vorschaubild(d, ziel, fotos.get("titel"))
    else:
        d["hinweise"].append("Pillow fehlt: kein Vorschaubild für WhatsApp/Facebook")


def vorschaubild(d, ziel, foto):
    """1200x630 für WhatsApp/Facebook und das Icon für den iPhone-Homescreen."""
    if foto:
        with Image.open(foto) as roh:
            og = ImageOps.fit(ImageOps.exif_transpose(roh).convert("RGB"), (1200, 630), Image.LANCZOS)
    else:
        og = Image.new("RGB", (1200, 630), d["ton"])
        z = ImageDraw.Draw(og)
        z.rectangle((0, 0, 36, 630), fill=d["haupt"])
        name, g = d["name"] or "Firmenname", 104
        while z.textlength(name, font=ImageFont.load_default(g)) > 1020 and g > 40:
            g -= 4
        z.text((108, 300), name, font=ImageFont.load_default(g), fill="#1b1f23", anchor="ls")
        z.text((110, 384), f"{d['b']['wort']} in {d['ort']}", font=ImageFont.load_default(48), fill=d["haupt"], anchor="ls")
    _speichern(og, ziel / "vorschau.jpg", "JPEG")
    touch = Image.new("RGB", (180, 180), d["haupt"])
    ImageDraw.Draw(touch).text((90, 92), initialen(d["name"]), font=ImageFont.load_default(84), fill="#ffffff", anchor="mm")
    touch.save(ziel / "touch.png", optimize=True)


def initialen(name):
    w = [x for x in re.split(r"[^\w]+", name) if x and x.lower() not in ("gmbh", "ag", "und", "der", "die", "das", "kg")]
    return "".join(x[0] for x in w[:2]).upper() or "W"


def bild(d, n, gross=False, sizes="100vw"):
    b = d["bilder"][n]
    masse = f' width="{b["w"]}" height="{b["h"]}"' if "w" in b else ""
    laden = ' fetchpriority="high"' if gross else ' loading="lazy" decoding="async"'
    img = lambda extra="": f'<img src="{b["src"]}"{extra} alt="{escape(b["alt"])}"{masse}{laden}>'
    if "breiten" not in b:
        return img()
    satz = lambda typ: ", ".join(f'bilder/{b["name"]}-{w}.{typ} {w}w' for w in b["breiten"])
    return (f'<picture><source type="image/webp" srcset="{satz("webp")}" sizes="{sizes}">'
            + img(f' srcset="{satz("jpg")}" sizes="{sizes}"') + "</picture>")


# ------------------------------------------------------------ Bausteine

def fehlt(was):
    return f'<mark class="fehlt">{escape(was)} fehlt</mark>'


def wert(d, feld, was):
    return escape(d[feld]) if d[feld] else fehlt(was)


def e(t):
    return escape(str(t))


def plz_ort(d):
    if not d["ort"]:
        return fehlt("Ort")
    return (f'{e(d["plz"])} ' if d["plz"] else "" if d["art"] == "demo" else fehlt("PLZ") + " ") + e(d["ort"])


def maps(d):
    ziel = ", ".join(x for x in (d["name"], d["strasse"], f'{d["plz"]} {d["ort"]}'.strip()) if x)
    return "https://www.google.com/maps/dir/?api=1&amp;destination=" + quote_plus(ziel)


def wa_link(d):
    return f'https://wa.me/{d["whatsapp_int"].lstrip("+")}?text=' + quote("Guten Tag, ich möchte gerne einen Termin vereinbaren.")


def wege(d):
    """Anrufen / WhatsApp / E-Mail als grosse Knöpfe"""
    def weg(href, symbol, titel, zeile):
        if not href:
            return f'<p class="weg">{icon(symbol)}<span><strong>{titel}</strong>{zeile}</span></p>'
        return f'<a class="weg" href="{href}">{icon(symbol)}<span><strong>{titel}</strong>{zeile}</span></a>'
    t = weg(f'tel:{d["telefon_int"]}' if d["telefon"] else "", "telefon", "Anrufen", wert(d, "telefon", "Telefon"))
    if d["whatsapp"]:
        t += weg(e(wa_link(d)), "chat", "WhatsApp", e(d["whatsapp"]))
    t += weg(f'mailto:{e(d["email"])}?subject=Terminanfrage' if d["email"] else "", "mail", "E-Mail", wert(d, "email", "E-Mail"))
    return f'<div class="wege">{t}</div>'


def zeit_text(spannen):
    if spannen is None:
        return fehlt("Zeit")
    return "<br>".join(f"{a}–{b}" for a, b in spannen) or "geschlossen"


def zeiten_kurz(d):
    """Fasst gleiche Tage zusammen: Di–Do 08:30–12:00, 13:30–18:30"""
    gruppen = []
    for i, tag in enumerate(TAGE):
        z = d["zeiten"][tag]
        if z == []:
            continue
        if gruppen and gruppen[-1][2] == z and gruppen[-1][1] == i - 1:
            gruppen[-1][1] = i
        else:
            gruppen.append([i, i, z])
    zeilen = ""
    for a, b, z in gruppen:
        name = TAGE[a][:2].capitalize() + (f"–{TAGE[b][:2].capitalize()}" if b > a else "")
        zeilen += f'<li><span>{name}</span><span>{zeit_text(z).replace("<br>", ", ")}</span></li>'
    return f"<ul>{zeilen}</ul>" if zeilen else "<p>Nach Vereinbarung</p>"


def preis_html(x):
    if x["preis"] is None:
        return fehlt("Preis")
    return e(preis_text(x))


def preisliste(d, ebene="h3", maximal=None):
    t = ""
    for g in d["leistungen"]:
        zeilen = ""
        for x in g["eintraege"][:maximal]:
            info = f'<small>{e(x["info"])}</small>' if x.get("info") else ""
            lang = ' class="lang"' if isinstance(x["preis"], str) else ""
            zeilen += f'<div class="preis"><dt>{e(x["name"])}{info}</dt><dd{lang}>{preis_html(x)}</dd></div>'
        t += f'<section class="preisgruppe"><{ebene}>{e(g["gruppe"])}</{ebene}><dl>{zeilen}</dl></section>'
    return f'<div class="preise">{t or "<p>" + fehlt("Leistungen und Preise") + "</p>"}</div>'


def preis_fussnote(d):
    if d["art"] == "demo":
        return '<p class="leise nachher">Beispielpreise für diesen Entwurf. Hier stehen später Ihre eigenen Preise.</p>'
    return '<p class="leise nachher">Preise in CHF, inklusive allfälliger MwSt.</p>'


def sek(kopf, inhalt, ton=False, text=""):
    text = f"<p>{text}</p>" if text else ""
    return (f'<section class="abschnitt{" getoent" if ton else ""}"><div class="breite">'
            f'<div class="kopfzeile"><h2>{kopf}</h2>{text}</div>{inhalt}</div></section>')


def ab_preisliste(d):
    return sek(e(d["b"]["leistungen_titel"] if d["art"] != "kunde" or len(d["leistungen"]) == 3 else "Leistungen und Preise"),
               preisliste(d, maximal=4) + '<p class="nachher"><a class="textlink" href="leistungen.html">Alle Leistungen und Preise</a></p>', True)


def ab_raster(d):
    alle = [x for g in d["leistungen"] for x in g["eintraege"]][:6]
    t = ""
    for x in alle:
        info = f'<p>{e(x["info"])}</p>' if x.get("info") else ""
        t += (f'<li class="dienst">{icon(x.get("icon") or icon_fuer(x["name"], d["b"]["icon"]))}<h3>{e(x["name"])}</h3>{info}'
              f'<p class="betrag">{preis_html(x)}</p></li>')
    return sek(e(d["b"]["leistungen_titel"]), (f'<ul class="raster{" zwei" if len(alle) in (2, 4) else ""}">{t}</ul>' if t else f'<p>{fehlt("Leistungen und Preise")}</p>')
               + '<p class="nachher"><a class="textlink" href="leistungen.html">Alle Leistungen und Preise</a></p>', True)


def ab_vorhernachher(d):
    t = ""
    for n in sorted((x for x in d["bilder"] if x.startswith("vorher-")), key=lambda x: (len(x), x)):
        partner = n.replace("vorher", "nachher")
        if partner in d["bilder"]:
            t += (f'<div class="paar"><figure>{bild(d, n, sizes="50vw")}<figcaption>Vorher</figcaption></figure>'
                  f'<figure>{bild(d, partner, sizes="50vw")}<figcaption>Nachher</figcaption></figure></div>')
        else:
            d["hinweise"].append(f"Foto {n} hat kein Gegenstück {partner}, Paar weggelassen")
    if not t:
        return ""
    return sek("Vorher und nachher", t, text="Hier zeigen Sie später Fotos Ihrer eigenen Arbeiten." if d["art"] == "demo" else "")


def ab_ablauf(d):
    schritte = (("Sie melden sich", "Per Telefon, WhatsApp oder E-Mail. Ein Foto hilft uns, die Arbeit einzuschätzen."),
                ("Wir schauen es an", "Vor Ort klären wir, was nötig ist. Danach erhalten Sie eine klare Offerte."),
                ("Wir erledigen es", "Zum vereinbarten Termin, und den Arbeitsplatz räumen wir auf."))
    return sek("So läuft es ab", '<ol class="ablauf">' + "".join(f"<li><h3>{a}</h3><p>{b}</p></li>" for a, b in schritte) + "</ol>")


ABSCHNITTE = {"preisliste": ab_preisliste, "raster": ab_raster, "vorhernachher": ab_vorhernachher, "ablauf": ab_ablauf}


def galerie(d):
    namen = [n for n in d["fotos_da"] if n not in ("titel", "team", "detail") and not re.fullmatch(r"(vorher|nachher)-\d+", n)]
    if not namen:
        return ""
    return sek("Einblicke", '<div class="galerie">' + "".join(bild(d, n, sizes="(min-width:900px) 33vw, 50vw") for n in namen) + "</div>")


def stimmen(d):
    if not d["bewertungen"]:
        return ""
    t = ""
    for r in d["bewertungen"]:
        sterne = "".join(STERN.format(k="" if i < r["sterne"] else ' class="leer"') for i in range(5))
        t += (f'<figure class="stimme"><div class="sterne" role="img" aria-label="{r["sterne"]} von 5 Sternen">{sterne}</div>'
              f'<blockquote><p>«{e(r["text"])}»</p></blockquote><figcaption>{e(r["name"])}</figcaption></figure>')
    link = f'<p class="nachher"><a class="textlink" href="{e(d["google"])}" rel="noopener">Alle Bewertungen auf Google</a></p>' if d["google"] else ""
    return sek("Das sagen unsere Kunden", f'<div class="stimmen">{t}</div>{link}', True,
               "Platzhalter: Hier zitieren wir Ihre echten Google-Bewertungen." if d["art"] == "demo" else "Bewertungen auf Google")


def schluss(d):
    tel = f'<a class="knopf" href="tel:{d["telefon_int"]}">{icon("telefon")}{e(d["telefon"])}</a>' if d["telefon"] else fehlt("Telefon")
    return (f'<section class="schluss"><div class="breite"><div><h2>Rufen Sie uns an oder schreiben Sie uns</h2>'
            f'<p>{wert(d, "strasse", "Strasse")}, {plz_ort(d)}</p></div>{tel}</div></section>')


def seit_satz(d):
    return f'<p class="leise">Seit {e(d["seit"])} in {e(d["ort"])}.</p>' if d["seit"] and d["ort"] else ""


# ------------------------------------------------------------ Seiten

def seite_start(d):
    held = (f'<section class="held">{bild(d, "titel", True, "(min-width:900px) 50vw, 100vw")}<div class="held-text"><h1>{e(d["titel"])}</h1>'
            f'<p>{e(d["untertitel"])}</p><div class="knoepfe"><a class="knopf" href="#termin">Termin anfragen</a>'
            f'<a class="knopf zweit" href="leistungen.html">Preise ansehen</a></div></div></section>')
    tel = f'<a class="textlink" href="tel:{d["telefon_int"]}">{e(d["telefon"])}</a>' if d["telefon"] else fehlt("Telefon")
    fakten = (f'<section class="fakten" aria-label="Das Wichtigste"><div class="breite">'
              f'<div class="fakt">{icon("ort")}<div><strong>{wert(d, "strasse", "Strasse")}</strong>{plz_ort(d)}<br><a class="textlink" href="{maps(d)}" rel="noopener">Route planen</a></div></div>'
              f'<div class="fakt">{icon("uhr")}<div><strong>Öffnungszeiten</strong>{zeiten_kurz(d)}</div></div>'
              f'<div class="fakt">{icon("telefon")}<div><strong>Telefon</strong>{tel}</div></div></div></section>')
    ueber = (f'<section class="abschnitt"><div class="breite zweiteilig">{bild(d, "team", sizes="(min-width:900px) 50vw, 100vw")}<div class="prosa"><h2>Über uns</h2>'
             f'<p>{wert(d, "ueber_uns", "Text «Über uns»")}</p>{seit_satz(d)}<a class="textlink" href="ueber-uns.html">Mehr über uns</a></div></div></section>')
    return held + fakten + "".join(ABSCHNITTE[a](d) for a in d["b"]["abschnitte"]) + ueber + galerie(d) + stimmen(d) + schluss(d)


def seite_leistungen(d):
    return (f'<div class="breite seitenkopf"><h1>Leistungen und Preise</h1><p>Mit «ab» bezeichnete Preise hängen vom Aufwand ab. Den genauen Preis erfahren Sie, bevor wir anfangen.</p></div>'
            f'<div class="breite unten leistungsseite">{preisliste(d, "h2")}{preis_fussnote(d)}</div>{schluss(d)}')


def seite_ueber(d):
    return (f'<div class="breite zweiteilig umgekehrt seitenkopf">{bild(d, "team", True, "(min-width:900px) 50vw, 100vw")}<div class="prosa"><h1>Über uns</h1>'
            f'<p>{wert(d, "ueber_uns", "Text «Über uns»")}</p>{seit_satz(d)}</div></div>'
            f'<div class="breite zweiteilig unten">{bild(d, "detail", sizes="(min-width:900px) 50vw, 100vw")}<div class="prosa"><h2>Kommen Sie vorbei</h2>'
            f'<p>{wert(d, "strasse", "Strasse")}<br>{plz_ort(d)}</p><a class="textlink" href="{maps(d)}" rel="noopener">Route planen</a></div></div>{schluss(d)}')


def seite_kontakt(d):
    zeilen = "".join(f'<tr><th scope="row">{t.capitalize()}</th><td>{zeit_text(d["zeiten"][t])}</td></tr>' for t in TAGE)
    netz = "".join(f'<li><a class="textlink" href="{e(d[k])}" rel="noopener">{n}</a></li>' for k, n in
                   (("google", "Google-Eintrag"), ("instagram", "Instagram"), ("facebook", "Facebook")) if d[k])
    netz = f'<h2 class="nachher">Im Netz</h2><ul>{netz}</ul>' if netz else ""
    return (f'<div class="breite seitenkopf"><h1>Kontakt</h1><p>Am schnellsten geht es per Telefon. Sie können uns auch schreiben.</p></div>'
            f'<div class="breite unten kontakt"><div>{wege(d)}<h2 class="nachher">Adresse</h2><p>{wert(d, "name", "Firmenname")}<br>{wert(d, "strasse", "Strasse")}<br>{plz_ort(d)}</p>'
            f'<a class="textlink" href="{maps(d)}" rel="noopener">Route planen</a>{netz}</div>'
            f'<div><h2>Öffnungszeiten</h2><table class="zeiten"><tbody>{zeilen}</tbody></table></div></div>')


def vorlage(name):
    return Template((HIER / "vorlagen" / name).read_text("utf-8"))


def rechtstext(d, datei):
    wa = ("<h2>WhatsApp</h2><p>Wenn Sie uns über WhatsApp schreiben, verarbeitet auch der Anbieter WhatsApp (Meta) Ihre Daten, "
          "möglicherweise ausserhalb der Schweiz. Wenn Sie das nicht möchten, rufen Sie uns bitte an oder schreiben Sie eine E-Mail.</p>") if d["whatsapp"] else ""
    return vorlage(datei).substitute(
        firma=wert(d, "name", "Firmenname"), inhaber=wert(d, "inhaber", "Inhaber"), strasse=wert(d, "strasse", "Strasse"), plz_ort=plz_ort(d),
        telefon=wert(d, "telefon", "Telefon"), email=wert(d, "email", "E-Mail"), whatsapp=wa,
        uid=f'<h2>Unternehmens-Identifikationsnummer (UID)</h2><p>{e(d["uid"])}</p>' if d["uid"] else "")


def jsonld(d, basis):
    j = {"@context": "https://schema.org", "@type": d["b"]["jsonld_typ"], "name": d["name"], "description": d["untertitel"],
         "address": {"@type": "PostalAddress", "streetAddress": d["strasse"], "postalCode": d["plz"], "addressLocality": d["ort"], "addressCountry": "CH"},
         "telephone": d["telefon_int"], "email": d["email"], "founder": d["inhaber"] and {"@type": "Person", "name": d["inhaber"]},
         "foundingDate": d["seit"], "url": basis and basis + "/", "image": basis and Image and f"{basis}/bilder/vorschau.jpg"}
    if d["geo"]:
        j["geo"] = {"@type": "GeoCoordinates", "latitude": d["geo"]["breite"], "longitude": d["geo"]["laenge"]}
    j["openingHoursSpecification"] = [
        {"@type": "OpeningHoursSpecification", "dayOfWeek": TAGE_EN[i], "opens": a, "closes": b}
        for i, t in enumerate(TAGE) for a, b in d["zeiten"][t] or []]
    j["sameAs"] = [d[k] for k in ("google", "instagram", "facebook") if d[k]]
    j["address"] = {k: v for k, v in j["address"].items() if v}
    return json.dumps({k: v for k, v in j.items() if v}, ensure_ascii=False).replace("<", "\\u003c")


SEITEN = (("index", "Start"), ("leistungen", "Leistungen"), ("ueber-uns", "Über uns"), ("kontakt", "Kontakt"))
RECHT = (("impressum", "Impressum"), ("datenschutz", "Datenschutz"))


def kopfzeilen(noindex):
    # Fremde Server sind damit auch technisch gesperrt.
    return ("/*\n  Content-Security-Policy: default-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'none'\n"
            "  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n"
            + ("  X-Robots-Tag: noindex, nofollow\n" if noindex else ""))


def website_schreiben(d, ziel, foto_ordner=None):
    for wurzel in (DEMOS, FERTIG, VORSCHAU):
        if ziel.parent == wurzel:
            break
    else:
        raise Fehler(f"Ungültiger Zielordner {ziel}")
    if ziel.exists():
        shutil.rmtree(ziel)
    ziel.mkdir(parents=True)
    bilder_bauen(d, ziel / "bilder", foto_ordner)

    art, name, ort = d["art"], d["name"] or "Firmenname", d["ort"] or "Ort"
    noindex = art != "kunde"
    basis = f"{DEMO_ADRESSE}/{ziel.name}" if art == "demo" else f"https://{d['domain']}" if d["domain"] else ""
    band = {"demo": f"Entwurf von Baselbiet Digital – nicht die offizielle Website von {name}",
            "beispiel": "Beispiel-Website von Baselbiet Digital – Betrieb und Angaben sind erfunden",
            "vorschau": "Vorschau – gelb markierte Angaben fehlen noch"}.get(art)
    band = f'<div class="band" role="note">{e(band)}</div>' if band else ""

    wort = d["b"]["wort"]
    fach = name if wort.lower() in name.lower() else f"{name} – {wort}"
    seiten = {
        "index": (f"{fach} in {ort}", f"{name} in {ort}: {d['untertitel']} Jetzt Termin anfragen.", seite_start(d)),
        "leistungen": (f"Leistungen und Preise – {name}, {ort}", f"Alle Leistungen und Preise von {name} in {ort} auf einen Blick.", seite_leistungen(d)),
        "ueber-uns": (f"Über uns – {name}, {ort}", f"Lernen Sie {name} in {ort} kennen: wer wir sind und wie wir arbeiten.", seite_ueber(d)),
        "kontakt": (f"Kontakt und Öffnungszeiten – {name}, {ort}", f"Telefon, Adresse und Öffnungszeiten von {name} in {ort}.", seite_kontakt(d)),
        "impressum": (f"Impressum – {name}", f"Impressum von {name} in {ort}.", rechtstext(d, "impressum.html")),
        "datenschutz": (f"Datenschutzerklärung – {name}", f"Datenschutzerklärung von {name} nach Schweizer Recht.", rechtstext(d, "datenschutz.html")),
        "404": (f"Seite nicht gefunden – {name}", "Diese Seite gibt es nicht.",
                '<div class="breite text"><h1>Diese Seite gibt es nicht</h1><p>Vielleicht wurde sie verschoben.</p><p class="nachher"><a class="knopf" href="index.html">Zur Startseite</a></p></div>'),
    }
    rahmen = vorlage("seite.html")
    menu = lambda aktiv, eintraege: "".join(
        f'<a href="{s}.html"{" aria-current=page" if s == aktiv else ""}>{t}</a>' for s, t in eintraege)
    adresse = f'{wert(d, "strasse", "Strasse")}, {plz_ort(d)}'
    for s, (titel, beschreibung, inhalt) in seiten.items():
        kopf = []
        if noindex or s == "404":
            kopf.append('<meta name="robots" content="noindex,nofollow">')
        url = basis and basis + ("/" if s == "index" else f"/{s}")
        if s != "404":
            if url and not noindex:
                kopf.append(f'<link rel="canonical" href="{url}">')
            kopf += [f'<meta property="og:{k}" content="{e(v)}">' for k, v in (
                ("type", "website"), ("locale", "de_CH"), ("site_name", name), ("title", titel), ("description", beschreibung), ("url", url),
                ("image", basis and Image and f"{basis}/bilder/vorschau.jpg")) if v]
            if basis and Image:
                kopf.append('<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">')
        kopf.append(f'<meta name="theme-color" content="{d["haupt"]}">')
        if Image:
            kopf.append('<link rel="apple-touch-icon" href="bilder/touch.png">')
        if s == "index":
            kopf.append(f'<script type="application/ld+json">{jsonld(d, basis)}</script>')
        html = rahmen.substitute(
            art=art, titel=e(titel), beschreibung=e(beschreibung), kopf="\n".join(kopf), band=band, inhalt=inhalt,
            kommentar="<!-- Vorlage – vor Go-live prüfen lassen -->\n" if s in ("impressum", "datenschutz") else "",
            name=wert(d, "name", "Firmenname"), menu=menu(s, SEITEN), fussmenu=menu(s, SEITEN[1:] + RECHT), adresse_kurz=adresse, wahl=wege(d))
        if s == "404":  # wird unter jeder Adresse ausgeliefert, darum absolute Pfade
            wurzel = f"/{ziel.name}/" if art == "demo" else "/"
            html = re.sub(r'(href|src)="(?!#|https?:|tel:|mailto:|/)', rf'\1="{wurzel}', html)
        (ziel / f"{s}.html").write_text(html, "utf-8")

    serif = d["b"]["schrift"] == "serif"
    css = vorlage("stil.css").substitute(
        haupt=d["haupt"], haupt_tief=d["haupt_tief"], ton=d["ton"], rundung=d["b"]["rundung"], titelgewicht="600" if serif else "700",
        titelschrift='ui-serif,"New York",Georgia,"Times New Roman",serif' if serif else "var(--sans)")
    (ziel / "stil.css").write_text(css, "utf-8")
    shutil.copyfile(HIER / "vorlagen" / "menu.js", ziel / "menu.js")
    (ziel / "favicon.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{d["haupt"]}"/>'
        f'<text x="32" y="42" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="29" font-weight="700" fill="#fff">{e(initialen(name))}</text></svg>', "utf-8")
    if noindex:
        (ziel / "robots.txt").write_text("User-agent: *\nDisallow: /\n", "utf-8")
    else:
        (ziel / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {basis}/sitemap.xml\n", "utf-8")
        urls = "".join(f"<url><loc>{basis}/{'' if s == 'index' else s}</loc></url>" for s, _ in SEITEN + RECHT)
        (ziel / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n', "utf-8")
    if art != "demo":
        (ziel / "_headers").write_text(kopfzeilen(noindex), "utf-8")


# ------------------------------------------------------------ Befehle

def demo_daten(a):
    b = tomllib.loads((HIER / "branchen" / f"{a['branche']}.toml").read_text("utf-8"))
    tel = a.get("telefon") or "061 000 00 00"
    mobil = (tel_international(tel) or "").startswith("+417")
    bewertung = lambda text: {"text": text, "name": "Name aus Google", "sterne": 5}
    return {
        "branche": a["branche"], "firmenname": a["name"], "inhaber": "Vorname Name (Platzhalter)",
        "adresse": {"strasse": a.get("adresse") or "Musterstrasse 1", "ort": a["ort"], "plz": PLZ.get(a["ort"].lower(), "")},
        "telefon": tel, "whatsapp": tel if mobil else "079 000 00 00", "email": f"info@{slug_aus(a['name'])}.example",
        "oeffnungszeiten": b["oeffnungszeiten_demo"], "leistungen": b["leistungen_demo"],
        "ueber_uns": b["ueber_uns_demo"].replace("{name}", a["name"]).replace("{ort}", a["ort"]),
        "bewertungen": [bewertung("Hier steht Ihre beste Google-Bewertung im genauen Wortlaut."),
                        bewertung("Eine zweite Bewertung zeigt, was Ihre Kundschaft besonders schätzt."),
                        bewertung("Und eine dritte, zum Beispiel zu Pünktlichkeit oder Preis.")],
    }


def demos_lesen():
    return json.loads(DEMO_LISTE.read_text("utf-8")) if DEMO_LISTE.exists() else {}


def demo_wurzel():
    """Neutrale Startseite für bd-demos: verrät nicht, welche Betriebe einen Entwurf haben."""
    DEMOS.mkdir(parents=True, exist_ok=True)
    (DEMOS / "robots.txt").write_text("User-agent: *\nDisallow: /\n", "utf-8")
    (DEMOS / "_headers").write_text(kopfzeilen(True), "utf-8")
    for datei, text in (("index.html", "Entwürfe für Websites. Bitte öffnen Sie den Link, den Sie von uns erhalten haben."),
                        ("404.html", "Diesen Entwurf gibt es nicht oder nicht mehr.")):
        (DEMOS / datei).write_text(
            '<!DOCTYPE html>\n<html lang="de-CH"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>Baselbiet Digital – Entwürfe</title><meta name="robots" content="noindex,nofollow"></head>'
            f'<body><main><h1>Baselbiet Digital</h1><p>{text}</p></main></body></html>\n', "utf-8")


def demo_bauen(slug, angaben):
    d = normalisieren(demo_daten(angaben), "demo")
    website_schreiben(d, DEMOS / slug)
    demo_wurzel()
    return DEMOS / slug


def kunde_bauen(slug):
    roh = kunde_lesen(slug)
    d = normalisieren(roh, "beispiel" if roh.get("beispiel") else "kunde")
    ordner = FERTIG / slug
    if d["fehlt"]:
        d["art"], ordner = "vorschau", VORSCHAU / slug
    website_schreiben(d, ordner, KUNDEN / slug / "fotos")
    if not d["fehlt"] and (VORSCHAU / slug).exists():
        shutil.rmtree(VORSCHAU / slug)
    for h in d["hinweise"]:
        print(f"  Hinweis: {h}")
    if d["fehlt"]:
        print(f"\n  FEHLT NOCH ({len(d['fehlt'])}):")
        for f in d["fehlt"]:
            print(f"  [ ] {f}")
        print("\n  Darum nur eine Vorschau mit gelben Markierungen gebaut."
              + ("\n  Die fertige Website von vorher bleibt unverändert." if (FERTIG / slug).exists() else ""))
    return ordner


def zeige(pfad):
    try:
        return pfad.relative_to(HIER.parent)
    except ValueError:
        return pfad


def bericht(ordner):
    ok = pruefung.pruefen(ordner)
    if Image is None:
        print("  Warnung: Pillow fehlt, Bilder wurden unverändert übernommen (pip install pillow)")
    return ok


def main():
    p = argparse.ArgumentParser(description="Website-Fabrik von Baselbiet Digital")
    sub = p.add_subparsers(dest="befehl", required=True)
    x = sub.add_parser("demo", help="Entwurf für einen Verkaufsbesuch")
    x.add_argument("--name", required=True)
    x.add_argument("--ort", required=True)
    x.add_argument("--branche", required=True, choices=sorted(b.stem for b in (HIER / "branchen").glob("*.toml")))
    x.add_argument("--telefon")
    x.add_argument("--adresse", help="Strasse und Nummer")
    sub.add_parser("kunde", help="Website eines Kunden").add_argument("slug")
    sub.add_parser("pruefen", help="Prüfbericht").add_argument("ordner")
    sub.add_parser("alle", help="alles neu bauen und prüfen")
    a = p.parse_args()
    try:
        if a.befehl == "demo":
            slug = slug_aus(a.name)
            if not slug or not a.ort.strip():
                raise Fehler("Name und Ort dürfen nicht leer sein.")
            demos = demos_lesen()
            angaben = {k: v.strip() for k, v in vars(a).items() if k != "befehl" and v}
            alt = demos.get(slug)
            if alt and alt["ort"].lower() != angaben["ort"].lower():
                slug = f"{slug}-{slug_aus(a.ort)}"  # gleicher Name, anderer Ort: nicht überschreiben
            ziel = demo_bauen(slug, angaben)
            demos[slug] = angaben
            DEMO_LISTE.write_text(json.dumps(demos, ensure_ascii=False, indent=2, sort_keys=True) + "\n", "utf-8")
            print(f"Demo gebaut: {zeige(ziel)}/index.html\nLink nach dem Veröffentlichen: {DEMO_ADRESSE}/{slug}/\n")
            ok = bericht(ziel)
        elif a.befehl == "kunde":
            ziel = kunde_bauen(a.slug)
            print(f"\nGebaut: {zeige(ziel)}/index.html\n")
            ok = bericht(ziel)
        elif a.befehl == "pruefen":
            ok = bericht(Path(a.ordner))
        else:
            ok = True
            for slug, angaben in demos_lesen().items():
                ok &= bericht(demo_bauen(slug, angaben))
            for datei in sorted(KUNDEN.glob("*/kunde.toml")):
                try:
                    ok &= bericht(kunde_bauen(datei.parent.name))
                except Fehler as f:
                    print(f"  FEHLER bei {datei.parent.name}: {f}", file=sys.stderr)
                    ok = False
            print("\nGESAMT: " + ("PASS" if ok else "FIX (siehe oben)"))
    except Fehler as f:
        print(f"FEHLER: {f}", file=sys.stderr)
        return 2
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
