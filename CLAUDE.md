# Arbeitsregeln für dieses Repo

Antworten auf Deutsch, Schweizer Schreibweise (ss statt ß), kurz, Ergebnis zuerst. Ehrlich widersprechen, wenn etwas keinen Sinn ergibt.
**Dieses Repo ist öffentlich.** Keine Schlüssel, keine privaten Kanalzahlen, keine echten Kundendaten, keine privaten Links.

## Projekte
| Ordner | Was | Zuerst lesen |
|---|---|---|
| `stick-tales-3d/` | 3D-Shorts für den YouTube-Kanal Stick Tales | `stick-tales-3d/SKILL.md` |
| `stick-tales-lang/` | lange Erklärvideos, ältere Fassung | `README.md` dort |
| `stick-tales-long/` | lange Erklärvideos, neuere Fassung | `README.md` dort |
| `kanal-agent/` | wertet den Kanal täglich aus | `kanal-agent/README.md`, `agent/AGENT.md` |
| `youtube-upload-agent/` | Videos planen und hochladen | `SKILL.md` dort |
| `website-fabrik/` | Websites für kleine Betriebe | `website-fabrik/CLAUDE.md` |
| `cumba-antonio/`, `neon-swarm/`, `tiny-star-miner/` | Browser-Games | `README.md`, falls vorhanden |
| `voice-studio/` | Text zu Stimme im Browser | |
| `verdienst/` | Bilderbuch- und Rätselbuch-Fabrik | |
| `trading-bot/`, `polymarket-bot/`, `wett-bot/` | Versuche mit Spielgeld | `ERGEBNIS.md`, falls vorhanden |

Nur den Ordner lesen, um den es geht. `stick-tales-3d/offline/` nie öffnen: Das sind nur grosse Programmpakete.

## Was heute gilt (02.01.2027, geht vor älteren Angaben in den Ordnern)
- Stick Tales: Erzählstimme Charlie statt Fenrir. Länge, wie die Geschichte sie trägt, bis 1 Minute. Ruhige, verträumte Musik, Wechsel nur mit Übergang.
- Erster Satz löst ein «Warum?» aus und verrät das Ende nicht. Jeder Satz beantwortet etwas und öffnet die nächste Frage.
- Schlussfrage nur im angehefteten Kommentar. «X Is ILLEGAL» ist pausiert.
- Vor jeder neuen Story den Kanal-Agenten fragen. Keinen zweiten bauen.

## So arbeiten
1. Unklarer Auftrag: höchstens 3 Fragen, sonst Annahme nennen und anfangen.
2. Mehr als 3 Dateien betroffen: zuerst kurzer Plan.
3. Lange Ausgaben filtern (`tail`, `grep`) statt ganz einlesen.
4. Breite Suche an `sucher`, fertige Änderung an `pruefer`. Für Kleines keine Agenten.
5. Nur melden, was nachgesehen ist. Nicht Getestetes so nennen.

## Git
- Nie direkt auf `main`, nie Force-Push. Ein Thema pro Branch, danach Pull Request.
- Ist etwas fertig, den Pull Request noch in der gleichen Sitzung anbieten, damit nichts auf Nebenzweigen liegen bleibt.
- `trading-bot/` schreibt täglich selbst auf `main`. Diesen Ordner und `.github/workflows/` nur ändern, wenn es verlangt ist.
- Branches nur nach ausdrücklichem Ja löschen.

## Immer zuerst fragen
Löschen, Installieren, Hochladen, Posten, Nachrichten senden, Geld oder Credits ausgeben.

## Beim Zusammenfassen behalten
Entscheidungen, offene Punkte, geänderte Dateien, Prüfergebnisse.
