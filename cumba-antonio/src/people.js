// Personaggi: caricamento, materiali, scheletro con cinematica inversa, espressioni.
import * as THREE from 'three';
import { vestTexture, tex, canvas } from './patches.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
let H, BUF, TEX = {}, BI = {};
const TL = new THREE.TextureLoader();
export const texUrl = n => new URL(`../assets/tex/${n}.webp`, import.meta.url).href;

export async function loadPeople(progress = () => { }) {
  const u = f => new URL('../assets/' + f, import.meta.url).href;
  H = await (await fetch(u('people.json'))).json(); H.bones.forEach((b, i) => BI[b] = i);
  const r = await fetch(u('people-data.json')); const total = H.size; let got = 0; const parts = [];
  if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress(Math.min(.8, got / total * .8)); } }
  else parts.push(new Uint8Array(await r.arrayBuffer()));
  const all = new Uint8Array(parts.reduce((a, b) => a + b.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  const out = new Uint8Array(H.bytes); o = 0; for (const c of JSON.parse(new TextDecoder().decode(all))) { const s = atob(c); for (let i = 0; i < s.length; i++) out[o++] = s.charCodeAt(i); } BUF = out.buffer;
  const names = ['middleage_caucasian_male', 'middleage_caucasian_female', 'old_caucasian_male', 'old_caucasian_female', 'young_caucasian_male', 'young_caucasian_female',
    'male_casualsuit02', 'male_casualsuit04', 'male_casualsuit05', 'male_casualsuit06', 'male_worksuit01', 'male_elegantsuit01', 'female_casualsuit01', 'female_elegantsuit01',
    'male_casualsuit02_n', 'male_casualsuit04_n', 'male_casualsuit05_n', 'male_casualsuit06_n', 'male_worksuit01_n', 'female_casualsuit01_n', 'female_elegantsuit01_n',
    'shoes01', 'shoes03', 'shoes04', 'shoes05', 'shoes06', 'short01', 'short03', 'ponytail01', 'brown_eye', 'blue_eye', 'green_eye', 'lash', 'eyebrow001', 'eyebrow006', 'eyebrow009', 'strand'];
  let n = 0; await Promise.all(names.map(async k => { const t = await TL.loadAsync(texUrl(k)); t.colorSpace = k.endsWith('_n') ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; TEX[k] = t; progress(.8 + .2 * ++n / names.length); }));
}
const A = (T, [o, n]) => new T(BUF, o, n);
function topoAttrs(t) {
  if (t.at) return t.at; const uq = A(Uint16Array, t.uv), [u0, v0, us, vs] = t.uvr, uv = new Float32Array(uq.length);
  for (let i = 0; i < uq.length; i += 2) { uv[i] = u0 + uq[i] / 65535 * us; uv[i + 1] = v0 + uq[i + 1] / 65535 * vs; }
  return t.at = { uv: new THREE.BufferAttribute(uv, 2), si: new THREE.BufferAttribute(A(Uint8Array, t.si), 4), sw: new THREE.BufferAttribute(A(Uint8Array, t.sw), 4, true) };
}
function baseGeo(e, t) {
  const g = new THREE.BufferGeometry(), at = topoAttrs(t), p = A(Int16Array, e.p), f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] * 1e-4;
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(A(Int8Array, e.nn), 4, true));
  g.setAttribute('uv', at.uv); g.setAttribute('skinIndex', at.si); g.setAttribute('skinWeight', at.sw); return g;
}
const idx = (t, k) => t['ix' + k] || (t['ix' + k] = new THREE.BufferAttribute(A(Uint16Array, t['i' + k]), 1));
const MORPHS = ['blink', 'open', 'smile', 'angry', 'up'];
function addMorphs(g, t, hs) {
  if (!t.m) return; const n = t.n; g.morphTargetsRelative = true;
  g.morphAttributes.position = MORPHS.map(k => { const f = new Float32Array(n * 3), m = t.m[k]; if (m) { const ii = A(Uint16Array, m[1]), d = A(Int16Array, m[2]); for (let i = 0; i < m[0]; i++) for (let c = 0; c < 3; c++) f[ii[i] * 3 + c] = d[i * 3 + c] * 1e-5 * hs; } const a = new THREE.BufferAttribute(f, 3); a.name = k; return a; });
}
// ---- materiali ----
const MC = {}; const mat = (k, f) => MC[k] || (MC[k] = f());
const furPatch = (len, col, col2) => sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fur; varying vec2 vF; varying vec2 vFu;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvF=fur; vFu=uv;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
  varying vec2 vF; varying vec2 vFu; float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
    .replace('#include <map_fragment>', `
  vec2 fp=vFu*vec2(82.,62.); fp.x+=vF.y*.9*sin(vFu.y*3.); vec2 fc=floor(fp); float fr=h2(fc); vec2 fd=fract(fp)-.5+(fr-.5)*.4;
  float hh=vF.x*(.62+.55*fr); float ed=length(fd*vec2(1.,.55)); float aw=fwidth(ed)+.12;
  float al=smoothstep(.60-.30*vF.y+aw,.60-.30*vF.y-aw,ed)*smoothstep(-.06,.14,hh-vF.y)*smoothstep(fr*.45-.12,fr*.45+.18,vF.x);
  float far_=clamp(fwidth(fp.x)*1.1-.35,0.,1.); al=mix(al,smoothstep(.12,.75,vF.x)*(1.-vF.y*.55)*.8,far_);
  if(al<.02) discard; diffuseColor.a*=al;
  diffuseColor.rgb=mix(vec3(${col2}),vec3(${col}),vF.y*.8+.2*fr)*(.62+.5*vF.y);`);
};
const rgb = c => { const k = new THREE.Color(c); return `${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)}`; };
const DEF = {
  antonio: { top: '#1a1a1c', bottom: '#dfe3ea', shoes: '#4a3a30', fur: '#17120e', vest: ['easy', 'ANTONIO', 'PRESIDENTE'], eye: 'brown_eye', shade: .5, beardShade: .62, tan: '#f3cdb2' },
  angelo: { top: '#a8372c', bottom: '#8e97a8', shoes: '#ffffff', fur: '#2a1a10', vest: ['easy', 'ANGELO', 'VICE'], eye: 'brown_eye', hair: '#7a5236', brow: '#2a1a10', shade: .45, beardShade: .93, tan: '#f8d6bd' },
  mattiaP: { top: '#3f6fb5', bottom: '#ffffff', shoes: '#ffffff', eye: 'blue_eye', fur: '#c79c50', hair: '#ffe19a', shade: .8, brow: '#c9a35a', tan: '#fff1e4' },
  mattiaG: { top: '#d9d9d4', bottom: '#4b4f5c', shoes: '#3a3434', fur: '#0e0c0b', vest: ['easy', 'MATTIA', 'SOCIO'], eye: 'brown_eye', hair: '#1a1614', beardShade: .8, tan: '#f7dcc6' },
  michelangelo: { top: '#f2f0ea', bottom: '#4a4a52', shoes: '#ffffff', fur: '#8f8c88', fur2: '#4a4744', vest: ['apron'], eye: 'brown_eye', hair: '#f4f3f1', bright: 1.5, brow: '#5d5955', shade: .82, tan: '#ffdcc4' },
  armando: { top: '#c9ccd2', bottom: '#5f7fae', shoes: '#ffffff', fur: '#14100d', eye: 'green_eye', brow: '#17110d', shade: .5, tan: '#f3cfb6' },
  lugrosso: { top: '#7a2020', bottom: '#6d6a66', shoes: '#ffffff', fur: '#3b2415', vest: ['cinghiali', 'LU GROSSO', 'CAPO'], eye: 'brown_eye', shade: .74, beardShade: .6, tan: '#f0c3a5' },
  flo: { top: '#c9365a', bottom: '#ffffff', shoes: '#ffffff', eye: 'green_eye', hair: '#7d492a', mesh: '#ffdc9a', fur: '#3d2415', brow: '#4a3020', shade: .6, tan: '#ffe4cf' },
  nonna: { top: '#ffffff', bottom: '#ffffff', shoes: '#ffffff', hair: '#ff7a14', bright: 2.6, eye: 'brown_eye', brow: '#b5601f', tan: '#ffe6d6' },
  maresciallo: { top: '#39405c', bottom: '#39405c', shoes: '#ffffff', fur: '#2a221c', eye: 'brown_eye', shade: .72, tan: '#f8d8c0' },
  rocco: { top: '#3c4038', bottom: '#5b5e66', shoes: '#ffffff', fur: '#0c0a0a', eye: 'green_eye', hair: '#191313', shade: .5, beardShade: .72, tan: '#ecc4a8' },
  vipera: { top: '#23301c', bottom: '#5a5d63', shoes: '#ffffff', fur: '#17120e', vest: ['vipere', '', 'VIPERA'], cloth: '#2d6b1d', eye: 'green_eye', shade: .5, beardShade: .74, tan: '#f0cdb4' },
  viperaG: { top: '#161a13', bottom: '#4d5058', shoes: '#ffffff', fur: '#3f9a1c', fur2: '#12300a', vest: ['vipere', '', 'VIPERA'], eye: 'brown_eye', shade: .66, beardShade: .74, tan: '#edc6ab' },
  bikerA: { top: '#26282d', bottom: '#8b93a2', shoes: '#ffffff', fur: '#6b4a2e', vest: ['easy', '', 'SOCIO'], cloth: '#a32020', eye: 'blue_eye', tan: '#f3ccb2' },
  bikerB: { top: '#1c1c20', bottom: '#6a6e7a', shoes: '#ffffff', eye: 'brown_eye', hair: '#b5762f', brow: '#7a5a3a', tan: '#fde2d0' },
};
export const HAS = id => !!H.chars[id];

const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _q = new Q4(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Zf = new V3(0, 0, 1);
const basis = (dir, n, out) => { const y = _a.copy(dir).normalize(), z = _b.copy(n).addScaledVector(y, -n.dot(y)).normalize(), x = _c.crossVectors(y, z); _m.makeBasis(x, y, z); return out.setFromRotationMatrix(_m); };

// Una posa: tutti i valori relativi alla taglia del corpo
export const POSE0 = () => ({
  hp: [0, 0, 0], hr: [0, 0, 0], sp: [0, 0, 0], ch: [0, 0, 0], nk: [0, 0, 0], hd: [0, 0, 0],
  hL: [.22, -.95, .06], hR: [-.22, -.95, .06], eL: [.35, -.2, -1], eR: [-.35, -.2, -1], wL: [0, 0, 0], wR: [0, 0, 0],
  fL: [0, 0, 0], fR: [0, 0, 0], kL: [.12, 0, 1], kR: [-.12, 0, 1], tL: [0, 0, 0], tR: [0, 0, 0], gL: .35, gR: .35, cL: [0, 0, 0], cR: [0, 0, 0],
});

export class Person extends THREE.Group {
  constructor(id, o = {}) {
    super(); this.pid = id; const c = H.chars[id], D = this.D = { ...DEF[id], ...o }; this.c = c; this.scaleH = c.h / 1.8;
    // scheletro
    this.J = c.J.map(j => new V3(...j)); this.bones = H.bones.map((n, i) => { const b = new THREE.Bone(); b.name = n; const p = H.parents[i]; b.position.copy(this.J[i]); if (p >= 0) b.position.sub(this.J[p]); return b; });
    this.bones.forEach((b, i) => { const p = H.parents[i]; if (p >= 0) this.bones[p].add(b); }); this.add(this.bones[0]); this.updateMatrixWorld(true);
    this.skel = new THREE.Skeleton(this.bones); this.G = this.bones.map(() => new Q4()); this.P = this.bones.map(() => new V3());
    this.meshes = []; this.lods = [];
    const sh = D.shadow !== false; const hs = c.hs[1] || c.hs[0];
    const mk = (g0, g1, m, name, cast = false) => { const s = new THREE.SkinnedMesh(g0, m); s.bind(this.skel, this.matrixWorld); s.frustumCulled = false; s.castShadow = cast && sh; s.receiveShadow = true; s.name = name; this.add(s); this.meshes.push(s); this.lods.push([g0, g1]); return s; };
    const two = (e, t, prep) => { const g0 = baseGeo(e, t); prep && prep(g0); g0.setIndex(idx(t, 0)); let g1 = null; if (t.i1[1]) { g1 = new THREE.BufferGeometry(); for (const k in g0.attributes) g1.setAttribute(k, g0.attributes[k]); g1.setIndex(idx(t, 1)); } return [g0, g1]; };
    const P = c.parts;
    { // pelle
      const e = P.skin, t = H.topo[e.topo]; const [g0, g1] = two(e, t, g => {
        const mk_ = A(Uint8Array, t.mk), col = new Uint8Array(t.n * 4), f = new THREE.Color(D.fur || D.hair || '#777'), hasS = !!(P.fur || P.hair || P.cards), sS = D.shade ?? 1, bS = D.beardShade ?? 1, tan = new THREE.Color(D.tan || '#fff').convertLinearToSRGB();
        for (let i = 0; i < t.n; i++) { const s = hasS ? mk_[i * 4] / 255 : 0, b = mk_[i * 4 + 1] / 255; const k = (1 - s * (1 - sS)) * (1 - b * (1 - bS)); col[i * 4] = 255 * tan.r * k; col[i * 4 + 1] = 255 * tan.g * k * (1 - .02 * (1 - k)); col[i * 4 + 2] = 255 * tan.b * k; col[i * 4 + 3] = 255; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
      }); addMorphs(g0, t, hs);
      this.face = mk(g0, g1, mat('skin' + c.skin, () => new THREE.MeshStandardMaterial({ map: TEX[c.skin], roughness: .58, metalness: 0, vertexColors: true, envMapIntensity: .55 })), 'skin', true);
      const te = P.teeth, tt = H.topo[te.topo]; const [t0] = two(te, tt); addMorphs(t0, tt, hs);
      this.teeth = mk(t0, null, mat('teeth', () => { const k = canvas(4, 1), g = k.getContext('2d'); g.fillStyle = '#d6cdbb'; g.fillRect(0, 0, 2, 1); g.fillStyle = '#4e2020'; g.fillRect(2, 0, 2, 1); const x = tex(k); x.magFilter = THREE.NearestFilter; return new THREE.MeshStandardMaterial({ map: x, roughness: .55, side: 2 }); }), 'teeth');
    }
    { const e = P.eyes, t = H.topo[e.topo]; mk(...two(e, t), mat(D.eye, () => new THREE.MeshStandardMaterial({ map: TEX[D.eye], roughness: .12, envMapIntensity: 1.1 })), 'eyes'); }
    { const e = P.lash, t = H.topo[e.topo]; mk(...two(e, t), mat('lash', () => new THREE.MeshStandardMaterial({ map: TEX.lash, color: '#111', alphaTest: .35, side: 2, roughness: 1 })), 'lash'); }
    { const e = P.brow, t = H.topo[e.topo], bc = D.brow || D.fur || '#2a1d14'; mk(...two(e, t), mat('brow' + e.topo + bc, () => new THREE.MeshStandardMaterial({ map: TEX[e.topo], color: bc, transparent: true, depthWrite: false, side: 2, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })), 'brow'); }
    { // vestiti
      const e = P.suit, t = H.topo[e.topo]; const [g0, g1] = two(e, t, g => { const tp = A(Uint8Array, t.top), col = new Uint8Array(t.n * 4), a = new THREE.Color(D.top).convertLinearToSRGB(), b = new THREE.Color(D.bottom).convertLinearToSRGB(); const L = v => { const x = new THREE.Color().copy(v).convertSRGBToLinear(); return x; }; const A1 = L(a), B1 = L(b); for (let i = 0; i < t.n; i++) { const k = tp[i] ? A1 : B1; col[i * 4] = 255 * k.r; col[i * 4 + 1] = 255 * k.g; col[i * 4 + 2] = 255 * k.b; col[i * 4 + 3] = 255; } g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); });
      mk(g0, g1, mat('suit' + e.topo, () => new THREE.MeshStandardMaterial({ map: TEX[e.topo], normalMap: TEX[e.topo + '_n'] || null, roughness: .86, vertexColors: true, side: 2, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -24 })), 'suit', true);
    }
    { const e = P.shoes, t = H.topo[e.topo]; mk(...two(e, t), mat('shoes' + e.topo + D.shoes, () => new THREE.MeshStandardMaterial({ map: TEX[e.topo], color: D.shoes, roughness: .55 })), 'shoes', true); }
    if (P.hair) { const e = P.hair, t = H.topo[e.topo]; mk(...two(e, t), mat('hair' + e.topo + D.hair, () => new THREE.MeshStandardMaterial({ map: TEX[e.topo], color: new THREE.Color(D.hair).multiplyScalar(D.bright || 1), alphaTest: .42, side: 2, roughness: .5, envMapIntensity: .7 })), 'hair', true); }
    const own = (e, m, name, cast) => mk(...two(e, e, g => { if (e.c && D.mesh) { const c4 = A(Uint8Array, e.c), col = new Uint8Array(e.n * 4), a = new THREE.Color(D.hair), b = new THREE.Color(D.mesh); for (let i = 0; i < e.n; i++) { const k = c4[i * 4] * (.5 + .5 * c4[i * 4 + 1] / 255), h = c4[i * 4 + 2] / 255; col[i * 4] = k * (a.r + (b.r - a.r) * h); col[i * 4 + 1] = k * (a.g + (b.g - a.g) * h); col[i * 4 + 2] = k * (a.b + (b.b - a.b) * h); col[i * 4 + 3] = 255; } g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); } else if (e.c) { const c4 = A(Uint8Array, e.c), col = new Uint8Array(e.n * 4); for (let i = 0; i < e.n; i++) { const k = c4[i * 4] / 255 * (.5 + .5 * c4[i * 4 + 1] / 255) * 255; col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = k; col[i * 4 + 3] = 255; } g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); } }), m, name, cast);
    if (P.cards) this.hairMesh = own(P.cards, mat('cards' + D.hair + (D.mesh || ''), () => new THREE.MeshStandardMaterial({ map: TEX.strand, color: D.mesh ? new THREE.Color(2.1, 1.95, 1.8) : D.hair, alphaTest: .34, side: 2, roughness: .6, vertexColors: true, envMapIntensity: D.bright ? .7 : .35 })), 'cards', true), D.bright && !this.hairMesh.material.br && (this.hairMesh.material.br = 1, this.hairMesh.material.color.multiplyScalar(D.bright));
    if (P.vest && D.vest) own(P.vest, mat('vest' + D.vest.join(), () => new THREE.MeshStandardMaterial({ map: vestTexture(...D.vest), roughness: D.vest[0] === 'apron' ? .95 : .46, side: 2, envMapIntensity: .8, polygonOffset: true, polygonOffsetFactor: -2.5, polygonOffsetUnits: -40 })), 'vest', true);
    if (P.cloth) own(P.cloth, mat('cloth' + D.cloth, () => { const k = canvas(128, 128), g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(16 + x * 32 + (y % 2) * 16, 16 + y * 32, 5, 0, 7); g.fill(); } return new THREE.MeshStandardMaterial({ map: tex(k, { repeat: [1, 1] }), color: D.cloth, roughness: .9, side: 2 }); }), 'cloth', true);
    for (const k of ['fur', 'beard']) if (P[k]) mk(this.furGeo(P[k]), null, mat('fur' + D.fur + (D.fur2 || ''), () => { const m = new THREE.MeshStandardMaterial({ roughness: .85, envMapIntensity: .3, transparent: true, depthWrite: false }); m.onBeforeCompile = furPatch(1, rgb(D.fur), rgb(D.fur2 || new THREE.Color(D.fur).multiplyScalar(.45))); m.customProgramCacheKey = () => 'fur' + D.fur + (D.fur2 || ''); return m; }), k);
    if (c.wrist) this.addBracelets(c.wrist); if (c.glasses) this.addGlasses(c.glasses); if (c.cap) this.addCap();
    this.pose = POSE0(); this.want = POSE0(); this.t = Math.random() * 10; this.blinkT = Math.random() * 4; this.mood = 'calm'; this.talk = 0; this.fx = { blink: 0, open: 0, smile: 0, angry: 0, up: 0 }; this.anim = 'idle'; this.at = 0; this.rate = 12; this.reach = {}; this.lod = 0; this.wide = D.wide ?? Math.max(0, (this.bellyR() - .15) * 1.3);
    this.armLen = this.J[BI.foreL].distanceTo(this.J[BI.armL]) + this.J[BI.handL].distanceTo(this.J[BI.foreL]);
  }
  bellyR() { const p = this.meshes.find(m => m.name === 'suit').geometry.attributes.position; let x = 0; const y0 = this.J[BI.spine].y; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y0) < .05) x = Math.max(x, Math.abs(p.getX(i))); return x; }
  furGeo(L) {
    const pos = [], nor = [], uv = [], si = [], sw = [], fu = [], ix = []; let off = 0;
    for (const e of L) {
      const p = A(Int16Array, e.p), n = A(Int8Array, e.nn), u = A(Uint16Array, e.uv), s = A(Uint8Array, e.si), w = A(Uint8Array, e.sw), d = A(Uint8Array, e.d), I = A(Uint16Array, e.i0), [u0, v0, us, vs] = e.uvr;
      for (let l = 0; l < e.lay; l++) { const t = (l + .4) / e.lay; for (let i = 0; i < e.n; i++) { const D = d[i] / 255, k = e.len * t * Math.min(1, Math.max(.15, D * 1.2)), q = t * t * D; for (let c = 0; c < 3; c++) { pos.push(p[i * 3 + c] * 1e-4 * (c ? 1 : 1 - (e.tap || 0) * t * t) + n[i * 4 + c] / 127 * k * (c ? 1 : 1 - (e.tap || 0) * 1.2 * t) + e.comb[c] * q); nor.push(n[i * 4 + c] / 127); } uv.push(u0 + u[i * 2] / 65535 * us, v0 + u[i * 2 + 1] / 65535 * vs); for (let c = 0; c < 4; c++) { si.push(s[i * 4 + c]); sw.push(w[i * 4 + c] / 255); } fu.push(D, t); } for (const i of I) ix.push(i + off); off += e.n; }
    }
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', F(sw, 4)); g.setAttribute('fur', F(fu, 2)); g.setIndex(ix); return g;
  }
  addGlasses(kind) {
    const G = new THREE.Group(), c = this.c, head = this.J[BI.head], sunG = kind === 3; const ex = c.eye[0], ey = c.eye[1], ez = c.eye[2]; const fr = mat('gl' + kind, () => new THREE.MeshStandardMaterial({ color: kind === 2 ? '#9a9da3' : '#0b0b0d', roughness: .2, metalness: kind === 2 ? .9 : .1 })); const lens = sunG ? mat('lensS', () => new THREE.MeshStandardMaterial({ color: '#23262c', roughness: .05, metalness: .85, envMapIntensity: 1.0, side: 2 })) : mat('lens', () => new THREE.MeshPhysicalMaterial({ color: '#dfeaf2', transparent: true, opacity: .16, roughness: .03, metalness: 0, envMapIntensity: 2 }));
    const rw = sunG ? .0262 : .0265, rh = sunG ? .0195 : kind === 1 ? .0205 : .017, z = ez + .0285; const outline = (s, r) => { const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, k = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 3.2) + Math.pow(Math.abs(Math.sin(a)), 3.2), 1 / 3.2); pts.push(new V3(s * ex + Math.cos(a) * r * k * rw, ey - .002 + Math.sin(a) * r * k * rh, z - Math.abs(Math.cos(a) * k * rw * s + s * ex) * .10)); } return pts; };
    const th = kind === 2 ? .0011 : sunG ? .0020 : .0021; const add = (g, m) => { const o = new THREE.Mesh(g, m); G.add(o); return o; };
    for (const s of [-1, 1]) { const pts = outline(s, 1); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, th, 6, true), fr); const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p.x, p.y))); const lg = new THREE.ShapeGeometry(sh, 4); const lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, z - Math.abs(lp.getX(i)) * .10); lg.computeVertexNormals(); add(lg, lens);
      const x0 = s * (ex + rw), earX = s * (.0765 * this.c.hs[0]); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(x0, ey + .004, z - .006), new V3(earX, ey + .005, ez - .02), new V3(earX, ey + .002, ez - .085), new V3(earX * .97, ey - .025, ez - .108)]), 14, th * .85, 5), fr); }
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new V3(-ex + rw, ey + .002, z - .001), new V3(0, ey + .009, z + .004), new V3(ex - rw, ey + .002, z - .001)), 8, th, 6), fr);
    G.position.copy(head).negate(); this.bones[BI.head].add(G); this.glasses = G;
  }
  addBracelets(W) { // destra: catena di moto. sinistra: bracciale semplice
    const steel = mat('chain', () => new THREE.MeshStandardMaterial({ color: '#d4d6da', metalness: 1, roughness: .22, envMapIntensity: 1.5 })), dark = mat('chainD', () => new THREE.MeshStandardMaterial({ color: '#4d4f55', metalness: 1, roughness: .35 })), band = mat('band', () => new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 1, roughness: .28, envMapIntensity: 1.3 }));
    for (const s of ['R', 'L']) {
      const w = W[s], ax = new V3(...w.ax), c = new V3(...w.c).sub(this.J[BI['fore' + s]]), u = new V3(0, 0, 1).addScaledVector(ax, -ax.z).normalize(), v = new V3().crossVectors(ax, u);
      const N = s === 'R' ? 20 : 40, rad = []; for (let i = 0; i < N; i++) { const a = i / N * 6.2832; let m = 0; for (const q of w.pts) { const p = new V3(...q), l = p.length(), d = Math.atan2(p.dot(v), p.dot(u)) - a; if (Math.cos(d) > .9) m = Math.max(m, l); } rad.push(m || .034); } const sm = rad.map((r, i) => (rad[(i + N - 1) % N] + r * 2 + rad[(i + 1) % N]) / 4 + .0022);
      const pt = (i, k = 0) => { const a = i / N * 6.2832; return u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)).multiplyScalar(sm[((i % N) + N) % N] + k).add(c); };
      const G = new THREE.Group();
      if (s === 'L') { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(N).keys()].map(i => pt(i)), true), 48, .0030, 6, true), band); G.add(m); }
      else { // maglie esterne/interne alternate con i rulli, come una catena vera
        const sh = new THREE.Shape(); sh.absarc(-.0062, 0, .0048, Math.PI * .5, Math.PI * 1.5); sh.quadraticCurveTo(0, -.0030, .0062, -.0048); sh.absarc(.0062, 0, .0048, -Math.PI * .5, Math.PI * .5); sh.quadraticCurveTo(0, .0030, -.0062, .0048); const pg = new THREE.ExtrudeGeometry(sh, { depth: .0014, bevelEnabled: false, curveSegments: 5 }), rg = new THREE.CylinderGeometry(.0034, .0034, .0125, 8);
        const L = new THREE.InstancedMesh(pg, steel, N * 2), R = new THREE.InstancedMesh(rg, dark, N), M = new THREE.Matrix4(), q = new Q4();
        for (let i = 0; i < N; i++) { const a = pt(i), b = pt(i + 1), t = b.clone().sub(a), len = t.length(), mid = a.clone().add(b).multiplyScalar(.5), n = mid.clone().sub(c).normalize(); t.normalize(); M.makeBasis(t, new V3().crossVectors(ax, t), ax); q.setFromRotationMatrix(M); const k = len / .0125; for (const e of [0, 1]) { const o = (i % 2 ? .0040 : .0056) * (e ? 1 : -1) - .0007; L.setMatrixAt(i * 2 + e, M.compose(mid.clone().addScaledVector(ax, o), q, new V3(k, 1, 1))); } const q2 = new Q4().setFromUnitVectors(Y, ax); R.setMatrixAt(i, M.compose(a, q2, new V3(1, 1, 1))); }
        G.add(L, R); }
      this.bones[BI['fore' + s]].add(G); (this.brace = this.brace || []).push(G);
    }
  }
  addCap() { // berretto da carabiniere
    const G = new THREE.Group(), c = this.c, y = c.eye[1] + .052; const M = mat('cap', () => new THREE.MeshStandardMaterial({ color: '#12172b', roughness: .7 })), R = mat('capr', () => new THREE.MeshStandardMaterial({ color: '#b3161c', roughness: .6 })), S = mat('caps', () => new THREE.MeshStandardMaterial({ color: '#d9d9dc', metalness: .95, roughness: .25 })), Bk = mat('capb', () => new THREE.MeshStandardMaterial({ color: '#08080a', roughness: .18 }));
    const cz = c.eye[2] - .062; const L = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 28), m); o.position.set(0, y, cz); o.scale.set(1, 1, 1.22); G.add(o); return o; };
    L([[.081, 0], [.083, .035]], M); L([[.0835, .004], [.0845, .014]], R); const top = L([[.083, .035], [.118, .062], [.116, .070], [.06, .080], [0, .081]], M); top.rotation.x = -.10; top.position.y -= .004;
    const vis = new THREE.Mesh(new THREE.SphereGeometry(.09, 24, 6, Math.PI * .15, Math.PI * .7, Math.PI * .38, Math.PI * .13), Bk); vis.scale.set(.98, .5, 1.45); vis.position.set(0, y - .012, cz + .008); G.add(vis);
    const fl = new THREE.Mesh(new THREE.OctahedronGeometry(.017), S); fl.scale.set(1, 1.35, .35); fl.position.set(0, y + .032, cz + .108); G.add(fl);
    G.position.copy(this.J[BI.head]).negate(); this.bones[BI.head].add(G); this.cap = G;
  }
  setLod(l) { if (l === this.lod) return; this.lod = l; this.meshes.forEach((m, i) => { const [a, b] = this.lods[i]; if (l === 0) { m.geometry = a; m.visible = true; } else { if (b) { m.geometry = b; m.visible = true; } else m.visible = false; if (['eyes', 'lash', 'brow', 'teeth'].includes(m.name)) m.visible = false; if ((m.name === 'fur' && this.pid !== 'viperaG')) m.visible = false; if (m.name === 'beard') m.visible = l === 1; } }); if (this.glasses) this.glasses.visible = l < 2; if (this.brace) this.brace.forEach(b => b.visible = l === 0); if (l) this.face.morphTargetInfluences = undefined; else { this.face.updateMorphTargets(); } }
  bone(n) { return this.bones[BI[n]]; }
  joint(n) { return this.J[BI[n]]; }
  // applica la posa (chiamata una volta per fotogramma)
  solve() {
    const p = this.pose, B = this.bones, G = this.G, P = this.P, J = this.J, S = this.scaleH, E = (r, o) => o.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ'));
    const setL = (i, par) => { B[i].quaternion.copy(_q.copy(G[par]).invert().multiply(G[i])); };
    B[0].position.set(J[0].x + p.hp[0] * S, J[0].y + p.hp[1] * S, J[0].z + p.hp[2] * S); P[0].copy(B[0].position); E(p.hr, G[0]); B[0].quaternion.copy(G[0]);
    const fk = (i, par, r) => { P[i].copy(J[i]).sub(J[par]).applyQuaternion(G[par]).add(P[par]); E(r, B[i].quaternion); G[i].copy(G[par]).multiply(B[i].quaternion); };
    fk(1, 0, p.sp); fk(2, 1, p.ch); fk(3, 2, p.nk); fk(4, 3, p.hd);
    for (const s of ['L', 'R']) {
      const c = BI['clav' + s], a = BI['arm' + s], f = BI['fore' + s], h = BI['hand' + s]; fk(c, 2, p['c' + s]); P[a].copy(J[a]).sub(J[c]).applyQuaternion(G[c]).add(P[c]);
      const t = _d; const rc = this.reach[s]; const w = rc ? rc.w ?? 1 : 0; const hv = p['h' + s];
      // bersaglio della mano, relativo alla spalla a riposo ma trascinato col busto
      const out = this.wide * Math.max(0, 1 - Math.abs(hv[2]) * 1.6) * (hv[1] < -.3 ? 1 : 0); t.set(hv[0] + (s === 'L' ? out : -out), hv[1], hv[2]).multiplyScalar(this.armLen); _q.setFromEuler(_e.set(0, p.hr[1] + p.sp[1] * .6 + p.ch[1] * .6, 0)); t.applyQuaternion(_q).add(P[a]);
      if (w > 0) { const l = _b.copy(rc.pos); this.worldToLocal(l); t.lerp(l, w); }
      this.ik(a, f, h, c, t, p['e' + s], G, P, 1);
      const wr = p['w' + s]; if (rc && rc.quat) { _q.copy(this.quaternion).invert().multiply(rc.quat); G[h].slerp(_q, 0); } B[h].quaternion.setFromEuler(_e.set(wr[0], wr[1], wr[2], 'YXZ'));
      const g = p['g' + s], A0 = (this.fAx = this.fAx || {})[s] || (this.fAx[s] = (() => { // assi delle dita dalla linea delle nocche
        const kn = J[BI['f5a' + s]].clone().sub(J[BI['f2a' + s]]).normalize(), o = {}; for (const f of [2, 3, 4, 5]) { const d = J[BI[`f${f}b` + s]].clone().sub(J[BI[`f${f}a` + s]]).normalize(), ax = kn.clone().addScaledVector(d, -kn.dot(d)).normalize(), n = new V3().crossVectors(ax, d); if (n.dot(new V3(s === 'L' ? -1 : 1, -1, 0)) < 0) ax.negate(); o[f] = ax; }
        const fd = J[BI['f3b' + s]].clone().sub(J[BI['f3a' + s]]).normalize(), pn = new V3().crossVectors(o[3], fd); o.t = new Q4().setFromUnitVectors(J[BI['f2a' + s]].clone().sub(J[BI['thumb' + s]]).normalize(), pn.multiplyScalar(.55).addScaledVector(kn, .75).addScaledVector(fd, .45).normalize()); return o; })());
      for (const f of [2, 3, 4, 5]) { B[BI[`f${f}a` + s]].quaternion.setFromAxisAngle(A0[f], g * 1.45); B[BI[`f${f}b` + s]].quaternion.setFromAxisAngle(A0[f], g * 1.65); }
      B[BI['thumb' + s]].quaternion.identity().slerp(A0.t, Math.max(0, g - .1) * .85);
      const T = BI['thigh' + s], K = BI['shin' + s], F = BI['foot' + s]; P[T].copy(J[T]).sub(J[0]).applyQuaternion(G[0]).add(P[0]);
      const fp = p['f' + s]; const ft = _d.set(J[F].x + fp[0] * S, J[F].y + fp[1] * S, J[F].z + fp[2] * S); const rf = this.reach['F' + s]; if (rf) { const l = _b.copy(rf.pos); this.worldToLocal(l); ft.lerp(l, rf.w ?? 1); }
      this.ik(T, K, F, 0, ft, p['k' + s], G, P, -1);
      const tr = p['t' + s]; E(tr, G[F]); B[F].quaternion.copy(_q.copy(G[K]).invert().multiply(G[F])); B[BI['toe' + s]].quaternion.setFromAxisAngle(X, tr[3] || 0);
    }
  }
  ik(a, f, h, par, target, pole, G, P, dirn) {
    const J = this.J, B = this.bones, l1 = J[a].distanceTo(J[f]), l2 = J[f].distanceTo(J[h]); const d = new V3().subVectors(target, P[a]); let L = d.length(); const mx = (l1 + l2) * .9985; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } L = Math.max(L, Math.abs(l1 - l2) + .01); d.normalize();
    const pl = new V3(...pole); pl.addScaledVector(d, -pl.dot(d)); if (pl.lengthSq() < 1e-5) pl.set(0, 0, dirn < 0 ? 1 : -1).addScaledVector(d, -d.z); pl.normalize();
    const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); const el = new V3().copy(P[a]).addScaledVector(d, ca * l1).addScaledVector(pl, sa * l1); const up = new V3().subVectors(el, P[a]), hh = new V3().copy(P[a]).addScaledVector(d, L), lo = new V3().subVectors(hh, el);
    const n = new V3().crossVectors(pl, d); // asse cerniera: gomito opposto al polo
    this.rest = this.rest || {}; const R = this.rest[a] || (this.rest[a] = (() => { const u = J[f].clone().sub(J[a]), v = J[h].clone().sub(J[f]); const n0 = new V3().crossVectors(new V3(0, 0, dirn > 0 ? -1 : 1), u).normalize(); return [basis(u, n0, new Q4()).invert(), basis(v, n0, new Q4()).invert()]; })());
    basis(up, n, G[a]).multiply(R[0]); basis(lo, n, G[f]).multiply(R[1]); P[f].copy(el); P[h].copy(hh);
    B[a].quaternion.copy(_q.copy(G[par]).invert().multiply(G[a])); B[f].quaternion.copy(_q.copy(G[a]).invert().multiply(G[f])); G[h].copy(G[f]);
  }
  handWorld(s, out = new V3()) { return this.bones[BI['f3a' + s]].getWorldPosition(out); }
  headWorld(out = new V3()) { return this.bones[BI.head].getWorldPosition(out); }
  dispose() { this.meshes.forEach((m, i) => { this.lods[i].forEach(g => g && g.dispose()); }); this.skel.dispose(); this.removeFromParent(); }
}
export { BI };
