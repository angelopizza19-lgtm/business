# Polymarket-Papierbot («Up + Down unter $1»)

**Nur Spielgeld.** Kein Wallet, kein Schlüssel, kein Code für echte Orders. Das Ergebnis steht in [ERGEBNIS.md](ERGEBNIS.md): Die Idee funktioniert nicht.

## Bot starten (Python 3.9+, sonst nichts nötig)

```
python3 bot.py --minuten 60    # 60 Minuten laufen, 0 = endlos
python3 bot.py --stand         # Zwischenstand
touch daten/STOP               # Notaus (vor dem nächsten Start wieder löschen)
```

Fünf Spielkonten mit je $1'000 treten gegeneinander an. Der Stand liegt in `daten/stand.json`, jeder Markt in `daten/maerkte.csv`. Nach einem Absturz einfach neu starten. Aus der Schweiz kann die Verbindung gesperrt sein (siehe ERGEBNIS.md). Dann lass es bitte so und nutze den Backtest.

## Backtest und Tests

```
pip install numpy pandas pyarrow numba requests
python3 backtest.py laden   --daten ORDNER     # 3.4 GB von HuggingFace
python3 backtest.py bauen   --daten ORDNER
python3 backtest.py rechnen --daten ORDNER     # ca. 1 Minute
python3 -m unittest discover -s tests          # 21 Tests (ohne numba laufen nur die 14 Bot-Tests)
```

| Ordner | Inhalt |
|---|---|
| `ergebnisse/` | `alle_varianten.csv` (alle Versuche), `zusammenfassung.json`, `ms_3tage.json`, `live.csv`, Bilder |
| `forschung/` | Arbeitsskripte der Millisekunden-Analyse, unverändert abgelegt, nicht als fertiges Werkzeug gedacht |

Daten: [RabbitGo777/polymarket-updown-10s](https://huggingface.co/datasets/RabbitGo777/polymarket-updown-10s) von keydata.shop und [millibook/polymarket-btc-5m-l2-3d](https://huggingface.co/datasets/millibook/polymarket-btc-5m-l2-3d), beide CC BY 4.0.
