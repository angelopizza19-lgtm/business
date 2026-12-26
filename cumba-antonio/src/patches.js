// Loghi, gilet e striscioni: tutto disegnato qui, nessuna immagine esterna.
import * as THREE from 'three';

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, o = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4; if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.repeat); } return t;
}
function arcText(g, s, cx, cy, r, a0, a1, up = true) {
  const w = [...s].map(ch => g.measureText(ch).width), tot = w.reduce((a, b) => a + b, 0); let a = a0;
  [...s].forEach((ch, i) => {
    const d = (a1 - a0) * w[i] / tot; const m = a + d / 2; a += d;
    g.save(); g.translate(cx + Math.cos(m) * r, cy + Math.sin(m) * r); g.rotate(m + (up ? Math.PI / 2 : -Math.PI / 2)); g.fillText(ch, 0, 0); g.restore();
  });
}
// motociclista sulla Harley, di profilo
function rider(g, x, y, s, line = '#f4efe2', fill = '#0c0c0d') {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = g.lineJoin = 'round';
  const L = (w, pts, c = line) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); };
  const wheel = (wx, r) => { g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = 5; g.beginPath(); g.arc(wx, 0, r, 0, 7); g.fill(); g.stroke(); g.lineWidth = 1.6; for (let i = 0; i < 9; i++) { const a = i * Math.PI / 9; g.beginPath(); g.moveTo(wx - Math.cos(a) * r, -Math.sin(a) * r); g.lineTo(wx + Math.cos(a) * r, Math.sin(a) * r); g.stroke(); } g.fillStyle = line; g.beginPath(); g.arc(wx, 0, 5, 0, 7); g.fill(); };
  wheel(-52, 25); wheel(66, 26);
  L(5, [[66, 0], [38, -58]]);                                    // forcella
  L(4, [[38, -58], [22, -74], [14, -70]]);                       // manubrio
  g.fillStyle = line; g.beginPath(); g.ellipse(46, -52, 9, 7, .3, 0, 7); g.fill();   // faro
  g.strokeStyle = line; g.lineWidth = 6; g.beginPath(); g.arc(-52, 0, 31, Math.PI * 1.02, Math.PI * 1.72); g.stroke();
  g.fillStyle = line; g.beginPath(); g.moveTo(32, -46); g.quadraticCurveTo(12, -56, -8, -40); g.lineTo(-8, -32); g.quadraticCurveTo(12, -30, 32, -40); g.fill(); // serbatoio
  L(6, [[-12, -34], [-44, -33]]);                                // sella
  g.fillStyle = '#c9c2b0'; g.beginPath(); g.moveTo(-6, -4); g.lineTo(-14, -27); g.lineTo(-4, -30); g.lineTo(4, -8); g.lineTo(14, -30); g.lineTo(24, -26); g.lineTo(14, -2); g.fill(); // V-twin
  L(4, [[-20, 6], [26, 6]]); L(5, [[6, 2], [-20, 12], [-84, 10]], '#d8d2c2');        // scarico
  // uomo
  L(11, [[-26, -40], [2, -34], [16, -2]]); L(17, [[-26, -44], [-16, -80]]); L(7, [[-14, -78], [6, -64], [20, -72]]);
  g.fillStyle = line; g.beginPath(); g.arc(-10, -96, 10, 0, 7); g.fill(); g.beginPath(); g.moveTo(-19, -102); g.quadraticCurveTo(-34, -100, -44, -92); g.quadraticCurveTo(-32, -90, -18, -92); g.fill();
  g.fillStyle = fill; g.fillRect(-8, -99, 9, 4); g.restore();
}
// Easy Rider Baronia: mezzaluna con due punte lunghe, moto in mezzo, nastro giallo sotto
export function logo(g, cx, cy, R, o = {}) {
  g.save(); g.translate(cx, cy); g.scale(R / 100, R / 100); g.lineJoin = 'round';
  const crescent = k => { g.beginPath(); g.arc(0, 0, 100 + k, Math.PI * .915, Math.PI * 2.085); g.quadraticCurveTo(88 + k * .2, -12, 62 - k, -32); g.arc(0, 6, 72 - k, Math.PI * 1.83, Math.PI * 1.17, true); g.quadraticCurveTo(-88 - k * .2, -12, Math.cos(Math.PI * .915) * (100 + k), Math.sin(Math.PI * .915) * (100 + k)); g.closePath(); };
  if (!o.flat) { crescent(5); g.fillStyle = '#c8941e'; g.fill(); }
  crescent(0); g.fillStyle = o.bg || '#0b0b0c'; g.fill(); g.strokeStyle = '#f4efe2'; g.lineWidth = 2.2; g.stroke();
  g.fillStyle = '#fbf8ef'; g.font = '25px Rye'; g.textAlign = 'center'; g.textBaseline = 'middle'; arcText(g, 'EASY RIDER', 0, 3, 86, Math.PI * 1.115, Math.PI * 1.885);
  rider(g, -2, 44, .74, '#f4efe2', o.bg || '#0b0b0c');
  // nastro lungo e sottile
  const y = 82; g.fillStyle = '#a87812'; [[-1], [1]].forEach(([s]) => { g.beginPath(); g.moveTo(s * 84, y - 5); g.lineTo(s * 122, y - 9); g.lineTo(s * 110, y + 3); g.lineTo(s * 122, y + 16); g.lineTo(s * 84, y + 18); g.fill(); });
  g.beginPath(); g.moveTo(-96, y - 11); g.quadraticCurveTo(0, y + 3, 96, y - 11); g.lineTo(96, y + 11); g.quadraticCurveTo(0, y + 25, -96, y + 11); g.closePath(); g.fillStyle = '#0b0b0c'; g.fill(); g.strokeStyle = '#f2bd2c'; g.lineWidth = 2.6; g.stroke();
  g.fillStyle = '#ffcf3a'; g.font = '19px Rye'; [...'BARONIA'].forEach((ch, i) => { const x = (i - 3) * 22; g.fillText(ch, x, y + 7.5 - x * x * .00155); });
  g.restore();
}
export function viperLogo(g, cx, cy, R) {
  g.save(); g.translate(cx, cy); g.scale(R / 100, R / 100); g.lineCap = 'round';
  const S = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-48, 58); g.bezierCurveTo(60, 70, 66, 18, 0, 12); g.bezierCurveTo(-66, 6, -56, -44, 14, -40); g.stroke(); };
  S(27, '#0a0f08'); S(20, '#4fae2b'); g.setLineDash([5, 12]); S(9, '#c9f24a'); g.setLineDash([]);
  g.fillStyle = '#4fae2b'; g.beginPath(); g.moveTo(4, -56); g.lineTo(46, -48); g.lineTo(50, -34); g.lineTo(6, -22); g.fill(); g.fillStyle = '#ff3b1f'; g.beginPath(); g.arc(28, -44, 4, 0, 7); g.fill();
  g.strokeStyle = '#ff3b1f'; g.lineWidth = 3; g.beginPath(); g.moveTo(50, -38); g.lineTo(68, -34); g.lineTo(77, -42); g.moveTo(68, -34); g.lineTo(77, -27); g.stroke();
  g.fillStyle = '#d7f77a'; g.font = '24px Rye'; g.textAlign = 'center'; g.textBaseline = 'middle'; arcText(g, 'VIPERE NERE', 0, 0, 86, Math.PI * 1.1, Math.PI * 1.9); g.restore();
}
export function boarLogo(g, cx, cy, R) {
  g.save(); g.translate(cx, cy); g.scale(R / 100, R / 100); g.fillStyle = '#e8d9bb';
  g.beginPath(); g.moveTo(-56, 20); g.quadraticCurveTo(-60, -22, -16, -30); g.quadraticCurveTo(10, -42, 30, -22); g.lineTo(66, 4); g.lineTo(64, 18); g.lineTo(40, 22); g.lineTo(34, 46); g.lineTo(24, 46); g.lineTo(20, 26); g.lineTo(-28, 28); g.lineTo(-32, 48); g.lineTo(-42, 48); g.lineTo(-44, 26); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(52, 14); g.quadraticCurveTo(66, 8, 62, -8); g.stroke(); g.fillStyle = '#7a1414'; g.beginPath(); g.arc(34, -4, 4, 0, 7); g.fill();
  g.fillStyle = '#e8d9bb'; g.font = '25px Rye'; g.textAlign = 'center'; g.textBaseline = 'middle'; arcText(g, 'CINGHIALI', 0, 0, 84, Math.PI * 1.16, Math.PI * 1.84); g.fillText('TREVICO', 0, 76); g.restore();
}
function leather(g, w, h, base) {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const n = (Math.random() - .5) * 16; a[i] += n; a[i + 1] += n; a[i + 2] += n; } g.putImageData(d, 0, 0);
  for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${.02 + Math.random() * .05})`; g.lineWidth = 1 + Math.random() * 2; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.random() * 60 - 30, y + 20, x + Math.random() * 80 - 40, y + Math.random() * 70 - 10); g.stroke(); }
}
const VC = {};
// UV: meta sinistra = schiena, meta destra = davanti
export function vestTexture(kind, name = '', role = '') {
  const key = kind + name + role; if (VC[key]) return VC[key];
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d');
  const base = { easy: '#17171a', vipere: '#12160f', cinghiali: '#3a2418', apron: '#e9e4d8' }[kind];
  if (kind === 'apron') {
    g.fillStyle = base; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.04)'; for (let i = 0; i < H; i += 4) g.fillRect(0, i, W, 1);
    g.fillStyle = '#8c1f1b'; g.font = '46px Rye'; g.textAlign = 'center'; g.fillText('Bar', 768, 190); g.fillText('Michelangelo', 768, 240);
  } else {
    leather(g, W, H, base); g.strokeStyle = 'rgba(210,200,170,.28)'; g.setLineDash([7, 5]); g.lineWidth = 2; g.strokeRect(10, 10, W / 2 - 20, H - 20); g.setLineDash([]);
    if (kind === 'easy') { logo(g, 256, 226, 132); }
    if (kind === 'vipere') viperLogo(g, 256, 235, 150);
    if (kind === 'cinghiali') boarLogo(g, 256, 235, 150);
    // davanti: toppe
    const patch = (x, y, w, t, col) => { g.fillStyle = '#0b0b0c'; g.fillRect(x - w / 2, y - 15, w, 30); g.strokeStyle = col; g.lineWidth = 2.5; g.strokeRect(x - w / 2, y - 15, w, 30); g.fillStyle = col; g.font = '800 23px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); };
    const col = { easy: '#ffcf3a', vipere: '#9be04a', cinghiali: '#e8d9bb' }[kind];
    if (name) patch(884, 190, 104, name, col); if (role) patch(652, 190, 116, role, '#f4efe2');
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(596, 330, 120, 5); g.fillRect(822, 330, 120, 5);
    for (let i = 0; i < 7; i++) { g.fillStyle = '#c9c9cc'; g.beginPath(); g.arc(728, 170 + i * 46, 6, 0, 7); g.fill(); g.beginPath(); g.arc(808, 170 + i * 46, 6, 0, 7); g.fill(); }
  }
  const t = tex(c); VC[key] = t; return t;
}
export function flagTexture() { const c = canvas(1024, 640), g = c.getContext('2d'); g.fillStyle = '#111114'; g.fillRect(0, 0, 1024, 640); g.strokeStyle = '#c8941e'; g.lineWidth = 14; g.strokeRect(18, 18, 988, 604); logo(g, 512, 318, 220); return tex(c); }
