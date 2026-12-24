#!/bin/bash
# bash st3d.sh <schritt> <video> [zeiten]    video = Ordner mit vo.json + music.json, Szene = js/src/<video>.js
#   stimme v3            vo.json -> vo.wav + tl.json, zeigt alle Wortzeiten
#   bild v3 0.1,1.5,3    Standbilder zu diesen Sekunden -> v3/bild/_sheet.jpg
#   vorschau v3          jedes 3. Bild klein, ca. 1 Min. -> v3/vorschau/_sheet.jpg
#   render v3            alle Bilder voll (1080x1920), fortsetzbar. Im Hintergrund starten!
#   ton v3               Bilder + Stimme + Musik + SFX -> v3/final.mp4, danach QA in v3/qa und Hoerprobe
set -e
Z="$(cd "$(dirname "$0")" && pwd)"; S=$1; V=$2; cd "$Z"; PY="$Z/venv/bin/python"; W=${W:-$(nproc)}
[ -n "$V" ] || { sed -n 2,8p "$0"; exit 2; }
[ "$S" = stimme ] || [ -s "$V/tl.json" ] || { echo "Zuerst die Stimme bauen: bash st3d.sh stimme $V"; exit 1; }
dauer(){ node -p "Math.floor(require('$Z/$V/tl.json').dur*30)"; }
bau(){ (cd js && ./node_modules/.bin/esbuild src/$V.js --bundle --outfile=$V.js --log-level=warning); }
case $S in
 stimme) $PY kit/voice.py $V/vo.json $V/vo.wav $V/tl.json; node -e "const T=require('$Z/$V/tl.json');T.sents.forEach((s,i)=>console.log(i+': '+s.words.map(w=>w.w+' '+w.s.toFixed(2)).join(' | ')));console.log('Dauer',T.dur)";;
 bild) bau; rm -rf "$V/bild"; node js/render.js js/$V.js $V/bild --t $3 --n 4 --s .5 --w $W --info 0; $PY js/sheet.py $V/bild 6 330;;
 vorschau) bau; rm -rf "$V/vorschau"; node js/render.js js/$V.js $V/vorschau --range 0:$(dauer):3 --n 1 --s .25 --w $W --info 0; $PY js/sheet.py $V/vorschau 16 122;;
 render) bau; cp js/$V.js $V/fertig.js; node js/render.js $V/fertig.js $V/f --range 0:$(dauer) --n 8 --s 1 --w $W --q .95 --info 0 --skip;;
 ton) n=$(ls $V/f | wc -l); [ "$n" = "$(dauer)" ] || { echo "Es fehlen Bilder: $n von $(dauer). Erst render."; exit 1; }
  ffmpeg -y -loglevel error -framerate 30 -i $V/f/f%05d.jpg -c:v libx264 -preset medium -crf 16 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 $V/stumm.mp4
  $PY -W ignore kit/score.py $V/music.json $V/tl.json $V/vo.wav $V/stumm.mp4 $V/final.mp4; $PY kit/stqa.py $V/final.mp4 $V/qa || true; $PY kit/hoer.py $V/final.mp4 $V/tl.json;;
 *) sed -n 2,8p "$0"; exit 2;;
esac
