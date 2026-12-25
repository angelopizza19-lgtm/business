# Angelo e il miliardo

Film 3D cartoon, 16:9, 1920x1080, 24 fps, circa 2:11, in italiano (Cumbandonio parla in dialetto irpino).
Personaggi e storia inventati.

Rigenerare:
1. `stick-tales-3d/setup.sh` crea la cartella di lavoro `st3d/`; copiarci sopra `js/`, `kit/` e `angelo/`.
   Voci italiane: Kokoro (Apache-2.0, già scaricato da setup.sh) con fonemi italiani di espeak-ng:
   `venv/bin/pip install espeakng-loader`. Il dialetto è scritto in fonemi in `angelo/mkvo.py` (IRP).
2. Voci: `venv/bin/python angelo/mkvo.py`, poi musica: `venv/bin/python angelo/mkmus.py`.
3. `js/node_modules/.bin/esbuild js/src/film.js --bundle --outfile=js/film.js`
4. `node js/render24.js js/film.js angelo/f --range 0:3145 --n 5 --s 1 --w 4 --q .95 --info 0 --skip`
5. Unire i fotogrammi con ffmpeg (24 fps), poi
   `venv/bin/python kit/score_it.py angelo/music.json angelo/tl.json angelo/vo.wav muto.mp4 finale.mp4`

I tempi delle scene vengono da `angelo/tl.json`: se cambiano le voci, rifare anche il rendering.

## Voci realistiche (versione finale)
Qwen3-TTS 1.7B (Apache-2.0, da huggingface.co). `casting.py` e `casting2.py` creano le voci da una descrizione,
`battute.py` (Angelo, Mattia) e `battute3.py` (narratore, Cumbandonio) registrano le battute con i campioni in `voci/`
(voci sintetiche, nessuna persona reale). `mkvo2.py si` sceglie le prese migliori e scrive `vo.wav` e `tl.json`
SENZA cambiare velocita: accelerare le voci le rende elettroniche. Poi `mkmus.py`, bundle e rendering.
Le battute finali sono in `voci/battute/`. Installazione: `pip install torch qwen-tts==0.1.1 transformers==4.57.3`.
