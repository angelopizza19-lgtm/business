/* Zeichenkern: Tinte, Gouache, Papier. Alles sieht von Hand gezeichnet aus und "zittert" wie echte Einzelbilder.
   Koordinaten: Bildmitte = 0,0, Breite 1920, Hoehe 1080 (x -960..960, y -540..540). */
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const W = 1920, H = 1080, F = path.join(__dirname, '..', 'fonts');
GlobalFonts.registerFromPath(path.join(F, 'PatrickHand-Regular.ttf'), 'Hand');
GlobalFonts.registerFromPath(path.join(F, 'CaveatBrush-Regular.ttf'), 'Brush');
GlobalFonts.registerFromPath(path.join(F, 'LuckiestGuy-Regular.ttf'), 'Fat');

const PAL = { ink: '#251f33', paper: '#f8f1e2', white: '#fffdf6', teal: '#1ea893', tealD: '#13806f', orange: '#ff7a45', orangeD: '#d9572a', yellow: '#ffd152', yellowD: '#e8a92c',
  red: '#e64b4f', redD: '#b32f3b', blue: '#4a8fe0', blueD: '#2c62b0', sky: '#aee0f2', navy: '#1b2447', night: '#121630', pink: '#f6b3bd', pinkD: '#dd7f92', green: '#74bd6b', greenD: '#4a8f4c',
  purple: '#8a66b8', purpleD: '#5f4389', skin: '#ffe9d3', skinD: '#f2c9a6', grey: '#9aa0b5', greyD: '#6d728a', brown: '#a8744a', brownD: '#7b4f30', sand: '#eed9a6', hoodie: '#959ab0', hoodieD: '#737890' };

let C = null, now = 0, B = 0;                        // Zeichenflaeche, Zeit, Zitter-Bild
const S = { boil: 8, wob: 1.25 };
const use = (ctx, t) => { C = ctx; now = t; B = Math.floor(t * S.boil + 1e-6) % 4; };
const ctx = () => C, time = () => now;

/* ---------- Rechnen ---------- */
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3), easeIn = (u) => Math.pow(clamp(u), 3);
const back = (u, k = 1.9) => { u = clamp(u) - 1; return u * u * ((k + 1) * u + k) + 1; };
const seg = (t, a, b) => clamp((t - a) / (b - a));                    // Anteil von t zwischen a und b
const pop = (t, a, d = .38) => t < a ? 0 : back((t - a) / d);        // federt herein
const spring = (t, f = 3, k = 5) => t < 0 ? 0 : 1 - Math.exp(-k * t) * Math.cos(t * f * 2 * Math.PI);
const hash = (n) => { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const n1 = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + s * 57.3), hash(i + 1 + s * 57.3), u) * 2 - 1; };
const wob = (t, f = 1, s = 0) => n1(t * f, s + 91);                  // weiches Schwanken -1..1
const mixc = (a, b, u) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), A = p(a), Z = p(b); return '#' + A.map((v, i) => Math.round(lerp(v, Z[i], clamp(u))).toString(16).padStart(2, '0')).join(''); };

/* ---------- Punkte ---------- */
function samp(P, closed, poly) {
  const o = [], n = P.length;
  if (n < 2) return P.slice();
  if (poly || n === 2) {
    const m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / 16)); for (let j = 0; j < k; j++) o.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); }
    if (!closed) o.push(P[n - 1].slice(0, 2)); return o;
  }
  const g = (i) => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)], m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.min(40, Math.round(d / 11)));
    for (let j = 0; j < k; j++) { const u = j / k, u2 = u * u, u3 = u2 * u; o.push([0, 1].map((c) => .5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); }
  }
  if (!closed) o.push(P[n - 1].slice(0, 2)); return o;
}
const shake = (D, seed, amp) => amp ? D.map(([x, y], i) => [x + n1(i * .33 + B * 13.7, seed) * amp, y + n1(i * .33 + B * 13.7, seed + 40) * amp]) : D;
const trace = (D, closed) => { C.beginPath(); D.forEach((p, i) => i ? C.lineTo(p[0], p[1]) : C.moveTo(p[0], p[1])); if (closed) C.closePath(); };

/* ---------- Tintenstrich mit Druck: duenn an den Enden, lebendig in der Mitte ---------- */
function stroke(D, o = {}) {
  const w = o.w ?? 6, seed = o.seed ?? 1, closed = o.closed, tap = closed ? 0 : (o.tap ?? .16), n = D.length; if (n < 2) return;
  C.fillStyle = o.c || PAL.ink; const ga = C.globalAlpha; C.globalAlpha *= o.a ?? 1;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = D[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = D[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const u = i / (n - 1), e = tap ? Math.min(1, .38 + .62 * Math.min(u, 1 - u) / tap) : 1, h = w / 2 * e * (1 + .2 * n1(i * .21 + B * 5, seed + 9));
    L.push([D[i][0] - dy * h, D[i][1] + dx * h]); R.push([D[i][0] + dy * h, D[i][1] - dx * h]);
  }
  C.beginPath();
  if (closed) { L.forEach((p, i) => i ? C.lineTo(...p) : C.moveTo(...p)); C.closePath(); R.reverse().forEach((p, i) => i ? C.lineTo(...p) : C.moveTo(...p)); C.closePath(); C.fill('evenodd'); }
  else { C.moveTo(...L[0]); for (let i = 1; i < n; i++) C.lineTo(...L[i]); C.arc(D[n - 1][0], D[n - 1][1], Math.hypot(L[n - 1][0] - D[n - 1][0], L[n - 1][1] - D[n - 1][1]), 0, 6.3); for (let i = n - 1; i >= 0; i--) C.lineTo(...R[i]); C.closePath(); C.fill(); C.beginPath(); C.arc(D[0][0], D[0][1], Math.hypot(L[0][0] - D[0][0], L[0][1] - D[0][1]), 0, 6.3); C.fill(); }
  C.globalAlpha = ga;
}
/* ink: offene Linie. o.p = 0..1 zeichnet sie nach und nach */
function ink(P, o = {}) { let D = shake(samp(P, false, o.poly), o.seed ?? 1, (o.wob ?? S.wob)); if (o.p !== undefined) { if (o.p <= 0) return; D = D.slice(0, Math.max(2, Math.ceil(D.length * clamp(o.p)))); } stroke(D, o); }
/* shape: gefuellte Form. fill, sh = Schattenfarbe, sd = Schattenversatz, ink = Strichfarbe/false, w, hatch, off = Farbe verrutscht wie beim Druck */
function shape(P, o = {}) {
  const D = shake(samp(P, true, o.poly), o.seed ?? 1, o.wob ?? S.wob);
  if (o.fill) {
    const of = o.off ?? 0; C.save(); if (of) C.translate(of, of); trace(D, true); C.globalAlpha *= o.fa ?? 1;
    if (o.sh) { C.fillStyle = o.sh; C.fill(); C.clip(); const [sx, sy] = o.sd || [-12, -10]; C.translate(sx, sy); trace(D, true); C.fillStyle = o.fill; C.fill(); C.translate(-sx, -sy); }
    else { C.fillStyle = o.fill; C.fill(); if (o.hatch || o.in) C.clip(); }
    if (o.in) o.in();
    C.restore();
    if (o.hatch) { C.save(); trace(D, true); C.clip(); hatch(D, o.hatch, o.seed ?? 1); C.restore(); }
  }
  if (o.ink !== false) stroke(D, { ...o, c: o.ink || PAL.ink, closed: true, a: 1 });
}
function hatch(D, o, seed) {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of D) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
  const { gap = 16, w = 2.5, c: col = PAL.ink, a: al = .28, from = .55, to = 1.05, ang = -.8 } = o === true ? {} : o, hh = d - c;
  for (let x = lerp(a, b, from); x < lerp(a, b, to); x += gap) { const j = n1(x * .1 + B * 3, seed) * 4; ink([[x + j, d + 4], [x + hh * .5 * -ang + j, c + hh * .3]], { w, c: col, a: al, wob: .8, tap: .3, seed: x | 0 }); }
}
/* ---------- Grundformen ---------- */
const pts = {
  ell: (x, y, rx, ry = rx, rot = 0, k = 14) => [...Array(k)].map((_, i) => { const a = i / k * 2 * Math.PI, X = Math.cos(a) * rx, Y = Math.sin(a) * ry; return [x + X * Math.cos(rot) - Y * Math.sin(rot), y + X * Math.sin(rot) + Y * Math.cos(rot)]; }),
  blob: (x, y, r, am = .14, seed = 1, k = 12, ry = r) => [...Array(k)].map((_, i) => { const a = i / k * 2 * Math.PI, q = 1 + am * n1(i * 1.7, seed); return [x + Math.cos(a) * r * q, y + Math.sin(a) * ry * q]; }),
  rect: (x, y, w, h, r = 0) => r ? [[x + r, y], [x + w - r, y], [x + w - r * .3, y + r * .3], [x + w, y + r], [x + w, y + h - r], [x + w - r * .3, y + h - r * .3], [x + w - r, y + h], [x + r, y + h], [x + r * .3, y + h - r * .3], [x, y + h - r], [x, y + r], [x + r * .3, y + r * .3]] : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]],
  star: (x, y, r, k = 5, inn = .45, rot = -Math.PI / 2) => [...Array(k * 2)].map((_, i) => { const a = rot + i * Math.PI / k, q = i % 2 ? r * inn : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }),
  arc: (x, y, r, a0, a1, k = 14, ry = r) => [...Array(k + 1)].map((_, i) => { const a = lerp(a0, a1, i / k); return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; }),
};
const ell = (x, y, rx, ry, o = {}) => shape(pts.ell(x, y, rx, ry, o.rot || 0, Math.max(10, Math.min(40, Math.round((rx + ry) / 14)))), o);
const circ = (x, y, r, o) => ell(x, y, r, r, o);
const rect = (x, y, w, h, o = {}) => shape(pts.rect(x, y, w, h, o.r || 0), { poly: true, ...o });
const poly = (P, o = {}) => shape(P, { poly: true, ...o });
const line = (x0, y0, x1, y1, o = {}) => ink([[x0, y0], [x1, y1]], o);
const dot = (x, y, r, c = PAL.ink) => { C.fillStyle = c; C.beginPath(); C.arc(x, y, Math.max(0, r), 0, 6.3); C.fill(); };
const arrow = (P, o = {}) => { const p = o.p ?? 1; if (p <= 0) return; ink(P, { w: 8, ...o, p: Math.min(1, p / .75), tap: .05 }); if (p > .7) { const D = samp(P, false, o.poly), e = D[D.length - 1], q = D[Math.max(0, D.length - 5)], a = Math.atan2(e[1] - q[1], e[0] - q[0]), s = (o.head || Math.max(34, (o.w || 8) * 2.7)) * ease((p - .7) / .3); for (const k of [-1, 1]) ink([[e[0], e[1]], [e[0] - Math.cos(a + k * .55) * s, e[1] - Math.sin(a + k * .55) * s]], { w: o.w || 8, c: o.c, tap: .1, seed: 3 + k }); } };

/* ---------- Gruppen ---------- */
function at(x, y, o, fn) { if (typeof o === 'function') { fn = o; o = {}; } const s = o.s ?? 1, sx = o.sx ?? s, sy = o.sy ?? s; if (!sx || !sy) return; C.save(); C.translate(x, y); if (o.r) C.rotate(o.r); C.scale(sx, sy); if (o.a !== undefined) C.globalAlpha *= clamp(o.a); fn(); C.restore(); }
function clipTo(P, fn, o = {}) { C.save(); trace(shake(samp(P, true, o.poly), o.seed ?? 1, o.wob ?? S.wob), true); C.clip(); fn(); C.restore(); }

/* ---------- Schrift ---------- */
const FONT = { hand: 'Hand', brush: 'Brush', fat: 'Fat' };
function txt(s, x, y, o = {}) {
  const z = o.size ?? 64, f = FONT[o.f || 'brush'], jit = o.jit ?? 1; s = String(s); C.save(); C.translate(x, y); if (o.r) C.rotate(o.r); if (o.s !== undefined) { if (!(o.s > 0)) { C.restore(); return 0; } C.scale(o.s, o.s); } if (o.a !== undefined) C.globalAlpha *= clamp(o.a);
  C.font = `${z}px ${f}`; C.textBaseline = 'middle'; C.textAlign = 'left'; C.lineJoin = 'round';
  const L = s.split('\n'), lh = z * (o.lh || 1.02); let max = 0;
  L.forEach((ln, li) => {
    const ch = [...ln], ws = ch.map((c) => C.measureText(c).width + (o.sp || 0)), tot = ws.reduce((a, b) => a + b, 0); max = Math.max(max, tot);
    let X = o.al === 'l' ? 0 : o.al === 'r' ? -tot : -tot / 2; const Y = (li - (L.length - 1) / 2) * lh, show = o.p === undefined ? ch.length : Math.floor(o.p * ch.length + .001);
    const draw = (mode) => { let q = X; ch.forEach((c, i) => { if (i < show && c !== ' ') { C.save(); C.translate(q + ws[i] / 2, Y + n1(i * 3.1 + B * 2, 5) * z * .012 * jit); C.rotate(n1(i * 2.3 + B * 2, 8) * .022 * jit); if (mode) C.strokeText(c, -ws[i] / 2, 0); else C.fillText(c, -ws[i] / 2, 0); C.restore(); } q += ws[i]; }); };
    if (o.out) { C.strokeStyle = o.out; C.lineWidth = o.ow || z * .2; draw(true); }
    C.fillStyle = o.c || PAL.ink; draw(false);
  });
  C.restore(); return max;
}
const width = (s, z, f = 'brush') => { C.font = `${z}px ${FONT[f]}`; return C.measureText(s).width; };
/* Etikett: Papierstreifen mit Schrift */
function tag(s, x, y, o = {}) { const z = o.size || 52, w = Math.max(...String(s).split('\n').map((l) => width(l, z, o.f || 'hand'))) + z * .9, n = String(s).split('\n').length, h = z * (1.05 * n + .42); at(x, y, { s: o.s ?? 1, r: o.r || 0, a: o.a }, () => { if (o.shadow !== false) rect(-w / 2 + 7, -h / 2 + 9, w, h, { fill: '#251f33', fa: .2, ink: false, r: 14 }); rect(-w / 2, -h / 2, w, h, { fill: o.fill || PAL.white, r: 14, w: 5, seed: 4, ...(o.box || {}) }); txt(s, 0, z * .03, { size: z, f: o.f || 'hand', c: o.c || PAL.ink, p: o.p }); }); }

/* ---------- Papier und Korn ---------- */
let _grain, _wash, _vig;
function textures() {
  if (_grain) return; let zz = 7; const R = (n) => hash(n * 1.37 + 5);
  _grain = createCanvas(W, H); let g = _grain.getContext('2d'), im = g.createImageData(W, H), d = im.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { zz = (zz * 1664525 + 1013904223) >>> 0; const a = zz / 4294967296, v = 241 + a * 14; d[i] = v; d[i + 1] = v; d[i + 2] = v - 3; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); g.globalAlpha = .5; g.filter = 'blur(1px)'; g.drawImage(_grain, .7, .4); g.filter = 'none'; g.globalAlpha = .075; g.strokeStyle = '#8a7a5c'; for (let i = 0; i < 900; i++) { const x = R(i) * W, y = R(i + .3) * H, a = R(i + .7) * 6.3; g.lineWidth = .6 + R(i + .1); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14, x + Math.cos(a + .6) * 26, y + Math.sin(a + .6) * 26); g.stroke(); }
  _wash = createCanvas(W / 4, H / 4); g = _wash.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { const x = R(i + 9) * W / 4, y = R(i + 9.4) * H / 4, r = 30 + R(i + 9.8) * 90, q = g.createRadialGradient(x, y, 0, x, y, r); const v = i % 2 ? '120,105,90' : '255,255,255'; q.addColorStop(0, `rgba(${v},.04)`); q.addColorStop(.6, `rgba(${v},.022)`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  _vig = createCanvas(W / 4, H / 4); g = _vig.getContext('2d'); const q = g.createRadialGradient(W / 8, H / 8, H / 9, W / 8, H / 8, W / 7.2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(196,186,208,1)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
}
function finish(o = {}) { textures(); C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = 'multiply'; C.drawImage(_wash, 0, 0, W, H); if (o.vig !== false) { C.globalAlpha = o.vig ?? .5; C.drawImage(_vig, 0, 0, W, H); C.globalAlpha = 1; } C.drawImage(_grain, 0, 0); C.restore(); }

/* ---------- Kamera ---------- */
function cam(o, fn) { C.save(); C.translate(o.sx || 0, o.sy || 0); if (o.r) C.rotate(o.r); const z = o.z ?? 1; C.scale(z, z); C.translate(-(o.x || 0), -(o.y || 0)); fn(); C.restore(); }
function bg(c, c2) { C.save(); C.setTransform(1, 0, 0, 1, 0, 0); if (c2) { const g = C.createLinearGradient(0, 0, 0, H); if (Array.isArray(c2)) { g.addColorStop(0, c); c2.forEach(([p, k]) => g.addColorStop(p, k)); } else { g.addColorStop(0, c); g.addColorStop(1, c2); } C.fillStyle = g; } else C.fillStyle = c; C.fillRect(0, 0, W, H); C.restore(); }
const glow = (x, y, r, c, a = .5) => { const g = C.createRadialGradient(x, y, 0, x, y, r), h = (k) => c + Math.round(clamp(k) * 255).toString(16).padStart(2, '0'); g.addColorStop(0, h(a)); g.addColorStop(.5, h(a * .35)); g.addColorStop(1, h(0)); C.fillStyle = g; C.fillRect(x - r, y - r, 2 * r, 2 * r); };

module.exports = { W, H, PAL, S, use, ctx, time, boilNo: () => B, createCanvas, clamp, lerp, ease, easeOut, easeIn, back, seg, pop, spring, hash, n1, wob, mixc, samp, ink, stroke, shape, hatch, pts, ell, circ, rect, poly, line, dot, arrow, at, clipTo, txt, width, tag, finish, cam, bg, glow };
