/* Malkern fuer Bilderbuecher: Gouache-Flaechen mit gesprenkelten Schatten, Buntstift, Papier.
   Einheit = 1/100 Zoll. Eine Doppelseite mit Beschnitt ist 1725 x 875 Einheiten (17.25 x 8.75 Zoll).
   s = Pixel pro Einheit: 3 = 300 dpi (Druck), 1 = Vorschau. */
const path = require('path');
const { createCanvas, Path2D } = require(process.env.CANVAS || path.join(__dirname, '../../stick-tales-lang/node_modules/@napi-rs/canvas'));
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const n1 = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i + s * 57.3) * (1 - u) + hash(i + 1 + s * 57.3) * u) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, u) => a + (b - a) * u, ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, u) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(u))).toString(16).padStart(2, '0')).join(''); };
const dunkel = (c, u = .35) => mix(c, '#1a1a4a', u), hell = (c, u = .35) => mix(c, '#fff3cf', u);

/* Kornfeld: gleichverteilte Werte 1..254 mit weichem, 3 px grossem Korn */
const NG = 1024, KORN = (() => {
  let z = 12345; const r = () => (z = (z * 1664525 + 1013904223) >>> 0) / 4294967296, a = new Float32Array(NG * NG), b = new Float32Array(NG * NG);
  for (let i = 0; i < a.length; i++) a[i] = r();
  for (let y = 0; y < NG; y++) for (let x = 0; x < NG; x++) { let q = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) q += a[((y + j) & 1023) * NG + ((x + i) & 1023)] * (i && j ? .6 : i || j ? 1 : 1.5); b[y * NG + x] = q; }
  const o = Array.from(b.keys()).sort((p, q) => b[p] - b[q]), k = new Uint8Array(NG * NG); o.forEach((p, i) => { k[p] = 1 + Math.floor(i / o.length * 253); }); return k;
})();

let C, Sx = 3, saat = 1, cv;
const start = (w, h, s) => { Sx = s; cv = createCanvas(Math.round(w * s), Math.round(h * s)); C = cv.getContext('2d'); C.setTransform(s, 0, 0, s, 0, 0); saat = 1; return cv; };
const at = (x, y, o, fn) => { C.save(); C.translate(x, y); if (o.r) C.rotate(o.r); const k = o.s ?? 1; C.scale(k * (o.sx ?? 1), k * (o.sy ?? 1)); fn(); C.restore(); };
const dev = (P) => { const m = C.getTransform(); return P.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); };
const mass = () => { const m = C.getTransform(); return Math.hypot(m.a, m.b); };   // Pixel pro lokale Einheit

/* weiche Kurve durch Punkte */
function kurve(P, zu = true, eckig = false) {
  const o = [], n = P.length, g = (i) => zu ? P[(i + n) % n] : P[clamp(i, 0, n - 1)], m = zu ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.min(60, Math.round(d / 7)));
    for (let j = 0; j < k; j++) { const u = j / k, u2 = u * u, u3 = u2 * u; o.push(eckig ? [lerp(p1[0], p2[0], u), lerp(p1[1], p2[1], u)] : [0, 1].map((c) => .5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u3))); }
  }
  if (!zu) o.push(P[n - 1].slice()); return o;
}
const zittern = (Q, a, sd) => Q.map(([x, y], i) => [x + n1(i * .35, sd) * a, y + n1(i * .35, sd + 9) * a]);
const pfad = (Q, zu = true) => { const p = new Path2D(); Q.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); if (zu) p.closePath(); return p; };
const kasten = (Q, r = 0) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of Q) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } a = Math.max(0, Math.floor(a - r)); b = Math.max(0, Math.floor(b - r)); c = Math.min(cv.width, Math.ceil(c + r)); d = Math.min(cv.height, Math.ceil(d + r)); return [a, b, Math.max(1, c - a), Math.max(1, d - b)]; };
/* Deckkraft einer Hilfsebene in Korn verwandeln */
function koernen(o, ox, oy, k = 1, haerte = 5, sanft = 0) {
  const x = o.getContext('2d'), im = x.getImageData(0, 0, o.width, o.height), d = im.data, w = o.width, h = o.height, q = 3 / Sx;
  for (let j = 0; j < h; j++) { const ny = (Math.floor((j + oy) * q) & 1023) * NG; for (let i = 0; i < w; i++) { const p = (j * w + i) * 4 + 3, a = d[p] * k; if (a > 0) { const v = (a - KORN[ny + (Math.floor((i + ox) * q) & 1023)]) * haerte + (sanft ? 128 * Math.min(1, a / 70) : 128); d[p] = v < 0 ? 0 : v > 255 ? 255 : v; } } }
  x.putImageData(im, 0, 0); return o;
}
/* Flaeche malen. o: c Farbe, sh Schattenfarbe, sd Schattenrichtung, sb Weichheit, hl Lichtfarbe, k Kornstaerke, roh Kantenrauheit, in: innen weitermalen */
function form(P, o = {}) {
  const sd = saat++, m = mass(), D = zittern(dev(o.glatt ? P : kurve(P, true, o.eckig)), (o.roh ?? .5) * Sx, sd), p = pfad(D);
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalAlpha = o.a ?? 1;
  if (o.c !== 0) { C.fillStyle = o.c; C.fill(p); }
  const [bx, by, bw, bh] = kasten(D, 2);
  const ebene = (farbe, dx, dy, weich, st) => {
    const e = createCanvas(bw, bh), x = e.getContext('2d'); x.translate(-bx, -by); x.fillStyle = farbe; x.fill(p);
    x.globalCompositeOperation = 'destination-out'; x.filter = `blur(${Math.max(.5, weich)}px)`; x.translate(dx, dy); x.fillStyle = '#000'; x.fill(p); x.filter = 'none';
    koernen(e, bx, by, st); C.drawImage(e, bx, by);
  };
  const g = Math.min(bw, bh), L = o.sd || [-.2, -.24], sb = (o.sb ?? .16) * g;
  if (o.sh !== 0) ebene(o.sh || dunkel(o.c), L[0] * g, L[1] * g, sb, o.k ?? .85);
  if (o.hl) ebene(o.hl, -L[0] * g * .6, -L[1] * g * .6, sb * .8, o.hk ?? .6);
  C.restore();
  if (o.in) { C.save(); const t = C.getTransform(); C.setTransform(1, 0, 0, 1, 0, 0); C.clip(p); C.setTransform(t); o.in(); C.restore(); }
  return D;
}
const ell = (x, y, a, b, r = 0, n = 14) => Array.from({ length: n }, (_, i) => { const t = i / n * 6.2832, X = Math.cos(t) * a, Y = Math.sin(t) * b; return [x + X * Math.cos(r) - Y * Math.sin(r), y + X * Math.sin(r) + Y * Math.cos(r)]; });
const klecks = (x, y, a, b, u = .1, sd = 1, n = 12) => Array.from({ length: n }, (_, i) => { const t = i / n * 6.2832, k = 1 + (hash(i * 3.7 + sd * 11) - .5) * 2 * u; return [x + Math.cos(t) * a * k, y + Math.sin(t) * b * k]; });
const eck = (x, y, w, h, r = 10) => { const P = []; r = Math.min(r, w / 2.02, h / 2.02); [[x + w - r, y + r, -1.571], [x + w - r, y + h - r, 0], [x + r, y + h - r, 1.571], [x + r, y + r, 3.142]].forEach(([a, b, t], i) => { for (let k = 0; k < 5; k++) P.push([a + Math.cos(t + k * .393) * r, b + Math.sin(t + k * .393) * r]); const d = r * .6; if (i === 0 && h > r * 3.4) P.push([x + w, y + r + d], [x + w, y + h - r - d]); if (i === 1 && w > r * 3.4) P.push([x + w - r - d, y + h], [x + r + d, y + h]); if (i === 2 && h > r * 3.4) P.push([x, y + h - r - d], [x, y + r + d]); if (i === 3 && w > r * 3.4) P.push([x + r + d, y], [x + w - r - d, y]); }); return P; };
/* Buntstiftstrich mit wechselnder Breite */
function stift(P, o = {}) {
  const Q = kurve(P, false, o.eckig), n = Q.length, w = o.w ?? 4, sd = saat++, L = [], R = [];
  Q.forEach(([x, y], i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], t = Math.atan2(b[1] - a[1], b[0] - a[0]), u = i / (n - 1 || 1), sp = o.spitz === 0 ? 1 : Math.min(1, .25 + Math.min(u, 1 - u) * (o.spitz || 7)), h = w / 2 * sp * (1 + n1(i * .3, sd) * .16) * (o.keil ? lerp(1, .15, u) : 1); L.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); R.push([x + Math.sin(t) * h, y - Math.cos(t) * h]); });
  const D = dev(L.concat(R.reverse())), p = pfad(D), [bx, by, bw, bh] = kasten(D, 2);
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.globalAlpha = o.a ?? 1;
  if (o.korn === 0) { C.fillStyle = o.c || '#2a2350'; C.fill(p); } else { const e = createCanvas(bw, bh), x = e.getContext('2d'); x.translate(-bx, -by); x.fillStyle = o.c || '#2a2350'; x.globalAlpha = o.d ?? .86; x.fill(p); koernen(e, bx, by, 1, 4); C.drawImage(e, bx, by); }
  C.restore();
}
/* gekoernter Verlauf oder Lichtschein */
function schein(x, y, r, c, a = .6, o = {}) {
  const [[dx, dy]] = dev([[x, y]]), R = r * mass(), [bx, by, bw, bh] = kasten([[dx - R, dy - R], [dx + R, dy + R]]);
  const e = createCanvas(bw, bh), q = e.getContext('2d'), g = q.createRadialGradient(dx - bx, dy - by, R * (o.i ?? 0), dx - bx, dy - by, R), [A, B, D] = hex(c);
  [0, .25, .5, .75, 1].forEach((u) => g.addColorStop(u, `rgba(${A},${B},${D},${a * Math.pow(1 - u, 1.7)})`)); q.fillStyle = g; q.fillRect(0, 0, bw, bh);
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); if (o.op) C.globalCompositeOperation = o.op; if (o.korn !== 0) { C.globalAlpha = .55; C.drawImage(e, bx, by); C.globalAlpha = .75; koernen(e, bx, by, .8, 3, 1); } C.drawImage(e, bx, by); C.restore();
}
/* Hintergrund: senkrechter Verlauf mit gekoernten Uebergaengen */
function himmel(F, w, h) {
  C.save(); C.setTransform(1, 0, 0, 1, 0, 0); const W = cv.width, H = cv.height; C.fillStyle = F[0][1]; C.fillRect(0, 0, W, H);
  const g = C.createLinearGradient(0, 0, 0, H); F.forEach(([u, c]) => g.addColorStop(u, c)); C.fillStyle = g; C.fillRect(0, 0, W, H);
  for (let i = 1; i < F.length; i++) { const e = createCanvas(W, H), x = e.getContext('2d'), q = x.createLinearGradient(0, F[i - 1][0] * H, 0, F[i][0] * H), [A, B, D] = hex(F[i][1]); q.addColorStop(0, `rgba(${A},${B},${D},0)`); q.addColorStop(1, `rgba(${A},${B},${D},.55)`); x.fillStyle = q; x.fillRect(0, F[i - 1][0] * H, W, (F[i][0] - F[i - 1][0]) * H); koernen(e, 0, 0, 1, 3, 1); C.globalAlpha = .5; C.drawImage(e, 0, 0); C.globalAlpha = 1; }
  C.restore();
}
const punkt = (x, y, r, c, a = 1) => { C.save(); C.globalAlpha *= a; C.fillStyle = c; C.beginPath(); C.arc(x, y, r, 0, 7); C.fill(); C.restore(); };
/* zum Schluss: Papierstruktur und leichte Farbwolken ueber alles */
function papier(k = 1) {
  const W = cv.width, H = cv.height, im = C.getImageData(0, 0, W, H), d = im.data, q = 3 / Sx, G = 24, gw = Math.ceil(W * q / 90) + 3, gh = Math.ceil(H * q / 90) + 3, T = new Float32Array(gw * gh).map((_, i) => hash(i * 1.37) - .5);
  for (let y = 0; y < H; y++) { const fy = y * q / 90, iy = Math.floor(fy), vy = ease(fy - iy), ny = (Math.floor(y * q) & 1023) * NG; for (let x = 0; x < W; x++) { const fx = x * q / 90, ix = Math.floor(fx), vx = ease(fx - ix), w = lerp(lerp(T[iy * gw + ix], T[iy * gw + ix + 1], vx), lerp(T[(iy + 1) * gw + ix], T[(iy + 1) * gw + ix + 1], vx), vy), n = 1 + k * (w * .045 + (KORN[ny + (Math.floor(x * q) & 1023)] - 127) / 127 * .028), p = (y * W + x) * 4; d[p] *= n; d[p + 1] *= n; d[p + 2] *= n; } }
  C.putImageData(im, 0, 0);
}
module.exports = { start, at, form, ell, klecks, eck, stift, schein, himmel, punkt, papier, kurve, hash, n1, clamp, lerp, ease, mix, dunkel, hell, ctx: () => C, createCanvas, pfad, dev };
