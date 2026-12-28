/* Kanal-Agent: Analyse-Kern. Reine Funktionen ohne Netz und ohne Oberfläche.
   Wird von der App (window.Engine) und vom Agenten (require) benutzt. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Engine = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Statistik ---------- */
  const num = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(+x) ? null : +x);
  const known = (a) => a.filter((x) => x !== null && x !== undefined && Number.isFinite(x));
  function quantile(arr, q) {
    const a = known(arr).sort((x, y) => x - y);
    if (!a.length) return null;
    const p = (a.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
    return a[lo] + (a[hi] - a[lo]) * (p - lo);
  }
  const median = (a) => quantile(a, 0.5);
  const sum = (a) => known(a).reduce((s, x) => s + x, 0);
  const mean = (a) => (known(a).length ? sum(a) / known(a).length : null);

  // Fester Zufallsgenerator: gleiche Daten ergeben immer das gleiche Urteil.
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, rand) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function ranks(v) {
    const o = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
    const r = new Array(v.length);
    for (let i = 0; i < o.length; ) {
      let j = i;
      while (j + 1 < o.length && v[o[j + 1]] === v[o[i]]) j++;
      for (let k = i; k <= j; k++) r[o[k]] = (i + j) / 2;
      i = j + 1;
    }
    return r;
  }
  function pearson(a, b) {
    const ma = mean(a), mb = mean(b);
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; i++) {
      ab += (a[i] - ma) * (b[i] - mb);
      aa += (a[i] - ma) * (a[i] - ma);
      bb += (b[i] - mb) * (b[i] - mb);
    }
    return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
  }
  // Rang-Zusammenhang (-1 bis 1) mit Zufallstest: p = wie oft reiner Zufall das auch schafft.
  function relation(xs, ys, runs = 2000) {
    const pairs = xs.map((x, i) => [x, ys[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && a !== null && b !== null);
    if (pairs.length < 8) return { n: pairs.length, r: null, p: null };
    const a = ranks(pairs.map((p) => p[0])), b = ranks(pairs.map((p) => p[1]));
    const r = pearson(a, b), rand = rng(pairs.length * 7919);
    const c = b.slice();
    let hits = 0;
    for (let i = 0; i < runs; i++) if (Math.abs(pearson(a, shuffle(c, rand))) >= Math.abs(r) - 1e-12) hits++;
    return { n: pairs.length, r, p: (hits + 1) / (runs + 1) };
  }
  // Vergleich zweier Gruppen über den Median, ebenfalls mit Zufallstest.
  function compare(a, b, runs = 2000) {
    a = known(a); b = known(b);
    const out = { nA: a.length, nB: b.length, a: median(a), b: median(b), diff: null, p: null };
    if (!a.length || !b.length) return out;
    out.diff = out.b ? (out.a - out.b) / out.b : null;
    if (a.length < 3 || b.length < 3) return out;
    const all = a.concat(b), d = Math.abs(out.a - out.b), rand = rng(all.length * 104729 + a.length);
    let hits = 0;
    for (let i = 0; i < runs; i++) {
      shuffle(all, rand);
      if (Math.abs(median(all.slice(0, a.length)) - median(all.slice(a.length))) >= d - 1e-9) hits++;
    }
    out.p = (hits + 1) / (runs + 1);
    return out;
  }
  // Wie sicher ist ein Unterschied? Kleine Gruppen gelten nie als sicher.
  function trust(n, p) {
    if (n < 5 || p === null) return { id: 'few', label: 'zu wenig Daten' };
    if (p < 0.01) return { id: 'solid', label: 'belastbar' };
    if (p < 0.1) return { id: 'hint', label: 'Tendenz' };
    return { id: 'none', label: 'kein klarer Unterschied' };
  }

  /* ---------- Daten zusammenführen ---------- */
  const COLS = { views: 'views', engagedViews: 'engaged', averageViewPercentage: 'avp', averageViewDuration: 'avd',
    estimatedMinutesWatched: 'minutes', subscribersGained: 'subs', likes: 'likes', comments: 'comments', shares: 'shares' };

  // Antwort von vidiq_channel_analytics mit dimension "video" -> {id: {views, engaged, ...}}
  function parseAnalytics(payload) {
    const p = typeof payload === 'string' ? JSON.parse(payload) : payload;
    if (!p || !Array.isArray(p.columnHeaders) || !Array.isArray(p.rows)) throw new Error('Antwort ohne Tabelle');
    const names = p.columnHeaders.map((c) => c.name), idAt = names.indexOf('video');
    if (idAt < 0) throw new Error('Antwort ohne Video-Spalte');
    const rows = {};
    for (const r of p.rows) {
      const o = {};
      names.forEach((n, i) => { if (COLS[n]) o[COLS[n]] = num(r[i]); });
      if (/^[\w-]{11}$/.test(r[idAt])) rows[r[idAt]] = o;
    }
    return { start: p.startDate || null, end: p.endDate || null, rows };
  }

  // Antwort von vidiq_user_videos -> {id: {title, publishedAt, durationS, privacy}}
  function seconds(x) {
    if (num(x) !== null) return num(x);
    const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(x || '');
    if (m) return ((+m[1] || 0) * 24 + (+m[2] || 0)) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
    const c = /^(?:(\d+):)?(\d+):(\d+)$/.exec(x || '');
    return c ? (+c[1] || 0) * 3600 + +c[2] * 60 + +c[3] : null;
  }
  function parseLibrary(payload) {
    const p = typeof payload === 'string' ? JSON.parse(payload) : payload;
    const list = p && (Array.isArray(p) ? p : p.videos || p.items || p.data);
    if (!Array.isArray(list)) throw new Error('Antwort ohne Videoliste');
    const items = {};
    for (const o of list) {
      const id = String(o.videoId || o.id || '');
      if (!/^[\w-]{11}$/.test(id)) continue;
      const e = { title: o.title || null, publishedAt: o.scheduledPublishAt || o.publishedAt || null, privacy: o.privacyStatus || null };
      const d = seconds(o.durationSeconds !== undefined ? o.durationSeconds : o.duration);
      if (d) e.durationS = d;
      items[id] = Object.fromEntries(Object.entries(e).filter(([, x]) => x !== null));
    }
    return { items, next: p.nextPageToken || p.pageToken || null };
  }

  const SERIES = [
    ['In this town', /\bin this town\b/i],
    ['In this world', /\bin this (world|city|school|country)\b/i],
    ['X-mal das Gleiche', /\b\d[\d,.]* times\b/i],
    ['Locked / Stuck', /\b(locked|stuck|trapped)\b/i],
    ['Survival / Days', /\b(\d+\s+(days?|hours?|years?)|day \d+|surviv\w*)\b/i],
    ['What if', /\bwhat if\b/i],
    ['Rules / Night guard', /\b(rules?|night guard|night shift)\b/i],
    ['Wahre Geschichte', /\b(true story|real story|the man who|the woman who|the (great )?\w+ war)\b/i],
  ];
  function seriesOf(title) {
    if (!title) return null;
    const hit = SERIES.find(([, re]) => re.test(title));
    return hit ? hit[0] : 'Andere';
  }

  // Bibliothek (Titel, Datum), private Zahlen und öffentliche Zahlen -> eine Liste
  function buildVideos({ library = {}, analytics = {}, pub = {}, curves = {} } = {}, now = Date.now()) {
    const ids = new Set([...Object.keys(library), ...Object.keys(analytics), ...Object.keys(pub)]);
    const list = [...ids].map((id) => {
      const l = library[id] || {}, a = analytics[id] || {}, q = pub[id] || {};
      const v = { id, title: l.title || null, publishedAt: l.publishedAt || null, kind: l.kind || null, hook: l.hook || null, privacy: l.privacy || null };
      for (const k of Object.values(COLS)) v[k] = num(a[k]);
      // Die privaten Zahlen hinken 2 bis 3 Tage nach. Für Aufrufe und Likes zählt darum die höhere, also neuere Zahl,
      // für Abos pro Aufruf aber der gleiche Stand wie die Abos.
      v.measured = v.views; v.publicViews = num(q.views);
      if (v.publicViews !== null && (v.views === null || v.publicViews > v.views)) v.views = v.publicViews;
      if (num(q.likes) !== null && (v.likes === null || q.likes > v.likes)) v.likes = num(q.likes);
      v.stale = v.measured !== null && v.publicViews !== null && v.publicViews > v.measured * 1.4;
      v.length = num(l.durationS) || (v.avd && v.avp ? Math.round(v.avd / (v.avp / 100)) : null);
      v.theme = l.theme || seriesOf(v.title);
      v.hidden = !!v.privacy && v.privacy !== 'public';
      v.hold3 = num((curves[id] || {}).s3); v.curve = curves[id] || null;
      const t = v.publishedAt ? Date.parse(v.publishedAt) : NaN;
      v.ageDays = Number.isFinite(t) ? (now - t) / 864e5 : null;
      v.subsPer1k = v.subs !== null && v.measured ? (v.subs / v.measured) * 1000 : null;
      v.likesPer1k = v.likes !== null && v.views ? (v.likes / v.views) * 1000 : null;
      return v;
    });
    const typical = median(list.filter((v) => v.views > 100).map((v) => v.views)) || 0;
    // Unfertig = jünger als 3 Tage, private Zahlen überholt oder (Datum unbekannt) weit unter dem Üblichen.
    for (const v of list) v.young = v.hidden || v.stale || (v.ageDays !== null ? v.ageDays < 3 : !(v.views >= typical * 0.4));
    return rate(list);
  }

  // Punktzahl 0-100 nur im Vergleich mit dem eigenen Kanal.
  const WEIGHTS = { engaged: 0.4, avp: 0.25, subsPer1k: 0.2, likesPer1k: 0.15 };
  function percentile(sorted, x) {
    let below = 0, same = 0;
    for (const y of sorted) { if (y < x) below++; else if (y === x) same++; }
    return sorted.length ? (below + same / 2) / sorted.length : null;
  }
  function rate(list) {
    const base = list.filter((v) => !v.young), dist = {};
    for (const k of Object.keys(WEIGHTS)) dist[k] = known(base.map((v) => v[k]));
    for (const v of list) {
      let s = 0, w = 0;
      v.parts = {};
      for (const [k, g] of Object.entries(WEIGHTS)) {
        if (v[k] === null || v[k] === undefined || dist[k].length < 5) continue;
        v.parts[k] = Math.round(percentile(dist[k], v[k]) * 100);
        s += v.parts[k] * g; w += g;
      }
      v.score = !v.young && w >= 0.4 ? Math.round(s / w) : null;
    }
    return list;
  }

  /* ---------- Muster ---------- */
  const lengthBucket = (s) => (!s ? null : s < 25 ? 'unter 25 s' : s < 32 ? '25 bis 31 s' : s < 40 ? '32 bis 39 s' : s < 60 ? '40 bis 59 s' : '60 s und mehr');
  const local = (v) => {
    if (!v.publishedAt) return null;
    const p = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', weekday: 'long', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(v.publishedAt));
    const g = (t) => (p.find((x) => x.type === t) || {}).value;
    return { day: g('weekday'), hour: parseInt(g('hour'), 10) };
  };
  const FEATURES = {
    length: { name: 'Länge', of: (v) => lengthBucket(v.length), order: ['unter 25 s', '25 bis 31 s', '32 bis 39 s', '40 bis 59 s', '60 s und mehr'] },
    theme: { name: 'Geschichte', of: (v) => v.theme },
    kind: { name: 'Wahr oder erfunden', of: (v) => v.kind },
    person: { name: 'Ich-Form im Titel', of: (v) => (v.title ? (/^\s*(i|my|i'm|i’m)\b/i.test(v.title) ? 'Titel in Ich-Form' : 'andere Titel') : null) },
    number: { name: 'Zahl im Titel', of: (v) => (v.title ? (/\d/.test(v.title) ? 'mit Zahl' : 'ohne Zahl') : null) },
    titleLength: { name: 'Titellänge', of: (v) => (v.title ? (v.title.length <= 40 ? 'bis 40 Zeichen' : 'über 40 Zeichen') : null) },
    day: { name: 'Wochentag', of: (v) => (local(v) || {}).day || null, order: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] },
    hour: { name: 'Uhrzeit', of: (v) => { const l = local(v); return l ? (l.hour < 12 ? 'vor 12 Uhr' : l.hour < 19 ? '12 bis 18 Uhr' : 'ab 19 Uhr') : null; }, order: ['vor 12 Uhr', '12 bis 18 Uhr', 'ab 19 Uhr'] },
  };
  const METRICS = {
    engaged: { name: 'Echte Aufrufe', unit: '', digits: 0 },
    views: { name: 'Aufrufe', unit: '', digits: 0 },
    avp: { name: 'Angesehen', unit: ' %', digits: 0 },
    subsPer1k: { name: 'Abos pro 1000 Aufrufe', unit: '', digits: 1 },
    likesPer1k: { name: 'Likes pro 1000 Aufrufe', unit: '', digits: 1 },
    subs: { name: 'Neue Abos', unit: '', digits: 0 },
    length: { name: 'Länge', unit: ' s', digits: 0 },
    hold3: { name: 'Nach 3 Sekunden noch dabei', unit: ' %', digits: 0 },
    times: { name: 'Mal so viel wie der Kanalschnitt', unit: '×', digits: 1 },
  };
  function groups(videos, feature, metric = 'engaged') {
    const f = FEATURES[feature], base = videos.filter((v) => !v.young && v[metric] !== null && v[metric] !== undefined && f.of(v));
    const names = [...new Set(base.map(f.of))];
    const out = names.map((name) => {
      const inn = base.filter((v) => f.of(v) === name).map((v) => v[metric]);
      const rest = base.filter((v) => f.of(v) !== name).map((v) => v[metric]);
      const c = compare(inn, rest);
      return { name, n: inn.length, value: c.a, rest: c.b, diff: c.diff, p: c.p, trust: trust(Math.min(inn.length, rest.length), c.p) };
    });
    return f.order ? out.sort((a, b) => f.order.indexOf(a.name) - f.order.indexOf(b.name)) : out.sort((a, b) => b.value - a.value);
  }

  // Bestes gegen schwächstes Drittel: worin unterscheiden sie sich?
  function contrast(videos) {
    const v = videos.filter((x) => x.score !== null && x.score !== undefined).sort((a, b) => b.score - a.score);
    const k = Math.floor(v.length / 3);
    if (k < 3) return null;
    const top = v.slice(0, k), low = v.slice(-k);
    const rows = ['views', 'engaged', 'avp', 'subsPer1k', 'likesPer1k', 'length'].map((m) => {
      const c = compare(top.map((x) => x[m]), low.map((x) => x[m]));
      return { metric: m, name: METRICS[m].name, top: c.a, low: c.b, diff: c.diff, trust: trust(Math.min(c.nA, c.nB), c.p) };
    }).filter((r) => r.top !== null && r.low !== null);
    return { n: k, top, low, rows };
  }

  /* ---------- Diagnose: Fakt, Vermutung und Empfehlung getrennt ---------- */
  const fmt = (x, d = 0) => (x === null || x === undefined || !Number.isFinite(x) ? '–' : x.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, (m, _, o, s) => (s.lastIndexOf('.') > -1 && o > s.lastIndexOf('.') ? '' : '’')));
  // Ausgebrochen = klar über allem Üblichen. Aufrufe fallen nie, darum zählen hier auch ganz junge Videos.
  function breakouts(videos) {
    const done = videos.filter((x) => !x.young && x.views !== null).map((x) => x.views);
    if (done.length < 8) return [];
    const bar = Math.max(median(done) * 2, quantile(done, 0.9) * 1.25);
    return videos.filter((x) => x.views !== null && x.views >= bar).sort((a, b) => b.views - a.views);
  }
  const since = (d) => (d === null ? '' : d < 2 ? ` nach ${Math.max(1, Math.round(d * 24))} Stunden` : d < 30 ? ` nach ${Math.round(d)} Tagen` : '');

  function diagnose(videos) {
    const v = videos.filter((x) => !x.young && x.views !== null), out = [];
    if (v.length < 8) return [{ id: 'few', level: 'info', title: 'Noch zu wenig Videos für ein Urteil', fact: `${v.length} ausgewertete Videos. Ab 8 beginnt die Analyse.`, guess: null, action: 'Weiter veröffentlichen, Zahlen täglich sammeln.' }];
    const views = v.map((x) => x.views), med = median(views), lo = quantile(views, 0.05), hi = quantile(views, 0.95), max = Math.max(...views), top = breakouts(videos);
    if (!top.length && v.length >= 15) {
      out.push({ id: 'plateau', level: 'key', title: `Kein Video kommt über ${fmt(max)} Aufrufe hinaus`,
        fact: `${v.length} Videos, üblich sind ${fmt(lo)} bis ${fmt(hi)} Aufrufe. Das beste hat ${(max / med).toFixed(1)}-mal so viele wie das mittlere.`,
        guess: 'YouTube zeigt jedes Video einer ersten Testgruppe und stoppt danach. Dann entscheidet der erste Moment, ob weiter ausgespielt wird. YouTube bestätigt keine feste Schwelle.',
        action: 'Nicht mehr Videos vom Gleichen machen, sondern deutlich andere Einstiege testen: erstes Bild und erster Satz.' });
    } else if (top.length) {
      const theme = top.length > 1 && top[0].theme && top.every((x) => x.theme === top[0].theme) ? top[0].theme : null, same = theme ? videos.filter((x) => x.theme === theme && !top.includes(x) && !(x.ageDays < 1)).length : 0;
      out.push({ id: 'breakout', level: 'key', title: top.length === 1 ? 'Ein Video ist ausgebrochen' : `${top.length} Videos sind ausgebrochen`,
        fact: `${top.slice(0, 3).map((x) => `«${x.title || x.id}» hat${since(x.ageDays)} ${fmt(x.views)} Aufrufe, ${(x.views / med).toFixed(1)}-mal so viele wie üblich`).join('. ')}. Üblich sind ${fmt(lo)} bis ${fmt(hi)}.${same ? ` Die Serie «${theme}» allein erklärt es nicht: ${same} andere Videos daraus liefen normal.` : ''}`,
        guess: 'Thema oder Einstieg trafen einen Nerv über die übliche Testgruppe hinaus.', action: 'Jetzt 2 bis 3 neue Geschichten mit der gleichen Mechanik bauen und sonst nichts ändern.' });
    }
    const hold = relation(v.map((x) => x.avp), v.map((x) => x.views));
    if (hold.r !== null && Math.abs(hold.r) < 0.25) {
      const loops = v.filter((x) => x.avp >= 100);
      out.push({ id: 'hold', level: 'key', title: 'Länger angeschaut heisst bei dir nicht mehr Aufrufe',
        fact: `Zusammenhang zwischen «Angesehen %» und Aufrufen: ${hold.r.toFixed(2)} (0 = keiner, 1 = perfekt).${loops.length ? ` ${loops.length} Videos wurden im Schnitt ganz oder mehrfach geschaut und haben im Median trotzdem ${fmt(median(loops.map((x) => x.views)))} Aufrufe.` : ''}`,
        guess: 'Wer bleibt, bleibt gern. Verloren geht das Video vorher, beim Wegwischen in der ersten Sekunde.',
        action: 'In YouTube Studio bei den letzten 10 Shorts «Angesehen vs. weggewischt» vergleichen. Das ist die Zahl, die dir fehlt.' });
    }
    const hook = relation(v.map((x) => x.hold3), v.map((x) => x.views));
    if (hook.r !== null) {
      const m3 = median(v.map((x) => x.hold3)), t = trust(hook.n, hook.p), strong = hook.r > 0 && hook.p < 0.1;
      out.push({ id: 'hook', level: strong ? 'key' : 'info', title: strong ? 'Die ersten 3 Sekunden entscheiden bei dir mit' : 'Die ersten 3 Sekunden erklären deine Aufrufe nicht',
        fact: `Im mittleren Video sind nach 3 Sekunden noch ${fmt(m3)} % dabei. Zusammenhang mit den Aufrufen: ${hook.r.toFixed(2)} bei ${hook.n} Videos (${t.label}).`,
        guess: strong ? 'Ein stärkerer Anfang bringt mehr Leute über die Schwelle, ab der YouTube weiter ausspielt.' : 'Der Unterschied liegt eher am Thema oder am ersten Bild, also bevor jemand zu schauen beginnt.',
        action: strong ? `Beim nächsten Video den ersten Satz so kürzen, dass nach 3 Sekunden mehr als ${fmt(m3)} % bleiben.` : 'Am Thema und am ersten Bild arbeiten, nicht am Schnitt der ersten Sekunden.' });
    }
    const len = relation(v.map((x) => x.length), v.map((x) => x.engaged));
    if (len.r !== null && len.p < 0.05 && Math.abs(len.r) >= 0.25) {
      const g = groups(v, 'length', 'engaged').filter((x) => x.n >= 5).sort((a, b) => b.value - a.value);
      out.push({ id: 'length', level: 'info', title: len.r > 0 ? 'Etwas längere Videos halten mehr echte Zuschauer' : 'Kürzere Videos halten mehr echte Zuschauer',
        fact: `Zusammenhang Länge und echte Aufrufe: ${len.r.toFixed(2)} bei ${len.n} Videos.${g.length ? ` Stärkste Gruppe: ${g[0].name} mit ${fmt(g[0].value)} echten Aufrufen im Median (${g[0].n} Videos).` : ''}`,
        guess: 'Es kann auch am Inhalt liegen: Längere Videos hatten vielleicht einfach die besseren Geschichten.', action: g.length ? `Die nächsten 6 Videos in der Länge ${g[0].name} halten und den Rest unverändert lassen.` : 'Länge gezielt testen.' });
    }
    const per1k = (sum(v.map((x) => x.subs)) / sum(v.map((x) => x.measured))) * 1000;
    if (Number.isFinite(per1k) && per1k > 0) {
      const best = v.filter((x) => x.subs !== null).sort((a, b) => b.subs - a.subs).slice(0, 5), share = sum(best.map((x) => x.subs)) / sum(v.map((x) => x.subs));
      out.push({ id: 'subs', level: 'info', title: `${per1k.toFixed(1)} neue Abos pro 1000 Aufrufe`,
        fact: `${fmt(sum(v.map((x) => x.subs)))} Abos aus ${v.length} Videos. Die besten 5 Videos brachten ${Math.round(share * 100)} % davon.`,
        guess: 'Abos kommen von Geschichten, die eine Fortsetzung versprechen, nicht von einzelnen Gags.', action: 'Die 5 Videos im Tab «Videos» nach «Neue Abos» sortieren und ihre Gemeinsamkeit als Serie weiterführen.' });
    }
    return out;
  }

  /* ---------- Viral-Radar ---------- */
  function radarScore({ views, channelMedian, publishedAt }, now = Date.now()) {
    const hours = Math.max(1, (now - Date.parse(publishedAt)) / 36e5);
    return { times: channelMedian ? views / channelMedian : null, vph: Number.isFinite(hours) ? views / hours : null, hours };
  }
  const radarLevel = (t) => (t === null || t === undefined ? 'unbekannt' : t >= 10 ? 'Ausreisser' : t >= 3 ? 'stark' : t >= 1.5 ? 'über Schnitt' : 'normal');
  // Liest Videolisten von vidIQ, auch wenn Feldnamen leicht abweichen.
  function normRadar(payload) {
    let p = typeof payload === 'string' ? JSON.parse(payload) : payload;
    let list = Array.isArray(p) ? p : null;
    for (const k of ['videos', 'outliers', 'results', 'items', 'data']) if (!list && p && Array.isArray(p[k])) list = p[k];
    if (!list) return [];
    const pick = (o, ks) => { for (const k of ks) { const x = k.split('.').reduce((y, z) => (y === null || y === undefined ? y : y[z]), o); if (x !== undefined && x !== null && x !== '') return x; } return null; };
    return list.map((o) => ({
      id: String(pick(o, ['videoId', 'id', 'video.id', 'youtubeVideoId']) || ''),
      title: String(pick(o, ['title', 'videoTitle', 'video.title']) || ''),
      channel: String(pick(o, ['channelTitle', 'channelName', 'channel.title', 'channel.name']) || ''),
      channelSubs: num(pick(o, ['subscriberCount', 'channelSubscriberCount', 'channelSubscribers', 'channel.subscriberCount'])),
      views: num(pick(o, ['viewCount', 'views', 'video.viewCount', 'statistics.viewCount'])),
      times: num(pick(o, ['breakoutScore', 'outlierScore', 'video.breakoutScore'])),
      vph: num(pick(o, ['vph', 'viewsPerHour', 'recentVph'])),
      publishedAt: pick(o, ['publishedAt', 'videoPublishedAt', 'video.publishedAt']),
    })).filter((x) => /^[\w-]{11}$/.test(x.id) && x.title);
  }

  const DAY = 864e5;
  // Videos eines fremden Kanals gegen dessen eigenen Schnitt. feed = {name, videos: [{id, title, publishedAt, views, likes, channel}]}
  function radarOf(feed, source, old = {}, now = Date.now(), from = 'agent') {
    const ripe = feed.videos.filter((v) => v.views !== null && now - Date.parse(v.publishedAt) >= 2 * DAY), med = ripe.length >= 5 ? median(ripe.map((v) => v.views)) : null;
    const items = feed.videos.filter((v) => v.views !== null).map((v) => {
      const s = radarScore({ views: v.views, channelMedian: med, publishedAt: v.publishedAt }, now), was = old[v.id] && old[v.id].data;
      // Tempo seit der letzten Messung, sonst Schnitt seit Veröffentlichung.
      const gap = was && was.seenAt ? (now - Date.parse(was.seenAt)) / 36e5 : 0, vph = gap >= 6 && was.views <= v.views ? (v.views - was.views) / gap : s.vph;
      return { id: v.id, data: { title: v.title, channel: v.channel || feed.name, channelId: source, views: v.views, likes: v.likes, times: s.times === null ? null : +s.times.toFixed(2), vph: Math.round(vph), publishedAt: v.publishedAt, source: from, seenAt: new Date(now).toISOString(), why: (was && was.why) || null } };
    });
    return { median: med, items };
  }
  // Nur Auffälliges behalten: weit über oder weit unter dem Schnitt des Kanals.
  const remarkable = (i, now = Date.now()) => i.data.times !== null && (i.data.times >= 1.5 || (i.data.times <= 0.5 && now - Date.parse(i.data.publishedAt) >= 3 * DAY));
  const radarAge = (r, now) => now - Date.parse(r.seenAt || r.publishedAt);
  // Neue Treffer und bisherige Einträge zu einer begrenzten Liste zusammenführen.
  function pickRadar(fresh, kept, { old = {}, now = Date.now(), max = 45, days = 90 } = {}) {
    const pick = fresh.filter((i) => i.data.source !== 'agent' || remarkable(i, now) || old[i.id]).sort((a, b) => (b.data.times || 0) - (a.data.times || 0));
    const chosen = pick.length > max ? [...pick.slice(0, max - 10), ...pick.slice(-10)] : pick, ids = new Set(chosen.map((c) => c.id));
    const rest = Object.entries(kept).filter(([id, r]) => !ids.has(id) && radarAge(r, now) < days * DAY).sort((a, b) => radarAge(a[1], now) - radarAge(b[1], now)).slice(0, Math.max(0, 150 - chosen.length));
    return { chosen, items: Object.fromEntries([...chosen.map((c) => [c.id, c.data]), ...rest]) };
  }
  // Aufrufe im gleichen Alter festhalten, nur so sind junge Videos vergleichbar. Zahlen fallen nie, weil YouTube je nach Server leicht ältere Stände liefert.
  const SLOTS = [0, 1, 2, 3, 7, 14, 30];
  function addPublic(pub, v, now = Date.now()) {
    if (v.views === null || v.views === undefined) return pub;
    const d = Math.floor((now - Date.parse(v.publishedAt)) / DAY), was = pub[v.id] || {}, n = Math.max(v.views, was.views || 0);
    // Gerundete Zahlen (Kanalseite, abgerundet) ersetzen nie eine genaue, höhere Zahl und bleiben als gerundet markiert.
    const ca = v.gerundet && (n > (was.views || 0) || was.gerundet);
    pub[v.id] = { views: n, likes: Math.max(v.likes || 0, was.likes || 0), days: { ...(was.days || {}), ...(SLOTS.includes(d) ? { [d]: n } : {}) }, ...(ca ? { gerundet: 1 } : {}) };
    return pub;
  }

  /* ---------- Ausstiegskurve ---------- */
  // points = [[Anteil des Videos 0..1, Anteil der Zuschauer], ...] -> wo gehen die Leute?
  function retention(points, length) {
    const p = (points || []).map((x) => [num(x[0]), num(x[1])]).filter((x) => x[0] !== null && x[1] !== null).sort((a, b) => a[0] - b[0]);
    if (p.length < 20 || !length || !p[0][1]) return null;
    const first = p[0][1], at = (s) => p.reduce((b, x) => (Math.abs(x[0] * length - s) < Math.abs(b[0] * length - s) ? x : b))[1], pct = (x) => Math.round((x / first) * 100);
    const step = Math.max(1, Math.round(p.length * 0.06)), from = p.findIndex((x) => x[0] * length >= Math.min(3, length * 0.15));
    let worst = null;
    for (let i = Math.max(0, from); i + step < p.length; i++) { const d = p[i][1] - p[i + step][1]; if (!worst || d > worst.d) worst = { d, i }; }
    const r = { s3: pct(at(3)), end: pct(p[p.length - 1][1]), from: worst ? +(p[worst.i][0] * length).toFixed(1) : null, to: worst ? +(p[worst.i + step][0] * length).toFixed(1) : null, drop: worst ? Math.round((worst.d / first) * 100) : null };
    r.text = `Nach 3 Sekunden sind noch ${r.s3} % dabei, am Schluss ${r.end} %.${r.drop > 2 ? ` Danach verlierst du am meisten zwischen Sekunde ${Math.round(r.from)} und ${Math.max(Math.round(r.from) + 1, Math.round(r.to))} (${r.drop} von 100 Zuschauern).` : ' Danach gibt es keinen auffälligen Ausstieg.'}`;
    return r;
  }

  /* ---------- Weg zum Geld (YouTube-Partnerprogramm) ---------- */
  const NEW_RULES = Date.parse('2027-02-01T00:00:00Z');
  function money({ subs, views90 }, now = Date.now()) {
    const later = now >= NEW_RULES, full = later ? 20e6 : 10e6;
    const step = (id, name, needSubs, needViews, note) => ({ id, name, needSubs, needViews, note,
      subs: subs === null || subs === undefined ? null : Math.min(1, subs / needSubs), views: views90 === null || views90 === undefined ? null : Math.min(1, views90 / needViews) });
    return [
      step('fan', 'Stufe 1: Fan-Einnahmen', 500, 3e6, 'Super Thanks, Mitgliedschaften und Shopping. Dazu 3 öffentliche Uploads in 90 Tagen.'),
      step('ads', 'Stufe 2: Werbung', 1000, full, later ? 'Neue Regel seit 1. Februar 2027.' : 'Bis 31. Januar 2027. Danach braucht es neu 20 Mio. Shorts-Aufrufe oder 8000 Stunden.'),
    ];
  }

  /* ---------- Schnelltest für Titel und Sprechtext ---------- */
  function checkTitle(title) {
    const t = (title || '').trim(), words = t.split(/\s+/).filter(Boolean), out = [];
    if (!t) return { score: null, points: [] };
    const add = (ok, text) => out.push({ ok, text });
    add(t.length <= 45, t.length <= 45 ? `${t.length} Zeichen, auf dem Handy ganz lesbar` : `${t.length} Zeichen, auf dem Handy wird er abgeschnitten (Ziel: bis 45)`);
    add(/\b(i|my|you|your|he|she|we|they|this|grandma|teacher|man|woman|boy|girl|dog|cat)\b/i.test(t), 'Eine Person oder Figur ist sofort erkennbar');
    add(/\b(but|never|nobody|no one|only|every|without|until|can't|cannot|won't|not|wrong|last|secret|stuck|locked|lost|lie|dead|die|died|survived?|escape|alone|forbidden|worst)\b/i.test(t), 'Ein Widerspruch, eine Gefahr oder ein Verbot steckt drin');
    add(!/^(the story of|how|why|amazing|funny|cool|best)\b/i.test(t), 'Kein müder Anfang wie «The story of», «How» oder «Funny»');
    add(!/([A-Z]{4,}\s?){3,}|!!|\?\?/.test(t), 'Kein Geschrei (Grossbuchstaben, !!)');
    add(words.length >= 3 && words.length <= 10, `${words.length} Wörter (gut sind 3 bis 10)`);
    return { score: Math.round((out.filter((x) => x.ok).length / out.length) * 100), points: out };
  }
  function checkScript(text) {
    const t = (text || '').trim();
    if (!t) return null;
    const sentences = t.split(/(?<=[.!?])\s+/).filter(Boolean), words = t.split(/\s+/).filter(Boolean), first = (sentences[0] || '').split(/\s+/).filter(Boolean).length;
    const secs = Math.round(words.length / 2.6), points = [], add = (ok, x) => points.push({ ok, text: x });
    add(first <= 12, `Erster Satz: ${first} Wörter${first <= 12 ? ', schnell genug' : ', zu lang (Ziel: bis 12)'}`);
    add(!/^(hi|hello|hey|welcome|today|in this video|have you ever|did you know)\b/i.test(t), 'Startet direkt in der Geschichte, ohne Begrüssung');
    add(!/\bday one\b/i.test(t), 'Kein «Day one»-Satz');
    add(!/\?\s*$/.test(t), 'Endet nicht mit einer gesprochenen Frage (stört die Schleife)');
    add((secs >= 18 && secs <= 45) || (secs >= 60 && secs <= 80), `Etwa ${secs} Sekunden (gut: 18 bis 45 oder 60 bis 80)`);
    add(mean(sentences.map((s) => s.split(/\s+/).length)) <= 12, 'Kurze Sätze');
    return { seconds: secs, words: words.length, score: Math.round((points.filter((x) => x.ok).length / points.length) * 100), points };
  }

  /* ---------- Tests (immer nur eine Sache ändern) ---------- */
  function judge(test, videos) {
    const m = test.metric || 'engaged', by = Object.fromEntries(videos.map((v) => [v.id, v]));
    const get = (ids) => (ids || []).map((id) => by[id]).filter((v) => v && !v.young).map((v) => v[m]);
    const c = compare(get(test.a), get(test.b)), n = Math.min(c.nA, c.nB), t = trust(n, c.p);
    const need = Math.max(0, 5 - n);
    return { ...c, trust: t, need, text: need ? `Noch ${need} fertige Videos pro Seite nötig.` : t.id === 'none' ? 'Kein klarer Unterschied. Die Sache ist egal, nimm die einfachere Variante.' : `${c.diff > 0 ? test.nameA || 'A' : test.nameB || 'B'} liegt vorn (${t.label}).` };
  }

  /* ---------- Verlauf ---------- */
  // Noch nicht öffentliche Videos mit Termin in der Zukunft.
  const planned = (videos) => videos.filter((x) => x.hidden && x.ageDays !== null && x.ageDays < 0).sort((a, b) => (a.publishedAt < b.publishedAt ? -1 : 1));

  function growth(days) {
    const d = days.filter((x) => x.date && num(x.views) !== null).sort((a, b) => (a.date < b.date ? -1 : 1));
    return d.slice(1).map((x, i) => {
      const gap = Math.max(1, Math.round((Date.parse(x.date) - Date.parse(d[i].date)) / 864e5));
      return { date: x.date, views: (x.views - d[i].views) / gap, subs: num(x.subs) !== null && num(d[i].subs) !== null ? (x.subs - d[i].subs) / gap : null, gap };
    });
  }
  function views90(days, total, now = Date.now()) {
    const d = days.filter((x) => num(x.views) !== null).sort((a, b) => (a.date < b.date ? -1 : 1));
    const old = d.filter((x) => now - Date.parse(x.date) >= 90 * 864e5).pop();
    return old && total !== null ? total - old.views : null;
  }

  /* ---------- Tagesanalyse ohne KI: nur, was die Zahlen hergeben ---------- */
  function autoReport({ videos = [], radar = [], gained = [] } = {}) {
    const d = diagnose(videos), done = videos.filter((x) => x.score !== null).sort((a, b) => b.score - a.score), name = (x) => `«${x.title || x.id}»`;
    const row = (x) => `- ${name(x)}: ${fmt(x.engaged)} echte Aufrufe, ${fmt(x.avp)} % angesehen, ${x.score} von 100 Punkten`;
    const best = ['theme', 'length'].flatMap((f) => groups(videos, f, 'engaged').filter((g) => g.trust.id === 'solid' || g.trust.id === 'hint').map((g) => ({ ...g, f })));
    const group = (g) => `- ${FEATURES[g.f].name} «${g.name}»: ${fmt(g.value)} echte Aufrufe im Median, sonst ${fmt(g.rest)} (${g.trust.label})`;
    const up = best.filter((g) => g.diff > 0).sort((a, b) => b.diff - a.diff)[0], down = best.filter((g) => g.diff < 0).sort((a, b) => a.diff - b.diff)[0];
    const more = [...gained].filter((g) => g.plus > 0).sort((a, b) => b.plus - a.plus), star = [...radar].filter((r) => r.times >= 3).sort((a, b) => b.times - a.times)[0];
    const acts = [...d.filter((x) => x.level === 'key'), ...d.filter((x) => x.level !== 'key')].map((x) => x.action).filter(Boolean).slice(0, 2);
    if (star) acts.push(`Die Mechanik von «${star.title}» (${star.channel}, ${fmt(star.times, star.times < 10 ? 1 : 0)}-mal Kanalschnitt) auf eine eigene Geschichte übertragen, nicht kopieren.`);
    const L = [`## Das Wichtigste\n${d[0].title}. ${d[0].fact}`];
    if (more.length) L.push(`## Seit der letzten Messung\n${fmt(sum(more.map((g) => g.plus)))} neue Aufrufe. Am meisten: ${more.slice(0, 3).map((g) => `«${g.title || g.id}» +${fmt(g.plus)}`).join(', ')}.`);
    if (done.length) L.push(`## Läuft gut\n${[...done.slice(0, 2).map(row), up ? group(up) : null].filter(Boolean).join('\n')}`, `## Läuft schlecht\n${[...done.slice(-2).reverse().map(row), down ? group(down) : null].filter(Boolean).join('\n')}`);
    if (d[0].guess) L.push(`## Vermutung\n${d[0].guess}`);
    if (acts.length) L.push(`## Als Nächstes\n${acts.slice(0, 3).map((a, i) => `${i + 1}. ${a}`).join('\n')}`);
    return L.join('\n');
  }

  /* ---------- Kurzfassung für Claude ---------- */
  function brief(s) {
    const v = s.videos || [], done = v.filter((x) => !x.young), L = [];
    const line = (x) => `${x.title || x.id} | ${x.id} | Aufrufe ${fmt(x.views)} | echt ${fmt(x.engaged)} | angesehen ${fmt(x.avp)} % | Abos ${fmt(x.subs)} | Likes ${fmt(x.likes)} | ${fmt(x.length)} s${x.hold3 !== null && x.hold3 !== undefined ? ` | nach 3 s ${x.hold3} %` : ''}${x.ageDays !== null && x.ageDays < 14 ? ` | Alter ${x.ageDays.toFixed(1)} Tage` : ''} | Thema ${x.theme || '?'} | Punkte ${x.score === null ? '–' : x.score}`;
    const m = s.meta || {};
    L.push(`KANAL: ${m.title || '?'} (${m.handle || ''}), ${fmt(num(m.subs))} Abos, ${fmt(num(m.views))} Aufrufe, ${fmt(num(m.videos))} Videos. Stand ${m.asOf || '?'}.`);
    L.push(`MEDIAN pro fertigem Video (${done.length}): Aufrufe ${fmt(median(done.map((x) => x.views)))}, echte Aufrufe ${fmt(median(done.map((x) => x.engaged)))}, angesehen ${fmt(median(done.map((x) => x.avp)))} %.`);
    L.push('BEFUNDE:\n' + diagnose(v).map((d) => `- ${d.title}. Fakt: ${d.fact}`).join('\n'));
    const by = done.filter((x) => x.score !== null).sort((a, b) => b.score - a.score);
    L.push('BESTE:\n' + by.slice(0, 8).map(line).join('\n'));
    L.push('SCHWÄCHSTE:\n' + by.slice(-6).map(line).join('\n'));
    const fresh = v.filter((x) => x.young && !x.hidden), plan = planned(v);
    if (fresh.length) L.push('NOCH NICHT AUSGEWERTET (zu jung, oder die privaten Zahlen sind überholt; Aufrufe stimmen):\n' + fresh.map(line).join('\n'));
    if (plan.length) L.push('GEPLANTE UPLOADS:\n' + plan.map((x) => `- «${x.title || x.id}» am ${x.publishedAt}`).join('\n'));
    if ((s.rules || []).length) L.push('REGELN DES KANALS:\n' + s.rules.map((r) => `- ${r.text}`).join('\n'));
    if ((s.radar || []).length) L.push('VIRAL-RADAR (andere Kanäle):\n' + s.radar.slice(0, 12).map((r) => `- «${r.title}» von ${r.channel}: ${fmt(r.views)} Aufrufe${r.times ? `, ${r.times.toFixed(1)}-mal Kanalschnitt` : ''}${r.why ? `. ${r.why}` : ''}`).join('\n'));
    if ((s.tests || []).length) L.push('TESTS:\n' + s.tests.map((t) => `- ${t.name}: ${judge(t, v).text}`).join('\n'));
    return L.join('\n\n');
  }

  return { breakouts, num, quantile, median, mean, sum, relation, compare, trust, parseAnalytics, parseLibrary, seconds, contrast, seriesOf, buildVideos, lengthBucket, FEATURES, METRICS, WEIGHTS,
    groups, diagnose, radarOf, remarkable, pickRadar, addPublic, retention, autoReport, planned, radarScore, radarLevel, normRadar, money, checkTitle, checkScript, judge, growth, views90, brief, fmt };
});
