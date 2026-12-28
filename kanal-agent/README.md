# Kanal-Agent

Eigene Analyse-App für einen YouTube-Kanal, mit eigenem Speicher und einem Agenten, der sie jeden Morgen füllt. Es gibt sie in zwei Fassungen mit der gleichen Oberfläche und dem gleichen Rechenkern:

| | In Claude | Eigene Version (`eigen/`) |
|---|---|---|
| Läuft in | privater Seite in Claude | Google Apps Script im eigenen Google-Konto |
| Zahlen von | YouTube öffentlich (RSS, Kanalseite), private Zahlen über vidIQ | YouTube Data API und YouTube Analytics API, nur lesend |
| Tageslauf | geplante Aufgabe in Claude | Zeitauslöser bei Google |
| Texte, Chat, Ideen | Claude-Konto | freiwillig über eigenen Claude-Schlüssel, sonst regelbasierte Analyse |
| Nur hier | | Ausstiegskurve pro Video, geplante Uploads, echte Tageszahlen |

## Was sie kann
| Bereich | Inhalt |
|---|---|
| Überblick | grösstes Problem, alle Videos im Vergleich, Aufgaben, neuste Analyse, Wachstum, Weg zu den Einnahmen |
| Produktion | die nächsten 2 bis 3 Videos mit Grund und Spanne, neue Videos im gleichen Alter, Vorhersage gegen Wirklichkeit, Mechaniken und Merkmale |
| Videos | jedes Video mit 0 bis 100 Punkten, verglichen mit dem eigenen Kanal |
| Was wirkt | Länge, Thema, Uhrzeit, Titel: was besser läuft und wie sicher das ist; Tests A gegen B; Regeln |
| Viral | Videos anderer Kanäle, gemessen am Schnitt ihres eigenen Kanals, starke und schwache |
| Ideen | neue Geschichten, Titelprüfung, Prüfung des Sprechtexts |
| Agent | Chat mit Zugriff auf die Kanaldaten, Protokoll, alle Analysen |

Jede Aussage trennt Fakt, Vermutung und Empfehlung. «Belastbar» heisst: Zufall schafft das in weniger als 1 von 100 Fällen.

## Aufbau
- `app/engine.js`: Rechenkern ohne Abhängigkeiten, von App und Agent gemeinsam genutzt
- `app/lernen.js`: Lernkern, von App, Agent und Videoproduktion gemeinsam genutzt
- `app/index.html`, `app/style.css`, `app/app.js`: Oberfläche
- `agent/agent.mjs`: Tageslauf (öffentliche Zahlen, Radar, Lernen, Lagebild)
- `agent/youtube.mjs`: liest YouTube mit Pausen, Ersatzquellen und späteren Versuchen
- `agent/AGENT.md`: Anleitung für den täglichen Lauf
- `eigen/server.js`: Server der eigenen Version (Speicher, YouTube, Tageslauf, Claude)
- `eigen/host.js`: gibt der App im Browser die Dienste, die sie sonst von Claude bekommt
- `eigen/bau.mjs`: fügt alles zu `Code.gs`, `Index.html` und `appsscript.json` zusammen und baut die Einrichtungsseite
- `../stick-tales-3d/verbinder/produktion.mjs`: vor jedem Video, frische Zahlen und Briefing in den Videoordner
- `../stick-tales-3d/verbinder/rezept.mjs`: nach jedem Video, Rezept mit Vorhersage zurück an den Agenten
- `tests/`: Tests mit erfundenen Daten, `google.mjs` baut die Google-Dienste nach

Der Test der Oberfläche braucht Playwright mit Chromium und wird sonst übersprungen.
```bash
node --test 'tests/*.test.mjs' '../stick-tales-3d/verbinder/tests/*.test.mjs'
```

```bash
node eigen/bau.mjs @meinkanal
```

## Der Regelkreis
1. **Briefing** (`produktion.mjs`): sagt, welches Video als Nächstes kommt, mit welcher Mechanik, was gleich bleiben muss und was erwartet wird.
2. **Rezept** (`rezept.mjs`): liest Titel, Hook, Länge, Schnitte, Sprechtempo, Stimme und Format aus den fertigen Dateien und hält die Vorhersage vor dem Upload fest.
3. **Tageslauf**: ordnet das Rezept dem Video zu und vergleicht es mit anderen Videos im gleichen Alter.
4. **Lernen**: schätzt pro Merkmal eine Wirkung. Wenige Videos ziehen den Wert zur Mitte, jede Schätzung hat eine Spanne.
5. **Prüfung**: sagt jedes Video nur aus den Videos davor voraus und vergleicht den Fehler mit «immer der Kanalmedian». Ist die Vorhersage nicht besser, steht das in der App.

Lange Erklärvideos (`lang2d`) werden nur untereinander verglichen, ab 3 Vergleichswerten im gleichen Alter. Vorhersagen gibt es für sie noch nicht.

## Daten
Dieses Repo ist öffentlich und enthält nur Programm und erfundene Testdaten. Echte Kanalzahlen liegen ausschliesslich im privaten Speicher der App.

## Vor einem Verkauf nötig
Die eigene Version läuft im Google-Konto des Besitzers und ist nur für ihn. Für fremde Kunden braucht es ein eigenes Google-Cloud-Projekt mit Prüfung durch Google, eine Datenschutzerklärung und einen Server mit Benutzerkonten. Der Rechenkern und die Oberfläche bleiben gleich.
