# Bilderbuch-Fabrik

Malt ein ganzes Bilderbuch per Code (Canvas, Gouache-Look) und setzt es druckfertig für Amazon KDP
(32 Seiten, 8,5 x 8,5 Zoll mit Anschnitt, 300 dpi, Umschlag mit Rücken).

| Datei | Aufgabe |
|---|---|
| `malen.js` | Malwerkzeuge: Flächen, Körnung, Stift, Licht |
| `figuren.js` | Igel, Gähnen, Frosch, Hase, Fuchs, Eule, Bär, Schnecke |
| `welt.js` | Himmel, Bäume, Zimmer, Requisiten |
| `szenen.js` | alle Doppelseiten und der Umschlag |
| `texte.py` | Texte Deutsch und Italienisch, Textkästen, Lautwörter |
| `buch.py` | baut `1_innenteil.pdf` und `2_umschlag.pdf`, bricht ab, wenn Schrift zu nah am Rand steht |
| `impressum.py` | baut eine Offline-Seite, mit der man Name und Adresse ins PDF setzt |

```bash
node malen_alle.js <bilder> 3                       # 300 dpi (1.1 = schnelle Vorschau)
python buch.py <bilder> <schriften> <ziel> de 84    # oder it
```

Schriften: Averia Serif Libre und Chelsea Market (OFL). Die fertigen Bücher und ihr Inhalt
(`szenen.js`, `figuren.js`, `texte.py`) liegen absichtlich nicht im Repo, weil es öffentlich ist.
