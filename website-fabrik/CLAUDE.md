# Website-Fabrik (Baselbiet Digital)

Antworte Angelo auf Deutsch, Schweizer Schreibweise, kurz. Befehle: siehe `ANLEITUNG.md` oder `bauen.py --help`.

## Regeln
- Nie direkt auf `main` pushen, nie force-push: eigener Branch, dann Pull Request.
- Nicht anfassen: `trading-bot/` (läuft live, committet täglich auf main), `.github/workflows/trading-bot.yml`,
  `stick-tales-3d/`, `youtube-upload-agent/`, `voice-studio/`, `neon-swarm/`, `tiny-star-miner/`, `index.html` im Hauptordner.
- `ausgabe/` nie von Hand ändern, immer neu bauen und mitcommitten (Cloudflare veröffentlicht den Ordner direkt, ohne Build).
- Nur Python-Standardbibliothek und Pillow. Vor dem Bauen prüfen, ob Pillow da ist, sonst werden Fotos nicht verkleinert.
- Keine externen Schriften, Skripte, Cookies, Formulare oder iframes: Datenschutztext und `_headers` verlassen sich darauf.
- Nie Bewertungen, Preise oder Angaben für echte Betriebe erfinden. Fehlt etwas, bleibt es in `kunde.toml` leer.
- Das Repo war beim Bau öffentlich. Echte Kundendaten erst committen, wenn es privat ist (`gh api repos/angelopizza19-lgtm/business --jq .private`).
- Höchstens 5 Cloudflare-Pages-Projekte pro Repo (siehe `DEPLOY.md`).

## Pflicht vor jedem Pull Request
1. `python3 website-fabrik/bauen.py alle` endet mit `GESAMT: PASS`.
2. `node website-fabrik/werkzeuge/screenshots.js voll` meldet 0 Probleme. Bilder in `screens/` selber anschauen.
3. `git diff --stat main` zeigt nur `website-fabrik/`.
