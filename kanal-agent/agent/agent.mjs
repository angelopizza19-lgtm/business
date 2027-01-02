#!/usr/bin/env node
/* Tageslauf des Kanal-Agenten: sammelt öffentliche Zahlen, lernt daraus, rechnet mit dem gleichen Kern wie die App
   und legt fertige Dokumente für den Speicher der App bereit. Ablauf und Regeln stehen in AGENT.md.
   Antwortet YouTube nicht, dauert der Lauf bis zu 7 Minuten, weil er später noch einmal fragt.

   node agent/agent.mjs --db .work/db --out .work/heute [--abos N --aufrufe N --videos N]
        [--credits N] [--analytics datei.json] [--titel datei.json] [--viral datei.json] [--minuten 7] */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { get, parseFeed, resolveHandle, shorts, kanalstand, eigeneRss, eigeneSeite, wait } from './youtube.mjs';

export { get, parseFeed, resolveHandle };
const E = createRequire(import.meta.url)('../app/engine.js'), Ln = createRequire(import.meta.url)('../app/lernen.js');
const DAY = 864e5, KEEP_DAYS = 90;

/* ---------- Lesen ---------- */
// Dateien aus db_list (as_file): eine Zeile pro Dokument.
export function readDump(text) {
  const out = {};
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.id && o.data) out[o.id] = { data: o.data, version: o.version };
  }
  return out;
}
const COLLECTIONS = ['kanal', 'verlauf', 'radar', 'quellen', 'berichte', 'todos', 'ideen', 'tests', 'regeln', 'chat', 'agent', 'rezepte', 'lernen'];
export function readDb(dir) {
  const db = {}, missing = [];
  for (const c of COLLECTIONS) {
    const f = ['.txt', '.jsonl', '.json'].map((x) => path.join(dir, c + x)).find((x) => fs.existsSync(x));
    if (!f) missing.push(c);
    db[c] = f ? readDump(fs.readFileSync(f, 'utf8')) : {};
  }
  return { db, missing };
}

export const { radarOf, remarkable } = E;

/* ---------- Tageslauf ---------- */
// Fällt YouTube aus, fragt der Lauf nach 30, 90 und 180 Sekunden noch einmal (Vielfache von «pause»).
const SPAET = [20, 60, 120], voll = (e) => !e.status || e.status === 429 || e.status >= 500;
const warum = (l) => { const n = {}; for (const f of l) n[f.text] = [...new Set([...(n[f.text] || []), f.name])]; return Object.entries(n).map(([t, q]) => `${t} (${q.join(', ')})`).join(', '); };
export async function run({ db, args = {}, files = {}, now = Date.now(), opt = {} }) {
  for (const c of COLLECTIONS) db[c] = db[c] || {};
  const at = new Date(now).toISOString(), today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(now), pause = opt.pause ?? 1500, bis = Date.now() + (opt.minuten || 7) * 6e4;
  opt = { ...opt, pause, bis };
  // Radar und Messungen liegen gesammelt in kanal/radar und kanal/quellen, damit ein Lauf nur wenige Dokumente schreibt.
  const old = { ...db.radar, ...Object.fromEntries(Object.entries(((db.kanal.radar || {}).data || {}).items || {}).map(([id, data]) => [id, { data }])) };
  const docs = [], log = [], data = (c, id) => (db[c][id] ? db[c][id].data : null);
  const put = (p, d, op = 'set') => { const [c, id] = p.split('/'), v = db[c][id] && db[c][id].version; docs.push({ op: op === 'merge' && !v ? 'set' : op, path: p, data: d, ...(v ? { ifVersion: v } : {}) }); };
  const alt = data('kanal', 'public') || {}, meta = { ...(data('kanal', 'meta') || {}) }, library = structuredClone((data('kanal', 'library') || {}).items || {}), pub = structuredClone(alt.rows || {}), reihe = structuredClone(alt.reihe || {});
  let analytics = data('kanal', 'analytics') || {}, blocked = false, titles = 0;

  /* Kanalstand: aus vidIQ übergeben, sonst von der öffentlichen Info-Seite. Kostet nichts. */
  const stand = { subs: E.num(args.abos), views: E.num(args.aufrufe), videos: E.num(args.videos) }; let quelle = 'vidIQ';
  if (stand.views === null && meta.channelId) try {
    const s = await kanalstand(meta.channelId, opt); quelle = 'Kanalseite';
    if (s.views && !s.views.gerundet) { stand.views = s.views.n; if (s.subs) { stand.subs = s.subs.n; meta.subsGerundet = s.subs.gerundet; } if (s.anzahl && !s.anzahl.gerundet) stand.videos = s.anzahl.n; }
  } catch { /* der eigentliche Abruf unten meldet, was nicht geht */ } else delete meta.subsGerundet;
  for (const k of Object.keys(stand)) if (stand[k] !== null) meta[k] = stand[k];
  if (stand.views !== null) { meta.asOf = at; put('kanal/meta', meta); put('verlauf/' + today, { date: today, subs: meta.subs ?? null, views: meta.views, videos: meta.videos ?? null }); log.push(`Kanalstand (${quelle}): ${E.fmt(meta.subs)} Abos, ${E.fmt(meta.views)} Aufrufe.`); }
  if (files.analytics) { const a = E.parseAnalytics(files.analytics), n = Object.keys(a.rows).length; if (!n) throw new Error('analytics: keine Videos'); analytics = { asOf: at, start: a.start || analytics.start || null, end: a.end || today, rows: a.rows }; put('kanal/analytics', analytics); log.push(`Private Zahlen für ${n} Videos geholt.`); }
  if (files.titel) { const { items } = E.parseLibrary(files.titel); for (const [id, i] of Object.entries(items)) library[id] = { ...(library[id] || {}), ...i }; titles += Object.keys(items).length; }

  /* eigener Kanal */
  const own = meta.channelId, fehler = []; let zustand = own ? 'fehlt' : 'ok', gelesen = 0, anlauf = 0;
  // Frühere Tageswerte einmalig in Messreihen übersetzen, damit das Lernen nicht bei null beginnt.
  const laeufe = [...new Set(((data('agent', 'status') || {}).log || []).filter((l) => /eigene Videos/.test(l.text)).map((l) => Date.parse(l.at)))];
  for (const [id, p] of Object.entries(pub)) if (!reihe[id] && p.days && (library[id] || {}).publishedAt) { const r = Ln.ausTagen(p.days, library[id].publishedAt, laeufe); if (r.length) reihe[id] = r; }
  const uebernehmen = (f) => {
    for (const v of f.videos) {
      const o = library[v.id] || {}, w = { ...v, publishedAt: v.publishedAt || o.publishedAt || null };
      E.addPublic(pub, w, now); if (w.publishedAt) Ln.addSeries(reihe, w, now);
      library[v.id] = { ...o, title: v.title, ...(w.publishedAt ? { publishedAt: w.publishedAt } : {}), ...(v.desc && !o.hook ? { desc: v.desc } : {}), ...(v.length ? { durationS: v.length } : {}), ...(v.lang ? { format: 'lang' } : {}) };
    }
    gelesen = Math.max(gelesen, f.videos.length);
  };
  const rss = async () => { anlauf++; const f = await eigeneRss(own, opt); fehler.push(...f.fehler); if (!f.quelle) return false; uebernehmen(f); zustand = 'ok'; return true; };
  if (own && !(await rss())) {
    blocked = fehler.every((f) => !f.status);
    // Ersatz: die Kanalseite. Sie zeigt ab 1000 Aufrufen nur abgerundete Zahlen, die werden als gerundet markiert.
    if (!blocked) { const f = await eigeneSeite(own, opt); fehler.push(...f.fehler); if (f.quelle) { uebernehmen(f); zustand = 'gerundet'; } }
  }

  /* fremde Kanäle: was gerade ausfällt, kommt später noch einmal dran */
  const fresh = [], seen = {}, frage = async (id) => {
    const q = db.quellen[id], last = (((db.kanal.quellen || {}).data || {}).items || {})[id] || {}, s = { channelId: (seen[id] || {}).channelId || q.data.channelId || last.channelId || null, name: last.name || q.data.name || null, median: last.median ?? null, checkedAt: at, error: null };
    seen[id] = s;
    try {
      if (!s.channelId) s.channelId = await resolveHandle(q.data.handle || '@' + id, opt);
      const f = await shorts(s.channelId, opt), r = radarOf(f, s.channelId, old, now);
      Object.assign(s, { name: f.name || s.name || null, median: r.median }); fresh.push(...r.items); return null;
    } catch (e) { s.error = e.message === 'Kanal nicht gefunden' ? 'Kanal nicht gefunden, bitte Schreibweise prüfen' : `Nicht erreichbar (${e.message})`; return e; }
  };
  const runde = async (ids) => {
    const offen = []; let serie = 0;
    for (const [i, id] of ids.entries()) {
      // Drei Ausfälle hintereinander heissen: YouTube bremst gerade. Dann nicht weiter drängeln.
      if (serie >= 3) { seen[id] = seen[id] || { ...((((db.kanal.quellen || {}).data || {}).items || {})[id] || {}), checkedAt: at, error: 'Nicht erreichbar (YouTube bremst)' }; offen.push(id); continue; }
      if (i) await wait(pause / 4);
      const e = await frage(id); if (e && (voll(e) || e.status === 404) && !e.pruefung) { offen.push(id); if (voll(e)) serie++; } else serie = 0;
    }
    return offen;
  };
  let offen = blocked ? [] : await runde(Object.keys(db.quellen));
  if (!blocked) for (const [i, f] of SPAET.entries()) {
    const eigen = own && zustand !== 'ok' && !fehler.some((x) => x.pruefung); if (i) offen = offen.filter((id) => !/HTTP 404/.test(seen[id].error));
    if (!(eigen || offen.length > (i ? Object.keys(db.quellen).length / 3 : 0)) || Date.now() + f * pause > bis) break;
    await wait(f * pause); if (eigen) await rss(); offen = await runde(offen);
  }
  const jetzt = zustand !== 'fehlt', zahlenVom = jetzt ? at : alt.asOf || null, tagText = (d) => new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
  if (own) {
    if (zustand === 'ok') log.push(`Öffentliche Zahlen für ${gelesen} eigene Videos gelesen${anlauf > 1 ? `, erst im ${anlauf}. Anlauf` : ''}.`);
    else if (zustand === 'gerundet') log.push(`YouTube liefert keine genauen Zahlen: ${warum(fehler)}. Ersatz: gerundete Zahlen für ${gelesen} eigene Videos von der Kanalseite.`);
    else log.push(blocked ? 'YouTube ist aus dieser Umgebung nicht erreichbar.' : `Keine neuen Aufrufzahlen: ${warum(fehler)}. ${zahlenVom ? `Es gelten weiter die Zahlen vom ${tagText(zahlenVom)}.` : ''}`.trim());
  }
  if (own && !blocked && jetzt) {
    const none = Object.keys({ ...(analytics.rows || {}), ...pub }).filter((id) => !(library[id] || {}).title).slice(0, 60);
    for (const id of none) try { const j = JSON.parse(await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { ...opt, tries: 1 })); if (j.title) { library[id] = { ...(library[id] || {}), title: j.title }; titles++; } } catch { /* privat oder gelöscht */ }
  }
  if (titles) log.push(`${titles} Titel ergänzt.`);

  /* Rezepte und Ideen mit den veröffentlichten Videos verbinden */
  const rezepte = Object.entries(db.rezepte).filter(([id]) => id !== 'abgeleitet').map(([id, x]) => ({ id, ...x.data })), ideen = Object.entries(db.ideen).map(([id, x]) => ({ id, ...x.data })), lernAlt = data('lernen', 'stand') || {};
  if (jetzt) for (const [vid, l] of Object.entries(library)) {
    if (!l.title || rezepte.some((r) => r.videoId === vid)) continue;
    const v = { id: vid, title: l.title, publishedAt: l.publishedAt }, r = rezepte.find((x) => !x.videoId && Ln.passt(x, v)), i = ideen.find((x) => ['neu', 'in Arbeit'].includes(x.status) && !(Date.parse(l.publishedAt) < Date.parse(x.at) - DAY) && ((r && r.ideeId === x.id) || Ln.plain(x.title) === Ln.plain(l.title)));
    if (r) { r.videoId = vid; r.publishedAt = l.publishedAt || null; put('rezepte/' + r.id, { videoId: vid, publishedAt: r.publishedAt }, 'merge'); }
    if (i) {
      i.status = 'veröffentlicht'; put('ideen/' + i.id, { status: 'veröffentlicht', videoId: vid }, 'merge'); log.push(`Idee «${i.title}» ist veröffentlicht.`);
      // Ohne Rezept aus der Produktion bleibt wenigstens die Vorhersage erhalten, die vor dem Upload gespeichert war.
      const p = (lernAlt.ideen || {})[i.id]; if (!r && p && p.mitte && Date.parse(lernAlt.at) < Date.parse(l.publishedAt || 0)) { const x = { quelle: 'idee', at: lernAlt.at, title: l.title, videoId: vid, publishedAt: l.publishedAt || null, ideeId: i.id, mechanik: p.mechanik, prognose: { mitte: p.mitte, von: p.von, bis: p.bis, chance: p.chance, at: lernAlt.at } }; rezepte.push({ id: 'idee-' + vid, ...x }); put('rezepte/idee-' + vid, x); }
    }
  }
  if (Object.keys(library).length && (jetzt || titles || files.titel)) put('kanal/library', { items: library });
  // Der Zeitstempel sagt, wann die Zahlen wirklich gelesen wurden, nicht wann der Lauf stattfand.
  if (jetzt && Object.keys(pub).length) put('kanal/public', { asOf: at, genau: zustand === 'ok', rows: pub, reihe });

  if (files.viral) for (const x of E.normRadar(files.viral)) { const { id, ...d } = x; fresh.push({ id, data: { ...d, source: 'vidIQ', seenAt: at, why: ((old[id] || {}).data || {}).why || null } }); }
  const age0 = (r) => now - Date.parse(r.seenAt || r.publishedAt);
  const { chosen, items } = E.pickRadar(fresh, ((db.kanal.radar || {}).data || {}).items || {}, { old, now, days: KEEP_DAYS });
  if (Object.keys(seen).length) put('kanal/quellen', { asOf: at, items: seen });
  if (chosen.length) put('kanal/radar', { asOf: at, items });
  const remove = Object.entries(db.radar).filter(([, r]) => age0(r.data) > KEEP_DAYS * DAY).map(([id, r]) => ({ op: 'delete', path: 'radar/' + id, ifVersion: r.version }));
  if (chosen.length) log.push(`Radar: ${chosen.length} auffällige Videos aus ${Object.keys(db.quellen).length} Kanälen.`);

  /* Lernen: gleiches Alter, vorsichtige Schätzung, Bewertung der offenen Ideen */
  const liste = (c) => Object.entries(db[c]).map(([id, x]) => ({ id, ...x.data }));
  const lern = Ln.lernen({ library, analytics, pub: { asOf: zahlenVom || at, rows: pub, reihe }, rezepte, ideen, tests: liste('tests'), now: Date.parse(zahlenVom || at) });
  if (lern.genug) {
    const p = lern.pruefung, verlauf = [...(lernAlt.verlauf || []).filter((x) => x.date !== today), { date: today, n: lern.n, rang: p.neu.rho, fehler: p.vorwaerts.fehler, median: p.vorwaerts.fehlerMedian }].slice(-60);
    const items = Object.fromEntries(Object.entries(library).filter(([, l]) => l.title).map(([id, l]) => { const { quelle: q, videoId, title, ...x } = Ln.rezeptAus({ id, ...l, length: l.durationS }); return [id, x]; }));
    put('lernen/stand', { ...lern, at, verlauf });
    if (JSON.stringify(items) !== JSON.stringify((data('rezepte', 'abgeleitet') || {}).items)) put('rezepte/abgeleitet', { at, quelle: 'abgeleitet', items });
    log.push(`Gelernt aus ${lern.n} Videos: ${lern.signale.filter((x) => x.typ !== 'info').length} Signale, ${lern.empfehlungen.length} Vorschläge.`);
  }

  const st = data('agent', 'status') || {};
  put('agent/status', { ...st, lastRun: at, ...(E.num(args.credits) !== null ? { credits: E.num(args.credits), creditsAt: at } : {}), youtube: blocked ? 'gesperrt' : zustand === 'ok' ? 'ok' : zustand === 'gerundet' ? 'gerundet' : 'gestört', zahlenVom, log: [...(st.log || []), ...log.map((text) => ({ at, text }))].slice(-60) });

  /* Lagebild für die Analyse */
  const videos = E.buildVideos({ library, analytics: analytics.rows, pub }, now), radar = Object.values({ ...Object.fromEntries(Object.entries(old).map(([id, r]) => [id, { ...r.data, id }])), ...Object.fromEntries(chosen.map((c) => [c.id, { ...c.data, id: c.id }])) }).sort((a, b) => (b.times || 0) - (a.times || 0));
  const list = (c) => Object.entries(db[c]).map(([id, x]) => ({ id, ...x.data })), days = [...list('verlauf').filter((d) => stand.views === null || d.date !== today), ...(stand.views !== null ? [{ date: today, subs: meta.subs, views: meta.views }] : [])], g = E.growth(days).slice(-7);
  const age = analytics.asOf ? Math.floor((now - Date.parse(analytics.asOf)) / DAY) : null, noDate = videos.filter((v) => !v.publishedAt).length;
  const brief = [`# Lage am ${today}`, ...(zustand === 'ok' ? [] : [`ACHTUNG: ${blocked ? 'YouTube ist aus dieser Umgebung nicht erreichbar.' : zustand === 'gerundet' ? 'Heute gibt es nur gerundete Aufrufzahlen.' : 'Heute gibt es keine neuen Aufrufzahlen.'} ${warum(fehler)}. Sag das im Bericht im ersten Satz.`]), Ln.text(lern), E.brief({ meta, videos, rules: list('regeln'), radar, tests: list('tests') }),
    `WACHSTUM (letzte Messungen):\n${g.map((x) => `- ${x.date}: ${E.fmt(x.views)} Aufrufe, ${E.fmt(x.subs, 1)} Abos pro Tag`).join('\n') || '- erst eine Messung'}`,
    `GLEICHES ALTER (Aufrufe, volle Tage seit Veröffentlichung):\n${Object.entries(pub).filter(([, p]) => p.days && Object.keys(p.days).length).sort((x, y) => ((library[x[0]] || {}).publishedAt < (library[y[0]] || {}).publishedAt ? 1 : -1)).slice(0, 14).map(([i, p]) => `- ${(library[i] || {}).title || i}: ${Object.entries(p.days).map(([d, n]) => `Tag ${d}: ${E.fmt(n)}`).join(', ')}`).join('\n') || '- noch keine Messung'}`,
    `RADAR OHNE «WARUM» (bitte ergänzen, höchstens 8):\n${radar.filter((r) => !r.why && r.times >= 3).slice(0, 8).map((r) => `- ${r.id}: «${r.title}» von ${r.channel}, ${r.times}-mal Kanalschnitt`).join('\n') || '- nichts'}`,
    `AUFGABEN:\n${list('todos').map((t) => `- [${t.done ? 'x' : ' '}] ${t.text}`).join('\n') || '- keine'}`,
    `LETZTE ANALYSE:\n${(list('berichte').sort((a, b) => (a.at < b.at ? 1 : -1))[0] || {}).text || 'keine'}`,
    `LETZTE NACHRICHTEN DES NUTZERS IM CHAT:\n${((data('chat', 'haupt') || {}).msgs || []).filter((m) => m.r === 'u').slice(-5).map((m) => `- ${m.t}`).join('\n') || '- keine'}`,
    `STAND: private Zahlen ${age === null ? 'fehlen' : `sind ${age} Tage alt`}, ${noDate} von ${videos.length} Videos ohne Datum, YouTube ${blocked ? 'gesperrt' : zustand === 'ok' ? 'erreichbar' : zustand === 'gerundet' ? 'nur mit gerundeten Zahlen erreichbar' : 'antwortet nicht'}, Aufrufe vom ${zahlenVom ? tagText(zahlenVom) : 'unbekannt'}.`].join('\n\n');
  return { docs, remove, brief, log, blocked, zustand, lernen: lern };
}

/* ---------- Aufruf ---------- */
function main() {
  const a = {}; process.argv.slice(2).forEach((x, i, all) => { if (x.startsWith('--')) a[x.slice(2)] = all[i + 1]; });
  if (!a.db || !a.out) { console.error('Aufruf: node agent/agent.mjs --db ORDNER --out ORDNER'); process.exit(2); }
  const { db, missing } = readDb(a.db);
  if (!db.kanal.meta) { console.error('kanal/meta fehlt im Ordner ' + a.db + '. Zuerst die Sammlungen mit db_list (as_file) holen.'); process.exit(2); }
  if (missing.length) console.log('Hinweis, nicht geladen: ' + missing.join(', '));
  const load = (f) => (f ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
  return run({ db, args: a, files: { analytics: load(a.analytics), titel: load(a.titel), viral: load(a.viral) }, opt: { minuten: E.num(a.minuten) || 7 } }).then((r) => {
    fs.rmSync(path.join(a.out, 'docs'), { recursive: true, force: true }); fs.mkdirSync(path.join(a.out, 'docs'), { recursive: true });
    const writes = r.docs.map((d, i) => { const f = path.resolve(a.out, 'docs', String(i).padStart(3, '0') + '.json'); fs.writeFileSync(f, JSON.stringify(d.data)); const { data, ...rest } = d; return { ...rest, file_path: f }; });
    const packs = []; for (let i = 0; i < writes.length; i += 50) packs.push(writes.slice(i, i + 50));
    fs.writeFileSync(path.join(a.out, 'schreiben.json'), packs.map((p) => JSON.stringify(p)).join('\n') + '\n');
    fs.writeFileSync(path.join(a.out, 'loeschen.json'), JSON.stringify(r.remove));
    fs.writeFileSync(path.join(a.out, 'lage.md'), r.brief + '\n');
    console.log(r.log.join('\n')); console.log(`Bereit: ${writes.length} Dokumente in ${packs.length} Paket(en), ${r.remove.length} zum Löschen. Lies ${path.join(a.out, 'lage.md')}.`);
  });
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Node nutzt den Proxy der Cloud-Umgebung nur mit dieser Einstellung.
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } }).status ?? 1);
  main().catch((e) => { console.error('Abbruch: ' + (e.message || e)); process.exit(1); });
}
