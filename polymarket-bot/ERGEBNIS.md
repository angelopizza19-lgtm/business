# Funktioniert «DOWN für 45 und UP für 50 Cent kaufen»?

**Nein.** Der Bot gewinnt zwar in etwa 8 von 10 Märkten, verliert aber insgesamt klar Geld. Nichts tun war besser.

![Beide Seiten](ergebnisse/bild1_beide_seiten.png)

## Warum es verlockend aussieht und trotzdem verliert

- Klappt es, zahlst du 95 Cent und bekommst sicher $1 zurück. Das sind 5 Cent Gewinn.
- Beide Preise gibt es aber **nie gleichzeitig**. Du musst zwei Gebote hinlegen und warten, bis jemand zu dir verkauft.
- Oft wird nur eine Seite gekauft, und dann läuft der Preis weg. Das ist meistens die Verliererseite. Der Verlust beträgt im Schnitt 47 Cent.
- Ein Fehler frisst also rund 9 Gewinne. Damit es aufgeht, müssten **90 %** der Märkte beide Seiten füllen. Gemessen sind es **73 bis 82 %**.

## Fakten (gemessen)

### 1. Sofort beide Seiten kaufen: unmöglich
In 864 Bitcoin-Märkten (21.–23.12.2026, Orderbuch auf die Millisekunde) kosteten Up und Down zusammen **0 Millisekunden lang** $1 oder weniger. Up und Down sind dasselbe Orderbuch, nur gespiegelt. Die Börse verrechnet solche Orders selbst, bevor jemand zugreifen kann. Dazu kommt die Gebühr.

### 2. «45 + 50» als wartende Gebote
Testzeitraum 16.11.–27.12.2026 (42 Tage), 20 Anteile je Seite (ca. $19 je Markt), heutige Gebühren, vorsichtige Füllung:

| Markt | Märkte | beide Seiten | nur eine Seite | Ergebnis je Markt | 95 %-Bereich | je Tag |
|---|---|---|---|---|---|---|
| BTC 5 Min | 6'504 | 81 % | 19 % | **−$0.95** | −1.05 bis −0.85 | −$147 |
| BTC 15 Min | 3'160 | 82 % | 18 % | **−$0.88** | −1.02 bis −0.75 | −$66 |
| ETH 5 Min | 6'479 | 77 % | 23 % | **−$1.42** | −1.54 bis −1.29 | −$218 |
| ETH 15 Min | 3'172 | 81 % | 19 % | **−$0.95** | −1.08 bis −0.82 | −$72 |
| SOL 5 Min | 6'720 | 74 % | 26 % | **−$1.73** | −1.87 bis −1.59 | −$277 |
| SOL 15 Min | 3'206 | 80 % | 20 % | **−$1.09** | −1.23 bis −0.95 | −$83 |
| XRP 5 Min | 6'793 | 73 % | 27 % | **−$1.82** | −1.91 bis −1.72 | −$294 |

- **Kein einziger** der 42 Testtage war mit dieser Regel im Plus, bei keinem Markt.
- Auch optimistisch gerechnet (Berührung des Preises genügt) bleibt es im Minus: BTC 5 Min −$0.51 je Markt.
- Wartende Gebote kosten keine Gebühr. Der Verlust kommt also nicht von der Gebühr, sondern von den einseitigen Käufen.
- Die Millisekunden-Rechnung mit Warteschlange und 250 ms Verzögerung zeigt dasselbe: −$0.62 je Markt (−0.93 bis −0.33).

### 3. Bessere Varianten gesucht
1'789 realistische Varianten geprüft: andere Preise, Notausstieg, fehlende Seite nachkaufen, nur ruhige Phasen, dauernd neu bieten, Lagerbegrenzung, Modell mit Binance-Kurs, Trend, Favoriten. Gewählt wurde nur nach dem Training (14.8.–15.11.), gezählt hat nur der Test.

| Art (beste im Training) | Test je Markt | 95 %-Bereich | Urteil |
|---|---|---|---|
| Beide Seiten, beste Regel (BTC 15 Min, je 9.5 Cent unter der Mitte, nur ruhig, nach 60 s streichen) | −$0.35 | −0.62 bis −0.07 | verliert |
| Dauernd beidseitig bieten (SOL 15 Min) | −$0.81 | −1.11 bis −0.50 | verliert |
| Trend folgen (ETH 5 Min) | −$0.07 | −0.62 bis +0.44 | nichts |
| Eigenes Preismodell (BTC 15 Min, nur 67 Käufe) | +$1.02 | −0.90 bis +2.88 | nicht belegt |
| **Beste überhaupt:** Favorit für 80–90 Cent, 6 Min nach Start (ETH 15 Min) | **+$0.32** | **−0.26 bis +0.87** | **nicht belegt** |

- Von **1'302** Varianten mit zwei Seiten war im Test **keine einzige** im Plus, auch optimistisch gerechnet nicht.
- Die beste Variante überhaupt hat mit der Idee nichts mehr zu tun. Sie brachte rund $6 am Tag, mit zwischenzeitlich $192 Rückgang. Bei anderen Coins und Zeitpunkten verliert dieselbe Regel fast immer. Das spricht für Zufall.
- Keine Variante war in Training **und** Test statistisch gesichert im Plus.

![Testkurve](ergebnisse/bild2_testkurve.png)

### 4. Wer verdient daran?
BTC 5 Min, 21.–23.12.2026:
- Polymarket nahm etwa **$101'000 Gebühren pro Tag** ein.
- Wer sofort kauft, gewann als Gruppe $42'000 pro Tag und zahlte davon mehr als das Doppelte an Gebühren. Unter dem Strich blieb ein Minus.
- Wer wartende Gebote stellt, verlor als Gruppe diese $42'000. Schon **0.1 Sekunden** nach einem Kauf steht der Preis im Schnitt gegen ihn. Schnelle Bots holen sich genau die falschen Gebote.
- Von 4'911 Wallets mit mindestens 20 Sofortkäufen waren 40 % im Plus. Der mittlere Wert lag bei −$5, der beste bei +$22'986, der schlechteste bei −$21'017.

### 5. Live-Test mit Spielgeld
28.12.2026, 21:10–22:22 UTC (72 Minuten), echte Orderbücher, je Konto $1'000 Spielgeld:

| Konto | Märkte | beide Seiten | nur eine | Ergebnis |
|---|---|---|---|---|
| «45 + 50» BTC 5 Min | 8 | 5 | 3 | **−$22.00** |
| «45 + 50» ETH 5 Min | 9 | 7 | 2 | **−$11.00** |
| Beste Zwei-Seiten-Regel, BTC 15 Min | 1 | 0 | 1 | −$7.80 |
| Favorit ETH 15 Min | 0 | – | – | $0 (kein Kauf ausgelöst) |
| **Nichts tun** | – | – | – | **$0** |

Beide Seiten füllten live in 12 von 17 Märkten (71 %). Der Backtest erwartet 77 bis 81 %, das passt zusammen. 72 Minuten sind aber viel zu kurz für einen eigenen Beweis. Das Urteil stützt sich auf den Backtest. Alle Märkte stehen in `ergebnisse/live.csv`. Der Bot rechnete mit Warteschlange und 0.25 s Verzögerung.

### 6. Regeln und Gebühren heute
- Gebühr beim Sofortkauf: Anteile × Satz × Preis × (1 − Preis). Satz 0.05 für BTC 5/15 Min, 0.01 für die übrigen Coins. Bei 50 Cent sind das 1.25 bzw. 0.25 Cent. Der Satz steht so in der Polymarket-Schnittstelle (`feeSchedule`, abgefragt am 28.12.2026).
- Wartende Gebote: keine Gebühr. Eine Rückvergütung gibt es seit dem 20.11.2026 erst ab $200'000 Umsatz in 30 Tagen ([Polymarket](https://docs.polymarket.com/programs/fee-and-rebate-changes-november-2026), Stufen laut [GitHub](https://github.com/SpartanLabsXyz/simmer-sdk/issues/500)). Für kleine Konten also 0.
- Mindestens 5 Anteile, Preisschritt 1 Cent. Abgerechnet wird über den 60-Sekunden-Durchschnitt von Chainlink, nicht über den Kurs auf Binance.
- Verzögerung für Sofortkäufer: 50 ms seit dem 17.8.2026 laut [Polymarket](https://x.com/PolymarketDevs/status/2089295325660172578). Eine [neuere Quelle](https://dev.to/casatrick/polymarket-nex-migration-the-trading-bot-checklist-updated-dec-18-31lh) nennt 100 bis 150 ms. Der heutige Wert ist nicht bestätigt.

## Rechtslage Schweiz

- **Polymarket und Kalshi sind gesperrt.** Beide stehen auf der [Sperrliste der Gespa](https://blocklist.gespa.ch/gespa_blocklist_20251125.pdf) (gefundener Stand 25.11.2025). Eine [spätere Fassung vom 25.8.2026](https://vultax.com/research/prediction-markets-europe-regulation-tracker) soll weitere Polymarket-Adressen enthalten. Internetanbieter müssen den Zugang blockieren ([watson](https://www.watson.ch/wirtschaft/schweiz/505393088-polymarket-in-der-schweiz-warum-prediction-markets-verboten-sind)).
- Bewilligt werden können in der Schweiz nur Wetten auf Sport, nicht auf Kurse (watson).
- Wer trotzdem spielt, macht sich laut Gespa nicht strafbar. In Verfahren gegen Anbieter können Einsätze und Gewinne aber beschlagnahmt werden ([SRF](https://www.srf.ch/news/wirtschaft/boom-von-prognosemaerkten-wie-mit-kriegswetten-milliarden-verdient-werden)).
- **Mindestalter 18** laut Nutzungsbedingungen von Polymarket ([Quelle](https://predscope.com/guide/polymarket-age-requirement), nicht im Original geprüft). Online-Geldspiele sind auch nach Schweizer Geldspielgesetz erst ab 18 erlaubt (aus Fachwissen, Gesetzestext nicht nachgeschlagen).
- Das ist keine Rechtsberatung.

## Vermutungen (nicht bewiesen)

- Videos mit «gewinnt immer» zeigen wohl nur die gewonnenen Märkte, rechnen mit zu leichter Füllung oder verkaufen den Bot.
- Verdienen dürften wenige sehr schnelle Bots nahe am Börsenserver. Pro Wallet wurde das hier nur für Sofortkäufer gemessen.

## Was wahr sein müsste, damit es klappt

1. Beide Seiten füllen in über 90 % der Märkte, oder
2. du ziehst deine Gebote in unter 0.1 Sekunden zurück, wenn Bitcoin sich bewegt, und
3. du handelst so viel, dass du Rückvergütung bekommst.

Mit einem normalen Computer zu Hause trifft nichts davon zu.

## Empfehlung

**Kein echtes Geld einsetzen.** Weder «45 + 50» noch die beste gefundene Variante. Der Papierbot ist gut zum Lernen: laufen lassen, zuschauen, Ideen testen. Wer dir so einen Bot als sicheren Gewinn verkauft, sagt nicht die Wahrheit.

## Was nicht geprüft werden konnte

- 1-Stunden-Märkte: keine aktuellen Daten gefunden, deshalb kein Backtest. Kalshi: nicht getestet.
- Der lange Backtest arbeitet mit 10-Sekunden-Schritten. Ein Bot, der in Millisekunden reagiert, wird damit nicht abgebildet.
- Eigene Orders verändern den Markt. Das ist nicht eingerechnet und würde das Ergebnis eher verschlechtern.
- Die Gebühren-Seiten von Polymarket waren hier nicht direkt abrufbar, nur über die Websuche. Die Sätze stammen aus der offiziellen Schnittstelle.
- Das Preismodell konnte im Test nur bis 21.12. rechnen, weil die Chainlink-Daten dort enden.
