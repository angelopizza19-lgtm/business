/* Strichfiguren. man({x,y,s,pose,face,...}): Fuesse bei x,y. Kopfradius 60 bei s=1, Figur rund 345 hoch. */
const K = require('./core'); const { PAL, ink, shape, ell, circ, rect, poly, line, dot, at, pts, lerp, clamp, n1, wob, ctx, time, txt } = K;
const V = (x, y) => [x, y];
/* Posen: hip = Huefte, tor = Neigung Oberkoerper, lh/rh = Haende relativ zur Schulter, lf/rf = Fuesse, hr = Kopfdrehung, hd = Kopfversatz */
const base = { hip: V(0, -122), tor: 0, lh: V(-50, 98), rh: V(50, 98), lf: V(-24, 0), rf: V(24, 0), hr: 0, hd: V(0, 0), lb: 1, rb: -1, lk: 1, rk: -1, sq: 0 };
const POSE = {
  stand: {}, shrug: { lh: V(-88, 18), rh: V(88, 18), lb: -1, rb: 1, hr: .1, hd: V(4, 8) }, wave: { rh: V(74, -92), rb: 1, hr: -.08 }, point: { rh: V(112, -8), rb: 1, tor: .06 }, pointup: { rh: V(58, -112), rb: 1, hr: -.1 },
  think: { rh: V(26, -16), rb: -1.0, lh: V(4, 52), lb: 1, hr: .12, hd: V(6, 4) }, cheer: { lh: V(-72, -100), rh: V(72, -100), lb: -1, rb: 1, hip: V(0, -128) }, scared: { lh: V(-64, -40), rh: V(64, -40), lb: -1, rb: 1, lf: V(-17, 0), rf: V(17, 0), lk: -1, rk: 1, hip: V(0, -108), hd: V(0, 10) },
  facepalm: { rh: V(18, -84), rb: 1, hr: .16, hd: V(4, 10) }, hips: { lh: V(-26, 76), rh: V(26, 76), lb: 1.6, rb: -1.6, tor: -.03 }, hold: { lh: V(40, 40), rh: V(66, 40), lb: 1, rb: -1 }, carry: { lh: V(30, 30), rh: V(80, 30), lb: 1, rb: -1, tor: -.08 }, armsout: { lh: V(-108, 6), rh: V(108, 6) },
  fall: { lh: V(-92, -62), rh: V(92, -62), lb: -1, rb: 1, lf: V(-62, -34), rf: V(66, -22), hip: V(0, -122) }, dive: { lh: V(-60, -98), rh: V(60, -98), lf: V(-18, 4), rf: V(18, 4) }, curl: { lh: V(26, 66), rh: V(40, 72), lf: V(26, -66), rf: V(48, -70), hip: V(-6, -112), tor: .5, hd: V(10, 18), lk: -1, rk: -1, lb: 1, rb: -1 },
  sit: { hip: V(0, -62), lf: V(52, 0), rf: V(76, 0), lk: -1, rk: -1, lh: V(20, 90), rh: V(48, 88) }, sitfloor: { hip: V(0, -26), lf: V(86, -4), rf: V(104, 0), lk: -1, rk: -1, lh: V(-40, 96), rh: V(44, 82) }, slump: { hip: V(0, -26), tor: .22, lf: V(88, -4), rf: V(104, 0), lk: -1, rk: -1, lh: V(-30, 92), rh: V(40, 88), hr: .35, hd: V(16, 16) },
  crouch: { hip: V(-14, -74), tor: .34, lf: V(-30, 0), rf: V(26, 0), lh: V(28, 76), rh: V(62, 60) }, lean: { tor: .28, lh: V(-30, 92), rh: V(70, 70) }, push: { tor: .34, hip: V(-26, -112), lh: V(96, 18), rh: V(104, 4), lf: V(-74, 0), rf: V(10, 0), lb: 1, rb: 1 }, ta: { lh: V(-106, 0), rh: V(106, 0), lf: V(-40, 0), rf: V(40, 0) }, belly: { lh: V(18, 82), rh: V(34, 86), lb: 1.3, rb: -1.3, tor: .1, hd: V(4, 6) }, ears: { lh: V(-66, -66), rh: V(66, -66), lb: -1, rb: 1 }, look: { rh: V(44, -66), rb: 1.4, tor: .1, hd: V(8, 0) },
};
const P = (n) => ({ ...base, ...(typeof n === 'string' ? POSE[n] : n) });
const mixP = (a, b, u) => { a = P(a); b = P(b); const o = {}; for (const k in base) o[k] = Array.isArray(base[k]) ? [lerp(a[k][0], b[k][0], u), lerp(a[k][1], b[k][1], u)] : lerp(a[k], b[k], u); return o; };
const walk = (ph, k = 1, o = {}) => { const s = Math.sin(ph), c = Math.cos(ph); return P({ ...o, hip: V(0, -122 + Math.abs(s) * 5 * k), lf: V(s * 52 * k, -Math.max(0, c) * 26 * k), rf: V(-s * 52 * k, -Math.max(0, -c) * 26 * k), lh: V(-s * 58 * k - 6, 92 - Math.abs(s) * 14), rh: V(s * 58 * k + 6, 92 - Math.abs(s) * 14), lk: -1, rk: -1, lb: 1, rb: 1, tor: .05 * k, ...o }); };
const run = (ph, o = {}) => { const s = Math.sin(ph), c = Math.cos(ph); return P({ hip: V(0, -120 - Math.abs(c) * 14), tor: .24, lf: V(s * 82, -Math.max(0, c) * 62 - 4), rf: V(-s * 82, -Math.max(0, -c) * 62 - 4), lh: V(-s * 74, 42 - s * 26), rh: V(s * 74, 42 + s * 26), lk: -1, rk: -1, lb: 1, rb: 1, ...o }); };
const flail = (t, k = 1, o = {}) => P({ ...POSE.fall, lh: V(-92 + wob(t, 4, 1) * 26 * k, -46 + wob(t, 5, 2) * 58 * k), rh: V(92 + wob(t, 4, 3) * 26 * k, -46 + wob(t, 5, 4) * 58 * k), lf: V(-56 + wob(t, 4, 5) * 30 * k, -30 + wob(t, 5, 6) * 26 * k), rf: V(58 + wob(t, 4, 7) * 30 * k, -22 + wob(t, 5, 8) * 26 * k), hr: wob(t, 2, 9) * .16 * k, ...o });

function joint(a, b, l1, l2, dir) { const dx = b[0] - a[0], dy = b[1] - a[1], d0 = Math.hypot(dx, dy) || 1, d = Math.min(d0, l1 + l2 - .5), e = [a[0] + dx / d0 * d, a[1] + dy / d0 * d], q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)) * clamp(dir, -1, 1); return [[a[0] + dx / d0 * q - dy / d0 * h, a[1] + dy / d0 * q + dx / d0 * h], e]; }

function brows(m, o = {}) { const [lx, ly] = o.look || [0, 0], X = lx * 15, Y = ly * 11;
  const br = { angry: [.42, -21], scared: [-.42, -29], shock: [-.25, -36], sad: [-.38, -22], pain: [.35, -24], smug: [.12, -19], tired: [-.2, -26], wow: [-.12, -36], think: [.2, -25] }[m] || (o.brow ? [o.brow, -25] : null);
  if (br) for (const k of [-1, 1]) { const x = X + k * 23, y = Y + br[1] - (m === 'smug' && k > 0 ? 9 : 0), d = -br[0] * k * 13; ink([[x - 12, y - d], [x + 12, y + d]], { w: 5.5, wob: .4, seed: 7 + k }); }
}
/* ---------- Gesicht ---------- m: happy joy neutral sad scared shock angry tired sleep dead dizzy smug pain talk ooh grin love */
function face(m, o = {}) {
  const t = time(), [lx, ly] = o.look || [0, 0], sd = o.seed || 1, X = lx * 15, Y = ly * 11, c = PAL.ink, bt = (t * .9 + sd * 1.7) % 3.1, bl = o.blink ?? (bt < .11 && !['sleep', 'dead', 'dizzy', 'joy', 'pain'].includes(m));
  const eye = (k) => {
    const x = X + k * 23, y = Y - 1;
    if (bl) return ink([[x - 9, y], [x, y + 3], [x + 9, y]], { w: 5, wob: .4 });
    switch (m) {
      case 'joy': case 'love': return ink([[x - 11, y + 5], [x, y - 8], [x + 11, y + 5]], { w: 6, wob: .5 });
      case 'sleep': return ink([[x - 11, y - 1], [x, y + 6], [x + 11, y - 1]], { w: 5.5, wob: .4 });
      case 'dead': ink([[x - 9, y - 9], [x + 9, y + 9]], { w: 6, wob: .5 }); return ink([[x + 9, y - 9], [x - 9, y + 9]], { w: 6, wob: .5 });
      case 'dizzy': return ink([...Array(16)].map((_, i) => { const a = i * .75 + t * 7 * k, r = i * .95; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), { w: 3.6, wob: .2, tap: .05 });
      case 'pain': ink([[x - k * 10, y - 9], [x + k * -10 + k * 20, y]], { w: 6, wob: .4 }); return ink([[x - k * 10, y + 9], [x + k * 10, y]], { w: 6, wob: .4 });
      case 'scared': case 'shock': { const r = m === 'shock' ? 19 : 16; circ(x, y, r, { fill: PAL.white, w: 4.5, wob: .7, seed: 4 + k }); return dot(x + lx * 7 + wob(t, 9, k) * 1.4, y + ly * 7 + wob(t, 9, 5) * 1.4, m === 'shock' ? 4.2 : 6); }
      case 'wow': circ(x, y, 18, { fill: PAL.white, w: 4.5, wob: .7, seed: 4 + k }); dot(x + lx * 5, y + ly * 5, 11); return dot(x + lx * 5 + 4, y + ly * 5 - 5, 3.6, '#fff');
      case 'tired': circ(x, y, 13, { fill: PAL.white, w: 4, wob: .6, seed: 4 + k }); dot(x + lx * 5, y + 5, 5.5); C_lid(x, y); return ink([[x - 12, y + 19], [x, y + 23], [x + 12, y + 18]], { w: 3.5, a: .6, wob: .4 });
      case 'smug': dot(x, y + 2, 7.5); return ink([[x - 13, y - 5], [x + 13, y - 5]], { w: 5, wob: .4 });
      default: return ell(x, y, 6.8, 9.4, { fill: c, ink: false, wob: .3 });
    }
  };
  const C_lid = (x, y) => { shape([[x - 15, y + 1], [x - 13, y - 12], [x, y - 16], [x + 13, y - 12], [x + 15, y + 1]], { fill: o.skin || PAL.skin, ink: false, wob: .3, poly: true }); ink([[x - 14, y], [x + 14, y + 1]], { w: 5, wob: .4 }); };
  eye(-1); eye(1);
  if (o.brows !== false) brows(m, o);
  const y = Y + 27, x = X, M = (P, q = {}) => ink(P, { w: 5.5, wob: .5, seed: 11, ...q }), open = (w, h, q = {}) => { shape(pts.ell(x, y + 1, w, h, 0, 12), { fill: '#7a2836', w: 5, wob: .6, seed: 12, in: () => ell(x, y + h * .95, w * .8, h * .5, { fill: '#e8737c', ink: false, wob: .3 }), ...q }); };
  if (o.talk) { const v = Math.abs(wob(t, 8, 3)) * .7 + Math.abs(Math.sin(t * 19)) * .3; return open(11 + v * 4, 3 + v * 11); }
  switch (o.mouth || m) {
    case 'happy': return M([[x - 17, y - 3], [x, y + 8], [x + 17, y - 3]]);
    case 'joy': case 'grin': case 'love': return shape([[x - 22, y - 6], [x, y - 3], [x + 22, y - 6], [x + 14, y + 11], [x, y + 16], [x - 14, y + 11]], { fill: '#7a2836', w: 5, wob: .5, seed: 12, in: () => { rect(x - 24, y - 10, 48, 9, { fill: '#fffdf6', ink: false, wob: .2 }); ell(x, y + 15, 12, 7, { fill: '#e8737c', ink: false, wob: .2 }); } });
    case 'sad': return M([[x - 15, y + 7], [x, y - 3], [x + 15, y + 7]]);
    case 'scared': return M([...Array(7)].map((_, i) => [x - 18 + i * 6, y + (i % 2 ? 5 : -3)]), { w: 5 });
    case 'shock': case 'wow': return open(11, 15 + wob(t, 6) * 1.5);
    case 'scream': return open(19, 23 + wob(t, 14) * 3);
    case 'ooh': return open(7, 8);
    case 'angry': return M([[x - 15, y + 5], [x, y], [x + 15, y + 5]]);
    case 'pain': return shape([[x - 20, y - 7], [x + 20, y - 7], [x + 18, y + 8], [x - 18, y + 8]], { fill: PAL.white, w: 4.5, wob: .7, in: () => [-10, 0, 10].forEach((q) => line(x + q, y - 8, x + q, y + 9, { w: 3, wob: .3 })) });
    case 'smug': return M([[x - 12, y + 3], [x + 4, y + 4], [x + 18, y - 5]]);
    case 'tired': return M([[x - 12, y + 4], [x, y + 1], [x + 12, y + 5]]);
    case 'sleep': return open(5, 5 + Math.sin(t * 2) * 1.5);
    case 'dizzy': return M([...Array(9)].map((_, i) => [x - 20 + i * 5, y + Math.sin(i * 1.5 + t * 6) * 4]));
    case 'dead': return M([[x - 12, y + 2], [x + 12, y + 2]]);
    default: return M([[x - 12, y + 1], [x, y + 2], [x + 12, y + 1]]);
  }
}
/* ---------- Kopfbedeckung und Haare ---------- */
const HAT = {
  beanie(o) { const t = time(), sw = (o.sway || 0) + wob(t, 1.4, 6) * .04, c = o.hatc || PAL.teal, d = o.hatd || PAL.tealD;
    at(0, -72, { r: sw }, () => { circ(0, -18, 19, { fill: o.pom || PAL.orange, sh: PAL.orangeD, sd: [-5, -5], w: 5, wob: 1.6, seed: 21 }); for (let i = 0; i < 5; i++) { const a = i * 1.3 + .4; line(Math.cos(a) * 8, -18 + Math.sin(a) * 8, Math.cos(a) * 14, -18 + Math.sin(a) * 14, { w: 3, c: PAL.orangeD, wob: .3, seed: i }); } });
    shape([[-60, -18], [-57, -46], [-34, -70], [0, -77], [34, -70], [57, -46], [60, -18], [0, -26]], { fill: c, sh: d, sd: [-9, -4], w: 5.5, seed: 22, in: () => [-34, -17, 0, 17, 34].forEach((x) => ink([[x * 1.15, -22], [x * 1.05, -48], [x * .55, -76]], { w: 3, c: d, a: .75, wob: .4, seed: x + 60 })) });
    shape([[-63, -30], [-30, -37], [0, -39], [30, -37], [63, -30], [64, -11], [30, -17], [0, -19], [-30, -17], [-64, -11]], { fill: mix2(c), sh: c, sd: [-4, -4], w: 5.5, seed: 23, in: () => { for (let i = -5; i <= 5; i++) line(i * 11.5, -40, i * 11.8, -8, { w: 2.6, c: d, a: .7, wob: .3, seed: i + 30 }); } }); },
  none() {}, bald() { ink([[-20, -46], [-6, -51], [8, -49]], { w: 4, c: '#fff', a: .7, wob: .3 }); },
  short(o) { shape([[-61, -4], [-62, -34], [-40, -62], [0, -70], [42, -62], [62, -34], [61, -4], [50, -22], [30, -32], [10, -24], [-12, -34], [-34, -24], [-50, -20]], { fill: o.hair || PAL.brown, sh: o.hair2 || PAL.brownD, sd: [-8, -6], w: 5, seed: 24 }); },
  long(o) { shape([[-60, -10], [-64, -40], [-36, -68], [4, -73], [44, -62], [64, -36], [60, -6], [44, -30], [10, -40], [-30, -34]], { fill: o.hair || PAL.brown, sh: o.hair2 || PAL.brownD, sd: [-8, -6], w: 5, seed: 25 }); },
  wild(o) { shape([[-60, 2], [-84, -8], [-70, -28], [-92, -46], [-62, -52], [-66, -82], [-36, -68], [-18, -96], [2, -72], [28, -92], [36, -66], [66, -78], [62, -50], [90, -44], [70, -26], [84, -4], [60, 2], [48, -26], [20, -38], [-20, -38], [-46, -26]], { poly: true, fill: o.hair || '#e9e6ee', sh: '#bfb9cc', sd: [-8, -6], w: 5, seed: 26 }); },
  cap(o) { shape([[-60, -20], [-52, -56], [0, -74], [52, -56], [60, -20], [0, -28]], { fill: o.hatc || PAL.red, sh: o.hatd || PAL.redD, sd: [-9, -4], w: 5, seed: 27 }); shape([[30, -26], [64, -26], [104, -12], [96, -4], [40, -14]], { fill: o.hatd || PAL.redD, w: 5, seed: 28 }); },
  hard(o) { shape([[-58, -24], [-50, -60], [0, -78], [50, -60], [58, -24]], { fill: o.hatc || PAL.yellow, sh: o.hatd || PAL.yellowD, sd: [-9, -4], w: 5, seed: 27, in: () => ink([[0, -80], [0, -20]], { w: 12, c: o.hatd || PAL.yellowD, wob: .3 }) }); rect(-72, -30, 144, 14, { fill: o.hatc || PAL.yellow, r: 6, w: 5 }); },
  top() { rect(-40, -132, 80, 84, { fill: '#3a3350', w: 5 }); rect(-40, -72, 80, 16, { fill: PAL.red, w: 4 }); rect(-68, -56, 136, 14, { fill: '#3a3350', r: 6, w: 5 }); },
  crown() { poly([[-50, -40], [-56, -92], [-26, -66], [0, -102], [26, -66], [56, -92], [50, -40]], { fill: PAL.yellow, sh: PAL.yellowD, sd: [-8, -4], w: 5 }); },
};
const mix2 = (c) => K.mixc(c, '#ffffff', .22);

function man(o) {
  const t = time(), p = P(o.pose || 'stand'), s = o.s ?? 1, sd = o.seed || 1, lw = o.lw || 8.5, idle = o.still ? 0 : 1, br = Math.sin(t * 2.4 + sd) * 2 * idle, skin = o.skin || PAL.skin, W1 = 1 + p.sq * .5, H1 = 1 - p.sq * .5;
  at(o.x || 0, o.y || 0, { sx: s * (o.dir || 1) * W1, sy: s * H1, r: o.r || 0, a: o.a }, () => {
    if (o.shadow) ell(0, 6, 78 * (o.shadow === true ? 1 : o.shadow), 13, { fill: '#251f33', fa: .2, ink: false });
    const hip = p.hip, c = Math.cos(p.tor), sn = Math.sin(p.tor), up = (x, y) => [hip[0] + x * c - y * sn, hip[1] + x * sn + y * c], neck = up(0, -92 + br), sh = up(0, -80 + br), hd = [neck[0] + sn * 52 + p.hd[0], neck[1] - c * 58 + p.hd[1] + br * .6];
    const lim = o.limb || PAL.ink, q = { w: lw, c: lim, wob: .8, tap: .02 }, tube = (Q, sd3, c) => { ink(Q, { w: lw * 3.5, c: PAL.ink, wob: .6, tap: 0, seed: sd3 }); ink(Q, { w: lw * 2.1, c, wob: .6, tap: 0, seed: sd3 }); };
    const leg = (f, k, sx, sd2) => { const a = [hip[0] + sx, hip[1] - 4], [j, e] = joint(a, f, 64.3, 64.3, k), Q = [a, [(a[0] + j[0]) / 2, (a[1] + j[1]) / 2], j, [(e[0] + j[0]) / 2, (e[1] + j[1]) / 2], e]; o.sleeve ? tube(Q, sd2, o.sleeve) : ink(Q, { ...q, seed: sd2 }); if (o.shoe !== false) { const an = Math.atan2(e[1] - j[1], e[0] - j[0]) - Math.PI / 2; at(e[0], e[1], { r: clamp(an, -1.1, 1.1) * .8 }, () => shape([[-12, -14], [6, -15], [24, -5], [27, 5], [-13, 6]], { fill: o.shoe || PAL.orange, sh: o.shoed || PAL.orangeD, sd: [-3, -5], w: 5, wob: .7, seed: sd2 + 3 })); } };
    const arm = (h, k, sx, sd2) => { const a = up(sx, -76 + br), b = [sh[0] + h[0], sh[1] + h[1]], [j, e] = joint(a, b, 58, 58, k), Q = [a, [(a[0] + j[0]) / 2, (a[1] + j[1]) / 2], j, [(e[0] + j[0]) / 2, (e[1] + j[1]) / 2], e]; o.sleeve ? tube(Q, sd2, o.sleeve) : ink(Q, { ...q, seed: sd2 }); circ(e[0], e[1], o.sleeve ? 14 : 10, { fill: o.glove || skin, w: 4.5, wob: .6, seed: sd2 + 5 }); return e; };
    if (o.behind) o.behind({ hip, neck, hd, up });
    leg(p.lf, p.lk, -10, 31); leg(p.rf, p.rk, 10, 32);
    const hL = o.front === 'l' ? null : arm(p.lh, p.lb, -22, 33);
    const by = o.body || PAL.hoodie, bd = o.bodyd || PAL.hoodieD;
    shape([up(-21, -90 + br), up(0, -95 + br), up(21, -90 + br), up(31, -50), up(29, -6), up(0, 3), up(-29, -6), up(-31, -50)], { fill: by, sh: bd, sd: [-9, -3], w: 6, seed: 34 });
    if (o.torso) at(...up(0, -46), { r: p.tor }, o.torso); else if (o.body === undefined) { for (const k of [-1, 1]) ink([up(k * 9, -86 + br), up(k * 10, -60 + wob(t, 2, k) * 2)], { w: 3.6, c: '#fffdf6', wob: .4 }); ink([up(-17, -28), up(0, -31), up(17, -28)], { w: 3.4, c: PAL.ink, a: .55, wob: .5 }); }
    const rA = o.item && o.itemBack ? null : 0;
    at(hd[0], hd[1], { r: p.hr + p.tor * .6 }, () => {
      if (o.headBack) o.headBack();
      if (o.hat === 'long') shape([[-62, -20], [-74, 30], [-66, 74], [-30, 60], [30, 60], [66, 74], [74, 30], [62, -20]], { fill: o.hair || PAL.brown, sh: o.hair2 || PAL.brownD, sd: [-8, -4], w: 5, seed: 36 });
      circ(0, 0, 60, { fill: skin, sh: o.skinD || PAL.skinD, sd: [-9, -8], w: 6.5, seed: 35, wob: 1 });
      if (o.cheek !== false) for (const k of [-1, 1]) ell(k * 38 + (o.look ? o.look[0] * 12 : 0), 18, 9, 6, { fill: PAL.pink, fa: .75, ink: false });
      if (o.under) o.under();
      face(o.face || 'neutral', { brows: false, look: o.look, talk: o.talk, mouth: o.mouth, seed: sd, skin, blink: o.blink, brow: o.brow });
      (HAT[o.hat || 'beanie'] || HAT.beanie)(o); brows(o.face || 'neutral', o);
      if (o.glasses) { for (const k of [-1, 1]) circ(k * 23 + (o.look ? o.look[0] * 15 : 0), 0, 19, { fill: '#dff3ff', fa: .35, w: 4.5, wob: .5 }); line(-5, -2, 5, -2, { w: 4.5 }); }
      if (o.beard) shape([[-52, 12], [-44, 50], [-20, 76], [0, 84], [20, 76], [44, 50], [52, 12], [26, 20], [0, 14], [-26, 20]], { fill: o.beard, sh: '#bfb9cc', sd: [-6, -5], w: 5, seed: 37 }), face0(o);
      if (o.over) o.over();
      if (o.sweat) sweat(o.sweat);
    });
    const hR = arm(p.rh, p.rb, 22, 38); const hl = hL || arm(p.lh, p.lb, -22, 33);
    if (o.item) at(hR[0], hR[1], o.item); if (o.item2) at(hl[0], hl[1], o.item2);
  });
}
const face0 = (o) => ink([[-14, 34], [0, 38 + (o.talk ? Math.abs(Math.sin(time() * 17)) * 8 : 0)], [14, 34]], { w: 5, wob: .4 });
const drop = (x, y, r, c = '#8fd3f5') => shape([[x, y - r * 1.7], [x + r * .8, y - r * .2], [x + r * .6, y + r * .7], [x, y + r], [x - r * .6, y + r * .7], [x - r * .8, y - r * .2]], { fill: c, w: 4, wob: .5 });
const sweat = (k = 1) => { const t = time(); for (let i = 0; i < 3; i++) { const u = (t * 1.1 + i * .37) % 1; at(-58 - u * 26 + (i === 1 ? 126 + u * 52 : 0), -30 + u * u * 70 - 20 * u, { a: 1 - u }, () => drop(0, 0, 8 * k)); } };
/* Astronautenhelm und Anzug als Zusatz */
const SPACE = { body: '#eef0f7', bodyd: '#bcc3d8', limb: PAL.ink, sleeve: '#dfe3ef', glove: PAL.orange, shoe: '#eef0f7', shoed: '#bcc3d8', torso: () => { rect(-18, -10, 36, 26, { fill: '#cfd5e6', r: 5, w: 4 }); dot(-8, -1, 4, PAL.red); dot(4, -1, 4, PAL.green); line(-10, 9, 12, 9, { w: 3 }); }, behind: ({ up }) => { const a = up(0, -52); rect(a[0] - 44, a[1] - 42, 88, 78, { fill: '#cfd5e6', sh: '#a7aec6', sd: [-8, -4], r: 14, w: 5.5 }); },
  over: () => { circ(0, -14, 88, { fill: '#cfeaff', fa: .2, w: 6.5, seed: 41 }); ink(pts.arc(0, -14, 70, -2.7, -1.9, 6), { w: 9, c: '#ffffff', a: .8, tap: .4 }); shape([[-60, 58], [0, 68], [60, 58], [62, 76], [0, 86], [-62, 76]], { fill: '#cfd5e6', w: 5.5, seed: 42 }); } };

module.exports = { brows, man, POSE, P, mixP, walk, run, flail, face, joint, drop, sweat, SPACE, HAT };
