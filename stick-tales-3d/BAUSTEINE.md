# Bausteine der Grafik

Alles ist Code, es gibt keine gekauften Modelle oder Bilder. Masse in Metern, Farben als Hex. Aufbau einer Szenendatei: `SKILL.md`.

## 1. Figuren

### Held (`engine/src/hero.js`, Klasse `Hero`)
```js
const h = new Hero();                       // Strassenkleidung
const a = new Hero({helmet:1, pack:1});     // mit Glashelm und Rucksack
scene.add(h.g);
```
| Teil | Wert |
|---|---|
| Grösse | `s: .3617` (1.70 m mit Pompon rund 1.95 m) |
| Haut | `#ffe9d3` |
| Pullover | `#8f93a6` |
| Hose | `#39405e` |
| Schuhe und Pompon | `#ff6f3a` |
| Strickmütze | `#12a090` |
| Haare | `#6b3f27` |

Jede Einheit in `pose` = 1 Kopfradius, Füsse bei 0, Kopfmitte bei 3.2. Pro Bild beide Aufrufe machen:
```js
h.pose({t, pos:[0,0,0], ry:0, hip:0, lean:[0,0], lh:[-.74,1.04,.12], rh:[.74,1.04,.12], sq:0, hr:[0,0,0]});
h.face({t, m:mood('happy','joy',u), look:[0,0], talk:talk(t), vz:viseme(t)});
```
Fertige Posen in `v1.js` (`PS`): `stand crouch launch air fall land proud swim`. `jumpPose(l,t0,end)` macht daraus einen ganzen Sprung.
Stimmungen: `happy joy grin neutral dead shock scream worry angry strain sleep smug focus pre`.

### Kleiner Bruder (`v1.js`, Konstante `KID`)
Gleiche Klasse, kleiner und mit eigenen Farben:
```js
const KID = {s:.226, hat:'#f2b71f', pom:'#e8423f', top:'#3f86e0', pants:'#a5422f',
             shoe:'#48b05a', hair:'#8a4b22', skin:'#ffe2c8'};
const k = new Hero({helmet:1, pack:0, ...KID});   // ohne helmet = auf der Erde
```

### Elefant (`engine/src/models.js`, Klasse `Elephant`)
```js
const e = new Elephant({helmet:1}); e.g.scale.setScalar(.86); scene.add(e.g);
e.pose({t, trunk:.6, look:[0,1], ear:.8, br:1, pu:.8, hr:[-.1,0,0]});
```
Farbe `#8fa0b8`, Ohren innen `#e7a9b0`. `trunk` Rüssel hoch 0–1, `ear` Ohren abstehend, `br` Brauen, `pu` Pupillen, `sq` stauchen.

### Held in acht Altern (`engine/src/town.js`, `man('A'…'H')`)
A 10 Jahre, B 11, C 12, D 13 (Schnauz), E 25 (Bart), F 45, G 70 (Brille), H 90 (langer Bart, Stock). Werte in `LOOK`. Baby im Kinderwagen, Schildkröte und Buschauffeur: `props.js`, Einsatz in `v2.js`.

## 2. Materialien (`engine/src/core.js`)
`mat(farbe, {pat, p, sp, gl, rim, sss, em, emi})`: `sp` Glanzstärke, `gl` Glanzschärfe, `rim` Lichtkante, `sss` weiches Durchscheinen, `em`/`emi` Leuchten.

| Muster `pat` | Für |
|---|---|
| `cloth` | Pullover, Hose, Elefantenhaut (feines Gewebe) |
| `knit` | Strickmütze und Bündchen (Rippen) |
| `ground` | Boden mit zwei Farben und Relief |
| `win`, `bwin` | Hochhausfassaden |
| `jup` | Jupiter mit Sturm |
| `face` | Gesicht (macht `Hero` selber) |

Typische Werte: Haut `sp .18, gl 26, rim .56, sss .55` · Stoff `p [7,.35,.16,0], sp .05, gl 12, rim .7` · Mütze `p [20,.35,26,.3], sp .03, gl 8, rim .7`.
Weiter: `glassMat()` Helm, `puffMat(farbe)` Staub und Rauch, `glowMat(farbe)` reines Leuchten. `geo.*` Grundformen, `bake([...])` fasst viele Teile zu einem Objekt zusammen.

## 3. Licht (Objekt `L` jeder Welt)
```js
L:{ sun:V(.5,.8,.62), ang:.07,               // Richtung und Grösse der Sonne (gross = weiche Schatten)
    sunc:lin('#ffedcc',1.8),                 // Sonnenfarbe, Stärke
    zen:lin('#6aa6ff',.62), hor:lin('#cfe6ff',.55),   // Himmelslicht oben / am Horizont
    fill:lin('#8fa6dc',.11), gnd:lin('#7fae5a',.2),   // Aufhellung, Licht vom Boden
    rim:lin('#d6e8ff',.5), rd:V(-.6,.5,-.7), // Lichtkante: Farbe, Richtung
    env:lin('#e2f0ff',.85), fog:[.5,.72,.98,.0035],   // Spiegelung, Dunst (r,g,b,Dichte)
    post:{bl:.3, vg:.2, sat:1.15} }          // Bloom, dunkle Ecken, Sättigung
```
Fertige Lichter: sieben Welten in `worlds.js`, acht Zeiten in `town.js` (`ST`). Himmel: `addSky(scene,{zen,hor,gnd,stars,neb,sun,sunc,pw})`.
Jedes Bild ist der Mittelwert aus 8 Durchgängen (13 bei schneller Bewegung) mit leicht anderem Sonnenpunkt, Himmelspunkt, Zeit und Linse. Daher kommen weiche Schatten, Bewegungsunschärfe und Tiefenunschärfe.

## 4. Kamera (`engine/src/cam.js`)
```js
FR(480, {x:0, h:1.05, fov:32, gy:1290, yaw:0, roll:0, f:[0,.9,0], R:3.4})
fit(ppm, sprunghoehe)      // Massstab so klein, dass die Figur unter der Anzeige bleibt
```
Erster Wert = Pixel pro Meter (480 nah, 288 ganze Figuren, 120 Haus). `gy` = Bildzeile des Bodens, `f` und `R` = Mitte und Radius der scharfen Schatten. Für Tiefenunschärfe `ap` und `focus` ins Ergebnis schreiben.

## 5. Orte
- `world('earth' | 'jupiter' | 'mars' | 'moon' | 'pluto' | 'phobos' | 'comet')` aus `worlds.js`. Vorher in `boot` `await loadTex()` (malt Erde, Mars und Charon).
- `stage('A'…'H')` aus `town.js`: dieselbe Strassenecke im Frühling, Herbst, Winter, Sommer, Abend, Stadt, Zukunft türkis, Zukunft violett.
- `tower.js` höchster Turm · `models.js` Gelände, Gras, Baum, Wolke, Haus, Steine, Planet · `props.js` Haltestelle, Bank, Schulbus, Kinderwagen und mehr.

Jeder Ort liefert `{scene, sky, L, tick(t)}`.

## 6. Untertitel und Anzeige (`engine/src/stage.js`)
- Kommen automatisch aus `tl.json`: höchstens 3 Wörter, Poppins 700, 98 px, Bildzeile 1395, weiss mit Rand `#1b1524`, das gesprochene Wort gelb `#ffe03b` und 7 % grösser. Nicht nachbauen.
- `badge(c)` = FICTION-Schild oben rechts (`#7d43d6`). `text()` und `rr()` für eigene Anzeigen, Beispiel `hud` in `v1.js` und `v2.js`.

## 7. Ton (`kit/`)
| Datei | Aufgabe |
|---|---|
| `voice.py`, `tl_words.py` | Stimme Kokoro `am_fenrir`, Aussprache (`OV`), Wortzeiten, Lautstärke für die Lippen |
| `voice_alt.py` | Zusatzstimmen für Nebenfiguren (Setup mit `ZUSATZSTIMMEN=1`) |
| `score.py` | Musik aus `music.json`, Effekte, Mischung auf −14 LUFS |
| `sampler.py`, `instruments.py`, `dsp.py` | echte Orchesterklänge und Klangformung |
| `stsound.py`, `sfx_gen.py` | Soundeffekte |
| `stqa.py`, `hoer.py` | technische Prüfung, Hörprobe mit Spracherkennung |

Felder von `vo.json` und `music.json`: siehe `SKILL.md`, Beispiele in `beispiele/v1` und `beispiele/v2`.

## 8. Fertige Szenen
| Video | Szenen | Stimme, Zeiten, Musik |
|---|---|---|
| v1 «One Jump on Every World» (20 s, 11 Einstellungen) | `engine/src/v1.js` | `beispiele/v1/` |
| v2 «Every BLINK Costs You a YEAR» (19 s, 14 Einstellungen) | `engine/src/v2.js` | `beispiele/v2/` |
