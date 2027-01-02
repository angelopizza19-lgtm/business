# Stick Tales: lange Erklärvideos (16:9, 6 bis 7 Minuten)

Setzt `stick-tales-3d` voraus (Stimme, Orchester, Mischung). Einmal dessen `setup.sh` laufen lassen, Ordner unten = `$ST`.

1. `videos/<name>/script.txt`: eine Zeile pro Satzgruppe, `schluessel | Text | gap=.4`.
2. `python engine/script2vo.py videos/<name>`, dann `ST3D_KIT=$ST/kit $ST/venv/bin/python engine/stimme.py videos/<name>` (Stimme, Wortzeiten, Untertitel). `dur` in `tl.json` danach um 6 s erhöhen: Platz für den YouTube-Abspann.
3. `videos/<name>/szenen.js`: Liste `SHOTS`, Zeiten hängen an Sätzen und Wörtern (`q('satz','wort')`). Bausteine in `engine/lang.js` und `engine/figur.js`.
4. Standbilder: `node engine/render.js videos/<name>/ --mid --o stills --w 3`. Immer vor dem Render ansehen.
5. Bild: `node engine/render.js videos/<name>/ stumm.mp4 --w 3` (rund 4 Minuten).
6. Geräusche: `--tags --o tags.json`, dann `engine/musik.py videos/<name> tags.json music.json` (Plan in `musik.txt`).
7. Mischung: `$ST/kit/score.py music.json tl.json vo.wav stumm.mp4 fertig.mp4`, Hörprobe: `$ST/kit/hoer.py fertig.mp4 tl.json`.
8. Vorschaubild: `--thumb --o bild.jpg` (Funktion `THUMB` in der Szenendatei).
