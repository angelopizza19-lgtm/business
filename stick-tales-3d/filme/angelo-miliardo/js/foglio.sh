#!/bin/bash
# foglio.sh out n(shot-from) n(to): due istanti per inquadratura
cd "$(dirname "$0")/.."; ./js/node_modules/.bin/esbuild js/src/film.js --bundle --outfile=js/film.js --log-level=warning || exit 1
[ -s angelo/tempi.json ] && [ -z "$NEWT" ] || node -e "const{chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.setContent('<body>');await p.addScriptTag({path:'js/film.js'});require('fs').writeFileSync('angelo/tempi.json',JSON.stringify(await p.evaluate(()=>window.boot(.25))));await b.close()})()"
T=$(node -p "require('./angelo/tempi.json').filter(s=>s[0]>=$2&&s[0]<$3).flatMap(s=>(${U:-[.3,.85]}).map(u=>(s[1]+(s[2]-s[1])*u).toFixed(2))).join(',')")
rm -rf $1; node js/render.js js/film.js $1 --t $T --n 4 --s .4 --w 4 --info 0
ffmpeg -y -loglevel error -pattern_type glob -i "$1/t*.jpg" -vf "tile=3x4:padding=4" -frames:v 1 $1.jpg
