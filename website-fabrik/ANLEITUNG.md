# Anleitung

1. **Demo (2 Min.):** `python3 website-fabrik/bauen.py demo --name "Salon Rosa" --ort Pratteln --branche coiffeur` (Branchen: coiffeur, garage, maler, handwerk; optional `--telefon`, `--adresse`).
2. **Demo zeigen:** Pull Request auf `main` mergen, kurz warten, dann `https://bd-demos.pages.dev/salon-rosa/` öffnen.
3. **Demo löschen** (Betrieb sagt Nein): Ordner in `ausgabe/demos/` und Eintrag in `demos.json` entfernen, mergen.
4. **Kunde (30 Min.):** Ordner `kunden/beispiel-coiffeur/` kopieren, umbenennen (z. B. `kunden/salon-rosa/`), `kunde.toml` ausfüllen und die Zeile `beispiel = true` löschen.
5. **Fotos** als JPG in `kunden/salon-rosa/fotos/` legen: `titel.jpg`, `team.jpg`, `detail.jpg`, `vorher-1.jpg` und `nachher-1.jpg`, der Rest wird Galerie.
6. **Bauen:** `python3 website-fabrik/bauen.py kunde salon-rosa`. Fehlt etwas, kommt eine Liste und eine Vorschau mit gelben Stellen in `ausgabe/vorschau/`.
7. **Prüfen:** Am Ende muss `PASS` stehen. Bilder für Handy und Desktop macht `node website-fabrik/werkzeuge/screenshots.js`.
8. **Freigabe:** Kunde schaut alles an, auch Preise, Impressum und Datenschutz. Dann mergen und nach `DEPLOY.md` veröffentlichen.
9. **Änderung später:** `kunde.toml` anpassen, Schritt 6 bis 8 wiederholen.
10. **Mit Claude:** «Baue eine Demo für Garage Muster in Muttenz und öffne einen Pull Request» oder «Neuer Kunde, hier Fragebogen und Fotos». Lass dir vor dem Merge die Screenshots zeigen.
