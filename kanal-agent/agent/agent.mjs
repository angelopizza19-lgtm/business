#!/usr/bin/env node
/* Tageslauf des Kanal-Agenten: sammelt öffentliche Zahlen, rechnet mit dem gleichen Kern wie die App
   und legt fertige Dokumente für den Speicher der App bereit. Ablauf und Regeln stehen in AGENT.md.

   node agent/agent.mjs --db .work/db --out .work/heute [--abos N --aufrufe N --videos N]
        [--credits N] [--analytics datei.json] [--titel datei.json] [--viral datei.json] */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const E = createRequire(import.meta.url)('../app/engine.js');
const DAY = 864e5, MAX_RADAR = 45, KEEP_DAYS = 90;
const SLOTS = [0, 1, 2, 3, 7, 14, 30]; // Aufrufe im gleichen Alter festhalten, nur so sind junge Videos vergleichbar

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
const COLLECTIONS = ['kanal', 'verlauf', 'radar', 'quellen', 'berichte', 'todos', 'ideen', 'tests', 'regeln', 'chat', 'agent'];
function readDb(dir) {
  const db = {}, missing = [];
  for (const c of COLLECTIONS) {
    const f = ['.txt', '.jsonl', '.json'].map((x) => path.join(dir, c + x)).find((x) => fs.existsSync(x));
    if (!f) missing.push(c);
    db[c] = f ? readDump(fs.readFileSync(f, 'utf8')) : {};
  }
  return { db, missing };
}

/* ---------- YouTube, ohne Anmeldung: RSS, oEmbed und für @namen einmalig die Kanalseite ---------- */
const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
export function parseFeed(xml) {
  const pick = (s, re) => { const m = re.exec(s); return m ? decode(m[1]) : null; }, head = xml.split('<entry>')[0];
  return { name: pick(head, /<author>\s*<name>([\s\S]*?)<\/name>/) || pick(head, /<title>([\s\S]*?)<\/title>/),
    videos: xml.split('<entry>').slice(1).map((e) => ({ id: pick(e, /<yt:videoId>([\w-]{11})<\/yt:videoId>/), title: pick(e, /<title>([\s\S]*?)<\/title>/), publishedAt: pick(e, /<published>([\s\S]*?)<\/published>/),
      views: E.num(pick(e, /<media:statistics views="(\d+)"/)), likes: E.num(pick(e, /<media:starRating count="(\d+)"/)), channel: pick(e, /<author>\s*<name>([\s\S]*?)<\/name>/) })).filter((v) => v.id) };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Der RSS-Dienst antwortet manchmal grundlos mit 404 oder 500, darum drei Versuche.
export async function get(url, { tries = 3, pause = 1500, fetcher = fetch } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    if (i) await wait(pause * i);
    try {
      const r = await fetcher(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; rss-reader)', 'accept-language': 'en' } });
      if (r.ok) return await r.text();
      last = new Error(`HTTP ${r.status}`); last.status = r.status;
      if (r.status === 401 || r.status === 403) break;
    } catch (e) { last = e; if (/allowlist|403|ERR_PROXY|tunnel/i.test(String(e.cause || e))) break; }
  }
  throw last;
}
const FEED = 'https://www.youtube.com/feeds/videos.xml?';
async function shorts(channelId, opt) {
  // UUSH… ist die Shorts-Liste eines Kanals. Gibt es sie nicht, gilt der ganze Kanal.
  try { const f = parseFeed(await get(`${FEED}playlist_id=UUSH${channelId.slice(2)}`, { ...opt, tries: 2 })); if (f.videos.length) return { ...f, onlyShorts: true }; } catch (e) { if (!e.status) throw e; }
  return { ...parseFeed(await get(`${FEED}channel_id=${channelId}`, opt)), onlyShorts: false };
}
export async function resolveHandle(handle, opt) {
  const html = await get(`https://www.youtube.com/${encodeURIComponent(handle).replace('%40', '@')}`, opt);
  const m = /feeds\/videos\.xml\?channel_id=(UC[\w-]{22})/.exec(html) || /youtube\.com\/channel\/(UC[\w-]{22})/.exec(html);
  if (!m) throw new Error('Kanal nicht gefunden');
  return m[1];
}

/* ---------- Radar ---------- */
export function radarOf(feed, source, old = {}, now = Date.now()) {
  const ripe = feed.videos.filter((v) => v.views !== null && now - Date.parse(v.publishedAt) >= 2 * DAY), med = ripe.length >= 5 ? E.median(ripe.map((v) => v.views)) : null;
  const items = feed.videos.filter((v) => v.views !== null).map((v) => {
    const s = E.radarScore({ views: v.views, channelMedian: med, publishedAt: v.publishedAt }, now), was = old[v.id] && old[v.id].data;
    // Tempo seit der letzten Messung, sonst Schnitt seit Veröffentlichung.
    const gap = was && was.seenAt ? (now - Date.parse(was.seenAt)) / 36e5 : 0, vph = gap >= 6 && was.views <= v.views ? (v.views - was.views) / gap : s.vph;
    return { id: v.id, data: { title: v.title, channel: v.channel || feed.name, channelId: source, views: v.views, likes: v.likes, times: s.times === null ? null : +s.times.toFixed(2), vph: Math.round(vph), publishedAt: v.publishedAt, source: 'agent', seenAt: new Date(now).toISOString(), why: (was && was.why) || null } };
  });
  return { median: med, items };
}
// Nur Auffälliges behalten: weit über oder weit unter dem Schnitt des Kanals.
export const remarkable = (i, now = Date.now()) => i.data.times !== null && (i.data.times >= 1.5 || (i.data.times <= 0.5 && now - Date.parse(i.data.publishedAt) >= 3 * DAY));

/* ---------- Tageslauf ---------- */
export async function run({ db, args = {}, files = {}, now = Date.now(), opt = {} }) {
  const at = new Date(now).toISOString(), today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(now);
  // Radar und Messungen liegen gesammelt in kanal/radar und kanal/quellen, damit ein Lauf nur wenige Dokumente schreibt.
  const old = { ...db.radar, ...Object.fromEntries(Object.entries(((db.kanal.radar || {}).data || {}).items || {}).map(([id, data]) => [id, { data }])) };
  const docs = [], log = [], data = (c, id) => (db[c][id] ? db[c][id].data : null);
  const put = (p, d, op = 'set') => { const [c, id] = p.split('/'), v = db[c][id] && db[c][id].version; docs.push({ op: op === 'merge' && !v ? 'set' : op, path: p, data: d, ...(v ? { ifVersion: v } : {}) }); };
  const meta = { ...(data('kanal', 'meta') || {}) }, library = structuredClone((data('kanal', 'library') || {}).items || {}), pub = structuredClone((data('kanal', 'public') || {}).rows || {});
  let analytics = data('kanal', 'analytics') || {}, blocked = false, titles = 0;

  for (const [k, a] of [['subs', 'abos'], ['views', 'aufrufe'], ['videos', 'videos']]) if (E.num(args[a]) !== null) meta[k] = E.num(args[a]);
  if (E.num(args.aufrufe) !== null) { meta.asOf = at; put('kanal/meta', meta); put('verlauf/' + today, { date: today, subs: meta.subs ?? null, views: meta.views, videos: meta.videos ?? null }); log.push(`Kanalstand: ${E.fmt(meta.subs)} Abos, ${E.fmt(meta.views)} Aufrufe.`); }
  if (files.analytics) { const a = E.parseAnalytics(files.analytics), n = Object.keys(a.rows).length; if (!n) throw new Error('analytics: keine Videos'); analytics = { asOf: at, start: a.start || analytics.start || null, end: a.end || today, rows: a.rows }; put('kanal/analytics', analytics); log.push(`Private Zahlen für ${n} Videos geholt.`); }
  if (files.titel) { const { items } = E.parseLibrary(files.titel); for (const [id, i] of Object.entries(items)) library[id] = { ...(library[id] || {}), ...i }; titles += Object.keys(items).length; }

  /* eigener Kanal */
  const own = meta.channelId;
  if (own) try {
    const f = parseFeed(await get(`${FEED}channel_id=${own}`, opt));
    for (const v of f.videos) { if (v.views !== null) { const d = Math.floor((now - Date.parse(v.publishedAt)) / DAY), was = pub[v.id] || {}, n = Math.max(v.views, was.views || 0); // YouTube liefert je nach Server leicht ältere Stände
      pub[v.id] = { views: n, likes: Math.max(v.likes || 0, was.likes || 0), days: { ...(was.days || {}), ...(SLOTS.includes(d) ? { [d]: n } : {}) } }; } const o = library[v.id] || {}; library[v.id] = { ...o, title: v.title, publishedAt: v.publishedAt }; }
    log.push(`Öffentliche Zahlen für ${f.videos.length} eigene Videos gelesen.`);
    const none = Object.keys({ ...(analytics.rows || {}), ...pub }).filter((id) => !(library[id] || {}).title).slice(0, 60);
    for (const id of none) try { const j = JSON.parse(await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { ...opt, tries: 1 })); if (j.title) { library[id] = { ...(library[id] || {}), title: j.title }; titles++; } } catch { /* privat oder gelöscht */ }
  } catch (e) { blocked = !e.status; log.push(blocked ? 'YouTube ist aus dieser Umgebung nicht erreichbar.' : `Eigener Kanal: ${e.message}.`); }
  if (titles) log.push(`${titles} Titel ergänzt.`);
  if (Object.keys(library).length) put('kanal/library', { items: library });
  if (Object.keys(pub).length) put('kanal/public', { asOf: at, rows: pub });

  /* fremde Kanäle */
  const fresh = [], seen = {};
  if (!blocked) for (const [id, q] of Object.entries(db.quellen)) {
    const last = (((db.kanal.quellen || {}).data || {}).items || {})[id] || {}, s = { channelId: q.data.channelId || last.channelId || null, name: last.name || q.data.name || null, median: last.median ?? null, checkedAt: null, error: null };
    try {
      if (!s.channelId) s.channelId = await resolveHandle(q.data.handle || '@' + id, opt);
      const f = await shorts(s.channelId, opt), r = radarOf(f, s.channelId, old, now);
      Object.assign(s, { name: f.name || s.name || null, median: r.median, checkedAt: at, error: null });
      fresh.push(...r.items);
    } catch (e) { s.error = e.message === 'Kanal nicht gefunden' ? 'Kanal nicht gefunden, bitte Schreibweise prüfen' : `Nicht erreichbar (${e.message})`; s.checkedAt = at; }
    seen[id] = s;
  }
  if (files.viral) for (const x of E.normRadar(files.viral)) { const { id, ...d } = x; fresh.push({ id, data: { ...d, source: 'vidIQ', seenAt: at, why: ((old[id] || {}).data || {}).why || null } }); }
  const pick = fresh.filter((i) => i.data.source === 'vidIQ' || remarkable(i, now) || old[i.id]).sort((a, b) => (b.data.times || 0) - (a.data.times || 0));
  const chosen = pick.length > MAX_RADAR ? [...pick.slice(0, MAX_RADAR - 10), ...pick.slice(-10)] : pick;
  const age0 = (r) => now - Date.parse(r.seenAt || r.publishedAt), kept = Object.entries((((db.kanal.radar || {}).data || {}).items) || {}).filter(([, r]) => age0(r) < KEEP_DAYS * DAY);
  const items = Object.fromEntries([...chosen.map((c) => [c.id, c.data]), ...kept.filter(([id]) => !chosen.some((c) => c.id === id)).sort((a, b) => age0(a[1]) - age0(b[1])).slice(0, 150 - chosen.length)]);
  if (Object.keys(seen).length) put('kanal/quellen', { asOf: at, items: seen });
  if (chosen.length) put('kanal/radar', { asOf: at, items });
  const remove = Object.entries(db.radar).filter(([, r]) => age0(r.data) > KEEP_DAYS * DAY).map(([id, r]) => ({ op: 'delete', path: 'radar/' + id, ifVersion: r.version }));
  if (chosen.length) log.push(`Radar: ${chosen.length} auffällige Videos aus ${Object.keys(db.quellen).length} Kanälen.`);

  const st = data('agent', 'status') || {};
  put('agent/status', { ...st, lastRun: at, ...(E.num(args.credits) !== null ? { credits: E.num(args.credits), creditsAt: at } : {}), youtube: blocked ? 'gesperrt' : 'ok', log: [...(st.log || []), ...log.map((text) => ({ at, text }))].slice(-40) });

  /* Lagebild für die Analyse */
  const videos = E.buildVideos({ library, analytics: analytics.rows, pub }, now), radar = Object.values({ ...Object.fromEntries(Object.entries(old).map(([id, r]) => [id, { ...r.data, id }])), ...Object.fromEntries(chosen.map((c) => [c.id, { ...c.data, id: c.id }])) }).sort((a, b) => (b.times || 0) - (a.times || 0));
  const list = (c) => Object.entries(db[c]).map(([id, x]) => ({ id, ...x.data })), days = [...list('verlauf').filter((d) => d.date !== today), ...(E.num(args.aufrufe) !== null ? [{ date: today, subs: meta.subs, views: meta.views }] : [])], g = E.growth(days).slice(-7);
  const age = analytics.asOf ? Math.floor((now - Date.parse(analytics.asOf)) / DAY) : null, noDate = videos.filter((v) => !v.publishedAt).length;
  const brief = [`# Lage am ${today}`, E.brief({ meta, videos, rules: list('regeln'), radar, tests: list('tests') }),
    `WACHSTUM (letzte Messungen):\n${g.map((x) => `- ${x.date}: ${E.fmt(x.views)} Aufrufe, ${E.fmt(x.subs, 1)} Abos pro Tag`).join('\n') || '- erst eine Messung'}`,
    `GLEICHES ALTER (Aufrufe, volle Tage seit Veröffentlichung):\n${Object.entries(pub).filter(([, p]) => p.days && Object.keys(p.days).length).sort((x, y) => ((library[x[0]] || {}).publishedAt < (library[y[0]] || {}).publishedAt ? 1 : -1)).slice(0, 14).map(([i, p]) => `- ${(library[i] || {}).title || i}: ${Object.entries(p.days).map(([d, n]) => `Tag ${d}: ${E.fmt(n)}`).join(', ')}`).join('\n') || '- noch keine Messung'}`,
    `RADAR OHNE «WARUM» (bitte ergänzen, höchstens 8):\n${radar.filter((r) => !r.why && r.times >= 3).slice(0, 8).map((r) => `- ${r.id}: «${r.title}» von ${r.channel}, ${r.times}-mal Kanalschnitt`).join('\n') || '- nichts'}`,
    `AUFGABEN:\n${list('todos').map((t) => `- [${t.done ? 'x' : ' '}] ${t.text}`).join('\n') || '- keine'}`,
    `LETZTE ANALYSE:\n${(list('berichte').sort((a, b) => (a.at < b.at ? 1 : -1))[0] || {}).text || 'keine'}`,
    `LETZTE NACHRICHTEN DES NUTZERS IM CHAT:\n${((data('chat', 'haupt') || {}).msgs || []).filter((m) => m.r === 'u').slice(-5).map((m) => `- ${m.t}`).join('\n') || '- keine'}`,
    `STAND: private Zahlen ${age === null ? 'fehlen' : `sind ${age} Tage alt`}, ${noDate} von ${videos.length} Videos ohne Datum, YouTube ${blocked ? 'gesperrt' : 'erreichbar'}.`].join('\n\n');
  return { docs, remove, brief, log, blocked };
}

/* ---------- Aufruf ---------- */
function main() {
  const a = {}; process.argv.slice(2).forEach((x, i, all) => { if (x.startsWith('--')) a[x.slice(2)] = all[i + 1]; });
  if (!a.db || !a.out) { console.error('Aufruf: node agent/agent.mjs --db ORDNER --out ORDNER'); process.exit(2); }
  const { db, missing } = readDb(a.db);
  if (!db.kanal.meta) { console.error('kanal/meta fehlt im Ordner ' + a.db + '. Zuerst die Sammlungen mit db_list (as_file) holen.'); process.exit(2); }
  if (missing.length) console.log('Hinweis, nicht geladen: ' + missing.join(', '));
  const load = (f) => (f ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
  return run({ db, args: a, files: { analytics: load(a.analytics), titel: load(a.titel), viral: load(a.viral) } }).then((r) => {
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
