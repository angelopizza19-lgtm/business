/* node render.js <video-ordner> blatt [--n 2 | --t 1.2,3.4 | --von id --bis id]   Pruefblatt
   node render.js <video-ordner> film [--w 3]                                      ganzer Film, stumm.mp4
   node render.js <video-ordner> geraeusche                                       sfx.json
   node render.js <video-ordner> bild --t 12.3 --out datei.jpg                      ein Bild in voller Groesse */
const fs = require('fs'), path = require('path'), { spawn, spawnSync } = require('child_process');
const [dir0, what, ...r] = process.argv.slice(2), dir = path.resolve(dir0), op = (k, d) => { const i = r.indexOf('--' + k); return i < 0 ? d : r[i + 1]; };
const K = require('./core'), { make } = require('./stage'), tl = JSON.parse(fs.readFileSync(path.join(dir, 'tl.json'), 'utf8')), M = make(tl, require(path.join(dir, 'szenen.js'))), FPS = 30, N = Math.floor(tl.dur * FPS), out = op('out', path.join(dir, 'bau'));
fs.mkdirSync(path.join(dir, 'bau'), { recursive: true });
if (what === 'blatt') {
  const S = M.shots, a = op('von') ? S.findIndex((s) => s.id === op('von')) : 0, b = op('bis') ? S.findIndex((s) => s.id === op('bis')) : S.length - 1, n = +op('n', 2);
  let L = op('t') ? op('t').split(',').map((t) => [+t, '']) : S.slice(a, b + 1).flatMap((s) => [...Array(n)].map((_, k) => { const f = n === 1 ? .75 : .3 + .62 * k / (n - 1); return [s.t0 + Math.max(s.tr === 'cut' ? 0 : Math.min(s.d + .02, (s.t1 - s.t0) * .5), (s.t1 - s.t0) * f), s.id || s.i]; }));
  const cols = +op('sp', 4), w = 480, h = 270, per = cols * +op('z', 7), c = K.createCanvas(K.W, K.H), x = c.getContext('2d'); let files = 0;
  for (let q = 0; q < L.length; q += per) { const Q = L.slice(q, q + per), sh = K.createCanvas(cols * w, Math.ceil(Q.length / cols) * h), y = sh.getContext('2d'); Q.forEach(([t, id], i) => { M.frame(x, t); y.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w - 4, h - 4); y.fillStyle = '#000a'; y.fillRect((i % cols) * w, Math.floor(i / cols) * h, 150, 20); y.fillStyle = '#fff'; y.font = '15px sans-serif'; y.fillText(`${t.toFixed(1)} ${id}`, (i % cols) * w + 4, Math.floor(i / cols) * h + 15); }); const f = path.join(dir, 'bau', `blatt${files++}.jpg`); fs.writeFileSync(f, sh.toBuffer('image/jpeg', 86)); console.log(f); }
} else if (what === 'bild') { const c = K.createCanvas(K.W, K.H); M.frame(c.getContext('2d'), +op('t')); fs.writeFileSync(out, c.toBuffer('image/jpeg', 93)); }
else if (what === 'geraeusche') { fs.writeFileSync(path.join(dir, 'sfx.json'), JSON.stringify(M.sfx)); console.log(M.sfx.length, 'Geraeusche,', M.shots.length, 'Einstellungen,', tl.dur, 's, im Schnitt', (tl.dur / M.shots.length).toFixed(2), 's'); }
else if (what === 'teil') {
  const a = +op('a'), b = +op('b'), f = op('f'), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${K.W}x${K.H}`, '-r', FPS, '-i', '-', '-vf', 'eq=saturation=1.17:contrast=1.05:brightness=0.012:gamma=1.05,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', op('p', 'veryfast'), '-crf', op('crf', '18'), '-threads', '2', '-g', '60', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', f], { stdio: ['pipe', 'inherit', 'inherit'] });
  (async () => { const c = K.createCanvas(K.W, K.H), x = c.getContext('2d'); for (let i = a; i < b; i++) { M.frame(x, i / FPS); if (!ff.stdin.write(Buffer.from(c.data()))) await new Promise((q) => ff.stdin.once('drain', q)); } ff.stdin.end(); ff.on('close', (k) => process.exit(k)); })().catch((e) => { console.error(e.message); process.exit(1); });
} else if (what === 'film') {
  const w = +op('w', 3), k = w * 4, B = path.join(dir, 'bau'), t0 = Date.now(), J = [...Array(k)].map((_, i) => [Math.floor(N * i / k), Math.floor(N * (i + 1) / k), path.join(B, `t${String(i).padStart(2, '0')}.mp4`)]); let q = 0;
  Promise.all([...Array(w)].map(async () => { while (q < J.length) { const [a, b, f] = J[q++]; await new Promise((ok, no) => spawn(process.execPath, [__filename, dir, 'teil', '--a', a, '--b', b, '--f', f, '--crf', op('crf', '18'), '--p', op('p', 'veryfast')], { stdio: 'inherit' }).on('close', (c) => c ? no(new Error('Teil ' + f)) : ok())); console.log('fertig', path.basename(f), ((Date.now() - t0) / 1000).toFixed(0) + ' s'); } })).then(() => {
    fs.writeFileSync(path.join(B, 'liste.txt'), J.map((j) => `file '${j[2]}'`).join('\n')); const c = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(B, 'liste.txt'), '-c', 'copy', path.join(dir, 'stumm.mp4')], { stdio: 'inherit' }); console.log(c.status ? 'FEHLER beim Zusammenfuegen' : `FERTIG ${N} Bilder in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(c.status);
  }).catch((e) => { console.error('ABBRUCH', e.message); process.exit(1); });
}
