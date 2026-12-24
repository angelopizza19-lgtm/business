# Programme und Downloads

Stand: 24.12.2026. `setup.sh` lädt alles unter «Automatisch» in genau diesen Versionen. Nichts davon braucht ein Konto, ein Passwort oder einen Schlüssel.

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

## Automatisch durch `setup.sh`
| Was | Version oder Stand | Adresse | Grösse | Lizenz |
|---|---|---|---|---|
| three.js | 0.188.0 | https://registry.npmjs.org/three | npm zusammen 41 MB | MIT |
| esbuild | 0.28.2 | https://registry.npmjs.org/esbuild | | MIT |
| topojson-client | 3.1.0 | https://registry.npmjs.org/topojson-client | | ISC |
| world-atlas (Kontinente) | 2.0.2 | https://registry.npmjs.org/world-atlas | | ISC |
| numpy | 2.5.5 | https://pypi.org/project/numpy/ | Python zusammen 338 MB | BSD |
| scipy | 1.18.1 | https://pypi.org/project/scipy/ | | BSD |
| onnxruntime | 1.32.0 | https://pypi.org/project/onnxruntime/ | | MIT |
| pillow | 13.0.0 | https://pypi.org/project/pillow/ | | MIT-CMU |
| sherpa-onnx | 2.0.4 | https://pypi.org/project/sherpa-onnx/ | | Apache-2.0 |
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
Erreichbar sein müssen: `github.com`, `release-assets.githubusercontent.com`, `objects.githubusercontent.com`, `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org`. Nur ohne vorhandenen Browser zusätzlich `cdn.playwright.dev`.

## Dateien über 50 MB
Im Repo: **keine**. Nach dem Setup im Arbeitsordner, alle automatisch geladen und nicht ins Repo gehörend:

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
| Setup mit allen Downloads | 1 Min. 38 s |
| Bilder von v1 (604 Bilder, 20 s Video) | 17 Min. |
| Bilder von v2 (558 Bilder, 19 s Video) | 21 Min. (es liefen andere Arbeiten nebenher) |
| Volltest aus frischer Kopie: Bilder von v2 | 11 Min. 52 s |
| Volltest: Musik, Mischung, Prüfung, Hörprobe | 1 Min. 12 s |

