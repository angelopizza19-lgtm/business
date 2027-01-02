/* Kanal-Agent: Lernteil. Verbindet Rezepte (wie ein Video gebaut ist) mit den Aufrufen im gleichen Alter,
   schätzt vorsichtig, was wirkt, und bewertet damit offene Ideen. Reine Funktionen ohne Netz.
   Wird von der App (window.Lernen), vom Tageslauf und vom Verbinder zu Stick Tales (require) benutzt. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.Lernen = make(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  const HOUR = 36e5, DAY = 24 * HOUR, ln = Math.log, { num, median, quantile, mean } = E;

  /* ---------- Rezept: woraus ein Video besteht ---------- */
  // Reihenfolge = Vorrang. Der Titel zählt mehr als Hook und Beschreibung.
  const MECHANIKEN = {
    wahr: { name: 'Wahre Geschichte', re: /\b(true story|real story|went to war|really happened)\b/i },
    verboten: { name: 'Alltägliches ist verboten', re: /\b(illegal|forbidden|banned|outlawed|not allowed|never allowed|against the law|a crime)\b/i },
    sichtbar: { name: 'Geheimes wird sichtbar', re: /\b(thoughts?|lies?|lying|secrets?|search history|almost said|pretend(ing)?|reads? your mind|everyone (sees|hears|knows))\b/i },
    gefangen: { name: 'Eingesperrt am Traumort', re: /\b(locked|stuck|trapped)\b/i },
    naturgesetz: { name: 'Physik: ein Naturgesetz ist anders', re: /\b(gravity|every world|every planet|one jump|light speed|physics|weightless)\b/i },
    preis: { name: 'Alltägliches hat einen Preis', re: /\b(costs? you|you become|turns? you into|makes? you (older|younger|smaller|taller|heavier))\b/i },
    haken: { name: 'Wunsch mit Haken', re: /\b(wish(es)?|comes? true|grows? on trees|can fly|for free|whatever you want|unlimited|never (age|die|sleep))\b/i },
    lebendig: { name: 'Verdrehte Welt', re: /\b(alive|c[ao]mes? to life|unwrap people|tiny town|talks? back|shadow)\b/i },
    regeln: { name: 'Regeln und Nachtwache', re: /\b(night guard|night shift|every rule|the rules)\b/i },
    wiederholung: { name: 'Absurde Zahl oder Wiederholung', re: /\b\d[\d,.’']*\s*(times|million|thousand)\b/i },
    andere: { name: 'Andere', re: null },
  };
  const mechanikName = (id) => (MECHANIKEN[id] || MECHANIKEN.andere).name;
  // Ordnet eine Geschichte ein. «sicher» sagt, wie verlässlich das ist.
  function mechanikOf(title, more, kind) {
    const hits = (t) => Object.entries(MECHANIKEN).filter(([, m]) => m.re && m.re.test(t || '')).map(([id]) => id), a = hits(title), b = hits(more);
    if (kind === 'wahr') return { id: 'wahr', sicher: 'hoch' };
    if (a.length) return { id: a[0], sicher: a.length === 1 ? 'hoch' : 'mittel' };
    if (b.length) return { id: b[0], sicher: b.length === 1 ? 'mittel' : 'tief' };
    return { id: 'andere', sicher: 'tief' };
  }
  const plain = (s) => String(s || '').toLowerCase().replace(/#\w+/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const grossWort = (t) => /(^|[^\p{L}])\p{Lu}{3,}(?!\p{L})/u.test(t || '');
  // Erster Satz aus einer Beschreibung wie «FICTION. In this town, … #shorts».
  const hookAus = (desc) => { const t = String(desc || '').replace(/^\s*(fiction|true story)\s*[.:!–-]?\s*(an? [\w -]*(story|fiction)\.?)?\s*/i, '').split('\n')[0].replace(/#\w+/g, '').trim(), m = /^.*?[.!?…](?=\s|$)/.exec(t); return (m ? m[0] : t).slice(0, 200) || null; };
  // Für Videos ohne Produktionsdaten: alles, was sich aus öffentlichen Angaben ableiten lässt.
  function rezeptAus(v) {
    const hook = v.hook || hookAus(v.desc), m = v.mechanik && MECHANIKEN[v.mechanik] ? { id: v.mechanik, sicher: 'gesetzt' } : mechanikOf(v.title, `${hook || ''} ${v.desc || ''}`, v.kind);
    return { quelle: 'abgeleitet', videoId: v.id, title: v.title || null, hook, mechanik: m.id, sicher: m.sicher, serie: v.theme || E.seriesOf(v.title), laenge: v.length || null, format: v.format === 'lang' ? 'lang' : null, art: v.kind || (/^\s*fiction/i.test(v.desc || '') ? 'erfunden' : null) };
  }
  // Produktions-Rezept und Video gehören zusammen, wenn ID, Titel oder (bei fast gleichem Titel) der Termin passt.
  function passt(r, v) {
    if (r.videoId) return r.videoId === v.id;
    const a = plain(r.title), b = plain(v.title); if (!a || !b) return false;
    if (a === b) return !(r.at && v.publishedAt) || Date.parse(v.publishedAt) > Date.parse(r.at) - 2 * DAY;
    const x = new Set(a.split(' ')), y = new Set(b.split(' ')), same = [...x].filter((w) => y.has(w)).length / Math.max(x.size, y.size);
    return same >= 0.75 && !!r.geplant && !!v.publishedAt && Math.abs(Date.parse(r.geplant) - Date.parse(v.publishedAt)) < 3 * HOUR;
  }

  /* ---------- Gleiches Alter ---------- */
  // Messreihe pro Video: [[Alter in Stunden, Aufrufe, 1 = gerundet], …]. Alte Punkte werden ausgedünnt.
  function addSeries(reihe, v, now, max = 24) {
    const age = (now - Date.parse(v.publishedAt)) / HOUR; if (!(age >= 0) || num(v.views) === null) return reihe;
    const p = (reihe[v.id] || []).slice(), last = p[p.length - 1], h = +age.toFixed(1);
    if (last && last[0] >= h) { if (last[0] === h && last[2] && !v.gerundet) reihe[v.id] = [...p.slice(0, -1), [h, Math.max(last[1], v.views)]]; return reihe; }
    const x = last ? Math.max(last[1], v.views) : v.views; // Aufrufe fallen nie, YouTube liefert je nach Server ältere Stände
    if (last && age > 24 * 14 && h - last[0] < 24 * 6) return reihe;
    p.push(v.gerundet && !(last && last[1] >= v.views) ? [h, x, 1] : [h, x]);
    while (p.length > max) { let k = 1, best = 1e9; for (let i = 1; i < p.length - 1; i++) { const gap = ln(p[i + 1][0] + 1) - ln(p[i - 1][0] + 1); if (gap < best) { best = gap; k = i; } } p.splice(k, 1); }
    reihe[v.id] = p; return reihe;
  }
  // Frühere Tageswerte ({Tag: Aufrufe}) in eine Messreihe übersetzen. laeufe = Zeitpunkte früherer Messungen, sonst gilt die Tagesmitte.
  function ausTagen(days, publishedAt, laeufe = []) {
    const t0 = Date.parse(publishedAt); if (!Number.isFinite(t0)) return [];
    return Object.entries(days || {}).map(([d, n]) => { const h = laeufe.map((t) => (t - t0) / HOUR).filter((x) => x >= 0 && Math.floor(x / 24) === +d).pop(); return [h !== undefined ? +h.toFixed(1) : +d * 24 + 12, n]; }).sort((a, b) => a[0] - b[0]);
  }
  // Wie viel kommt nach Stunde h bis Tag 7 noch dazu? Startwerte sind Annahmen, die eigenen Messreihen korrigieren sie.
  const REIFE = [[1, 2, 1], [3, 1.3, 0.8], [8, 0.8, 0.62], [14, 0.55, 0.5], [24, 0.38, 0.4], [40, 0.2, 0.28], [60, 0.12, 0.18], [96, 0.05, 0.1], [168, 0, 0.03]];
  function startReife(h) {
    if (h <= REIFE[0][0]) return { m: REIFE[0][1], s: REIFE[0][2] };
    if (h >= 168) return { m: 0, s: 0.03 };
    const i = REIFE.findIndex((r) => r[0] >= h), [a, b] = [REIFE[i - 1], REIFE[i]], u = (ln(h) - ln(a[0])) / (ln(b[0]) - ln(a[0]));
    return { m: a[1] + (b[1] - a[1]) * u, s: a[2] + (b[2] - a[2]) * u };
  }
  function reife(reihen) {
    let a = 6, b = 6, n = 0; const paare = [];
    for (const p of reihen) for (let i = 0; i + 1 < p.length; i++) {
      if (p[i][2] || p[i + 1][2] || p[i][0] > 120 || p[i + 1][0] / p[i][0] < 1.3) continue;
      const u = startReife(p[i][0]), v = startReife(p[i + 1][0]), d = u.m - v.m, s2 = Math.max(0.004, u.s ** 2 - v.s ** 2), r = ln(p[i + 1][1] / p[i][1]);
      if (d <= 0.01) continue; paare.push([d, s2, r]); a += (r * d) / s2; b += (d * d) / s2; n++;
    }
    const c = Math.max(0.5, Math.min(2.5, a / b)), k = Math.sqrt((6 + paare.reduce((x, [d, s2, r]) => x + (r - c * d) ** 2 / s2, 0)) / (6 + n));
    return { c: +c.toFixed(2), k: +k.toFixed(2), n, at: (h) => { const x = startReife(h); return { m: x.m * c, s: Math.max(0.03, x.s * k) }; } };
  }

  /* ---------- Merkmale ---------- */
  const eimer = (x, grenzen, namen) => (num(x) === null ? null : namen[grenzen.filter((g) => x >= g).length]);
  const MERKMALE = {
    mechanik: { name: 'Mechanik', of: (r) => r.mechanik, label: mechanikName },
    serie: { name: 'Serie', of: (r) => r.serie },
    oft: { name: 'Gleiche Mechanik in 7 Tagen', of: (r) => r.oft },
    laenge: { name: 'Länge', of: (r) => E.lengthBucket(r.laenge) },
    zeit: { name: 'Uhrzeit', of: (r) => (r.publishedAt ? E.FEATURES.hour.of(r) : null) },
    titel: { name: 'Titel', of: (r) => (r.title ? (grossWort(r.title) ? 'ein Wort in Grossbuchstaben' : 'ohne Grosswort') : null) },
    format: { name: 'Format', of: (r) => ({ short3d: '3D-Short', short2d: '2D-Short', lang2d: 'langes Video in 2D' })[r.format] || null },
    stimme: { name: 'Stimme', of: (r) => r.stimme || null },
    tempo: { name: 'Sprechtempo', of: (r) => eimer(r.woerterProS, [2.4, 3], ['unter 2.4 Wörter pro Sekunde', '2.4 bis 3 Wörter pro Sekunde', 'über 3 Wörter pro Sekunde']) },
    schnitt: { name: 'Schnitt', of: (r) => eimer(r.schnitteProS, [0.45, 0.7], ['ruhig, unter 0.45 Schnitte pro Sekunde', '0.45 bis 0.7 Schnitte pro Sekunde', 'schnell, über 0.7 Schnitte pro Sekunde']) },
    loop: { name: 'Schleife', of: (r) => (r.loop === true ? 'Ende führt zum Anfang' : r.loop === false ? 'ohne Schleife' : null) },
  };
  const OFT = ['1. Mal', '2. Mal', '3. Mal', '4. Mal oder mehr'], oft = (r, t, alle) => OFT[Math.min(3, alle.filter((x) => x !== r && x.mechanik === r.mechanik && x.t < t && t - x.t <= 7 * DAY).length)];
  const label = (f, x) => (MERKMALE[f].label ? MERKMALE[f].label(x) : x);

  // Ein Eintrag pro Video: geschätzte Aufrufe nach 7 Tagen (Logarithmus) mit Unsicherheit und Merkmalen.
  function beobachten({ library = {}, analytics = {}, pub = {}, rezepte = [] }, now) {
    const videos = E.buildVideos({ library, analytics: analytics.rows || {}, pub: pub.rows || {} }, now), reihe = pub.reihe || {}, zeit = Date.parse(pub.asOf) || now;
    const reihen = Object.fromEntries(videos.map((v) => [v.id, (reihe[v.id] && reihe[v.id].length ? reihe[v.id] : ausTagen(((pub.rows || {})[v.id] || {}).days, v.publishedAt, [zeit])).filter((p) => p[1] > 0)]));
    const rf = reife(Object.values(reihen)), produktion = rezepte.filter((r) => ['produktion', 'idee'].includes(r.quelle));
    const datiert = videos.map((v) => Date.parse(v.publishedAt)).filter(Number.isFinite), frueh = datiert.length ? Math.min(...datiert) : now;
    const obs = [];
    for (const v of videos) {
      if (v.hidden || !(v.views > 0) || !v.title) continue;
      const l = library[v.id] || {}, basis = rezeptAus({ ...v, desc: l.desc, mechanik: l.mechanik, format: l.format }), r = produktion.find((x) => passt(x, v));
      const rez = r ? { ...basis, ...Object.fromEntries(Object.entries(r).filter(([, x]) => x !== null && x !== undefined)), mechanik: l.mechanik || r.mechanik || basis.mechanik, laenge: r.laenge || v.length, title: v.title } : basis;
      const bekannt = Number.isFinite(Date.parse(v.publishedAt)), t = bekannt ? Date.parse(v.publishedAt) : Date.parse(l.ca) || frueh - HOUR, p = reihen[v.id], last = p[p.length - 1];
      const alter = last ? last[0] : Math.max(0.5, (zeit - t) / HOUR), views = Math.max(v.views, last ? last[1] : 0), x = rf.at(alter);
      obs.push({ ...rez, id: v.id, t, bekannt, alter, views, y: ln(views) + x.m, s: x.s, punkte: p, publishedAt: v.publishedAt, videoId: v.id, rezeptId: r ? r.id : null, prognose: r ? r.prognose || null : null, lang: /^lang/.test(rez.format || '') });
    }
    obs.sort((a, b) => a.t - b.t);
    for (const o of obs) o.oft = o.bekannt ? oft(o, o.t, obs) : null;
    return { obs, reife: rf, videos };
  }

  /* ---------- Modell: Gauss-Prozess mit Zufallseffekten ----------
     ln(Aufrufe nach 7 Tagen) = Kanalniveau + Verlauf über die Zeit + Effekt jeder Merkmalsstufe + Rest.
     Seltene Stufen werden stark zur Mitte gezogen (empirischer Bayes), die Streuung jedes Merkmals schätzt das Modell selber. */
  function inverse(K, n) {
    const L = K.slice(); let det = 0;
    for (let j = 0; j < n; j++) {
      let d = L[j * n + j]; for (let k = 0; k < j; k++) d -= L[j * n + k] ** 2;
      if (!(d > 1e-10)) return null;
      const r = Math.sqrt(d); L[j * n + j] = r; det += 2 * ln(r);
      for (let i = j + 1; i < n; i++) { let s = L[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = s / r; }
    }
    const V = new Float64Array(n * n), I = new Float64Array(n * n);
    for (let c = 0; c < n; c++) for (let i = c; i < n; i++) { let s = i === c ? 1 : 0; for (let k = c; k < i; k++) s -= L[i * n + k] * V[k * n + c]; V[i * n + c] = s / L[i * n + i]; }
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = 0; for (let k = i; k < n; k++) s += V[k * n + i] * V[k * n + j]; I[i * n + j] = I[j * n + i] = s; }
    return { I, det };
  }
  const ELL = 10 * DAY, NIVEAU = 0.6, STUFEN = [0.06, 0.12, 0.2, 0.32, 0.5, 0.75, 1.1], REST = [0.08, 0.14, 0.22, 0.35, 0.55, 0.8, 1.15];
  function modell(obs, { par = null, merkmale = null } = {}) {
    const n = obs.length, m0 = median(obs.map((o) => o.y)), r = obs.map((o) => o.y - m0);
    // Nur Merkmale, bei denen es etwas zu vergleichen gibt.
    const feats = merkmale || Object.keys(MERKMALE).filter((f) => { const c = {}; for (const o of obs) { const x = MERKMALE[f].of(o); if (x) c[x] = (c[x] || 0) + 1; } return Object.values(c).filter((k) => k >= 2).length >= 2; });
    const code = Object.fromEntries(feats.map((f) => [f, obs.map((o) => MERKMALE[f].of(o))]));
    const dt = new Float64Array(n * n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) dt[i * n + j] = Math.exp(-Math.abs(obs[i].t - obs[j].t) / ELL);
    // Fehlt ein Merkmal bei manchen Videos (bei den neusten oft die Länge), zählt nur der Unterschied zwischen den bekannten Stufen.
    // Sonst hielte das Modell «Länge bekannt» für einen Nachteil, bloss weil die neusten Videos besser laufen.
    const mitte = feats.map((f) => { const da = code[f].filter(Boolean), P = {}; if (da.length === n) return null; for (const x of da) P[x] = (P[x] || 0) + 1 / da.length; return { P, S: Object.values(P).reduce((s, x) => s + x * x, 0) }; });
    const paar = (j, a, b) => { if (!a || !b) return 0; const g = a === b ? 1 : 0, z = mitte[j]; return z ? g - (z.P[a] || 0) - (z.P[b] || 0) + z.S : g; };
    const allein = (j, a) => (mitte[j] ? paar(j, a, a) : 1);
    const G = feats.map((f, j) => { const g = new Float64Array(n * n); for (let i = 0; i < n; i++) for (let k = 0; k <= i; k++) g[i * n + k] = i === k ? allein(j, code[f][i]) : paar(j, code[f][i], code[f][k]); return g; });
    let form = new Array(n).fill(1);
    const bau = (p) => {
      const K = new Float64Array(n * n), w = feats.map((f) => p[f] ** 2), zz = p._zeit ** 2, cc = NIVEAU ** 2;
      for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
        let k = cc + zz * dt[i * n + j];
        for (let f = 0; f < w.length; f++) k += w[f] * G[f][i * n + j]; if (i === j) k += (p._rest * form[i]) ** 2 + obs[i].s ** 2;
        K[i * n + j] = K[j * n + i] = k;
      }
      return inverse(K, n);
    };
    const mal = (I, v) => { const o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < n; j++) s += I[i * n + j] * v[j]; o[i] = s; } return o; };
    // Vorsichtige Vorannahme: Mechanik und Zeit dürfen wirken. Nebenmerkmale gelten als wirkungslos, bis viele Videos etwas anderes zeigen,
    // sonst kippt mit jedem neuen Video ein anderes Muster hervor.
    const wert = (p) => { const q = bau(p); if (!q) return -1e9; const a = mal(q.I, r); let s = 0; for (let i = 0; i < n; i++) s += a[i] * r[i]; let v = -0.5 * s - 0.5 * q.det; for (const f of [...feats, '_zeit']) v += f === 'mechanik' || f === '_zeit' ? ln(p[f]) - p[f] / 0.35 : -p[f] / 0.08; return v; };
    const suche = (p, runden) => { let best = wert(p); for (let k = 0; k < runden; k++) { let neu = false; for (const f of ['_rest', '_zeit', ...feats]) for (const x of f === '_rest' ? REST : STUFEN) { if (x === p[f]) continue; const q = { ...p, [f]: x }, w = wert(q); if (w > best + 1e-9) { best = w; p = q; neu = true; } } if (!neu) break; } return p; };
    let p = par ? { ...Object.fromEntries(feats.map((f) => [f, 0.2])), ...par } : suche({ ...Object.fromEntries(feats.map((f) => [f, 0.2])), _zeit: 0.32, _rest: 0.35 }, 3), q = bau(p), a = mal(q.I, r);
    // Früher lagen alle Videos nah beieinander, heute streuen sie stark. Darum darf der Rest je nach Zeit und Serie verschieden gross sein.
    const fehler = () => obs.map((o, i) => a[i] / q.I[i * n + i]);
    const form2 = (t, serie, e, ohne = -1) => { let s = 3 * p._rest ** 2, w = 3; for (let i = 0; i < n; i++) { if (i === ohne) continue; const g = Math.exp(-Math.abs(obs[i].t - t) / (6 * DAY)) * (obs[i].serie === serie ? 1 : 0.4) / (1 + 4 * obs[i].s ** 2); s += g * e[i] ** 2; w += g; } return Math.sqrt(s / w); };
    let e = fehler(); const roh = obs.map((o, i) => form2(o.t, o.serie, e, i)); form = roh.map((x) => Math.max(0.35, Math.min(4, x / p._rest)));
    if (!par) p = suche(p, 2);
    q = bau(p); a = mal(q.I, r); e = fehler();
    const restBei = (t, serie, ohne) => Math.max(0.08, form2(t, serie, e, ohne));
    const vorher = (o) => {
      const c = feats.map((f) => MERKMALE[f].of(o)), k = new Float64Array(n);
      for (let i = 0; i < n; i++) { let s = NIVEAU ** 2 + p._zeit ** 2 * Math.exp(-Math.abs(obs[i].t - o.t) / ELL); feats.forEach((f, j) => { s += p[f] ** 2 * paar(j, c[j], code[f][i]); }); k[i] = s; }
      let m = m0, v = feats.reduce((x, f, j) => x + p[f] ** 2 * allein(j, c[j]), 0) + p._zeit ** 2 + NIVEAU ** 2; const h = mal(q.I, k); for (let i = 0; i < n; i++) { m += k[i] * a[i]; v -= k[i] * h[i]; }
      return { m, wissen: Math.sqrt(Math.max(1e-6, v)), rest: restBei(o.t, o.serie) };
    };
    const effekt = (f, x) => { const j = feats.indexOf(f), k = code[f].map((c) => p[f] ** 2 * paar(j, x, c)), h = mal(q.I, k); let m = 0, v = p[f] ** 2 * allein(j, x); for (let i = 0; i < n; i++) { m += k[i] * a[i]; v -= k[i] * h[i]; } return { m, s: Math.sqrt(Math.max(1e-6, v)) }; };
    // Jedes Video so vorhersagen, als hätte es das Modell nie gesehen.
    const loo = () => obs.map((o, i) => { const k = q.I[i * n + i]; return { id: o.id, m: o.y - a[i] / k, s: Math.sqrt(Math.max(1e-4, 1 / k - o.s ** 2)) }; });
    return { par: p, feats, code, vorher, effekt, loo, m0 };
  }

  /* ---------- Ehrliche Prüfung ---------- */
  const MIN = 12, faktor = (x) => Math.exp(x);
  // Ist a kleiner als b? Vorzeichentausch-Test über gepaarte Fehler, gleiche Daten ergeben immer das gleiche Urteil.
  function besser(a, b) {
    const d = a.map((x, i) => b[i] - x), m = mean(d); let s = 12345 + d.length, hits = 0; if (d.length < 8) return { diff: m, p: null };
    const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let k = 0; k < 2000; k++) { let x = 0; for (const y of d) x += rand() < 0.5 ? y : -y; if (Math.abs(x / d.length) >= Math.abs(m) - 1e-12) hits++; }
    return { diff: m, p: (hits + 1) / 2001 };
  }
  function urteil(v, vergleich) {
    const n = v.length; if (n < 8) return { n, rho: null, p: null, fehler: null, fehlerMedian: null, urteil: 'zu wenig' };
    const e1 = v.map((x) => Math.abs(x.y - x.m)), e2 = v.map((x) => Math.abs(x.y - x[vergleich])), b = besser(e1, e2), r = E.relation(v.map((x) => x.m), v.map((x) => x.y));
    return { n, rho: r.r === null ? null : +r.r.toFixed(2), p: r.p === null ? null : +r.p.toFixed(3), fehler: +faktor(mean(e1)).toFixed(2), fehlerMedian: +faktor(mean(e2)).toFixed(2), pFehler: +b.p.toFixed(3), urteil: b.p < 0.1 ? (b.diff > 0 ? 'besser' : 'schlechter') : 'unklar' };
  }
  // «Vorwärts» ist der härtere Test: Jedes Video wird nur mit den Videos davor vorhergesagt.
  function pruefe(obs, m) {
    const reif = (o) => o.s < 0.3, l = m.loo(), alle = obs.map((o, i) => ({ id: o.id, y: o.y, m: l[i].m, s: l[i].s, med: median(obs.filter((x) => x !== o).map((x) => x.y)), reif: reif(o) })).filter((x) => x.reif);
    const vor = []; let par = null, merkmale = null;
    for (let i = Math.max(MIN, obs.length - 50); i < obs.length; i++) {
      const da = obs.slice(Math.max(0, i - 70), i); if (!par || i % 7 === 0) { const x = modell(da); par = x.par; merkmale = x.feats; }
      const x = modell(da, { par, merkmale }).vorher(obs[i]);
      vor.push({ id: obs[i].id, y: obs[i].y, m: x.m, s: Math.hypot(x.wissen, x.rest), med: median(da.map((o) => o.y)), zehn: median(da.slice(-10).map((o) => o.y)), reif: reif(obs[i]) });
    }
    const v = vor.filter((x) => x.reif), neu = v.slice(-15), z = v.slice(-30).map((x) => Math.abs(x.y - x.m) / x.s), weite = z.length >= 8 ? Math.max(1, quantile(z, 0.8) / 1.2816) : 1.25;
    return { loo: urteil(alle, 'med'), vorwaerts: urteil(v, 'med'), neu: urteil(neu, 'med'), neuGegenZehn: urteil(neu, 'zehn'), weite: +Math.min(3, weite).toFixed(2), einzeln: vor };
  }
  function pruefText(p) {
    const f = (x) => String(x), v = p.vorwaerts, k = p.neu; if (v.urteil === 'zu wenig') return 'Noch zu wenige Videos, um die Vorhersage zu prüfen.';
    const a = v.urteil === 'besser' ? `Über ${v.n} Videos liegt die Vorhersage näher als «immer der Kanalmedian»: typischer Fehler Faktor ${f(v.fehler)} statt ${f(v.fehlerMedian)}.` : v.urteil === 'schlechter' ? `Über ${v.n} Videos liegt die Vorhersage weiter daneben als «immer der Kanalmedian» (Faktor ${f(v.fehler)} statt ${f(v.fehlerMedian)}). Nicht darauf verlassen.` : `Über ${v.n} Videos ist die Vorhersage nicht nachweisbar besser als «immer der Kanalmedian» (Fehler Faktor ${f(v.fehler)} gegen ${f(v.fehlerMedian)}).`;
    if (k.urteil === 'zu wenig') return a;
    const rang = k.rho === null ? '' : ` Reihenfolge der letzten ${k.n} Videos: Rangzusammenhang ${k.rho.toFixed(2)} (${k.p < 0.05 ? 'kaum Zufall' : 'kann Zufall sein'}).`;
    return `${a}${rang}${k.urteil !== 'besser' ? ' Bei den neuesten Videos ist ein Vorteil noch nicht belegt: Nimm die Reihenfolge der Ideen als Vorschlag, nicht als Prognose.' : ''}`;
  }

  /* ---------- Reaktion in den ersten Stunden ---------- */
  const runden = (x) => { if (!(x > 0)) return 0; const p = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
  const stunden = (h) => (h < 48 ? `${Math.max(1, Math.round(h))} Stunden` : `${Math.round(h / 24)} Tagen`);
  // Aufrufe eines Videos im Alter h, nur wenn dort wirklich gemessen wurde.
  function imAlter(punkte, h) {
    const i = punkte.findIndex((p) => p[0] >= h), a = punkte[i - 1], b = punkte[i];
    if (b && Math.abs(ln(b[0] / h)) < 0.15) return b[1];
    if (a && Math.abs(ln(h / a[0])) < 0.15) return a[1];
    if (a && b && b[0] / a[0] < 2.6) return Math.exp(ln(a[1]) + (ln(b[1] / a[1]) * ln(h / a[0])) / ln(b[0] / a[0]));
    return null;
  }
  function jung(obs, rf, ueblich) {
    return obs.filter((o) => o.bekannt && o.alter <= 96).reverse().map((o) => {
      const x = rf.at(o.alter), soll = ueblich * Math.exp(-x.m), mal = o.views / soll, tief = mal * Math.exp(-0.84 * x.s), hoch = mal * Math.exp(0.84 * x.s);
      const gleich = obs.filter((q) => q !== o && q.t < o.t).slice(-20).map((q) => imAlter(q.punkte, o.alter)).filter(Boolean), art = obs.filter((q) => q !== o && q.t < o.t && q.mechanik === o.mechanik && o.t - q.t < 14 * DAY).map((q) => imAlter(q.punkte, o.alter)).filter(Boolean);
      const u = o.alter < 2 ? 'zu früh' : tief >= 2 ? 'Ausbruch' : tief >= 1.25 ? 'stark' : hoch <= 0.75 ? 'schwach' : 'normal';
      return { id: o.id, title: o.title, mechanik: o.mechanik, alter: +o.alter.toFixed(1), views: o.views, soll: runden(soll), mal: +mal.toFixed(1), tempo: Math.round(o.views / o.alter), urteil: u, gemessen: gleich.length, gleichMedian: gleich.length >= 3 ? Math.round(median(gleich)) : null, gegenArt: art.length ? +(o.views / median(art)).toFixed(2) : null, nArt: art.length };
    });
  }
  // Lange Videos zählen nur gegeneinander, auch hier im gleichen Alter. Ein Urteil gibt es erst ab 3 Vergleichswerten.
  const langVideos = (l) => l.slice(-20).reverse().map((o) => {
    const g = l.filter((q) => q !== o).map((q) => imAlter(q.punkte, o.alter)).filter(Boolean), mal = g.length >= 3 ? +(o.views / median(g)).toFixed(1) : null;
    return { id: o.id, title: o.title, alter: Math.round(o.alter), views: o.views, mal, urteil: mal === null ? 'noch kein Vergleich' : mal >= 2.5 ? 'Ausbruch' : mal <= 0.5 ? 'schwach' : 'normal' };
  });
  // Zustand jeder Mechanik: Sieger, müde, Stopp oder noch kaum getestet.
  function mechaniken(obs, latte, now) {
    const out = [];
    for (const id of new Set(obs.map((o) => o.mechanik))) {
      const l = obs.filter((o) => o.mechanik === id), fertig = l.filter((o) => o.alter >= 48), aus = l.filter((o) => o.y >= ln(latte) && (o.alter >= 48 || o.views >= latte)), neu = l.filter((o) => o.bekannt && now - o.t < 12 * DAY && o.alter >= 2);
      const erste = neu.slice(0, 2), letzte = neu.slice(-2), muede = neu.length >= 4 && aus.length > 0 && mean(letzte.map((o) => o.y)) < mean(erste.map((o) => o.y)) - ln(2.5);
      const schwach = fertig.slice(-3), stopp = (fertig.length >= 5 && !aus.length) || (fertig.length >= 3 && !aus.some((o) => schwach.includes(o)) && schwach.every((o) => o.y < ln(latte) - ln(2.5) * 0.9));
      const status = id === 'andere' ? 'offen' : muede ? 'müde' : stopp ? 'Stopp' : aus.length >= 2 || (aus.length && l.length <= 2) ? 'Sieger' : fertig.length < 3 ? 'kaum getestet' : 'offen';
      out.push({ id, name: mechanikName(id), n: l.length, fertig: fertig.length, ausbrueche: aus.length, mitte: runden(faktor(median(l.map((o) => o.y)))), zuletzt: l.slice(-5).map((o) => ({ id: o.id, title: o.title, views: o.views, alter: Math.round(o.alter) })), letzteAm: new Date(l[l.length - 1].t).toISOString(), status });
    }
    return out;
  }

  /* ---------- Alles zusammen ---------- */
  const PHI = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp((-z * z) / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  const chance5 = (p) => Math.min(90, Math.max(5, Math.round(p * 20) * 5));
  const fmt = (x) => E.fmt(x), spanne = (p) => `${fmt(p.von)} bis ${fmt(p.bis)}`;
  const zahl = (n, eins, viele) => `${fmt(n)} ${n === 1 ? eins : viele}`, videosN = (n) => zahl(n, 'Video', 'Videos');
  function lernen({ library = {}, analytics = {}, pub = {}, rezepte = [], ideen = [], tests = [], now = null } = {}) {
    const zeit = now || Date.parse(pub.asOf) || Date.now(), { obs: alle, reife: rf } = beobachten({ library, analytics, pub, rezepte }, zeit), obs = alle.filter((o) => !o.lang).slice(-120), lange = alle.filter((o) => o.lang);
    const kopf = { v: 1, at: new Date(zeit).toISOString(), zahlenVom: pub.asOf || null, n: obs.length, nLang: lange.length, lang: langVideos(lange) };
    if (obs.length < MIN) return { ...kopf, genug: false, text: `Erst ${obs.length} Shorts mit Zahlen. Ab ${MIN} beginnt das Lernen.`, signale: [], jung: [], empfehlungen: [], ideen: {}, mechaniken: [], effekte: [], vergleich: [], pruefung: null };
    const ueblich = median(obs.filter((o) => o.alter >= 48).slice(-60).map((o) => faktor(o.y))) || faktor(median(obs.map((o) => o.y))), latte = ueblich * 2.5, m = modell(obs), pr = pruefe(obs, m), sofort = jung(obs, rf, ueblich), mech = mechaniken(obs, latte, zeit), status = Object.fromEntries(mech.map((x) => [x.id, x]));

    // Was bei neuen Videos gerade üblich ist, gilt für alles, was eine Idee offen lässt.
    const letzte = obs.slice(-10), haeufig = (f) => { const c = {}; for (const o of letzte) if (o[f] !== null && o[f] !== undefined) c[o[f]] = (c[o[f]] || 0) + 1; const b = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; return b ? letzte.find((o) => String(o[f]) === b[0])[f] : null; };
    const std = { stimme: haeufig('stimme'), format: haeufig('format'), loop: haeufig('loop'), laenge: median(letzte.map((o) => o.laenge)), woerterProS: median(letzte.map((o) => o.woerterProS)), schnitteProS: median(letzte.map((o) => o.schnitteProS)), serie: haeufig('serie'), titelGross: letzte.filter((o) => grossWort(o.title)).length >= 5 };
    const termin = new Date(zeit); termin.setUTCHours(15, 0, 0, 0); // früher Abend-Termin des Kanals (nachmittags in Europa)
    // Junge Videos zählen mit der Wahrscheinlichkeit, dass sie die Latte bis Tag 7 noch schaffen.
    const zaehl = {}; for (const o of obs) { const z = (zaehl[o.mechanik] = zaehl[o.mechanik] || [0, 0]); z[0] += PHI((o.y - ln(latte)) / o.s); z[1]++; }
    const vorher = (x) => {
      const o = { ...std, ...Object.fromEntries(Object.entries(x).filter(([, y]) => y !== null && y !== undefined)), t: zeit, publishedAt: termin.toISOString(), title: std.titelGross ? 'EIN Wort' : 'ohne' }; o.oft = oft(o, zeit, obs);
      const p = m.vorher(o), s = Math.hypot(p.wissen, p.rest) * pr.weite, z = zaehl[o.mechanik] || [0, 0];
      // Das Modell allein kennt nur Mittelwerte. Die gezählten Ausbrüche der Mechanik holen es auf den Boden: 0 von 39 ist eine deutliche Antwort.
      const pa = (10 * (1 - PHI((ln(latte) - p.m) / s)) + z[0]) / (10 + z[1]);
      return { mitte: runden(faktor(p.m)), von: runden(faktor(p.m - 1.2816 * s)), bis: runden(faktor(p.m + 1.2816 * s)), chance: chance5(pa), p: +pa.toFixed(3), roh: p.m, wissen: p.wissen, oft: o.oft };
    };
    const effekte = m.feats.map((f) => ({ f, name: MERKMALE[f].name, streuung: m.par[f], stufen: [...new Set(m.code[f].filter(Boolean))].map((x) => {
      const u = m.effekt(f, x), k = m.code[f].filter((c) => c === x).length, sicher = PHI(Math.abs(u.m) / u.s), wann = obs.filter((o, i) => m.code[f][i] === x).map((o) => o.t), tage = Math.ceil((Math.max(...wann) - Math.min(...wann)) / DAY), t = k < 3 ? { id: 'few', label: 'zu wenig Daten' } : sicher > 0.975 && k >= 6 && tage >= 7 ? { id: 'solid', label: 'belastbar' } : sicher > 0.85 ? { id: 'hint', label: 'Tendenz' } : { id: 'none', label: 'kein klarer Effekt' };
      return { id: x, name: label(f, x), n: k, tage, faktor: +faktor(u.m).toFixed(2), von: +faktor(u.m - 1.2816 * u.s).toFixed(2), bis: +faktor(u.m + 1.2816 * u.s).toFixed(2), trust: t };
    }).sort((a, b) => b.faktor - a.faktor) })).sort((a, b) => Math.max(...b.stufen.map((s) => Math.abs(ln(s.faktor)))) - Math.max(...a.stufen.map((s) => Math.abs(ln(s.faktor)))));

    // Offene Ideen bewerten.
    const fertig = new Set(alle.map((o) => plain(o.title))), offen = ideen.filter((i) => ['neu', 'in Arbeit'].includes(i.status) && !fertig.has(plain(i.title))), punkte = {};
    for (const i of offen) { const k = i.mechanik && MECHANIKEN[i.mechanik] ? { id: i.mechanik, sicher: 'gesetzt' } : mechanikOf(i.title, `${i.hook || ''} ${i.story || ''}`, i.kind), lang = i.format === 'lang2d'; punkte[i.id] = { title: i.title, mechanik: k.id, sicher: k.sicher, ...(lang ? { lang: true } : vorher({ mechanik: k.id, serie: E.seriesOf(i.title), laenge: num(i.seconds), art: i.kind, ...(i.merkmale || {}) })) }; }
    for (const x of mech) x.prognose = vorher({ mechanik: x.id });
    for (const id of Object.keys(MECHANIKEN)) if (!status[id] && id !== 'andere') { const x = { id, name: mechanikName(id), n: 0, fertig: 0, ausbrueche: 0, mitte: null, zuletzt: [], letzteAm: null, status: 'kaum getestet', prognose: vorher({ mechanik: id }) }; mech.push(x); status[id] = x; }
    mech.sort((a, b) => b.prognose.p - a.prognose.p);

    const signale = [], frisch = [];
    for (const x of sofort.filter((j) => ['Ausbruch', 'stark'].includes(j.urteil) && j.mechanik !== 'andere' && status[j.mechanik].status !== 'müde')) { // müde Mechaniken haben unten ihr eigenes Signal
      const o = obs.find((q) => q.id === x.id), danach = obs.filter((q) => q.mechanik === x.mechanik && q.t > o.t).length, st = status[x.mechanik], normal = obs.filter((q) => q.mechanik === x.mechanik && q !== o && q.t < o.t && q.y < ln(latte)).length;
      const jetzt = x.urteil === 'Ausbruch' && x.alter <= 48 && danach < 2 && st.status !== 'Stopp' && !frisch.some((f) => f.mechanik === x.mechanik); if (jetzt) frisch.push(x);
      const rat = danach >= 2 ? `${danach} Nachfolger mit der gleichen Mechanik sind schon draussen.` : jetzt ? `Jetzt einen Nachfolger mit der Mechanik «${st.name}» bauen, sonst nichts ändern.` : x.urteil === 'stark' ? 'Noch kein Ausbruch, weiter beobachten.' : `Ein Nachfolger mit «${st.name}» ist möglich, das schnelle Fenster von 2 Tagen ist aber vorbei.`;
      signale.push({ typ: jetzt ? 'nachfolger' : 'info', videoId: x.id, mechanik: x.mechanik, text: `«${x.title}» hat nach ${stunden(x.alter)} ${fmt(x.views)} Aufrufe, etwa ${x.mal}-mal so viele wie üblich in diesem Alter. ${rat}${normal >= 3 ? ` Vorsicht: ${normal} frühere Videos mit dieser Mechanik blieben normal, es kann also an genau dieser Geschichte liegen. Nah daran bleiben.` : ''}` });
    }
    for (const x of mech) {
      if (x.status === 'müde') {
        const l = x.zuletzt.map((o) => { const j = sofort.find((q) => q.id === o.id), m = j ? j.mal : faktor(obs.find((q) => q.id === o.id).y) / ueblich; return `${E.fmt(m, m < 10 ? 1 : 0)}-mal`; });
        const hoch = median(obs.filter((o) => o.mechanik === x.id).slice(-2).map((o) => faktor(o.y))) > ueblich * 1.5; signale.push({ typ: 'müde', mechanik: x.id, text: `«${x.name}» lässt nach. So viel mehr als üblich im gleichen Alter, vom ältesten zum neuesten Video: ${l.join(', ')}. Das kann Zufall sein (${videosN(x.n)}).${hoch ? ' Auch die letzten liegen noch über dem Üblichen, also nicht aufgeben:' : ''} 2 Tage etwas anderes bringen und dann eine klar andere Geschichte dieser Art nehmen.` }); }
      if (x.status === 'Stopp') signale.push({ typ: 'stopp', mechanik: x.id, text: `«${x.name}» nicht mehr bauen: ${x.ausbrueche ? `die letzten 3 Videos blieben am üblichen Stand oder darunter` : `${x.fertig} fertige Videos, kein einziger Ausbruch`}.` });
    }

    // Vorschlag: Bewährtes wiederholen, eine zweite Mechanik, ein Test. Nie mehr als eine Sache neu.
    const empfehlungen = [], genutzt = new Set(), weg = new Set(), liste = Object.entries(punkte).filter(([, x]) => !x.lang).map(([id, x]) => ({ id, ...x })), idee = (id) => offen.find((i) => i.id === id);
    // Bei fast gleicher Chance zuerst, was noch nicht gebaut ist. Auf das andere weist der Hinweis hin.
    const rang = (x) => x.p - ((idee(x.id) || {}).status === 'in Arbeit' ? 0.03 : 0); liste.sort((a, b) => rang(b) - rang(a));
    const gleich = [`Serie «${std.serie}»`, std.laenge ? `Länge um ${Math.round(std.laenge)} s` : null, std.stimme ? `Stimme ${std.stimme}` : null, 'Titelstil und Uhrzeit'].filter(Boolean).join(', ');
    const warum = (x) => { const s = status[x.mechanik]; return s && s.n ? `«${s.name}»: ${s.ausbrueche} von ${videosN(s.n)} ausgebrochen, mittlerer Stand ${fmt(s.mitte)} nach 7 Tagen (Kanal üblich: ${fmt(runden(ueblich))}).` : `«${mechanikName(x.mechanik)}» gab es auf dem Kanal noch nie.`; };
    const inSerie = (x) => E.seriesOf(x.title) === std.serie;
    const dazu = (art, x, rest) => {
      const i = x.id ? idee(x.id) : null, halb = i && i.status === 'in Arbeit' ? 'Schon in Arbeit: Ist das Video fertig, nur noch hochladen.' : null, auch = halb ? null : offen.find((o) => o.id !== x.id && o.status === 'in Arbeit' && (punkte[o.id] || {}).mechanik === x.mechanik), serie = i && !inSerie(x) ? `Titel und erster Satz in die Serie «${std.serie}» umbauen, sonst ändern sich zwei Dinge.` : null;
      empfehlungen.push({ art, ideeId: x.id || null, title: i ? i.title : null, hook: i ? i.hook || null : null, mechanik: x.mechanik, mechanikName: mechanikName(x.mechanik), mitte: x.mitte, von: x.von, bis: x.bis, chance: x.chance, grund: warum(x), gleich, ...rest, hinweis: [halb, auch ? `Mit der gleichen Mechanik ist «${auch.title}» schon in Arbeit. Ist das Video fertig, zuerst dieses hochladen und die zwei nicht am gleichen Tag bringen.` : null, serie, rest.hinweis].filter(Boolean).join(' ') || null });
      genutzt.add(x.mechanik); if (x.id) weg.add(x.id);
    };
    const neueGeschichte = 'Nur die Geschichte ist neu.', leerVon = (x) => ({ mechanik: x.id, ...x.prognose }), bestes = (m) => liste.find((x) => x.mechanik === m);
    // 1. Frischer Ausbruch, sonst der beste Sieger. 2. Der müde Sieger nach einer Pause, sonst eine zweite Mechanik. 3. Ein Test.
    const sieger = mech.filter((x) => x.status === 'Sieger' && x.id !== 'andere'), schnell = frisch[0] && status[frisch[0].mechanik];
    if (schnell) dazu(bestes(schnell.id) ? 'nachfolger' : 'nachfolger, idee fehlt', bestes(schnell.id) || leerVon(schnell), { aendern: neueGeschichte });
    else { const x = liste.find((y) => (status[y.mechanik] || {}).status === 'Sieger'); if (x) dazu('wiederholen', x, { aendern: neueGeschichte }); else if (sieger[0]) dazu('idee fehlt', leerVon(sieger[0]), { aendern: neueGeschichte }); }
    const muede = mech.find((x) => x.status === 'müde'), gut = (x) => !['Stopp', 'müde'].includes((status[x.mechanik] || {}).status);
    if (muede) dazu(bestes(muede.id) ? 'nach Pause' : 'nach Pause, idee fehlt', bestes(muede.id) || leerVon(muede), { ab: new Date(Date.parse(muede.letzteAm) + 2 * DAY).toISOString(), aendern: 'Eine ganz andere Geschichte als zuletzt.' });
    else { const kennt = (y) => gut(y) && (status[y.mechanik] || {}).fertig >= 3, x = liste.find((y) => !genutzt.has(y.mechanik) && kennt(y)) || liste.find((y) => !weg.has(y.id) && (status[y.mechanik] || {}).status === 'Sieger'); if (x) dazu(status[x.mechanik] && status[x.mechanik].status === 'Sieger' ? 'wiederholen' : 'zweite Mechanik', x, { aendern: status[x.mechanik].status === 'Sieger' ? neueGeschichte : 'Nur die Mechanik wechselt.' }); }
    // Der Test geht an die Mechanik mit wenig Daten, bei der am ehesten noch etwas nach oben möglich ist.
    const wenig = (x) => x && !['andere', 'wahr'].includes(x.id) && !['Stopp', 'müde'].includes(x.status) && x.fertig <= 4 && !genutzt.has(x.id), neugier = (x) => x.roh + x.wissen;
    const kand = liste.filter((x) => wenig(status[x.mechanik])).sort((a, b) => inSerie(b) - inSerie(a) || neugier(b) - neugier(a))[0], leer = mech.filter(wenig).sort((a, b) => neugier(b.prognose) - neugier(a.prognose))[0];
    const laufend = tests.filter((t) => (t.a || []).length < 5 || (t.b || []).length < 5).map((t) => t.name), testText = { aendern: 'Nur die Mechanik ist neu, sonst weisst du nachher nicht, was gewirkt hat.', hinweis: laufend.length ? `Schon offen: ${laufend.map((x) => `«${x}»`).join(', ')}. Immer nur ein Test gleichzeitig.` : null };
    if (kand) dazu('test', kand, testText); else if (leer) dazu('test, idee fehlt', leerVon(leer), testText);

    // Vorhersage gegen Wirklichkeit: echte Vorhersagen vor dem Upload, sonst der Rückblick (nur mit Videos davor gerechnet).
    const rueck = Object.fromEntries(pr.einzeln.map((x) => [x.id, x]));
    const vergleich = obs.slice(-12).reverse().map((o) => {
      const p = o.prognose, x = rueck[o.id]; if (!p && !x) return null; const s = x ? x.s * pr.weite : 0;
      const z = p ? { quelle: 'vorher', mitte: p.mitte, von: p.von, bis: p.bis } : { quelle: 'rückblick', mitte: runden(faktor(x.m)), von: runden(faktor(x.m - 1.2816 * s)), bis: runden(faktor(x.m + 1.2816 * s)) }, wirklich = runden(faktor(o.y)), reif = o.s < 0.3;
      return { id: o.id, title: o.title, ...z, views: o.views, wirklich, reif, alter: Math.round(o.alter), treffer: reif ? wirklich >= z.von && wirklich <= z.bis : null };
    }).filter(Boolean);
    const { einzeln, ...pruefung } = pr; pruefung.text = pruefText(pr); const drin = vergleich.filter((x) => x.reif); pruefung.drin = drin.filter((x) => x.treffer).length; pruefung.von = drin.length;
    return { ...kopf, genug: true, ueblich: runden(ueblich), latte: runden(latte), standard: { ...std, laenge: std.laenge ? Math.round(std.laenge) : null }, reife: { faktor: rf.c, streuung: rf.k, messungen: rf.n }, signale, jung: sofort, empfehlungen, ideen: punkte, mechaniken: mech, effekte, vergleich, pruefung };
  }

  /* ---------- Text für Lagebild, Briefing und Chat ---------- */
  const ARTEN = { nachfolger: 'Sofort nachlegen', 'nachfolger, idee fehlt': 'Sofort nachlegen, Idee fehlt', wiederholen: 'Bewährtes wiederholen', 'idee fehlt': 'Bewährtes wiederholen, Idee fehlt', 'zweite Mechanik': 'Zweite Mechanik', 'nach Pause': 'Sieger nach einer Pause', 'nach Pause, idee fehlt': 'Sieger nach einer Pause, Idee fehlt', test: 'Ein Test', 'test, idee fehlt': 'Ein Test, Idee fehlt' };
  const eins = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  function text(s, { kurz = false } = {}) {
    if (!s || !s.genug) return `LERNEN: ${s ? s.text : 'noch nichts'}`;
    const L = [], tag = (d) => new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', day: 'numeric', month: 'long' }).format(new Date(d));
    L.push(`SOFORT:\n${s.signale.filter((x) => x.typ !== 'info').map((x) => `- ${x.typ.toUpperCase()}: ${eins(x.text)}`).join('\n') || '- nichts Auffälliges'}`);
    L.push(`NÄCHSTE VIDEOS (Vorschlag):\n${s.empfehlungen.map((x, i) => `${i + 1}. ${ARTEN[x.art] || x.art}: ${x.title ? `«${eins(x.title)}» (${x.ideeId})` : `eigene neue Idee mit Mechanik «${x.mechanikName}»`}. Erwartet ${spanne(x)} Aufrufe nach 7 Tagen, Chance auf einen Ausbruch (über ${fmt(s.latte)}) etwa ${x.chance} %.${x.ab ? ` Frühestens am ${tag(x.ab)}.` : ''} Grund: ${eins(x.grund)} ${eins(x.aendern)} Gleich bleibt: ${eins(x.gleich)}.${x.hinweis ? ` ${eins(x.hinweis)}` : ''}`).join('\n') || '- keine offene Idee'}`);
    L.push(`WIE GUT IST DAS: ${eins(s.pruefung.text)}`);
    if (kurz) return L.join('\n\n');
    L.push(`JUNGE VIDEOS IM GLEICHEN ALTER:\n${s.jung.map((x) => `- «${eins(x.title)}»: ${fmt(x.views)} nach ${stunden(x.alter)}, ${x.mal}-mal üblich, ${x.urteil}${x.gegenArt !== null ? `, ${x.gegenArt}-mal die gleiche Mechanik im gleichen Alter` : ''}`).join('\n') || '- keine'}`);
    if ((s.lang || []).length) L.push(`LANGE VIDEOS (nur untereinander verglichen):\n${s.lang.slice(0, 8).map((x) => `- ${langText(x)}`).join('\n')}`);
    L.push(`MECHANIKEN (Stand und Erwartung für ein neues Video):\n${s.mechaniken.filter((x) => x.n || x.prognose).map((x) => `- ${x.name}: ${videosN(x.n)}, ${zahl(x.ausbrueche, 'Ausbruch', 'Ausbrüche')}, ${x.status}. Erwartet ${spanne(x.prognose)}, Chance ${x.prognose.chance} %`).join('\n')}`);
    L.push(`WAS GELERNT WURDE (Faktor gegenüber dem Kanalniveau, andere Merkmale herausgerechnet):\n${s.effekte.flatMap((e) => e.stufen.filter((x) => ['solid', 'hint'].includes(x.trust.id)).map((x) => `- ${e.name} «${x.name}»: ${x.faktor}-mal (${x.von} bis ${x.bis}), ${videosN(x.n)}${x.tage < 7 ? ` aus nur ${zahl(Math.max(1, x.tage), 'Tag', 'Tagen')}` : ''}, ${x.trust.label}`)).join('\n') || '- noch nichts, das sich vom Zufall abhebt'}`);
    return L.join('\n\n');
  }
  const langText = (x) => `«${eins(x.title)}»: ${fmt(x.views)} nach ${stunden(x.alter)}, ${x.mal === null ? x.urteil : `${x.mal}-mal die anderen langen Videos, ${x.urteil}`}`;
  // Fertiger Auftrag für die Videoproduktion.
  function auftrag(e, s) {
    return [`Bau das nächste Stick-Tales-Video.`, e.title ? `Idee: ${eins(e.title)}${e.hook ? ` (erster Satz: ${eins(e.hook)})` : ''}` : `Schreib eine neue Geschichte mit der Mechanik «${e.mechanikName}».`, e.ideeId ? `Ideen-ID: ${e.ideeId}` : null, `Grund: ${eins(e.grund)}`, `${eins(e.aendern)} Gleich bleibt: ${eins(e.gleich)}.`, e.hinweis ? eins(e.hinweis) : null, e.ab ? `Nicht vor dem ${new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', day: 'numeric', month: 'long' }).format(new Date(e.ab))} veröffentlichen.` : null, `Hol zuerst das Briefing (produktion.md) und speichere nach dem Video das Rezept.`].filter(Boolean).join('\n');
  }

  return { MECHANIKEN, MERKMALE, ARTEN, mechanikOf, mechanikName, rezeptAus, hookAus, passt, plain, addSeries, ausTagen, reife, beobachten, modell, pruefe, jung, mechaniken, lernen, langVideos, langText, text, auftrag, runden, stunden, spanne };
});
