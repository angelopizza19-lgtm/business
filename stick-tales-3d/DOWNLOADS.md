# Programme und Downloads

Stand: 24.12.2026. Nichts davon braucht ein Konto, ein Passwort oder einen Schlüssel.

## Muss vorher da sein
| Programm | Getestet mit | Adresse |
|---|---|---|
| bash, git, curl, tar, bzip2, sha256sum | aus Ubuntu | – |
| Node.js | 22.24.0 | https://nodejs.org |
| Python 3 (mit venv) | 3.13.18 | https://www.python.org |
| ffmpeg mit `libx264` und `rubberband` | 6.1.1 | https://ffmpeg.org (Ubuntu: `apt-get install -y ffmpeg`) |
| Playwright (Node) | 1.63.0 | https://www.npmjs.com/package/playwright |
| Chromium für Playwright | 159.0.8154.112 (Revision 1243) | lädt Playwright von https://cdn.playwright.dev |

In Claude-Cloud-Sitzungen sind Node, Playwright und Chromium normalerweise schon eingerichtet. **Dort nicht nochmals installieren.** Fehlt Playwright auf einem anderen Rechner:
```bash
npm install -g playwright@1.63.0
```
```bash
npx playwright@1.63.0 install --with-deps chromium
```
Findet `st3d.sh` das Paket dann nicht, vorher setzen:
```bash
export NODE_PATH=$(npm root -g)
```

## Im Ordner `offline` (kein npm, kein PyPI nötig)
Für Linux x86_64 und Python 3.13. Unveränderte Originaldateien, `setup.sh` prüft sie mit `offline/SHA256SUMS`. Zusammen 113 MB, Lizenztexte in `offline/lizenzen`.

| Was | Version | Ursprung | Grösse | Lizenz |
|---|---|---|---|---|
| three.js (nur die 4 benutzten Dateien) | 0.188.0 | https://registry.npmjs.org/three | 2.2 MB | MIT |
| topojson-client | 3.1.0 | https://registry.npmjs.org/topojson-client | klein | ISC |
| world-atlas (nur `land-110m.json`) | 2.0.2 | https://registry.npmjs.org/world-atlas | 55 KB | ISC |
| esbuild für Linux x64 | 0.28.2 | https://registry.npmjs.org/esbuild | 11.4 MB | MIT |
| numpy | 2.5.5 | https://pypi.org/project/numpy/ | 15.7 MB | BSD |
| scipy | 1.18.1 | https://pypi.org/project/scipy/ | 35.3 MB | BSD |
| onnxruntime | 1.32.0 | https://pypi.org/project/onnxruntime/ | 27.8 MB | MIT |
| pillow | 13.0.0 | https://pypi.org/project/pillow/ | 7.1 MB | MIT-CMU |
| sherpa-onnx | 2.0.4 | https://pypi.org/project/sherpa-onnx/ | 5.2 MB | Apache-2.0 |
| sherpa-onnx-core (Abhängigkeit) | 2.0.4 | https://pypi.org/project/sherpa-onnx-core/ | 11.8 MB | Apache-2.0 |
| protobuf (Abhängigkeit) | 7.37.1 | https://pypi.org/project/protobuf/ | 0.4 MB | BSD |
| flatbuffers (Abhängigkeit) | 26.12.11 | https://pypi.org/project/flatbuffers/ | klein | Apache-2.0 |
| packaging (Abhängigkeit) | 26.4 | https://pypi.org/project/packaging/ | 0.1 MB | Apache-2.0 / BSD |

Passt `offline` nicht zum Rechner, nimmt `setup.sh` dieselben Versionen von npm und PyPI.

## Lädt `setup.sh` von GitHub
| Was | Version oder Stand | Adresse | Grösse | Lizenz |
|---|---|---|---|---|
| Kokoro-Stimmmodell | v1.0, SHA-256 `7d5df8ec…36a6c5` | https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx | 326 MB | Apache-2.0 |
| Kokoro-Stimmen | v1.0, SHA-256 `bca610b8…1fbf7d` | https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin | 28 MB | Apache-2.0 |
| kokoro-onnx (Lautliste) | Commit `41d70e0` | https://github.com/thewh1teagle/kokoro-onnx | 1 MB | MIT |
| misaki (Aussprache) | Commit `fba1236` | https://github.com/hexgrad/misaki | 21 MB | Apache-2.0 |
| VSCO-2-CE (Orchester) | Commit `4403009` | https://github.com/sgossner/VSCO-2-CE | 951 MB auf der Platte | CC0 |
| Whisper base.en (Hörprobe) | SHA-256 `475bc705…581542` | https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-base.en.tar.bz2 | 209 MB, entpackt 433 MB | MIT |

Volle Prüfsummen und Commits stehen in `setup.sh`. Nach dem Setup belegt der Arbeitsordner rund 2.1 GB.

Nur mit `ZUSATZSTIMMEN=1` (Nebenfiguren, für v1 und v2 nicht nötig): `kitten-mini-en-v0_8` und `sherpa-onnx-supertonic-3-tts-int8-2026-05-11` von https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models

## Liegt bei
Schrift Poppins 700 und 800 (OFL, `engine/LICENSE-Poppins-OFL.txt`), Teile des Ton-Werkzeugs (MIT, `kit/LICENSE-MIT-mromidev.txt`).

## Netzwerk
Erreichbar sein müssen nur `github.com` und `release-assets.githubusercontent.com`. `registry.npmjs.org`, `pypi.org` und `files.pythonhosted.org` dürfen gesperrt sein, solange `offline` zum Rechner passt. Ohne vorhandenen Browser zusätzlich `cdn.playwright.dev`.

Getestet am 24.12.2026 mit gesperrtem npm und PyPI: Setup endet mit `BEREIT`, die 6 Vergleichsbilder stimmen praktisch pixelgenau, Stimme und Ton laufen.

## Dateien über 50 MB
Im Repo: **keine** (grösste Datei: scipy, 35.3 MB). Nach dem Setup im Arbeitsordner, alle automatisch geladen und nicht ins Repo gehörend:

| Datei | Grösse |
|---|---|
| `dl/VSCO-2-CE/.git/objects/pack/*.pack` | 345 MB |
| `dl/kokoro/kokoro-v1.0.onnx` | 326 MB |
| `dl/asr/…/base.en-decoder.onnx` | 197 MB |
| `dl/asr/…/base.en-decoder.int8.onnx` | 131 MB |
| `dl/asr/…/base.en-encoder.onnx` | 95 MB |

## Wie lange dauert ein Video?
Gemessen auf einem Rechner mit 4 Prozessorkernen, ohne Grafikkarte, in 1080x1920 mit 30 Bildern pro Sekunde:

| Schritt | Zeit |
|---|---|
| Setup, frisch, mit gesperrtem npm und PyPI | 1 Min. 39 s |
| Bilder von v1 (604 Bilder, 20 s Video) | 17 Min. |
| Bilder von v2 (558 Bilder, 19 s Video) | 21 Min. (es liefen andere Arbeiten nebenher) |
| Volltest aus frischer Kopie: Bilder von v2 | 11 Min. 52 s |
| Volltest: Musik, Mischung, Prüfung, Hörprobe | 1 Min. 12 s |

