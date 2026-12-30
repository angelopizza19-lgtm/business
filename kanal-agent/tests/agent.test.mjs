// Alle Zahlen, Titel und Kanäle hier sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readDump, parseFeed, radarOf, remarkable, get, run } from '../agent/agent.mjs';

const NOW = Date.parse('2026-06-15T05:00:00Z'), day = (n) => new Date(NOW - n * 864e5).toISOString();
const OWN = 'UC' + 'a'.repeat(22), OTHER = 'UC' + 'b'.repeat(22), id = (p, i) => (p + String(i).padStart(11, '0')).slice(0, 1) + String(i).padStart(10, '0');
const feed = (name, list) => `<?xml version="1.0"?><feed><title>${name}</title><author><name>${name}</name></author>${list.map((v) => `<entry><yt:videoId>${v.id}</yt:videoId><title>${v.title}</title><author><name>${name}</name></author><published>${v.at}</published><media:community><media:starRating count="${v.likes || 0}"/><media:statistics views="${v.views}"/></media:community></entry>`).join('')}</feed>`;
const list = [100, 110, 90, 105, 95, 2000, 20].map((views, i) => ({ id: id('x', i), title: i === 5 ? 'Tom &amp; the &lt;b&gt;Door&lt;/b&gt;' : 'Story ' + i, views, at: day(5 + i) }));
const answer = (map) => { const calls = []; const f = async (url) => { calls.push(url); const k = Object.keys(map).find((x) => url.includes(x)); const v = k ? map[k] : 404; return typeof v === 'number' ? { ok: false, status: v } : { ok: true, text: async () => v }; }; f.calls = calls; return f; };
const doc = (data, version = 1) => ({ data, version });
const base = () => ({ kanal: { meta: doc({ channelId: OWN, title: 'Testkanal', subs: 10, views: 900 }, 3) }, verlauf: {}, radar: {}, quellen: { bob: doc({ handle: '@bob' }, 2) }, berichte: {}, todos: {}, ideen: {}, tests: {}, regeln: {}, chat: {}, agent: { status: doc({ lastRun: null, log: [] }, 4) } });

test('liest Speicherauszüge und übergeht kaputte Zeilen', () => {
  const d = readDump('{"id":"a","data":{"x":1},"version":2}\nkaputt\n\n{"notice":"n"}');
  assert.deepEqual(d, { a: { data: { x: 1 }, version: 2 } });
});
test('liest RSS mit Sonderzeichen als reinen Text', () => {
  const f = parseFeed(feed('Bob', list));
  assert.equal(f.name, 'Bob'); assert.equal(f.videos.length, 7); assert.equal(f.videos[5].title, 'Tom & the <b>Door</b>'); assert.equal(f.videos[5].views, 2000);
});
test('Radar vergleicht mit dem Schnitt des eigenen Kanals', () => {
  const r = radarOf(parseFeed(feed('Bob', list)), OTHER, {}, NOW);
  assert.equal(r.median, 100); assert.equal(r.items[5].data.times, 20);
  assert.deepEqual(r.items.filter((i) => remarkable(i, NOW)).map((i) => i.data.views), [2000, 20]);
});
test('zu wenig fertige Videos: kein Urteil', () => {
  const r = radarOf(parseFeed(feed('Neu', list.slice(0, 3))), OTHER, {}, NOW);
  assert.equal(r.median, null); assert.ok(r.items.every((i) => i.data.times === null && !remarkable(i, NOW)));
});
test('Tempo kommt aus zwei Messungen, das «Warum» bleibt', () => {
  const old = { [list[5].id]: doc({ views: 1520, seenAt: new Date(NOW - 24 * 36e5).toISOString(), why: 'Starker Einstieg' }) };
  const v = radarOf(parseFeed(feed('Bob', list)), OTHER, old, NOW).items[5].data;
  assert.equal(v.vph, 20); assert.equal(v.why, 'Starker Einstieg');
});
test('wiederholt bei 404, aber nicht bei 403', async () => {
  let n = 0; const flaky = async () => (++n < 3 ? { ok: false, status: 404 } : { ok: true, text: async () => 'da' });
  assert.equal(await get('u', { pause: 0, fetcher: flaky }), 'da'); assert.equal(n, 3);
  n = 0; await assert.rejects(get('u', { pause: 0, fetcher: async () => { n++; return { ok: false, status: 403 }; } })); assert.equal(n, 1);
});
test('ganzer Tageslauf: Kanal finden, eigene Titel, Radar, Versionen', async () => {
  const f = answer({ ['channel_id=' + OWN]: feed('Testkanal', [{ id: id('o', 1), title: 'Mein Video', views: 50, at: day(3) }]), 'youtube.com/@bob': `<link href="https://www.youtube.com/feeds/videos.xml?channel_id=${OTHER}">`, ['playlist_id=UUSH' + 'b'.repeat(22)]: feed('Bob', list) });
  const r = await run({ db: base(), args: { abos: '12', aufrufe: '1000', videos: '3', credits: '9' }, now: NOW, opt: { fetcher: f, pause: 0 } }), by = Object.fromEntries(r.docs.map((d) => [d.path, d]));
  assert.equal(r.blocked, false);
  assert.deepEqual([by['kanal/meta'].ifVersion, by['kanal/meta'].data.subs, by['verlauf/2026-06-15'].data.views, by['verlauf/2026-06-15'].ifVersion], [3, 12, 1000, undefined]);
  assert.deepEqual(by['kanal/public'].data.rows[id('o', 1)], { views: 50, likes: 0, days: { 3: 50 } }); assert.match(r.brief, /Mein Video: Tag 3: 50/);
  assert.equal(by['kanal/library'].data.items[id('o', 1)].title, 'Mein Video');
  const bob = by['kanal/quellen'].data.items.bob, radar = by['kanal/radar'].data.items;
  assert.deepEqual([bob.channelId, bob.median, bob.error, bob.name], [OTHER, 100, null, 'Bob']);
  assert.deepEqual(Object.keys(radar).sort(), [list[5].id, list[6].id].sort());
  assert.ok(r.docs.length <= 7, 'wenige Dokumente pro Lauf');
  assert.equal(by['agent/status'].data.credits, 9); assert.match(r.brief, /RADAR OHNE «WARUM»[^]*Tom & the/);
  assert.ok(!JSON.stringify(r.docs).includes('undefined'));
});
test('ohne YouTube läuft alles andere weiter, Quellen bleiben unberührt', async () => {
  const r = await run({ db: base(), args: { aufrufe: '1000' }, now: NOW, opt: { pause: 0, fetcher: async () => { throw new TypeError('fetch failed'); } } });
  assert.equal(r.blocked, true); assert.ok(!r.docs.some((d) => /quellen|radar|library/.test(d.path))); assert.match(r.brief, /YouTube gesperrt/);
});
test('ein unbekannter Kanal meldet einen Fehler statt abzubrechen', async () => {
  const f = answer({ ['channel_id=' + OWN]: feed('Testkanal', []), 'youtube.com/@bob': '<html></html>' });
  const r = await run({ db: base(), now: NOW, opt: { fetcher: f, pause: 0 } });
  assert.match(r.docs.find((d) => d.path === 'kanal/quellen').data.items.bob.error, /nicht gefunden/);
});
test('altes Radar wird aufgeräumt, frisches bleibt', async () => {
  const db = base(); db.quellen = {}; db.radar = { alt: doc({ title: 'x', seenAt: day(120), times: 3 }, 7), neu: doc({ title: 'y', seenAt: day(5), times: 3 }, 1) };
  const r = await run({ db, now: NOW, opt: { fetcher: answer({ ['channel_id=' + OWN]: feed('T', []) }), pause: 0 } });
  assert.deepEqual(r.remove, [{ op: 'delete', path: 'radar/alt', ifVersion: 7 }]);
});
test('gesammeltes Radar behält ältere Treffer samt «Warum»', async () => {
  const db = base(); db.quellen.bob.data.channelId = OTHER;
  db.kanal.radar = doc({ items: { [list[5].id]: { title: 'x', views: 1520, seenAt: day(1), times: 15, why: 'Starker Einstieg' }, frueher: { title: 'y', views: 5, seenAt: day(20), times: 4 }, uralt: { title: 'z', views: 5, seenAt: day(200), times: 4 } } }, 5);
  const r = await run({ db, now: NOW, opt: { pause: 0, fetcher: answer({ ['channel_id=' + OWN]: feed('T', []), ['playlist_id=UUSH' + 'b'.repeat(22)]: feed('Bob', list) }) } }), d = r.docs.find((x) => x.path === 'kanal/radar');
  assert.equal(d.ifVersion, 5); assert.deepEqual(Object.keys(d.data.items).sort(), [list[5].id, list[6].id, 'frueher'].sort()); assert.equal(d.data.items[list[5].id].why, 'Starker Einstieg');
});
