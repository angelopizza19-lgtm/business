# Testergebnis vom 28. Dezember 2026

**Fazit: Die Strategie lohnt sich nicht, und «nie verlieren» stimmt nicht.** Alles hier ist Spielgeld.

## 1. Kommt der sofortige Kauf beider Seiten unter 1 Dollar vor?

In der Live-Beobachtung nie. 20 Minuten lang wurde etwa jede Sekunde das Orderbuch der laufenden 5- und
15-Minuten-Märkte gelesen:

```
Momentaufnahmen: 1943 aus 8 Märkten
Summe beider Kaufpreise: Median 1.010, tiefster Wert 1.001
Mit Gebühr:              Median 1.029, tiefster Wert 1.001
Unter 1 Dollar vor Gebühr:  0 (0.00%)
Unter 1 Dollar mit Gebühr:  0 (0.00%)
sofortkauf: 0 Versuche {'beide': 0, 'eine': 0, 'ungleich': 0, 'keine': 0}, Ergebnis +0.00 $ Spielgeld
limitauftraege: 4 Versuche {'beide': 4, 'eine': 0, 'ungleich': 0, 'keine': 0}, Ergebnis +4.00 $ Spielgeld
```

Der Grund liegt im System: Polymarket führt «Up» und «Down» als ein gemeinsames Buch. Ein Kaufangebot für Up zu
45 Cent erscheint automatisch als Verkaufsangebot für Down zu 55 Cent. Das traf bei 29 von 30 geprüften
Orderbüchern exakt zu. Beide Kaufpreise zusammen ergeben darum 1 Dollar plus Spanne. Verfügbares Volumen unter
1 Dollar: null. Auf dem besten Preis lagen im Median 97 Anteile auf der dünneren Seite, aber immer über 1 Dollar.

Grenze der Messung: Es sind 20 Minuten an einem Abend, und Lücken unter einer Sekunde wären nicht sichtbar.

## 2. Zwei wartende Gebote, z. B. 45 und 50 Cent

So kann man wirklich 45 und 50 Cent bezahlen: Man legt Gebote und wartet, bis der Kurs beide trifft.
Nachgespielt mit den echten Trades und Ausgängen, 20 Anteile pro Seite, keine Gebühr (Maker).

### 5-Minuten-Märkte: 1000 Märkte, 14. bis 28. Dezember 2026 (jeder vierte)

| Gebote Up/Down | Füllung | beide voll | nur eine | ungleich | keine | einzelne Seite gewinnt | Gewinn pro Markt | 95-%-Bereich | Summe |
|---|---|---|---|---|---|---|---|---|---|
| 0.49 / 0.49 | streng | 89% | 10% | 1% | 0% | 0% | -0.67 $ | -0.86 bis -0.47 $ | -666 $ |
| 0.49 / 0.49 | optimistisch | 92% | 7% | 1% | 0% | 0% | -0.37 $ | -0.53 bis -0.20 $ | -366 $ |
| 0.48 / 0.48 | streng | 86% | 13% | 1% | 0% | 0% | -0.63 $ | -0.85 bis -0.41 $ | -626 $ |
| 0.48 / 0.48 | optimistisch | 88% | 10% | 1% | 0% | 0% | -0.34 $ | -0.54 bis -0.14 $ | -339 $ |
| 0.45 / 0.50 | streng | 83% | 14% | 2% | 0% | 0% | -0.67 $ | -0.90 bis -0.43 $ | -667 $ |
| 0.45 / 0.50 | optimistisch | 87% | 11% | 2% | 0% | 0% | -0.31 $ | -0.52 bis -0.09 $ | -307 $ |
| 0.50 / 0.45 | streng | 84% | 15% | 1% | 0% | 0% | -0.69 $ | -0.93 bis -0.45 $ | -690 $ |
| 0.50 / 0.45 | optimistisch | 86% | 12% | 2% | 0% | 0% | -0.41 $ | -0.63 bis -0.18 $ | -405 $ |
| 0.45 / 0.45 | streng | 75% | 23% | 2% | 0% | 0% | -0.62 $ | -0.91 bis -0.33 $ | -618 $ |
| 0.45 / 0.45 | optimistisch | 79% | 19% | 2% | 0% | 0% | -0.21 $ | -0.48 bis +0.06 $ | -209 $ |
| 0.40 / 0.40 | streng | 60% | 38% | 2% | 0% | 0% | -0.61 $ | -0.97 bis -0.25 $ | -606 $ |
| 0.40 / 0.40 | optimistisch | 63% | 34% | 3% | 0% | 0% | -0.28 $ | -0.63 bis +0.08 $ | -277 $ |
| 0.30 / 0.30 | streng | 37% | 62% | 1% | 0% | 0% | -0.71 $ | -1.13 bis -0.29 $ | -710 $ |
| 0.30 / 0.30 | optimistisch | 39% | 60% | 1% | 0% | 0% | -0.49 $ | -0.91 bis -0.06 $ | -486 $ |

### 15-Minuten-Märkte: 500 Märkte, 13. bis 28. Dezember 2026 (jeder dritte)

| Gebote Up/Down | Füllung | beide voll | nur eine | ungleich | keine | einzelne Seite gewinnt | Gewinn pro Markt | 95-%-Bereich | Summe |
|---|---|---|---|---|---|---|---|---|---|
| 0.49 / 0.49 | streng | 87% | 10% | 3% | 1% | 0% | -0.75 $ | -1.02 bis -0.47 $ | -374 $ |
| 0.49 / 0.49 | optimistisch | 90% | 7% | 3% | 1% | 0% | -0.49 $ | -0.74 bis -0.25 $ | -246 $ |
| 0.48 / 0.48 | streng | 84% | 14% | 2% | 1% | 0% | -0.75 $ | -1.07 bis -0.43 $ | -377 $ |
| 0.48 / 0.48 | optimistisch | 86% | 10% | 3% | 1% | 0% | -0.45 $ | -0.74 bis -0.16 $ | -223 $ |
| 0.45 / 0.50 | streng | 83% | 15% | 2% | 1% | 0% | -0.70 $ | -1.04 bis -0.36 $ | -351 $ |
| 0.45 / 0.50 | optimistisch | 85% | 11% | 3% | 1% | 0% | -0.40 $ | -0.71 bis -0.09 $ | -201 $ |
| 0.50 / 0.45 | streng | 82% | 15% | 2% | 1% | 0% | -0.78 $ | -1.13 bis -0.44 $ | -392 $ |
| 0.50 / 0.45 | optimistisch | 85% | 12% | 2% | 1% | 0% | -0.45 $ | -0.77 bis -0.13 $ | -225 $ |
| 0.45 / 0.45 | streng | 74% | 23% | 2% | 1% | 0% | -0.73 $ | -1.14 bis -0.31 $ | -363 $ |
| 0.45 / 0.45 | optimistisch | 77% | 20% | 3% | 1% | 0% | -0.34 $ | -0.73 bis +0.04 $ | -172 $ |
| 0.40 / 0.40 | streng | 56% | 41% | 2% | 1% | 0% | -1.04 $ | -1.55 bis -0.52 $ | -519 $ |
| 0.40 / 0.40 | optimistisch | 59% | 37% | 3% | 1% | 0% | -0.68 $ | -1.19 bis -0.18 $ | -342 $ |
| 0.30 / 0.30 | streng | 36% | 61% | 2% | 1% | 0% | -0.75 $ | -1.34 bis -0.16 $ | -373 $ |
| 0.30 / 0.30 | optimistisch | 38% | 59% | 2% | 1% | 0% | -0.47 $ | -1.06 bis +0.13 $ | -233 $ |

Kein Gebotspaar brachte im Test Gewinn, auch nicht mit der optimistischen Annahme. Bei einigen optimistischen
Zeilen reicht der 95-%-Bereich knapp über null, dort ist der Verlust statistisch nicht gesichert.

## 3. Was passiert, wenn nur eine Seite ausgeführt wird?

Dann verliert man praktisch den ganzen Einsatz dieser Seite. Die einzeln ausgeführte Seite hat in keinem einzigen
Fall gewonnen. Das ist logisch: Gewinnt Up, fällt Down gegen null, und auf dem Weg dorthin wird auch das
Gebot für Down ausgeführt. Übrig bleibt nur, wer auf der Verliererseite sitzt.

Beispiel 45/50 Cent, 5 Minuten, strenge Rechnung:

| Fall | Märkte | Ergebnis im Schnitt | Summe |
|---|---|---|---|
| beide Seiten | 833 | +1.00 $ | +833 $ |
| nur eine Seite | 143 | -9.74 $ | -1393 $ |
| ungleich gefüllt | 22 | -4.89 $ | -107 $ |
| keine Seite | 2 | 0 $ | 0 $ |

Ein Fehlschlag frisst rund zehn Gewinne. Nötig wären gut 90 % volle Paare, erreicht wurden 83 %.
Weil rund fünf von sechs Runden gewinnen, sieht ein kurzes Video davon trotzdem überzeugend aus. Auch unser
kurzer Live-Lauf gehört dazu: Wenige Runden sagen nichts aus.

Grenzen: Eine echte Warteschlange lässt sich nicht nachspielen. Die Wahrheit liegt etwa zwischen «streng» und
«optimistisch». Unsere Aufträge hätten den Markt zudem leicht verändert. Maker-Rückvergütungen sind nicht
eingerechnet; laut Dokumentation beginnen sie erst ab 200 000 $ gewichtetem Volumen in 30 Tagen.

## 4. Plattform, Recht, Gebühren

- **Plattform (Vermutung):** Polymarket, Märkte «Bitcoin Up or Down». Das Preisbild in Cent und die kurzen
  Laufzeiten passen. Die gesehene Webseite selbst ist nicht bekannt.
- **Schweiz:** Gesperrt. polymarket.com steht seit dem 26. November 2024 auf der
  [Sperrliste der Gespa](https://blocklist.gespa.ch/gespa_blocklist_20251125.pdf). Mitspielen ist laut Gespa
  nicht strafbar ([SRF](https://www.srf.ch/news/wirtschaft/boom-von-prognosemaerkten-wie-mit-kriegswetten-milliarden-verdient-werden)),
  das Angebot aber illegal. Einsätze und Gewinne können in einem Verfahren gegen den Anbieter eingezogen werden
  ([watson](https://www.watson.ch/wirtschaft/schweiz/505393088-polymarket-in-der-schweiz-warum-prediction-markets-verboten-sind)).
- **Italien:** Gesperrt. Die ADM hat die Sperre am 10. Juli 2026 verfügt, wirksam seit 27. Juli
  ([L'Espresso](https://lespresso.it/c/innovazione/2026/7/24/polymarket-stop-bloccato-perche/63673),
  [Diritto al Digitale](https://dirittoaldigitale.com/2026/07/23/prediction-markets-italia-polymarket-adm/)).
  Neuere Meldungen als August 2026 und eine klare Aussage zur Strafbarkeit von Spielern wurden nicht gefunden.
- **Gebühren:** Sofortkäufe kosten Anteile x 0.05 x Preis x (1 - Preis), bei 50 Cent also 1.25 $ pro 100 Anteile.
  Wartende Gebote sind gratis ([Dokumentation](https://docs.polymarket.com/trading/fees)). Der Satz 0.05 wurde
  auch direkt in den Marktdaten bestätigt.

Die Rechtslage stammt aus Websuche und Presse und ist keine Rechtsberatung.
