# Wett-Bot (nur Spielgeld)

Testet die Idee «beide Seiten einer Bitcoin-Wette kaufen, z. B. für 45 und 50 Cent, und nie verlieren»
an den Märkten «Bitcoin Up or Down» (5 und 15 Minuten) von Polymarket.

Der Bot liest nur öffentliche Marktdaten. Er hat kein Konto, kein Wallet und keine Funktion für echte
Aufträge. Er ist vom Ordner `trading-bot/` unabhängig und läuft nicht automatisch.

**Ergebnis: Die Strategie lohnt sich nicht.** Zahlen und Quellen stehen in [ERGEBNIS.md](ERGEBNIS.md).

## Benutzen

Python 3 genügt, es müssen keine Pakete installiert werden.

```
python3 wett_bot.py live --minuten 60                        # Orderbücher beobachten und mit Spielgeld handeln
python3 wett_bot.py rueckblick --dauer 5m --maerkte 1000 --abstand 4   # vergangene Märkte nachspielen
python3 wett_bot.py bericht                                  # Live-Daten zusammenfassen
python3 -m unittest                                          # Tests (ohne Netz)
```

Die Rohdaten landen als CSV in diesem Ordner und werden nicht eingecheckt.

## Zwei Varianten

- **Sofortkauf:** Beide Seiten werden sofort gekauft, wenn sie samt Gebühr unter 1 Dollar kosten. Ausgeführt
  wird erst gegen das nächste Orderbuch (etwa 1 Sekunde später). Geht nur eine Seite durch, wird sie sofort
  wieder verkauft.
- **Limitaufträge:** Zwei Kaufgebote liegen ab 2 Minuten vor Marktbeginn, z. B. bei 45 und 50 Cent, je 20 Anteile.
  Abgerechnet wird mit den echten Trades und dem echten Ausgang.
  «Streng» heisst: Ausgeführt wird erst, wenn der Preis unter unser Gebot fällt.
  «Optimistisch» heisst: Ein Trade genau auf unserem Gebot reicht, als wären wir immer zuerst in der Schlange.
