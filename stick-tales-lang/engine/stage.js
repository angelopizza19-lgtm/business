/* Regie: Einstellungen nach Sprechzeiten, Uebergaenge, Zusatz-Ebene (Anzeige), Geraeuschliste.
   Szenendatei: module.exports = (X) => ({ shots: [ { at:'zeile' | ['zeile','wort',versatz], id, draw(l,T,t){}, tr:'cut|wipe|iris|slide|zoom|fade|page', d:.45, s:[[cue,'pop',.6],...] } ], hud(t,shot){} })
   X = alle Funktionen aus core.js und fig.js plus T(cue) = Zeitpunkt, L(id) = Zeile, dur. */
const K = require('./core'), F = require('./fig'), Q = { ...require('./props'), ...require('./props2'), ...require('./props3') };
const { W, H } = K, norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
function make(tl, scenes) {
  const byId = Object.fromEntries(tl.lines.map((l) => [l.id, l]));
  const L = (id) => { const l = byId[id]; if (!l) throw new Error('Zeile fehlt: ' + id); return l; };
  const T = (c) => { if (typeof c === 'number') return c; if (typeof c === 'string') return L(c).s; const [id, w, off = 0, nth = 0] = c, l = L(id); if (w === null || w === undefined) return l.s + off; if (w === 'end') return l.e + off; const f = l.words.filter((x) => norm(x.w).startsWith(norm(w)))[nth]; if (!f) throw new Error(`Wort «${w}» fehlt in ${id}: ${l.t}`); return f.s + off; };
  const X = { ...K, ...F, ...Q, P: F.P, T, L, dur: tl.dur, tl, A: (t, ...c) => t - T(c.length > 1 ? c : c[0]), push: (l, D, fn, o = {}) => K.cam({ z: K.lerp(o.z0 ?? 1, o.z1 ?? 1.06, K.clamp(l / D)), x: K.lerp(o.x0 ?? o.x ?? 0, o.x1 ?? o.x ?? 0, K.ease(l / D)), y: K.lerp(o.y0 ?? o.y ?? 0, o.y1 ?? o.y ?? 0, K.ease(l / D)), sx: o.sx, sy: o.sy, r: o.r }, fn), sk: (l, a = 16, d = .5) => l > 0 && l < d ? Math.sin(l * 75) * a * (1 - l / d) : 0 }, sc = scenes(X), shots = sc.shots.map((s, i) => ({ d: .45, tr: 'cut', ...s, t0: Math.max(0, i ? T(s.at) - (s.lead ?? .06) : 0), i }));
  shots.forEach((s, i) => { s.t1 = i + 1 < shots.length ? shots[i + 1].t0 : tl.dur; if (s.t1 <= s.t0) throw new Error(`Einstellung ${s.id || i} hat keine Dauer (${s.t0} bis ${s.t1})`); });
  const A = K.createCanvas(W, H), Z = K.createCanvas(W, H), a = A.getContext('2d'), z = Z.getContext('2d');
  const one = (c, s, t) => { c.save(); c.setTransform(1, 0, 0, 1, W / 2, H / 2); c.globalAlpha = 1; K.use(c, t); try { s.draw(t - s.t0, s.t1 - s.t0, t); } catch (e) { e.message = `Einstellung ${s.id || s.i} bei ${t.toFixed(2)} s: ${e.message}`; throw e; } c.restore(); };
  function frame(c, t) {
    let i = shots.findIndex((s) => t < s.t1); if (i < 0) i = shots.length - 1; const s = shots[i], p = shots[i - 1], u = (t - s.t0) / s.d;
    if (!p || s.tr === 'cut' || u >= 1) one(c, s, t);
    else {
      one(a, p, Math.min(t, s.t0 + s.d)); one(z, s, t); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); K.use(c, t); const e = K.ease(u);
      if (s.tr === 'fade') { c.drawImage(A, 0, 0); c.globalAlpha = e; c.drawImage(Z, 0, 0); }
      else if (s.tr === 'slide' || s.tr === 'up' || s.tr === 'down') { const q = K.easeOut(u), dx = s.tr === 'slide' ? W * (s.dir || 1) : 0, dy = s.tr === 'up' ? H : s.tr === 'down' ? -H : 0; c.drawImage(A, -dx * q, -dy * q); c.drawImage(Z, dx * (1 - q), dy * (1 - q)); }
      else if (s.tr === 'zoom') { if (u < .5) { const q = 1 + K.easeIn(u * 2) * 1.6; c.translate(W / 2, H / 2); c.scale(q, q); c.drawImage(A, -W / 2, -H / 2); } else { const q = 1 + (1 - K.easeOut((u - .5) * 2)) * .5; c.translate(W / 2, H / 2); c.scale(q, q); c.drawImage(Z, -W / 2, -H / 2); } }
      else if (s.tr === 'iris') { const [ix, iy] = s.c || [0, 0]; if (u < .5) { c.fillStyle = K.PAL.ink; c.fillRect(0, 0, W, H); c.beginPath(); c.arc(W / 2 + ix, H / 2 + iy, (1 - K.easeIn(u * 2)) * 1150, 0, 6.3); c.clip(); c.drawImage(A, 0, 0); } else { c.fillStyle = K.PAL.ink; c.fillRect(0, 0, W, H); c.beginPath(); c.arc(W / 2, H / 2, K.easeIn((u - .5) * 2) * 1150, 0, 6.3); c.clip(); c.drawImage(Z, 0, 0); } }
      else { // wipe: Pinselstrich quer ueber das Bild
        c.drawImage(A, 0, 0); const x = K.lerp(-260, W + 260, e) * 1, P = [[-300, -40]]; for (let k = 0; k <= 9; k++) P.push([x + K.n1(k * 1.9, s.i) * 90 + (k % 2 ? 46 : -46), k * (H + 80) / 9 - 40]); P.push([-300, H + 40]); const flip = s.dir === -1;
        c.save(); if (flip) { c.translate(W, 0); c.scale(-1, 1); } K.clipTo(P, () => { if (flip) { c.translate(W, 0); c.scale(-1, 1); } c.drawImage(Z, 0, 0); }, { wob: 0 }); K.ink(P.slice(1, -1), { w: 26, wob: 2, tap: 0 }); c.restore(); }
      c.restore();
    }
    if (sc.hud) { c.save(); c.setTransform(1, 0, 0, 1, W / 2, H / 2); K.use(c, t); sc.hud(t, s); c.restore(); }
    c.save(); K.use(c, t); K.finish(s.fin || {}); c.restore();
  }
  // Geraeusche: aus den Einstellungen, plus Wischen bei Uebergaengen
  const sfx = []; for (const s of shots) { if (s.tr !== 'cut' && s.tr !== 'fade' && s.i) sfx.push([+(s.t0 + .02).toFixed(3), 'whoosh', s.wv ?? .4]); for (const [q, k, v = .6] of s.s || []) sfx.push([+(typeof q === 'number' ? s.t0 + q : T(q)).toFixed(3), k, v]); }
  return { shots, frame, sfx: sfx.sort((p, q) => p[0] - q[0]), T };
}
module.exports = { make };
