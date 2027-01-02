// Alle Zahlen, Titel und Kanäle hier sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { get, run } from '../agent/agent.mjs';
import { parseFeed, parseSeite, zahlAus } from '../agent/youtube.mjs';

const NOW = Date.parse('2026-06-15T05:00:00Z'), day = (n) => new Date(NOW - n * 864e5).toISOString();
const OWN = 'UC' + 'a'.repeat(22), REST = 'a'.repeat(22), OTHER = 'UC' + 'b'.repeat(22), id = (i) => 'o' + String(i).padStart(10, '0');
const feed = (list) => `<feed><title>T</title><author><name>T</name></author>${list.map((v) => `<entry><yt:videoId>${v.id}</yt:videoId><title>${v.title}</title><link rel="alternate" href="https://www.youtube.com/${v.lang ? 'watch?v=' : 'shorts/'}${v.id}"/><published>${v.at}</published><media:description>${v.desc || ''}</media:description><media:statistics views="${v.views}"/></entry>`).join('')}</feed>`;
const seite = (list, about = {}) => `<script>var ytInitialData = ${JSON.stringify({ a: { header: { pageHeaderViewModel: { metadata: { x: { accessibilityLabel: '1.2K subscribers, 9 videos' } } } }, b: list.map((v) => (v.lang ? { lockupViewModel: { contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentId: v.id, contentImage: { thumbnailBadgeViewModel: { text: '6:12' } }, metadata: { lockupMetadataViewModel: { title: { content: v.title }, metadata: { parts: [{ accessibilityLabel: v.text + ' views' }, { accessibilityLabel: '2 days ago' }] } } } } } : { shortsLockupViewModel: { entityId: 'shorts-shelf-item-' + v.id, accessibilityText: `${v.title}, ${v.text} views - play Short` } })), ...about } })};</script>`;
const doc = (data, version = 1) => ({ data, version });
const base = (mehr = {}) => ({ kanal: { meta: doc({ channelId: OWN, title: 'T', subs: 10, views: 900 }, 3), library: doc({ items: { [id(1)]: { title: 'Eins', publishedAt: day(4) }, [id(2)]: { title: 'Zwei', publishedAt: day(3) } } }, 5), public: doc({ asOf: day(2), rows: { [id(1)]: { views: 1777, likes: 3, days: { 2: 1777 } }, [id(2)]: { views: 40, likes: 0, days: { 1: 40 } } } }, 6) }, quellen: {}, agent: { status: doc({ log: [] }, 4) }, ...mehr });
// Antworten nach Adresse. Eine Liste wird der Reihe nach verbraucht, der letzte Eintrag bleibt.
const netz = (map) => { const calls = []; const f = async (url) => { calls.push(url); const k = Object.keys(map).find((x) => url.includes(x)); let v = k ? map[k] : 404; if (Array.isArray(v)) v = v.length > 1 ? v.shift() : v[0]; return typeof v === 'number' ? { ok: false, status: v, headers: new Headers() } : v && v.status ? { ok: false, headers: new Headers(v.headers), status: v.status } : { ok: true, status: 200, text: async () => v }; }; f.calls = calls; return f; };
const docs = (r) => Object.fromEntries(r.docs.map((d) => [d.path, d])), zahl = (f, x) => f.calls.filter((u) => u.includes(x)).length;

test('503 überall: alte Zahlen bleiben alt, nichts wird überschrieben, klare Meldung', async () => {
  const f = netz({ 'feeds/videos.xml': 503, '/channel/': 503 }), r = await run({ db: base(), now: NOW, opt: { fetcher: f, pause: 0 } }), d = docs(r);
  assert.equal(r.zustand, 'fehlt'); assert.equal(r.blocked, false); assert.ok(!d['kanal/public'], 'kein neuer Zeitstempel auf alten Zahlen'); assert.ok(!d['kanal/library']);
  assert.deepEqual([d['agent/status'].data.youtube, d['agent/status'].data.zahlenVom], ['gestört', day(2)]); assert.match(r.log.join(' '), /Keine neuen Aufrufzahlen: HTTP 503 \(.*Kanalliste.*Uploads.*Shorts-Liste.*Es gelten weiter die Zahlen vom 13\. Juni/); assert.match(r.brief, /ACHTUNG: Heute gibt es keine neuen Aufrufzahlen/);
  assert.ok(zahl(f, 'feeds/videos.xml') >= 30, 'mehrere Quellen, mehrere Anläufe');
});
test('Ausfall nur am Anfang: der gleiche Lauf holt die genauen Zahlen später', async () => {
  const gut = feed([{ id: id(1), title: 'Eins', views: 2100, at: day(4), desc: 'FICTION. In this town, all is well.' }]), f = netz({ ['channel_id=' + OWN]: [503, 503, 503, 503, gut], ['UU' + REST]: 503, ['UUSH' + REST]: 503, '/shorts': seite([{ id: id(1), title: 'Eins', text: '2 thousand' }]) });
  const r = await run({ db: base(), now: NOW, opt: { fetcher: f, pause: 0 } }), p = docs(r)['kanal/public'].data; assert.equal(r.zustand, 'ok'); assert.equal(p.asOf, new Date(NOW).toISOString()); assert.equal(p.genau, true);
  assert.deepEqual([p.rows[id(1)].views, p.rows[id(1)].gerundet], [2100, undefined]); assert.deepEqual(p.reihe[id(1)].at(-1), [96, 2100], 'die gerundete Zahl vom ersten Anlauf ist ersetzt'); assert.match(r.log.join(' '), /erst im 2\. Anlauf/);
});
test('eine andere Liste springt ein, wenn die Kanalliste ausfällt', async () => {
  const f = netz({ ['channel_id=' + OWN]: 503, ['playlist_id=UU' + REST]: feed([{ id: id(2), title: 'Zwei', views: 60, at: day(3) }]) }), r = await run({ db: base(), now: NOW, opt: { fetcher: f, pause: 0 } }); assert.equal(r.zustand, 'ok'); assert.equal(docs(r)['kanal/public'].data.rows[id(2)].views, 60);
});
test('nur die Kanalseite antwortet: gerundete Zahlen sind markiert und verdrängen keine genauen', async () => {
  const f = netz({ 'feeds/videos.xml': 503, '/shorts': seite([{ id: id(1), title: 'Eins', text: '1.7 thousand' }, { id: id(2), title: 'Zwei, drei', text: '4.2 thousand' }, { id: id(3), title: 'Neu', text: '812' }]), '/videos': seite([{ id: id(4), title: 'Lang', text: '31 thousand', lang: true }]) });
  const r = await run({ db: base(), now: NOW, opt: { fetcher: f, pause: 0 } }), d = docs(r), p = d['kanal/public'].data, lib = d['kanal/library'].data.items; assert.equal(r.zustand, 'gerundet'); assert.equal(p.genau, false); assert.equal(d['agent/status'].data.youtube, 'gerundet');
  assert.deepEqual([p.rows[id(1)].views, p.rows[id(1)].gerundet], [1777, undefined]); assert.deepEqual([p.rows[id(2)].views, p.rows[id(2)].gerundet, p.rows[id(3)].views, p.rows[id(3)].gerundet], [4200, 1, 812, undefined]);
  assert.deepEqual([lib[id(2)].title, lib[id(2)].publishedAt, lib[id(4)].format, lib[id(4)].durationS], ['Zwei, drei', day(3), 'lang', 372]); assert.deepEqual(p.reihe[id(2)].at(-1), [72, 4200, 1]); assert.match(r.brief, /nur gerundete Aufrufzahlen/); assert.match(r.log.join(' '), /Ersatz: gerundete Zahlen/);
});
test('Kanalstand kommt ohne vidIQ von der Info-Seite', async () => {
  const f = netz({ '/about': seite([], { aboutChannelViewModel: { subscriberCountText: '98 subscribers', viewCountText: '12,345 views', videoCountText: '9 videos' } }), ['channel_id=' + OWN]: feed([]) }), d = docs(await run({ db: base(), now: NOW, opt: { fetcher: f, pause: 0 } }));
  assert.deepEqual([d['kanal/meta'].data.subs, d['kanal/meta'].data.views, d['kanal/meta'].data.videos], [98, 12345, 9]); assert.equal(d['verlauf/2026-06-15'].data.views, 12345);
  const g = netz({ ['channel_id=' + OWN]: feed([]) }); await run({ db: base(), args: { aufrufe: '5' }, now: NOW, opt: { fetcher: g, pause: 0 } }); assert.equal(zahl(g, '/about'), 0, 'mit übergebenen Zahlen wird die Seite nicht gebraucht');
});
test('Radar: Ausfälle kommen später noch einmal dran, nach drei Ausfällen wird nicht gedrängelt', async () => {
  const quellen = Object.fromEntries(['c', 'd', 'e', 'f', 'g', 'h'].map((x) => [x, doc({ channelId: 'UC' + x.repeat(22) })])), antwort = feed(Array.from({ length: 6 }, (_, i) => ({ id: 'r' + String(i).padStart(10, '0'), title: 'R' + i, views: 100, at: day(9 + i) })));
  const f = netz({ ['channel_id=' + OWN]: feed([]), ['UUSH' + 'c'.repeat(22)]: [503, 503, 503, 503, antwort], UUSH: [...Array(9).fill(503), antwort], channel_id: [...Array(9).fill(503), antwort] }), r = await run({ db: base({ quellen }), now: NOW, opt: { fetcher: f, pause: 0 } }), q = docs(r)['kanal/quellen'].data.items;
  assert.deepEqual(Object.values(q).map((x) => x.error), Array(6).fill(null)); assert.equal(q.h.median, 100); assert.match(r.log.join(' '), /Öffentliche Zahlen für 0 eigene/);
});
test('Bot-Prüfung wird erkannt, nicht umgangen und nicht wiederholt', async () => {
  let n = 0; const f = async () => { n++; return { ok: false, status: 302, headers: new Headers({ location: 'https://www.google.com/sorry/index' }) }; };
  await assert.rejects(get('https://www.youtube.com/x', { pause: 0, fetcher: f }), (e) => e.pruefung && /Prüfung im Browser/.test(e.message)); assert.equal(n, 1);
  const g = netz({ 'feeds/videos.xml': { status: 302, headers: { location: 'https://www.google.com/sorry/' } }, '/channel/': { status: 302, headers: { location: 'https://www.google.com/sorry/' } } }), r = await run({ db: base(), now: NOW, opt: { fetcher: g, pause: 0 } }); assert.equal(r.zustand, 'fehlt'); assert.ok(g.calls.length <= 5, `${g.calls.length} Abrufe`);
});
test('Weiterleitung innerhalb von YouTube wird befolgt, die Wartezeit des Servers beachtet', async () => {
  const f = netz({ alt: { status: 301, headers: { location: '/neu' } }, neu: 'da' }); assert.equal(await get('https://www.youtube.com/alt', { pause: 0, fetcher: f }), 'da');
  const g = netz({ x: [{ status: 503, headers: { 'retry-after': '1' } }, 'da'] }), t = Date.now(); assert.equal(await get('https://www.youtube.com/x', { pause: 5, fetcher: g }), 'da'); assert.ok(Date.now() - t >= 950);
  const h = netz({ x: { status: 503, headers: { 'retry-after': '60' } } }), u = Date.now(); await assert.rejects(get('https://www.youtube.com/x', { pause: 5, fetcher: h, bis: Date.now() + 500 })); assert.ok(Date.now() - u < 400, 'das Zeitbudget gilt');
});
test('liest Zahlen und Beschreibungen in allen Schreibweisen', () => {
  assert.deepEqual(['1.4K views', '23 thousand', '1,234 views', 'No views', '1.2M views', 'nichts'].map((x) => { const z = zahlAus(x); return z && [z.n, z.gerundet]; }), [[1400, true], [23000, true], [1234, false], [0, false], [1200000, true], null]);
  const f = parseFeed(feed([{ id: id(1), title: 'A', views: 1, at: day(1), desc: 'FICTION. Text' }, { id: id(2), title: 'B', views: 1, at: day(1), lang: true }])); assert.deepEqual(f.videos.map((v) => [v.desc, v.lang]), [['FICTION. Text', false], [null, true]]);
  assert.equal(parseSeite('<html>kaputt</html>'), null); const s = parseSeite(seite([])); assert.deepEqual([s.subs, s.anzahl.n, s.views], [{ n: 1200, gerundet: true }, 9, null]);
});
test('lernt im gleichen Lauf, verbindet Rezept und Idee mit dem veröffentlichten Video', async () => {
  const list = Array.from({ length: 15 }, (_, i) => ({ id: id(i), title: i % 2 ? `In This Town, Humming ${i} Is ILLEGAL` : `I Got Locked in Hall ${i}`, views: i % 2 ? 5000 + i : 900 + i, at: day(1 + i) })), db = base({
    ideen: { neu: doc({ title: 'In This Town, Humming 1 Is ILLEGAL 🎵', status: 'in Arbeit', at: day(9) }, 2), offen: doc({ title: 'In This Town, Everyone Hears Your Lies', status: 'neu', at: day(1) }, 1), rez: doc({ title: 'Arbeitstitel', status: 'in Arbeit', at: day(9) }, 1) },
    rezepte: { r1: doc({ quelle: 'produktion', title: 'I got locked in hall 2', mechanik: 'gefangen', ideeId: 'rez', at: day(4), format: 'short3d', stimme: 'am_test' }, 3) }, lernen: { stand: doc({ at: day(6), ideen: { neu: { mechanik: 'verboten', mitte: 4000, von: 2000, bis: 8000, chance: 50 } }, verlauf: [{ date: '2026-06-14' }] }, 9) } });
  const r = await run({ db, now: NOW, opt: { fetcher: netz({ ['channel_id=' + OWN]: feed(list) }), pause: 0 } }), d = docs(r), s = d['lernen/stand'];
  assert.equal(s.ifVersion, 9); assert.ok(s.data.genug && s.data.n >= 15); assert.equal(s.data.verlauf.length, 2); assert.ok(s.data.ideen.offen.mitte > 0 && !s.data.ideen.neu); assert.equal(d['rezepte/abgeleitet'].data.items[id(1)].mechanik, 'verboten');
  assert.deepEqual([d['ideen/neu'].op, d['ideen/neu'].ifVersion, d['ideen/neu'].data], ['merge', 2, { status: 'veröffentlicht', videoId: id(1) }]); assert.equal(d['rezepte/idee-' + id(1)].data.prognose.mitte, 4000);
  assert.deepEqual([d['rezepte/r1'].op, d['rezepte/r1'].data.videoId, d['ideen/rez'].data.videoId], ['merge', id(2), id(2)]); assert.match(r.brief, /NÄCHSTE VIDEOS[^]*MECHANIKEN/); assert.equal(s.data.vergleich.find((x) => x.id === id(1)).quelle, 'vorher');
});
