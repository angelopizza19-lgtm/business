// Alle Zahlen, Titel und Kanäle hier sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), L = R('../app/lernen.js');

const NOW = Date.parse('2026-06-15T15:00:00Z'), H = 36e5, ago = (h) => new Date(NOW - h * H).toISOString();
// Kleiner Zufallsgenerator mit festem Start: gleiche Tests, gleiche Zahlen.
const zufall = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const kurve = (h) => Math.exp(-L.reife([]).at(h).m);
// stufe: Mechanik -> Aufrufe nach 7 Tagen. Alle 12 Stunden ein Video, das letzte ist «jung» Stunden alt.
const TITEL = { verboten: 'In This Town, Humming Is ILLEGAL', gefangen: 'I Got Locked in a GIANT Library', sichtbar: 'In This Town, Everyone Sees Your SECRETS', haken: 'In This Town, Every WISH Costs a Tooth', lebendig: 'In This Town, Every Chair Is ALIVE' };
function kanal(folge, stufe, { streu = 0.25, start = 11, jung = 50, takt = 12 } = {}) {
  const r = zufall(start), library = {}, rows = {}, reihe = {};
  folge.forEach((m, i) => {
    const id = 'v' + String(i).padStart(10, '0'), alter = jung + (folge.length - 1 - i) * takt, end = stufe[m] * Math.exp((r() + r() + r() - 1.5) * 2 * streu), bei = (h) => Math.round(end * kurve(h));
    library[id] = { title: `${TITEL[m]} ${i}`, publishedAt: ago(alter) }; rows[id] = { views: bei(alter), likes: 1, days: {} }; reihe[id] = [6, 9.5, 30, 54, 100, alter].filter((h) => h <= alter).map((h) => [h, bei(h)]);
  });
  return { library, pub: { asOf: new Date(NOW).toISOString(), rows, reihe } };
}
const wechsel = (n, l) => Array.from({ length: n }, (_, i) => l[i % l.length]);

test('ordnet Titel einer Mechanik zu und sagt, wie sicher das ist', () => {
  const m = (t, d) => { const x = L.mechanikOf(t, d); return [x.id, x.sicher]; };
  assert.deepEqual(m('In This Town, Whistling Is ILLEGAL 🎵'), ['verboten', 'hoch']);
  assert.deepEqual(m('In This Town, Everyone Hears Your Thoughts'), ['sichtbar', 'hoch']);
  assert.deepEqual(m('I Got Stuck in a Bakery'), ['gefangen', 'hoch']);
  assert.deepEqual(m('My Strange Neighbour', 'In this town, sneezing is a crime.'), ['verboten', 'mittel']);
  assert.deepEqual(m('My Strange Neighbour', 'He has a hat.'), ['andere', 'tief']);
  assert.equal(L.mechanikOf('The Goat', '', 'wahr').id, 'wahr');
  assert.equal(L.rezeptAus({ id: 'x', title: 'The Goat', mechanik: 'haken' }).sicher, 'gesetzt');
});
test('holt den ersten Satz aus der Beschreibung', () => {
  assert.equal(L.hookAus('FICTION. In this town, chairs talk back. Mine is rude. #shorts'), 'In this town, chairs talk back.');
  assert.equal(L.hookAus('Fiction – a funny made-up story. #shorts'), null); assert.equal(L.hookAus(null), null);
});
test('Messreihe: Aufrufe fallen nie, gerundete Zahlen verdrängen keine genauen, die Länge bleibt begrenzt', () => {
  const at = ago(100), r = {}, v = (h, views, gerundet) => L.addSeries(r, { id: 'a', views, publishedAt: at, gerundet }, Date.parse(at) + h * H);
  v(5, 1534); v(10, 1500); v(20, 1500, true); v(30, 1700, true); assert.deepEqual(r.a, [[5, 1534], [10, 1534], [20, 1534], [30, 1700, 1]]);
  v(30, 1755); assert.deepEqual(r.a.at(-1), [30, 1755], 'die genaue Zahl ersetzt die gerundete vom gleichen Zeitpunkt');
  for (let h = 31; h < 300; h++) v(h, 2000 + h); assert.ok(r.a.length <= 24); assert.equal(r.a[0][0], 5); assert.equal(L.addSeries({}, { id: 'b', views: 1, publishedAt: null }, NOW).b, undefined);
});
test('frühere Tageswerte werden mit den Zeitpunkten der Läufe übersetzt', () => {
  assert.deepEqual(L.ausTagen({ 0: 100, 2: 300 }, ago(60), [NOW - 50 * H]), [[10, 100], [60, 300]]);
});
test('Reife: ein Tag altes Video zählt hochgerechnet und unsicherer als ein fertiges', () => {
  const r = L.reife([]), a = r.at(24), b = r.at(168); assert.ok(a.m > 0.2 && a.s > b.s && b.m === 0);
  const schnell = L.reife(Array.from({ length: 40 }, () => [[24, 1000], [72, 1010], [168, 1015]])); assert.ok(schnell.c < 0.6, 'eigene Messungen korrigieren die Annahme');
});
test('findet einen echten Sieger, zieht seltene Stufen zur Mitte und schlägt den Kanalmedian', () => {
  const s = L.lernen(kanal(wechsel(48, ['verboten', 'gefangen', 'haken', 'gefangen']), { verboten: 9000, gefangen: 1000, haken: 1000 }));
  const e = s.effekte.find((x) => x.f === 'mechanik').stufen, v = e.find((x) => x.id === 'verboten');
  assert.ok(v.faktor > 3 && v.von > 1.5, JSON.stringify(v)); assert.equal(v.trust.id, 'solid'); assert.equal(e[0].id, 'verboten');
  assert.equal(s.pruefung.vorwaerts.urteil, 'besser'); assert.ok(s.pruefung.vorwaerts.fehler < s.pruefung.vorwaerts.fehlerMedian); assert.match(s.pruefung.text, /liegt die Vorhersage näher/);
  const eins = kanal([...wechsel(30, ['gefangen', 'haken']), 'lebendig'], { gefangen: 1000, haken: 1000, lebendig: 5000 }), l = L.lernen(eins).effekte.find((x) => x.f === 'mechanik');
  if (l) { const x = l.stufen.find((y) => y.id === 'lebendig'); assert.ok(x.faktor < 4.5 && x.trust.id === 'few', 'ein einzelner Treffer ist kein Gesetz'); }
});
test('reiner Zufall: keine belastbaren Effekte, und die Prüfung behauptet keinen Vorteil', () => {
  let solide = 0; for (const start of [3, 77, 1234]) { const s = L.lernen(kanal(wechsel(40, ['verboten', 'gefangen', 'haken']), { verboten: 1000, gefangen: 1000, haken: 1000 }, { streu: 0.5, start })); solide += s.effekte.flatMap((e) => e.stufen).filter((x) => x.trust.id === 'solid').length; assert.notEqual(s.pruefung.vorwaerts.urteil, 'besser'); assert.match(s.pruefung.text, /nicht nachweisbar besser|weiter daneben/); }
  assert.ok(solide <= 1);
});
test('Spannen sind gerundet, geordnet und decken die Wirklichkeit meistens ab', () => {
  const s = L.lernen(kanal(wechsel(60, ['verboten', 'gefangen', 'haken']), { verboten: 4000, gefangen: 1000, haken: 1500 }, { streu: 0.4 }));
  for (const m of s.mechaniken) { const p = m.prognose; assert.ok(p.von < p.mitte && p.mitte < p.bis); assert.equal(p.chance % 5, 0); assert.ok(p.chance >= 5 && p.chance <= 90); assert.equal(+p.mitte.toPrecision(2), p.mitte); }
  assert.ok(s.pruefung.drin / s.pruefung.von >= 0.6, `${s.pruefung.drin} von ${s.pruefung.von}`); assert.ok(s.vergleich.every((x) => x.quelle === 'rückblick'));
});
test('Ausbruch in den ersten Stunden: sofort einen Nachfolger mit der gleichen Mechanik', () => {
  const d = kanal([...wechsel(30, ['gefangen', 'haken']), 'sichtbar'], { gefangen: 1000, haken: 1000, sichtbar: 25000 }, { jung: 9 }), s = L.lernen(d), j = s.jung[0];
  assert.equal(j.urteil, 'Ausbruch'); assert.ok(j.mal > 8 && j.gemessen > 10); assert.equal(s.signale[0].typ, 'nachfolger'); assert.equal(s.signale[0].mechanik, 'sichtbar'); assert.match(s.signale[0].text, /Jetzt einen Nachfolger/);
  assert.deepEqual([s.empfehlungen[0].art, s.empfehlungen[0].mechanik], ['nachfolger, idee fehlt', 'sichtbar']);
  const i = L.lernen({ ...d, ideen: [{ id: 'g', title: 'In This Town, Your Lies Are Loud', status: 'neu' }] }); assert.deepEqual([i.empfehlungen[0].art, i.empfehlungen[0].ideeId], ['nachfolger', 'g']);
});
test('Stopp nach vielen Fehlschlägen, müde nach einem Abstieg', () => {
  const s = L.lernen(kanal([...wechsel(24, ['gefangen', 'gefangen', 'haken']), 'verboten', 'haken', 'verboten', 'haken', 'verboten', 'haken', 'verboten'], { gefangen: 1000, haken: 1100, verboten: 9000 }, { streu: 0.1 }));
  assert.ok(s.signale.some((x) => x.typ === 'stopp' && x.mechanik === 'gefangen')); assert.ok(!s.signale.some((x) => x.typ === 'müde'));
  const d = kanal([...wechsel(24, ['gefangen', 'haken']), 'verboten', 'verboten', 'verboten', 'verboten'], { gefangen: 1000, haken: 1100, verboten: 20000 }, { streu: 0.1 }), ids = Object.keys(d.library).slice(-2);
  for (const id of ids) { d.pub.rows[id].views = Math.round(d.pub.rows[id].views / 10); d.pub.reihe[id] = d.pub.reihe[id].map(([h, n]) => [h, Math.round(n / 10)]); }
  const m = L.lernen({ ...d, ideen: [{ id: 'spaet', title: 'In This Town, Napping Is ILLEGAL', status: 'neu' }] }); assert.ok(m.signale.some((x) => x.typ === 'müde' && x.mechanik === 'verboten'));
  const e = m.empfehlungen.find((x) => x.mechanik === 'verboten'); assert.equal(e.art, 'nach Pause'); assert.ok(Date.parse(e.ab) > NOW - 50 * H);
  assert.ok(m.empfehlungen.every((x) => (m.mechaniken.find((y) => y.id === x.mechanik) || {}).status !== 'Stopp'), 'gestoppte Mechaniken werden nie vorgeschlagen');
});
test('Vorschläge: Bewährtes und ein Test, nie mehr als eine Änderung', () => {
  const d = kanal(wechsel(36, ['verboten', 'gefangen', 'haken', 'gefangen']), { verboten: 8000, gefangen: 1000, haken: 1000 }), ideen = [{ id: 'a', title: 'In This Town, Yawning Is ILLEGAL', status: 'neu' }, { id: 'b', title: 'In This Town, Every Lamp Is Alive', status: 'in Arbeit' }, { id: 'c', title: 'The Lamp Came to Life', status: 'neu' }, { id: 'weg', title: 'In This Town, Singing Is ILLEGAL', status: 'verworfen' }];
  const s = L.lernen({ ...d, ideen, tests: [{ name: 'Alter Test', a: [], b: [] }] }), t = s.empfehlungen.find((x) => x.art.startsWith('test'));
  assert.ok(s.empfehlungen.length >= 2 && s.empfehlungen.length <= 3); assert.deepEqual([s.empfehlungen[0].ideeId, s.empfehlungen[0].aendern], ['a', 'Nur die Geschichte ist neu.']);
  assert.equal(t.ideeId, 'b', 'Test in der gewohnten Serie zuerst'); assert.match(t.aendern, /Nur die Mechanik ist neu/); assert.match(t.hinweis, /«Alter Test».*nur ein Test/); assert.ok(!s.ideen.weg);
  const c = L.lernen({ ...d, ideen: [ideen[2]] }).empfehlungen.find((x) => x.ideeId === 'c'); assert.match(c.hinweis, /in die Serie «In this town» umbauen/);
  assert.match(L.auftrag(s.empfehlungen[0], s), /Ideen-ID: a[^]*produktion\.md[^]*Rezept/); assert.match(L.text(s), /NÄCHSTE VIDEOS[^]*WIE GUT IST DAS[^]*MECHANIKEN/);
});
test('Rezept aus der Produktion ersetzt die Ableitung, die Vorhersage vor dem Upload wird verglichen', () => {
  const d = kanal(wechsel(30, ['gefangen', 'haken']), { gefangen: 1000, haken: 1000 }), id = Object.keys(d.library).at(-1), title = d.library[id].title;
  const r = { id: 'r', quelle: 'produktion', title: title.toUpperCase() + ' 🎈 #shorts', mechanik: 'lebendig', stimme: 'am_test', format: 'short3d', laenge: 21, prognose: { mitte: 50, von: 20, bis: 90 }, at: ago(80) };
  const s = L.lernen({ ...d, rezepte: [r] }), x = s.vergleich.find((y) => y.id === id); assert.equal(s.mechaniken.find((m) => m.id === 'lebendig').n, 1); assert.deepEqual([x.quelle, x.mitte, x.treffer], ['vorher', 50, false]);
  assert.ok(!L.passt({ ...r, title: 'Something Else' }, { id, title })); assert.ok(L.passt({ title: 'In This Town, Humming Is Against the Law', geplant: ago(50) }, { id, title: 'In This Town, Singing Is Against the Law', publishedAt: ago(49) })); assert.ok(!L.passt({ videoId: 'anderes', title }, { id, title }));
});
test('lange Videos werden getrennt gehalten und nicht mit Shorts verglichen', () => {
  const d = kanal(wechsel(24, ['gefangen', 'haken']), { gefangen: 1000, haken: 1000 }); d.library.lang0000001 = { title: 'What If Gravity Doubled Every Hour', publishedAt: ago(90), format: 'lang' }; d.pub.rows.lang0000001 = { views: 90000, days: {} };
  const s = L.lernen({ ...d, ideen: [{ id: 'l', title: 'What If Gravity Stopped', status: 'neu', format: 'lang2d' }] }); assert.deepEqual([s.n, s.nLang], [24, 1]); assert.ok(s.ideen.l.lang && s.ideen.l.mitte === undefined); assert.ok(!s.jung.some((x) => x.id === 'lang0000001')); assert.ok(!s.empfehlungen.some((x) => x.ideeId === 'l'));
});
test('lange Videos bekommen ab 3 Vergleichswerten ein eigenes Urteil', () => {
  const lang = (n, viele) => { const d = kanal(wechsel(24, ['gefangen', 'haken']), { gefangen: 1000, haken: 1000 }); for (let i = 0; i < n; i++) { const id = 'lang000000' + i, alter = 100 + (n - 1 - i) * 50, bei = (h) => Math.round((i === n - 1 ? viele : 400) * h / 100); d.library[id] = { title: `What If ${i}`, publishedAt: ago(alter), format: 'lang' }; d.pub.rows[id] = { views: bei(alter), days: {} }; d.pub.reihe[id] = [50, 100, 150, alter].filter((h) => h <= alter).filter((h, k, l) => l.indexOf(h) === k).map((h) => [h, bei(h)]); } return L.lernen(d); };
  const wenig = lang(2, 4000).lang[0]; assert.equal(wenig.mal, null); assert.equal(wenig.urteil, 'noch kein Vergleich');
  const s = lang(5, 4000); assert.deepEqual([s.lang[0].id, s.lang[0].mal, s.lang[0].urteil, s.lang[1].urteil], ['lang0000004', 10, 'Ausbruch', 'normal']); assert.match(L.text(s), /LANGE VIDEOS \(nur untereinander verglichen\):\n- «What If 4»/);
});
test('fehlende Angaben bei den neusten Videos sind kein Merkmal', () => {
  const d = kanal(wechsel(38, ['gefangen', 'haken', 'lebendig']), { gefangen: 1000, haken: 1000, lebendig: 1000 }), ids = Object.keys(d.library);
  ids.slice(0, 30).forEach((id, i) => { d.library[id].durationS = [20, 27, 35, 45][i % 4]; }); // die 8 neusten laufen 6-mal besser, ihre Länge ist unbekannt
  ids.slice(30).forEach((id) => { d.pub.rows[id].views *= 6; d.pub.reihe[id] = d.pub.reihe[id].map(([h, n]) => [h, n * 6]); });
  const { obs } = L.beobachten(d, NOW), m = L.modell(obs, { par: { laenge: 0.75, _zeit: 0.12, _rest: 0.2 }, merkmale: ['laenge'] }), l = [...new Set(m.code.laenge.filter(Boolean))].map((x) => Math.exp(m.effekt('laenge', x).m));
  assert.equal(l.length, 4); for (const x of l) assert.ok(x > 0.8 && x < 1.25, l.join(', '));
});
test('zu wenig Videos: ehrliche Antwort statt Zahlen', () => {
  const s = L.lernen(kanal(wechsel(6, ['gefangen', 'haken']), { gefangen: 1000, haken: 1000 })); assert.equal(s.genug, false); assert.match(L.text(s), /Erst 6 Shorts/); assert.equal(L.lernen({}).genug, false);
});
test('rechnet auch mit vielen Videos zügig und gibt keine kaputten Zahlen aus', () => {
  const t = Date.now(), s = L.lernen(kanal(wechsel(200, ['verboten', 'gefangen', 'haken', 'sichtbar', 'lebendig']), { verboten: 5000, gefangen: 1000, haken: 1000, sichtbar: 2000, lebendig: 1000 })); assert.ok(Date.now() - t < 15000); assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(s) + L.text(s))); assert.ok(JSON.stringify(s).length < 60000);
});
test('ein einzelner Glückstreffer unter vielen macht noch keinen Sieger', () => {
  const folge = [...wechsel(18, ['gefangen', 'lebendig']), 'haken', 'haken', 'haken', 'haken'], d = kanal(folge, { gefangen: 1000, lebendig: 1000, haken: 1000 }, { jung: 60 });
  const treffer = 'v0000000019'; d.pub.rows[treffer].views *= 7; d.pub.reihe[treffer] = d.pub.reihe[treffer].map(([h, n]) => [h, n * 7]);
  const m = L.lernen({ ...d, now: NOW }).mechaniken.find((x) => x.id === 'haken'); assert.equal(m.n, 4); assert.equal(m.ausbrueche, 1); assert.equal(m.status, 'offen');
});
test('was schon in Arbeit ist, wird genannt, aber nicht nochmals zum Bauen vorgeschlagen', () => {
  const d = kanal(wechsel(24, ['gefangen', 'lebendig', 'sichtbar', 'haken']), { gefangen: 1000, lebendig: 1100, sichtbar: 6500, haken: 1200 }, { jung: 60 });
  const ideen = [{ id: 'halb', title: 'In This Town, Everyone Sees Your BILLS', status: 'in Arbeit' }, { id: 'neu', title: 'In This Town, Everyone Sees Your DIARY', status: 'neu' }];
  const e = L.lernen({ ...d, ideen, now: NOW }).empfehlungen[0]; assert.equal(e.ideeId, 'neu'); assert.match(e.hinweis, /BILLS» schon in Arbeit/);
  const nur = L.lernen({ ...d, ideen: ideen.slice(0, 1), now: NOW }).empfehlungen[0]; assert.equal(nur.ideeId, 'halb'); assert.match(nur.hinweis, /nur noch hochladen/);
});
