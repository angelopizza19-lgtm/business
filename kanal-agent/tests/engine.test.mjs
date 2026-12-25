// Alle Zahlen hier sind erfunden. Start: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const E = createRequire(import.meta.url)('../app/engine.js');

const NOW = Date.parse('2026-06-30T12:00:00Z');
const id = (i) => 'vid' + String(i).padStart(8, '0');
// Erfundener Kanal: 30 Videos, längere halten mehr echte Zuschauer.
const cols = ['video', 'views', 'engagedViews', 'averageViewPercentage', 'averageViewDuration', 'estimatedMinutesWatched', 'subscribersGained', 'likes', 'comments', 'shares'];
const payload = {
  startDate: '2026-05-01', endDate: '2026-06-30', columnHeaders: cols.map((name) => ({ name })),
  rows: Array.from({ length: 30 }, (_, i) => {
    const len = 20 + i, avp = 80 + ((i * 7) % 15);
    return [id(i), 1000 + ((i * 37) % 200), 300 + i * 10, avp, (len * avp) / 100, 500, i % 4, 10 + (i % 5), 1, 0];
  }),
};
const library = Object.fromEntries(payload.rows.map((r, i) => [r[0], { title: i % 2 ? `I Got Locked in a Store for ${i} Days` : 'In this town, nobody sleeps', publishedAt: new Date(NOW - (i + 5) * 864e5).toISOString() }]));
const videos = () => E.buildVideos({ library, analytics: E.parseAnalytics(payload).rows }, NOW);

test('Statistik: Median, Quantil, Gruppenvergleich', () => {
  assert.equal(E.median([3, 1, 2]), 2);
  assert.equal(E.median([1, 2, 3, 4]), 2.5);
  assert.equal(E.median([]), null);
  assert.equal(E.quantile([0, 10], 0.25), 2.5);
  const c = E.compare([10, 11, 12, 13, 14, 15], [1, 2, 3, 4, 5, 6]);
  assert.ok(c.diff > 2 && c.p < 0.05);
  const same = E.compare([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]);
  assert.equal(E.trust(6, same.p).id, 'none');
  assert.equal(E.trust(3, 0.001).id, 'few', 'kleine Gruppen gelten nie als sicher');
});
test('Zufallstest ist wiederholbar und erkennt Zusammenhänge', () => {
  const x = Array.from({ length: 20 }, (_, i) => i);
  const a = E.relation(x, x.map((v) => v * 2)), b = E.relation(x, x.map((v) => v * 2));
  assert.deepEqual(a, b);
  assert.ok(Math.abs(a.r - 1) < 1e-9 && a.p < 0.01);
  assert.equal(E.relation([1, 2], [1, 2]).r, null);
});
test('vidIQ-Tabelle wird über Spaltennamen gelesen, nicht über die Reihenfolge', () => {
  const p = { columnHeaders: [{ name: 'views' }, { name: 'video' }], rows: [[42, id(1)], [7, 'kaputt']] };
  assert.deepEqual(E.parseAnalytics(p).rows, { [id(1)]: { views: 42 } });
  assert.deepEqual(E.parseAnalytics(JSON.stringify(p)).rows, { [id(1)]: { views: 42 } });
  assert.throws(() => E.parseAnalytics({ rows: [] }));
  assert.throws(() => E.parseAnalytics({ columnHeaders: [{ name: 'views' }], rows: [] }));
});
test('Videoliste: Titel, geplanter Termin und Dauer', () => {
  const r = E.parseLibrary({ videos: [{ videoId: id(1), title: 'A', publishedAt: 'x', scheduledPublishAt: 'y', duration: 'PT1M5S', privacyStatus: 'private' }, { id: 'nein' }] });
  assert.deepEqual(r.items, { [id(1)]: { title: 'A', publishedAt: 'y', privacy: 'private', durationS: 65 } });
  assert.equal(E.seconds('0:32'), 32);
  assert.equal(E.seconds('1:01:01'), 3661);
  assert.equal(E.seconds('quatsch'), null);
  assert.throws(() => E.parseLibrary({}));
});
test('Videos: Länge, Punkte und junge Videos', () => {
  const lib = { ...library, [id(0)]: { ...library[id(0)], publishedAt: new Date(NOW - 864e5).toISOString() } };
  const v = E.buildVideos({ library: lib, analytics: E.parseAnalytics(payload).rows }, NOW);
  assert.equal(v.length, 30);
  assert.equal(v.find((x) => x.id === id(0)).young, true);
  assert.equal(v.find((x) => x.id === id(0)).score, null, 'junge Videos bekommen keine Punkte');
  assert.equal(v.find((x) => x.id === id(10)).length, 30);
  assert.ok(v.filter((x) => x.score !== null).every((x) => x.score >= 0 && x.score <= 100));
  assert.equal(E.buildVideos({}, NOW).length, 0);
  assert.equal(E.buildVideos({ analytics: { [id(1)]: { views: 5 } }, pub: { [id(1)]: { views: 9 } } }, NOW)[0].views, 9);
});
test('Gruppen: Reihenfolge, Themen und leere Merkmale', () => {
  const g = E.groups(videos(), 'length');
  assert.deepEqual(g.map((x) => x.name), ['unter 25 s', '25 bis 31 s', '32 bis 39 s', '40 bis 59 s']);
  assert.equal(E.seriesOf('In This Town, everyone lies'), 'In this town');
  assert.equal(E.seriesOf('I Got Stuck in a Mall'), 'Locked / Stuck');
  assert.equal(E.seriesOf('He Lost the Same Hat 40 Times'), 'X-mal das Gleiche');
  assert.equal(E.seriesOf('In This World, hair is power'), 'In this world');
  assert.equal(E.seriesOf(null), null);
  assert.deepEqual(E.groups(videos(), 'kind'), []);
  assert.equal(E.groups([{ title: 'I ran', times: 4 }, { title: 'A cat', times: 1 }], 'person', 'times').length, 2);
});
test('Diagnose trennt Fakt, Vermutung und Empfehlung', () => {
  const d = E.diagnose(videos());
  assert.equal(d[0].id, 'plateau');
  assert.ok(d.every((x) => x.fact && x.action && x.title));
  assert.ok(d.some((x) => x.id === 'length' && /längere/.test(x.title)));
  const hit = videos(); hit[5].views = 50000;
  assert.equal(E.diagnose(hit)[0].id, 'breakout');
  assert.equal(E.diagnose([])[0].id, 'few');
});
test('Ausbruch: junge Videos zählen, Serie wird ehrlich geprüft', () => {
  const lib = structuredClone(library), pub = { [id(0)]: { views: 4000, likes: 90 }, [id(2)]: { views: 3000, likes: 80 } };
  lib[id(0)].publishedAt = new Date(NOW - 20 * 36e5).toISOString();
  const v = E.buildVideos({ library: lib, analytics: E.parseAnalytics(payload).rows, pub }, NOW), d = E.diagnose(v)[0];
  assert.deepEqual(E.breakouts(v).map((x) => x.id), [id(0), id(2)]);
  assert.equal(d.id, 'breakout'); assert.match(d.title, /^2 Videos/); assert.match(d.fact, /nach 20 Stunden 4’000/); assert.match(d.fact, /13 andere Videos daraus liefen normal/);
  assert.equal(E.diagnose(videos())[0].id, 'plateau', 'normale Streuung ist kein Ausbruch');
});
test('überholte private Zahlen verfälschen weder Punkte noch Abo-Quote', () => {
  const v = E.buildVideos({ library, analytics: { ...E.parseAnalytics(payload).rows, [id(3)]: { views: 500, subs: 2, likes: 5, engaged: 200 } }, pub: { [id(3)]: { views: 2000, likes: 40 } } }, NOW).find((x) => x.id === id(3));
  assert.deepEqual([v.views, v.likes, v.subsPer1k, v.likesPer1k, v.stale, v.score], [2000, 40, 4, 20, true, null]);
});
test('Bestes gegen schwächstes Drittel', () => {
  const c = E.contrast(videos());
  assert.equal(c.n, 10);
  assert.ok(c.rows.find((r) => r.metric === 'engaged').top > c.rows.find((r) => r.metric === 'engaged').low);
  assert.equal(E.contrast([]), null);
});
test('Radar liest unterschiedliche Feldnamen', () => {
  const r = E.normRadar({ videos: [{ videoId: id(1), title: 'T', channelTitle: 'C', viewCount: '900', breakoutScore: 12.5 }, { id: 'x' }] });
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].views, r[0].times, r[0].channel], [900, 12.5, 'C']);
  assert.deepEqual(E.normRadar({ nichts: 1 }), []);
  const s = E.radarScore({ views: 3000, channelMedian: 1000, publishedAt: new Date(NOW - 36e5 * 10).toISOString() }, NOW);
  assert.deepEqual([s.times, s.vph], [3, 300]);
  assert.equal(E.radarLevel(12), 'Ausreisser');
  assert.equal(E.radarLevel(null), 'unbekannt');
});
test('Partnerprogramm: neue Schwelle ab 1. Februar 2027', () => {
  assert.equal(E.money({ subs: 100, views90: 1e6 }, Date.parse('2027-01-31T12:00:00Z'))[1].needViews, 10e6);
  const m = E.money({ subs: 2000, views90: null }, Date.parse('2027-02-02T00:00:00Z'));
  assert.equal(m[1].needViews, 20e6);
  assert.deepEqual([m[1].subs, m[1].views], [1, null]);
});
test('Titel- und Sprechtext-Test', () => {
  assert.ok(E.checkTitle('I Can Never Leave This Town').score > E.checkTitle('Funny video about some things that happened in the city yesterday evening').score);
  assert.equal(E.checkTitle('').score, null);
  const s = E.checkScript('Hello everyone. ' + 'This is a very long sentence that keeps going and going without any pause at all for the listener. '.repeat(3) + 'What would you do?');
  assert.ok(s.points.some((p) => !p.ok && /Frage/.test(p.text)));
  assert.equal(E.checkScript(' '), null);
});
test('A/B-Test urteilt erst ab 5 Videos pro Seite', () => {
  const v = videos(), t = { a: [id(1), id(2)], b: [id(3)], nameA: 'kurz', nameB: 'lang' };
  assert.equal(E.judge(t, v).need, 4);
  const full = { a: [20, 21, 22, 23, 24, 25].map(id), b: [1, 2, 3, 4, 5, 6].map(id), nameA: 'lang', nameB: 'kurz' };
  assert.match(E.judge(full, v).text, /^lang liegt vorn/);
});
test('Verlauf: Zuwachs pro Tag auch bei Lücken', () => {
  const g = E.growth([{ date: '2026-06-04', views: 160, subs: 3 }, { date: '2026-06-01', views: 100, subs: 0 }, { date: '2026-06-02', views: 120, subs: 1 }]);
  assert.deepEqual(g.map((x) => [x.date, x.views, x.subs]), [['2026-06-02', 20, 1], ['2026-06-04', 20, 1]]);
  assert.equal(E.views90([{ date: '2026-06-01', views: 1 }], 10, NOW), null);
  assert.equal(E.views90([{ date: '2026-03-01', views: 1 }], 10, NOW), 9);
});
test('Zahlen in Schweizer Schreibweise, Kurzfassung ohne Lücken', () => {
  assert.equal(E.fmt(1234567), '1’234’567');
  assert.equal(E.fmt(1234.56, 1), '1’234.6');
  assert.equal(E.fmt(null), '–');
  const b = E.brief({ meta: { title: 'Test', subs: 5 }, videos: videos(), rules: [{ text: 'Regel 1' }] });
  assert.match(b, /KANAL: Test/); assert.match(b, /Regel 1/); assert.ok(!/undefined|NaN|null/.test(b));
});
