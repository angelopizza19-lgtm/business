#!/usr/bin/env python3
"""YouTube-Upload-Agent: prueft Video, Texte und Uhrzeit, bevor etwas hochgeladen wird.

  yt_upload.py slots  [--belegt b.json ...] [--anzahl 4]
  yt_upload.py check  --video v.mp4 --titel "..." --text beschreibung.txt
                      --zeit "morgen 17:00" [--tags "a,b"] [--belegt b.json ...]
                      [--out ordner] [--lang]

--belegt nimmt gespeicherte Antworten von vidiq_social_post_list und
vidiq_user_videos (oder eine einfache Liste von {"title","time"}).
Exit 0 = RESULT PASS, 1 = RESULT FAIL, 2 = falsche Eingabe.
Braucht nur Python 3.9+ und ffmpeg/ffprobe. Laedt selber nichts hoch.
"""
import argparse, json, re, subprocess, sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Zurich")
SLOTS = ("17:00", "21:00")
VORLAUF = timedelta(minutes=30)      # so viel Zeit braucht Upload + Verarbeitung
ABSTAND = timedelta(minutes=60)      # naeher darf kein anderes Video liegen
SHORT_MAX = 180                      # Sekunden, YouTube-Grenze fuer Shorts
TAGE = ["montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag", "sonntag"]


class Eingabe(Exception):
    pass


# ---------- Zeit ----------
def lokal(tag, hhmm):
    """Schweizer Datum + Uhrzeit -> aware datetime. Lehnt Zeiten ab, die es wegen
    der Zeitumstellung nicht oder doppelt gibt."""
    h, m = map(int, hhmm.split(":"))
    try:
        a = datetime(tag.year, tag.month, tag.day, h, m, tzinfo=TZ)
    except ValueError:
        raise Eingabe(f"Uhrzeit {hhmm} gibt es nicht")
    if a.astimezone(timezone.utc).astimezone(TZ).replace(tzinfo=None) != a.replace(tzinfo=None):
        raise Eingabe(f"{a:%d.%m.%Y %H:%M} gibt es wegen der Zeitumstellung nicht")
    if a.utcoffset() != a.replace(fold=1).utcoffset():
        raise Eingabe(f"{a:%d.%m.%Y %H:%M} gibt es wegen der Zeitumstellung zweimal")
    return a


def parse_zeit(text, jetzt):
    """'heute 17:00', 'morgen 21 Uhr', 'freitag 17:00', '24.12. 17:00',
    '24.12.2026 17:00', '2026-12-24 17:00', '2026-12-24T16:00:00Z'."""
    s = text.strip().lower()
    if re.match(r"\d{4}-\d\d-\d\dt.*(z|[+-]\d\d:\d\d)$", s):
        return datetime.fromisoformat(s.upper().replace("Z", "+00:00")).astimezone(TZ)
    m = re.match(r"^(.*?)[\s,t]+(?:um\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?$", s)
    if not m or not m[1]:
        raise Eingabe(f"Zeit nicht verstanden: {text!r} (Beispiel: 'morgen 17:00')")
    tag_s, hhmm = m[1].strip(" ,"), f"{int(m[2]):02d}:{m[3] or '00'}"
    heute = jetzt.astimezone(TZ).date()
    try:
        if tag_s in ("heute", "morgen", "übermorgen", "uebermorgen"):
            tag = heute + timedelta(days={"heute": 0, "morgen": 1}.get(tag_s, 2))
        elif tag_s in TAGE:
            tag = heute + timedelta(days=(TAGE.index(tag_s) - heute.weekday()) % 7)
            if lokal(tag, hhmm) <= jetzt:
                tag += timedelta(days=7)
        elif re.match(r"^\d{4}-\d\d-\d\d$", tag_s):
            tag = date.fromisoformat(tag_s)
        elif (d := re.match(r"^(\d{1,2})\.(\d{1,2})\.?(\d{4})?$", tag_s)):
            tag = date(int(d[3] or heute.year), int(d[2]), int(d[1]))
            if not d[3] and tag < heute:
                tag = tag.replace(year=tag.year + 1)
        else:
            raise Eingabe(f"Tag nicht verstanden: {tag_s!r}")
    except ValueError:
        raise Eingabe(f"Datum gibt es nicht: {tag_s!r}")
    return lokal(tag, hhmm)


def utc(t):
    return t.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def schoen(t):
    t = t.astimezone(TZ)
    return f"{TAGE[t.weekday()].capitalize()}, {t:%d.%m.%Y, %H:%M} Uhr"


# ---------- Belegte Zeiten ----------
def lade_belegt(pfade):
    """-> [(titel, zeit|None)]. Abgebrochene und fehlgeschlagene Posts zaehlen nicht."""
    eintraege, videoliste = [], False
    for p in pfade or []:
        try:
            d = json.loads(Path(p).read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            raise Eingabe(f"--belegt {p} nicht lesbar: {e}")
        if isinstance(d, dict):
            liste = next((d[k] for k in ("destinations", "videos", "posts") if k in d), None)
            if liste is None:
                raise Eingabe(f"--belegt {p}: weder 'destinations' noch 'videos' gefunden")
            videoliste = videoliste or "videos" in d
        else:
            liste = d
        eintraege += liste
    out = []
    for e in eintraege:
        if e.get("status") in ("cancelled", "failed", "draft"):
            continue
        # Hat YouTube das Video schon, nennt vidiq_social_post_list keinen Termin mehr
        # (scheduledFor = null). Den kennt dann nur vidiq_user_videos (scheduledPublishAt).
        if "scheduledFor" in e and not e["scheduledFor"]:
            name = (e.get("title") or e.get("text") or e.get("platformPostId") or "?")[:50].replace("\n", " ")
            if e.get("status") in ("submitted", "inProgress"):
                raise Eingabe(f"«{name}» wird gerade hochgeladen: erst vidiq_social_post_status prüfen")
            if videoliste:
                continue
            raise Eingabe(f"Termin von «{name}» unbekannt: Antwort von vidiq_user_videos dazu nehmen "
                          "oder den Kanalinhaber fragen, was in YouTube Studio geplant ist")
        z = next((e[k] for k in ("scheduledPublishAt", "scheduledFor", "publishAt", "scheduledAt",
                                 "publishedAt", "completedAt", "time") if e.get(k)), None)
        # Privat ohne Termin = Entwurf/zurueckgezogen: belegt keinen Slot
        if e.get("privacyStatus") in ("private", "unlisted") and not e.get("scheduledPublishAt"):
            z = None
        out.append((e.get("title") or "", datetime.fromisoformat(z.replace("Z", "+00:00")) if z else None))
    return out


def konflikt(zeit, belegt):
    for titel, z in belegt:
        if z and abs(z - zeit) < ABSTAND:
            return titel, z
    return None


def freie_slots(jetzt, belegt, anzahl=4):
    out, tag = [], jetzt.astimezone(TZ).date()
    while len(out) < anzahl:
        for s in SLOTS:
            t = lokal(tag, s)
            if t - jetzt >= VORLAUF and not konflikt(t, belegt) and len(out) < anzahl:
                out.append(t)
        tag += timedelta(days=1)
    return out


# ---------- Pruefungen ----------
def norm(t):
    return re.sub(r"[^a-z0-9]+", " ", t.lower()).strip()


def pruefe_texte(titel, text, tags, belegt):
    f, w = [], []
    if not titel.strip():
        f.append("Titel fehlt")
    if len(titel) > 100:
        f.append(f"Titel hat {len(titel)} Zeichen, erlaubt sind 100")
    if re.search(r"[<>]", titel + text):
        f.append("< und > sind in Titel und Beschreibung verboten")
    if len(text.encode()) > 5000:
        f.append(f"Beschreibung hat {len(text.encode())} Bytes, erlaubt sind 5000")
    if not text.strip():
        f.append("Beschreibung ist leer")
    if re.search(r"\bTODO\b|\bXXX\b|lorem ipsum|\[(titel|title|hier)[^\]]*\]", titel + " " + text, re.I):
        f.append("Platzhalter im Text gefunden")
    # YouTube zaehlt Kommas mit und setzt Tags mit Leerzeichen in Anfuehrungszeichen
    laenge = sum(len(t) + (2 if " " in t else 0) for t in tags) + max(0, len(tags) - 1)
    if laenge > 500 or len(tags) > 30:
        f.append(f"Zu viele Tags ({len(tags)} Stück, {laenge} Zeichen; erlaubt 30/500)")
    if norm(titel) and any(norm(titel) == norm(t) for t, _ in belegt):
        f.append("Ein Video mit diesem Titel gibt es auf dem Kanal schon")
    if len(titel) > 70:
        w.append("Titel über 70 Zeichen wird im Shorts-Feed abgeschnitten")
    return f, w


def run(*cmd):
    return subprocess.run(cmd, capture_output=True, text=True, errors="replace")


def pruefe_video(pfad, lang=False):
    f, w, info = [], [], {}
    p = Path(pfad)
    if not p.is_file():
        return [f"Video nicht gefunden: {pfad}"], w, info
    info["bytes"] = p.stat().st_size
    if p.suffix.lower() not in (".mp4", ".mov"):
        f.append("Nur MP4 oder MOV")
    r = run("ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(p))
    try:
        d = json.loads(r.stdout)
        v = next(s for s in d["streams"] if s["codec_type"] == "video")
        dauer = float(d["format"]["duration"])
    except (ValueError, KeyError, StopIteration):
        return f + ["Datei ist beschädigt oder enthält kein Bild"], w, info
    b, h = v["width"], v["height"]
    dreh = next((abs(int(x["rotation"])) for x in v.get("side_data_list", []) if "rotation" in x), 0)
    if dreh in (90, 270):
        b, h = h, b
    info.update(dauer=round(dauer, 1), format=f"{b}x{h}", codec=v["codec_name"])
    # Ganze Datei dekodieren: findet abgebrochene Renders und misst Ton + Schwarzbild
    ton = any(s["codec_type"] == "audio" for s in d["streams"])
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-vf", "blackdetect=d=1:pix_th=0.05"]
    if ton:
        cmd += ["-af", "volumedetect"]
    log = run(*cmd, "-f", "null", "-").stderr
    if re.search(r"Error while decoding|Invalid NAL|Invalid data found|partial file|corrupt|Error submitting", log, re.I):
        f.append("Video ist beschädigt (Render abgebrochen?)")
    if not ton:
        f.append("Video hat keine Tonspur")
    else:
        m = re.search(r"mean_volume: (-?[\d.]+|-inf)", log)
        if not m or m[1] == "-inf" or float(m[1]) < -50:
            f.append("Ton ist stumm")
        elif float(m[1]) < -30:
            w.append(f"Ton ist sehr leise ({m[1]} dB)")
    schwarz = sum(float(x) for x in re.findall(r"black_duration:([\d.]+)", log))
    if schwarz > dauer * 0.5:
        f.append("Bild ist überwiegend schwarz")
    elif schwarz:
        w.append(f"{schwarz:.1f} s Schwarzbild im Video")
    if not lang:
        if dauer > SHORT_MAX:
            f.append(f"{dauer:.0f} s ist zu lang für ein Short (max. {SHORT_MAX} s)")
        if b > h:
            f.append(f"Querformat {b}x{h}: kein Short (mit --lang erlaubt)")
        elif (b, h) != (1080, 1920):
            w.append(f"Format {b}x{h} statt 1080x1920")
    if dauer < 3:
        f.append(f"Nur {dauer:.1f} s lang")
    return f, w, info


def pruefe_zeit(zeit, jetzt, belegt):
    f = []
    if zeit <= jetzt:
        f.append(f"{schoen(zeit)} ist schon vorbei")
    elif zeit - jetzt < VORLAUF:
        f.append(f"Nur noch {int((zeit - jetzt).total_seconds() // 60)} Min. bis zum Termin, nötig sind 30")
    if zeit - jetzt > timedelta(days=364):
        f.append("Termin liegt über ein Jahr in der Zukunft")
    if (k := konflikt(zeit, belegt)):
        f.append(f"Slot belegt: «{k[0] or 'anderes Video'}» um {schoen(k[1])}")
    return f


# ---------- Befehle ----------
def cmd_check(a, jetzt):
    zeit = parse_zeit(a.zeit, jetzt)
    belegt = lade_belegt(a.belegt)
    text = Path(a.text).read_text(encoding="utf-8").strip() if Path(a.text).is_file() else None
    if text is None:
        raise Eingabe(f"Beschreibung nicht gefunden: {a.text}")
    titel, tags = a.titel.strip(), [t.strip() for t in a.tags.split(",") if t.strip()]
    f, w, info = pruefe_video(a.video, a.lang)
    f2, w2 = pruefe_texte(titel, text, tags, belegt)
    f, w = f + f2 + pruefe_zeit(zeit, jetzt, belegt), w + w2
    if not a.belegt:
        w.append("Ohne --belegt geprüft: Doppelte und belegte Slots wurden NICHT kontrolliert")
    print(f"Video   {a.video}  {info.get('dauer', '?')} s  {info.get('format', '?')}  {info.get('bytes', 0)} Bytes")
    print(f"Titel   {titel}\nTermin  {schoen(zeit)} (Schweiz) = {utc(zeit)}")
    for x in w:
        print("WARN   ", x)
    for x in f:
        print("FIX    ", x)
    if f:
        frei = freie_slots(jetzt, belegt, 3)
        print("Freie Slots:", " | ".join(schoen(t) for t in frei))
        print("RESULT FAIL")
        return 1
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    run("ffmpeg", "-v", "error", "-y", "-i", a.video, "-frames:v", "1", "-vf", "scale=540:-2", str(out / "first_frame.png"))
    ext = Path(a.video).suffix.lower()
    plan = {
        "upload": {"localFile": {"path": str(Path(a.video).resolve()), "sizeBytes": info["bytes"],
                                 "contentType": "video/quicktime" if ext == ".mov" else "video/mp4"},
                   "title": titel},
        "ziel": {"platform": "YOUTUBE", "title": titel, "text": text, "publishAt": utc(zeit),
                 "privacyStatus": "public", "containsSyntheticMedia": False, "allowDeferral": False,
                 **({"tags": tags} if tags else {})},
        "termin_schweiz": schoen(zeit), "dauer": info["dauer"],
    }
    (out / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Plan    {out / 'plan.json'}\nBild    {out / 'first_frame.png'}\nRESULT PASS")
    return 0


def main(argv=None, jetzt=None):
    ap = argparse.ArgumentParser(description="YouTube-Upload-Agent: Prüfung vor dem Upload")
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("slots")
    s.add_argument("--anzahl", type=int, default=4)
    c = sp.add_parser("check")
    for n in ("--video", "--titel", "--text", "--zeit"):
        c.add_argument(n, required=True)
    c.add_argument("--tags", default="")
    c.add_argument("--out", default="upload")
    c.add_argument("--lang", action="store_true", help="langes Video statt Short")
    for x in (s, c):
        x.add_argument("--belegt", nargs="*", default=[])
    a = ap.parse_args(argv)
    jetzt = jetzt or datetime.now(timezone.utc)
    try:
        if a.cmd == "slots":
            for t in freie_slots(jetzt, lade_belegt(a.belegt), a.anzahl):
                print(schoen(t), "=", utc(t))
            return 0
        return cmd_check(a, jetzt)
    except Eingabe as e:
        print("FEHLER ", e, file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
