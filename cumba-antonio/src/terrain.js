// Colline, strade e percorso della mappa.
import * as THREE from 'three';
import { canvas, tex } from './patches.js';
export const HALF = 820; const V3 = THREE.Vector3;
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hs = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hs(X, Y), hs(X + 1, Y), u), lerp(hs(X, Y + 1), hs(X + 1, Y + 1), u), v); }
export const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 31; a *= .5; } return s; };

export const NODES = { casa: [-560, 452], W: [-112, 88], E: [42, 92], officina: [262, 238], nonna: [600, 440], trevico: [530, -330], mulino: [-575, -500] };
const E_ = [
  ['casa', 'W', [[-470, 446], [-385, 350], [-335, 235], [-235, 192], [-155, 122]]], ['W', 'E', [[-35, 88]]],
  ['E', 'officina', [[120, 132], [190, 212]]], ['officina', 'nonna', [[350, 250], [432, 332], [505, 428]]],
  ['nonna', 'trevico', [[690, 330], [640, 180], [692, 40], [602, -90], [622, -220]]], ['trevico', 'E', [[400, -352], [300, -250], [332, -120], [212, -62], [132, 24]]],
  ['W', 'mulino', [[-190, 22], [-182, -110], [-292, -190], [-272, -320], [-402, -362], [-472, -470]]], ['casa', 'mulino', [[-682, 330], [-650, 150], [-702, -50], [-622, -200], [-662, -362]]],
];
export const POI = { casa: { x: -560, z: 485 }, piazza: { x: -35, z: 48 }, officina: { x: 262, z: 272 }, nonna: { x: 604, z: 480 }, trevico: { x: 530, z: -372 }, mulino: { x: -610, z: -545 } };
const G = (x, z, cx, cz, r, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
const base = (x, z) => 12 + G(x, z, -30, 60, 260, 34) + G(x, z, 540, -370, 330, 74) + G(x, z, 330, 620, 260, 30) + G(x, z, -300, -640, 240, 46) + G(x, z, -720, 60, 220, 40) + G(x, z, 120, -560, 280, 52) + G(x, z, 200, 240, 180, 14) + G(x, z, -420, 640, 260, 34) + 5 * Math.sin(x * .008 + 1) * Math.cos(z * .009) + 3 * Math.sin((x + z) * .017);

export const EDGES = []; export const RS = []; // campioni di tutte le strade
const HASH = new Map(), HC = 24, hk = (x, z) => ((x / HC | 0) + 500) * 1000 + ((z / HC | 0) + 500);
export const RW = 3.7;
export function buildRoads() {
  for (const [a, b, mid] of E_) {
    const c = new THREE.CatmullRomCurve3([NODES[a], ...mid, NODES[b]].map(p => new V3(p[0], 0, p[1])), false, 'centripetal'); const L = c.getLength(), n = Math.ceil(L / 4), pts = c.getSpacedPoints(n);
    let h = pts.map(p => base(p.x, p.z)); for (let k = 0; k < 90; k++) h = h.map((v, i) => i === 0 || i === n ? v : (h[i - 1] + v * 2 + h[i + 1]) / 4);
    const e = { a, b, len: L, pts: pts.map((p, i) => ({ x: p.x, z: p.z, y: h[i], s: i / n * L })), id: EDGES.length, paved: a === 'W' && b === 'E' };
    e.pts.forEach((p, i) => { const q = e.pts[Math.min(n, i + 1)], r = e.pts[Math.max(0, i - 1)], d = Math.hypot(q.x - r.x, q.z - r.z); p.dx = (q.x - r.x) / d; p.dz = (q.z - r.z) / d; p.e = e; p.i = i; RS.push(p); const k = hk(p.x, p.z); (HASH.get(k) || HASH.set(k, []).get(k)).push(p); }); EDGES.push(e);
  }
  for (const k in POI) POI[k].y = nearRoad(POI[k].x, POI[k].z, 80).y;
}
const _r = { d: 1e9, y: 0, p: null, side: 0 };
export function nearRoad(x, z, R = 48) {
  let bd = 1e18, bp = null; const c = Math.ceil(R / HC); for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) { const l = HASH.get(hk(x + i * HC, z + j * HC)); if (l) for (const p of l) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bp = p; } } }
  if (!bp) { _r.d = 1e9; _r.p = null; return _r; } const e = bp.e.pts, t = (x - bp.x) * bp.dx + (z - bp.z) * bp.dz; _r.side = -(x - bp.x) * bp.dz + (z - bp.z) * bp.dx; _r.p = bp; const q = e[cl(bp.i + (t > 0 ? 1 : -1), 0, e.length - 1)], k = cl(Math.abs(t) / 4); _r.y = lerp(bp.y, q.y, k); const end = (bp.i === 0 && t < 0) || (bp.i === e.length - 1 && t > 0); _r.d = end ? Math.sqrt(bd) : Math.abs(_r.side); return _r;
}
const PADS = [['piazza', 44], ['casa', 26], ['officina', 24], ['nonna', 30], ['trevico', 34], ['mulino', 40]];
const N = 298, CELL = HALF * 2 / N; let HT;
export function fieldType(x, z) { // campi coltivati a toppe
  const s = 96, a = .35, X = (x * Math.cos(a) + z * Math.sin(a)) / s, Z = (-x * Math.sin(a) + z * Math.cos(a)) / (s * .72), i = Math.floor(X), j = Math.floor(Z), ox = hs(i, j + 99) * .22, h = hs(i, j), ex = Math.min(X - i, i + 1 - X, Z - j, j + 1 - Z); return { t: h < .30 ? 'grano' : h < .44 ? 'arato' : h < .66 ? 'ulivi' : h < .74 ? 'girasoli' : 'prato', e: ex, h: hs(i + 7, j), u: X - i, v: Z - j };
}
function calcH(x, z) {
  let h = base(x, z); const r = nearRoad(x, z, 48), d = r.d; h += (fbm(x * .011, z * .011) - .47) * 26 * ss(14, 90, d) + (fbm(x * .05, z * .05, 3) - .44) * 2.2 * ss(6, 30, d); if (d < 40) h = lerp(r.y - .14, h, ss(4.2, 30, d));
  for (const [k, R] of PADS) { const p = POI[k], q = Math.hypot(x - p.x, z - p.z); if (q < R + 34) h = lerp(p.y - .06, h, Math.max(ss(R, R + 34, q), 0)); if (d < 9 && q < R + 34) h = lerp(r.y - .14, h, ss(4.4, 9, d)); }
  const e = Math.max(Math.abs(x), Math.abs(z)); h += ss(HALF - 130, HALF, e) * 46; return h;
}
export function buildHeights() { HT = new Float32Array((N + 1) * (N + 1)); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) HT[j * (N + 1) + i] = calcH(-HALF + i * CELL, -HALF + j * CELL); }
export function terrainY(x, z) { const a = cl((x + HALF) / CELL, 0, N - .001), b = cl((z + HALF) / CELL, 0, N - .001), i = a | 0, j = b | 0, u = a - i, v = b - j, w = N + 1, k = j * w + i; const p = HT[k], q = HT[k + 1], r = HT[k + w], s = HT[k + w + 1]; return u + v < 1 ? p + (q - p) * u + (r - p) * v : s + (r - s) * (1 - u) + (q - s) * (1 - v); }
export const FLOORS = []; // superfici piane speciali {x,z,hw,hd,rot,y}
export function groundY(x, z) { for (const f of FLOORS) { const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0), dx = x - f.x, dz = z - f.z; if (Math.abs(dx * c - dz * s) < f.hw && Math.abs(dx * s + dz * c) < f.hd) return f.y; } const t = terrainY(x, z), r = nearRoad(x, z, 12); return r.d < 4.6 ? Math.max(t, r.y) : r.d < 6 ? Math.max(t, lerp(r.y, t, (r.d - 4.6) / 1.4)) : t; }

function noiseTex(sz, f, o = {}) { const c = canvas(sz, sz), g = c.getContext('2d'), d = g.createImageData(sz, sz), r = rng(o.seed || 5); f(d.data, sz, r); g.putImageData(d, 0, 0); return c; }
export function terrainMesh(scene) {
  const gt = noiseTex(512, (a, S, r) => { for (let i = 0; i < S * S; i++) { const v = 196 + (r() - .5) * 46; a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = v; a[i * 4 + 3] = 255; } }); const g = gt.getContext('2d'), r = rng(9); for (let i = 0; i < 9000; i++) { const x = r() * 512, y = r() * 512, l = 4 + r() * 11, v = r() < .5 ? 90 : 255; g.strokeStyle = `rgba(${v},${v},${v * .9 | 0},${.08 + r() * .22})`; g.lineWidth = .7 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 6, y - l); g.stroke(); }
  const map = tex(gt, { repeat: [1, 1] }); const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, envMapIntensity: .35 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec4 t1=texture2D(map,vMapUv),t2=texture2D(map,vMapUv*.137+.3),t3=texture2D(map,vMapUv*.021); diffuseColor.rgb*=(t1.rgb*.75+.42)*(t2.r*.55+.62)*(t3.r*.4+.72);`); };
  const pal = { grano: ['#c79a3f', '#d8b055'], arato: ['#7b5637', '#8f6846'], ulivi: ['#8b8a4c', '#7c8447'], girasoli: ['#a58b2d', '#6e7d31'], prato: ['#76863c', '#8b9446'] }, C = {}; for (const k in pal) C[k] = pal[k].map(c => new THREE.Color(c)); const dust = new THREE.Color('#a48f66'), rock = new THREE.Color('#8f8571'), dry = new THREE.Color('#a89a55'), grass = new THREE.Color('#7a8740'), hedge = new THREE.Color('#5a6a30');
  const K = 8, q = N / K; // blocchi
  const col = new THREE.Color(), CO = new Float32Array((N + 1) * (N + 1) * 3); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = -HALF + i * CELL, z = -HALF + j * CELL, f = fieldType(x, z), rd = nearRoad(x, z, 24).d, w = N + 1, k = j * w + i; const sl = Math.abs(HT[Math.min(k + 1, HT.length - 1)] - HT[k]) + Math.abs(HT[Math.min(k + w, HT.length - 1)] - HT[k]); col.copy(C[f.t][0]).lerp(C[f.t][1], fbm(x * .03, z * .03, 3)); col.lerp(hedge, ss(.09, .02, f.e) * .75); col.lerp(dry, fbm(x * .008 + 9, z * .008, 3) * .45); col.lerp(rock, ss(3.2, 6.5, sl)); col.lerp(grass, ss(20, 9, rd) * .7); col.lerp(dust, ss(9, 4.5, rd) * .8); for (const [n, R] of PADS) { const p = POI[n]; col.lerp(dust, ss(R + 8, R - 6, Math.hypot(x - p.x, z - p.z)) * .85); } CO[k * 3] = col.r; CO[k * 3 + 1] = col.g; CO[k * 3 + 2] = col.b; }
  const NO = new Float32Array(CO.length), n = new V3(); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const w = N + 1, k = j * w + i, a = HT[j * w + Math.max(0, i - 1)], b = HT[j * w + Math.min(N, i + 1)], c = HT[Math.max(0, j - 1) * w + i], d = HT[Math.min(N, j + 1) * w + i]; n.set(a - b, 2 * CELL, c - d).normalize(); NO[k * 3] = n.x; NO[k * 3 + 1] = n.y; NO[k * 3 + 2] = n.z; }
  const grp = new THREE.Group(); const cut = Array.from({ length: K + 1 }, (_, i) => Math.round(i * N / K));
  for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) { const i0 = cut[a], i1 = cut[a + 1], j0 = cut[b], j1 = cut[b + 1], W = i1 - i0 + 1, H = j1 - j0 + 1, P = new Float32Array(W * H * 3), Nn = new Float32Array(W * H * 3), Co = new Float32Array(W * H * 3), U = new Float32Array(W * H * 2), I = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, g_ = (j + j0) * (N + 1) + i + i0; P[k * 3] = -HALF + (i + i0) * CELL; P[k * 3 + 1] = HT[g_]; P[k * 3 + 2] = -HALF + (j + j0) * CELL; for (let c = 0; c < 3; c++) { Nn[k * 3 + c] = NO[g_ * 3 + c]; Co[k * 3 + c] = CO[g_ * 3 + c]; } U[k * 2] = P[k * 3] / 5; U[k * 2 + 1] = P[k * 3 + 2] / 5; if (i < W - 1 && j < H - 1) I.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); geo.setAttribute('color', new THREE.BufferAttribute(Co, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(I); const o = new THREE.Mesh(geo, m); o.receiveShadow = true; grp.add(o); }
  scene.add(grp); return grp;
}
export function cobbleCanvas() { const c = canvas(512, 512), g = c.getContext('2d'), r = rng(4); g.fillStyle = '#57514a'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = (y % 2) * 16, v = 118 + r() * 52, px = (x * 32 + o) % 512; for (const q of [px, px - 512]) { g.fillStyle = `rgb(${v},${v * .955 | 0},${v * .88 | 0})`; g.beginPath(); g.roundRect(q + 1.5, y * 32 + 1.5, 29, 29, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.roundRect(q + 4, y * 32 + 3, 20, 10, 5); g.fill(); } } return c; }
export function roadMeshes(scene) {
  const c = canvas(256, 1024), g = c.getContext('2d'), r = rng(2); g.fillStyle = '#4b4a4a'; g.fillRect(0, 0, 256, 1024); const d = g.getImageData(0, 0, 256, 1024); for (let i = 0; i < d.data.length; i += 4) { const n = (r() - .5) * 34; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() < .5 ? '20,20,22' : '110,106,100'},.14)`; g.beginPath(); g.ellipse(r() * 256, r() * 1024, 10 + r() * 34, 14 + r() * 60, 0, 0, 7); g.fill(); } for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(18,18,18,.55)'; g.lineWidth = 1.4; let x = r() * 256, y = r() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - .5) * 26; y += r() * 20; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(34,33,33,.35)'; g.fillRect(56, 0, 26, 1024); g.fillRect(174, 0, 26, 1024); g.fillStyle = 'rgba(232,228,214,.86)'; g.fillRect(17, 0, 6, 1024); g.fillRect(233, 0, 6, 1024); for (let k = 0; k < 2; k++) g.fillRect(125, k * 512 + 60, 6, 270); for (const [x0, x1] of [[0, 12], [244, 256]]) for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${150 + r() * 40 | 0},${130 + r() * 34 | 0},${95 + r() * 26 | 0},.6)`; g.fillRect(x0 + r() * (x1 - x0), r() * 1024, 3, 3); }
  const asp = new THREE.MeshStandardMaterial({ map: tex(c, { repeat: [1, 1] }), roughness: .93, envMapIntensity: .4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), cob = new THREE.MeshStandardMaterial({ map: tex(cobbleCanvas(), { repeat: [1, 1] }), roughness: .9, envMapIntensity: .4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const e of EDGES) { const step = 40; for (let s = 0; s < e.pts.length - 1; s += step) { const P = [], U = [], I = [], Nn = [], q = e.pts.slice(s, s + step + 1); q.forEach((p, k) => { for (const [o, dy, u] of [[-5.2, -.42, 0], [-RW, 0, .035], [0, .05, .5], [RW, 0, .965], [5.2, -.42, 1]]) { P.push(p.x - p.dz * o, p.y + dy + .02, p.z + p.dx * o); U.push(e.paved ? o / 4 : u, p.s / (e.paved ? 4 : 16)); Nn.push(0, 1, 0); } if (k) for (let j = 0; j < 4; j++) { const a = (k - 1) * 5 + j, b = k * 5 + j; I.push(a, a + 1, b, b, a + 1, b + 1); } }); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); const nn = geo.attributes.normal; if (nn.getY(2) < 0) { const x = geo.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } geo.computeVertexNormals(); } const m = new THREE.Mesh(geo, e.paved ? cob : asp); m.receiveShadow = true; scene.add(m); } }
  return { asp, cob };
}
// percorso piu breve lungo le strade (per mappa e GPS)
export function route(ax, az, bx, bz) {
  const A = nearRoad(ax, az, 260); if (!A.p) return []; const a = A.p, B = nearRoad(bx, bz, 120); if (!B.p) return []; const b = B.p; const seg = (e, i, j) => { const o = []; if (i <= j) for (let k = i; k <= j; k++) o.push(e.pts[k]); else for (let k = i; k >= j; k--) o.push(e.pts[k]); return o; };
  let best = null; if (a.e === b.e) best = { d: Math.abs(a.s - b.s), p: seg(a.e, a.i, b.i) }; const dist = {}, prev = {}, Q = new Set(Object.keys(NODES)); for (const n of Q) dist[n] = 1e9; dist[a.e.a] = a.s; dist[a.e.b] = Math.min(dist[a.e.b], a.e.len - a.s); prev[a.e.a] = null; prev[a.e.b] = null;
  while (Q.size) { let u = null; for (const n of Q) if (u === null || dist[n] < dist[u]) u = n; Q.delete(u); for (const e of EDGES) { const v = e.a === u ? e.b : e.b === u ? e.a : null; if (v && dist[u] + e.len < dist[v]) { dist[v] = dist[u] + e.len; prev[v] = [u, e]; } } }
  for (const [n, d] of [[b.e.a, b.s], [b.e.b, b.e.len - b.s]]) { const T = dist[n] + d; if (!best || T < best.d - .01) { const chain = []; let k = n; while (prev[k]) { chain.unshift([prev[k][1], prev[k][0]]); k = prev[k][0]; } let p = seg(a.e, a.i, k === a.e.a ? 0 : a.e.pts.length - 1); for (const [e, from] of chain) p = p.concat(e.a === from ? e.pts : [...e.pts].reverse()); p = p.concat(seg(b.e, n === b.e.a ? 0 : b.e.pts.length - 1, b.i)); best = { d: T, p }; } }
  return best ? best.p : [];
}
