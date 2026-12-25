# Kanal-Agent

Eigene Analyse-App für einen YouTube-Kanal. Sie läuft als private Seite in Claude, mit eigenem Speicher, und wird jeden Morgen von einem Agenten gefüllt.

## Was sie kann
| Bereich | Inhalt |
|---|---|
| Überblick | grösstes Problem, alle Videos im Vergleich, Aufgaben, neuste Analyse, Wachstum, Weg zu den Einnahmen |
| Videos | jedes Video mit 0 bis 100 Punkten, verglichen mit dem eigenen Kanal |
| Was wirkt | Länge, Thema, Uhrzeit, Titel: was besser läuft und wie sicher das ist; Tests A gegen B; Regeln |
| Viral | Videos anderer Kanäle, gemessen am Schnitt ihres eigenen Kanals, starke und schwache |
| Ideen | neue Geschichten, Titelprüfung, Prüfung des Sprechtexts |
| Agent | Chat mit Zugriff auf die Kanaldaten, Protokoll, alle Analysen |

Jede Aussage trennt Fakt, Vermutung und Empfehlung. «Belastbar» heisst: Zufall schafft das in weniger als 1 von 100 Fällen.

## Aufbau
- `app/engine.js`: Rechenkern ohne Abhängigkeiten, von App und Agent gemeinsam genutzt
- `app/index.html`, `app/style.css`, `app/app.js`: Oberfläche
- `agent/agent.mjs`: Tageslauf (öffentliche Zahlen über RSS, Radar, Lagebild)
- `agent/AGENT.md`: Anleitung für den täglichen Lauf
- `tests/`: Tests mit erfundenen Daten

```bash
node --test 'tests/*.test.mjs'
```

## Daten
Dieses Repo ist öffentlich und enthält nur Programm und erfundene Testdaten. Echte Kanalzahlen liegen ausschliesslich im privaten Speicher der App.

## Vor einem Verkauf nötig
Heute nutzt die App das Claude-Konto und das vidIQ-Konto des Besitzers. Für fremde Kunden braucht es einen eigenen Zugang zur offiziellen YouTube-Schnittstelle, eine Prüfung durch Google, eine Datenschutzerklärung und einen eigenen Server.
