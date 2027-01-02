// Costruttore di oggetti: tante forme unite in una sola geometria, con colore e metallo per vertice.
import * as THREE from 'three';
import { mergeGeometries } from 'three';
const V3 = THREE.Vector3, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const pbr = (o = {}) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...o });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pbr; varying vec3 vP;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvP=pbr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float glow;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vP.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vP.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vP.z*GLOW;'.replace('GLOW', 'glow'));
    s.uniforms.glow = GLOW;
  }; m.customProgramCacheKey = () => 'pbr'; return m;
};
export const GLOW = { value: 1 };
export const PBR = pbr(), PBR2 = pbr({ side: 2 });
const M = { chrome: ['#e8eaee', .10, 1], steel: ['#9fa3aa', .32, 1], dark: ['#1b1c1f', .5, .6], black: ['#060607', .16, .25], matte: ['#131314', .75, 0], rubber: ['#0d0d0e', .92, 0], leather: ['#17120f', .55, 0], gold: ['#d1a23c', .25, 1], white: ['#eeeae0', .5, 0], red: ['#c3121a', .2, .15], lampW: ['#fff3d2', .2, 0, 1.6], lampR: ['#ff1a10', .3, 0, 1.3], lampO: ['#ff8a1a', .3, 0, .5], glass: ['#1a2026', .05, .3] };
export const MATS = M;
export class Kit {
  constructor() { this.g = []; }
  // materiale: nome o [colore, ruvido, metallo, luce]
  add(g, mat = 'steel', pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) {
    const [c, r, m, e = 0] = typeof mat === 'string' ? M[mat] : mat; g = g.index ? g.clone() : g.clone(); if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
    if (!g.attributes.normal) g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.morphAttributes = {};
    if (typeof sc === 'number') sc = [sc, sc, sc]; _m.compose(new V3(...pos), _q.setFromEuler(_e.set(...rot)), new V3(...sc)); g.applyMatrix4(_m);
    if (sc[0] * sc[1] * sc[2] < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    const n = g.attributes.position.count, col = new Float32Array(n * 3), p = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) { col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; p[i * 3] = r; p[i * 3 + 1] = m; p[i * 3 + 2] = e; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('pbr', new THREE.BufferAttribute(p, 3)); this.g.push(g); return this;
  }
  box(w, h, d, m, p, r, s) { return this.add(new THREE.BoxGeometry(w, h, d), m, p, r, s); }
  cyl(r0, r1, h, m, p, r, seg = 14, open = false) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open), m, p, r); }
  ball(r, m, p, s = [1, 1, 1], seg = 16) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * .6 | 0)), m, p, [0, 0, 0], s); }
  torus(R, r, m, p, rot, a = 8, b = 28, arc = 6.2832) { return this.add(new THREE.TorusGeometry(R, r, a, b, arc), m, p, rot); }
  tube(pts, r, m, seg = 18, rs = 8, closed = false) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), closed, 'centripetal'), seg, r, rs, closed), m); }
  bar(a, b, r, m, rs = 10, r2 = r) { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length(); const g = new THREE.CylinderGeometry(r2, r, L, rs); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); return this.add(g, m, A.add(B).multiplyScalar(.5).toArray()); }
  lathe(pts, m, p, r, seg = 24, s) { return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), seg), m, p, r, s); }
  // superficie lungo z: stazioni {z,y,w,h,t(esponente),b(altezza sotto)}
  loft(st, m, seg = 20, sm = 1, cap = true) {
    const P = [], ix = []; let S = st; if (sm > 1) { S = []; const cr = (a, b, c, d, t) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t); for (let i = 0; i < st.length - 1; i++) { const a = st[Math.max(0, i - 1)], b = st[i], c = st[i + 1], d = st[Math.min(st.length - 1, i + 2)]; for (let k = 0; k < sm; k++) { const o = {}; for (const q of ['z', 'y', 'w', 'h', 't', 'b', 'x']) { const g = s => s[q] ?? { t: 2, b: s.h, x: 0 }[q]; o[q] = cr(g(a), g(b), g(c), g(d), k / sm); } S.push(o); } } S.push(st[st.length - 1]); }
    for (const s of S) { const t = s.t ?? 2, b = s.b ?? s.h; for (let j = 0; j < seg; j++) { const a = j / seg * 6.2832, c = Math.cos(a), q = Math.sin(a), f = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / t); P.push((s.x || 0) + f(c) * s.w, s.y + f(q) * (q > 0 ? s.h : b), s.z); } }
    const n = S.length; for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; ix.push(a, c, b, b, c, d); }
    if (cap) for (const [i, f] of [[0, 1], [n - 1, 0]]) { const c = P.length / 3, s = S[i]; P.push(s.x || 0, s.y, s.z); for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; f ? ix.push(c, a, b) : ix.push(c, b, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); 
    const nn = g.attributes.normal, pp = g.attributes.position; let sgn = 0; for (let i = 0; i < seg; i++) { const k = (n >> 1) * seg + i, s = S[n >> 1]; sgn += nn.getX(k) * (pp.getX(k) - (s.x || 0)) + nn.getY(k) * (pp.getY(k) - s.y); } if (sgn < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); } return this.add(g, m);
  }
  // parafango: profilo trascinato lungo un arco attorno all'asse X
  fender(cy, cz, R, a0, a1, w, h, m, seg = 22, flare = 0) {
    const P = [], ix = [], pn = 11; for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, e = i / seg, k = flare * Math.pow(e, 3); for (let j = 0; j < pn; j++) { const b = Math.PI * (j / (pn - 1)), x = Math.cos(b) * w, d = Math.pow(Math.sin(b), .55) * h; const r = R + d - h + k; P.push(x, cy + Math.sin(a) * r, cz + Math.cos(a) * r); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < pn - 1; j++) { const a = i * pn + j, b = a + 1, c = a + pn, d = c + 1; ix.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const g2 = g.clone(); const I = g2.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g2.computeVertexNormals(); this.add(g, m); return this.add(g2, 'matte');
  }
  merge(k) { this.g.push(...k.g.map(g => g.clone())); return this; }
  geo() { const g = mergeGeometries(this.g, false); this.g = []; return g; }
  mesh(mat = PBR, sh = true) { const o = new THREE.Mesh(this.geo(), mat); o.castShadow = sh; o.receiveShadow = true; return o; }
}
