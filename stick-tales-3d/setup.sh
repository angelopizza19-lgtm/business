#!/bin/bash
# Einmal pro Sitzung: bash setup.sh [Zielordner]   (Standard: ./st3d)
# Kopiert Engine + Ton-Werkzeuge und laedt freie Daten (three.js, Kokoro-Stimme, VSCO-2-CE-Orchester).
# ST3D_DL=/pfad/zu/dl nutzt schon geladene Daten.
set -e
H="$(cd "$(dirname "$0")" && pwd)"; Z="${1:-$PWD/st3d}"; mkdir -p "$Z"/{js/src,kit/snd}; [ -e "$Z/dl" ] || mkdir "$Z/dl"; Z="$(cd "$Z" && pwd)"
cp -n "$H"/engine/*.* "$Z/js/"; cp -n "$H"/engine/src/*.js "$Z/js/src/"; cp -n "$H"/kit/* "$Z/kit/"; cp "$H/st3d.sh" "$Z/"
for v in v1 v2; do mkdir -p "$Z/$v"; cp -n "$H/beispiele/$v/"* "$Z/$v/"; done
if [ -n "$ST3D_DL" ] && [ ! -L "$Z/dl" ] && [ "$ST3D_DL" != "$Z/dl" ]; then rmdir "$Z/dl" && ln -s "$ST3D_DL" "$Z/dl"; fi
(cd "$Z/js" && npm ci --silent --no-audit --no-fund) & P1=$!
([ -d "$Z/venv" ] || python3 -m venv "$Z/venv"; "$Z/venv/bin/pip" install -q numpy==2.5.5 scipy==1.18.1 onnxruntime==1.32.0 pillow==13.0.0 sherpa-onnx==2.0.4 || { echo "Hinweis: feste Python-Versionen passen hier nicht, nehme die neuesten"; "$Z/venv/bin/pip" install -q numpy scipy onnxruntime pillow sherpa-onnx; }) & P2=$!
# Quellen auf genau den Stand holen, mit dem die Videos gebaut wurden
holen(){ git init -q "$1"; git -C "$1" fetch -q --depth 1 "$2" "$3"; }
pruef(){ echo "$1  $2" | sha256sum -c --quiet - || { rm -f "$2"; echo "FEHLER: $2 ist beschaedigt, Setup nochmals starten"; exit 1; }; }
cd "$Z/dl"; mkdir -p kokoro; R=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
for f in kokoro-v1.0.onnx voices-v1.0.bin; do [ -s kokoro/$f ] || { curl -fsSL --retry 3 -o kokoro/$f.teil $R/$f && mv kokoro/$f.teil kokoro/$f; }; done
pruef 7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5 kokoro/kokoro-v1.0.onnx; pruef bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d kokoro/voices-v1.0.bin
[ -s kokoro-onnx/LICENSE ] || { holen kokoro-onnx https://github.com/thewh1teagle/kokoro-onnx.git 41d70e032546ff4de48603a2ce2cbc95983baa76 && git -C kokoro-onnx checkout -q FETCH_HEAD; }
[ -s misaki/misaki/data/us_silver.json ] || { holen misaki https://github.com/hexgrad/misaki.git fba1236595f2d2bf21d414ba6e57d25256afada3 && git -C misaki checkout -q FETCH_HEAD; }
cp misaki/misaki/data/us_gold.json misaki/misaki/data/us_silver.json "$Z/kit/snd/"
if [ ! -d VSCO-2-CE/Percussion ]; then git init -q VSCO-2-CE; cd VSCO-2-CE; git remote add origin https://github.com/sgossner/VSCO-2-CE.git 2>/dev/null || true; git config remote.origin.promisor true; git config remote.origin.partialclonefilter blob:none
git fetch -q --depth 1 --filter=blob:none origin 440300901dfe9275fd84e0b7763af1f8443ae62e
git sparse-checkout set --no-cone '/Strings/Violin Section/Pizz/' '/Strings/Violin Section/Spic/' '/Strings/Violin Section/Trem/' '/Strings/Viola Section/pizz/' '/Strings/Cello Section/pizzT/' '/Strings/Cello Section/spic/' '/Strings/Solo Contrabass/Pizz/' '/Strings/Harp/' '/Woodwinds/Bassoon/stac/' '/Woodwinds/Clarinet/stac/' '/Woodwinds/Flute/stac/' '/Woodwinds/Oboe/Stacc/' '/Percussion/' '/Brass/Tuba/stac/' '/Brass/OldTrombone/Fall/' '/Brass/F Horn/stac/' '/Miscellania Raw/Misc 1/glass*' '/Miscellania Raw/Misc 2/' '/VSCO 1 Percussion/varWood/' '/LICENSE'; git checkout -q FETCH_HEAD; cd ..; fi
# Spracherkennung fuer die Hoerprobe (Whisper base.en, 200 MB); ohne sie laeuft alles andere auch
if [ ! -s "$Z/dl/asr/sherpa-onnx-whisper-base.en/base.en-tokens.txt" ]; then mkdir -p "$Z/dl/asr"; w="$Z/dl/asr/w.tar.bz2"
curl -fsSL --retry 3 -o "$w" https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-base.en.tar.bz2 && echo "475bc7052ce299c007f6d5d5407ba8601f819a2867f6eecee510ed17df581542  $w" | sha256sum -c --quiet - && tar xjf "$w" -C "$Z/dl/asr" || echo "Hinweis: Modell fuer die Hoerprobe nicht geladen"; rm -f "$w"; fi
# Zusatzstimmen fuer Nebenfiguren (kit:0..7, sup:0..9), nur mit ZUSATZSTIMMEN=1
if [ -n "$ZUSATZSTIMMEN" ]; then mkdir -p "$Z/dl/tts"; cd "$Z/dl/tts"; B=https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models
for f in kitten-mini-en-v0_8 sherpa-onnx-supertonic-3-tts-int8-2026-05-11; do [ -d x_$f ] || { curl -fsSL -o $f.tar.bz2 $B/$f.tar.bz2 && mkdir -p x_$f && tar xjf $f.tar.bz2 -C x_$f; }; done; fi
wait $P1; wait $P2
node -e "require('playwright')" 2>/dev/null || echo "ACHTUNG: Playwright/Chromium fehlt. Ohne Browser kein Rendern."
echo "BEREIT: $Z"
