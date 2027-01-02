# Stick Tales, lange Erklärvideos (16:9, 6 bis 7 Minuten)

Eigene 2D-Engine: gezeichneter Look, eigene Erzählstimme (Fenrir), eigene Musik, keine Credits.

## Ein Video bauen

1. Ordner `videos/<name>/` mit `skript.txt` anlegen (Format wie `videos/v3-ocean/skript.txt`).
2. Stimme und Wortzeiten: `python kit/stimme.py videos/<name>` erzeugt `vo.wav`, `tl.json`, `untertitel.srt`.
3. Szenen schreiben: `videos/<name>/szenen.js`. Jede Einstellung hängt an einem Satz oder Wort (`sh('b4', …)`, `A(t, 'b4', 'doubled')`).
4. Prüfen: `node engine/render.js videos/<name> blatt --n 1 --sp 5 --z 6` zeichnet jede Einstellung auf ein Blatt.
5. Geräusche: `node engine/render.js videos/<name> geraeusche`
6. Bild: `node engine/render.js videos/<name> film --w 3 --crf 18` (rund 5 Minuten)
7. Musik in `musik.json` (Tonart, Tempo, Melodie je Video neu), dann `python kit/ton.py videos/<name>` (−14 LUFS, fertige Datei in `bau/final.mp4`)
8. Vorschaubilder: `videos/thumbs/szenen.js`. Upload-Text mit Kapiteln und Quellen: `python kit/upload.py`

## Regeln

- Erster Satz = Paradox oder Gefahr, Zuschauer ist die Hauptfigur («you»).
- Neue Einstellung alle 3 bis 4 Sekunden, das Bild reagiert auf das Wort.
- Jede Tatsache mit zwei Quellen, Unsicheres steht im Kleingedruckten der Beschreibung.
- Keine lebenden Personen mit Namen, keine Marken.
- Jedes Video braucht eine eigene Bildidee und eigene Musik.

## Fertige Videos

| Ordner | Titel | Länge |
|---|---|---|
| `v2-night` | Every Weird Thing Your Body Does Tonight | 6:25 |
| `v3-ocean` | Every Ocean Depth, If You Just Kept Sinking | 5:44 |
| `v1-gravity` | Every Level of Gravity Until Earth Gives Up | 6:31 |
