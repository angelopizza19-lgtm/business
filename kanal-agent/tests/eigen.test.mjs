// Prüft den Server der eigenen Version gegen nachgebaute Google-Dienste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { google, OWN, ZWEIT, BOB, vid } from './google.mjs';

const HEUTE = Date.parse('2026-06-15T05:00:00Z');
const g = (o) => google({ jetzt: HEUTE, ...o });

test('Einrichten holt alles und schreibt die erste Analyse', () => {
  const x = g(); x.run('einrichten'); const d = x.docs();
  assert.match(x.t.log[0], /GESCHAFFT. Voller Zugriff auf den Kanal «Testkanal»/);
  assert.equal(d['kanal/meta'].channelId, OWN); assert.equal(d['kanal/meta'].subs, 74); assert.equal(d['agent/status'].youtube, 'ok');
  assert.equal(Object.keys(d['kanal/library'].items).length, 56, 'auch der geplante Upload');
  assert.equal(Object.keys(d['kanal/public'].rows).length, 55, 'nur öffentliche Videos');
  assert.equal(Object.keys(d['kanal/analytics'].rows).length, 55); assert.equal(d['kanal/tage'].rows.length, 30);
  assert.ok(Object.keys(d['kanal/kurven'].items).length > 40);
  assert.match(d['berichte/2026-06-15'].text, /## Das Wichtigste[\s\S]*## Als Nächstes/);
  assert.deepEqual(x.t.trigger, ['tageslauf']); assert.equal(x.t.props.has('laeuft'), false);
});
test('Zweiter Lauf: ein Auslöser, neue Aufrufe, gleiche Aufgaben', () => {
  const x = g(); x.run('einrichten'); x.run('speichern', 'todos/a', '{"text":"bleibt"}', 'set');
  x.run('speichern', 'kanal/library', JSON.stringify({ items: { [vid('e', 1)]: { hook: 'Mein Satz', kind: 'erfunden' } } }), 'update');
  x.t.jetzt += 864e5; x.V[vid('e', 4)].views += 5000; x.run('tageslauf'); const d = x.docs();
  assert.deepEqual(x.t.trigger, ['tageslauf']); assert.match(d['berichte/2026-06-16'].text, /5’000 neue Aufrufe/);
  assert.equal(d['todos/a'].text, 'bleibt'); assert.equal(d['kanal/library'].items[vid('e', 1)].hook, 'Mein Satz'); assert.ok(d['kanal/library'].items[vid('e', 1)].title);
  assert.ok(d['verlauf/2026-06-15'] && d['verlauf/2026-06-16']);
});
test('Falscher Kanal verbunden: öffentliche Zahlen laufen, klare Meldung', () => {
  const x = g({ kanal: '@testkanal', mein: ZWEIT }); x.run('einrichten'); const d = x.docs();
  assert.equal(d['kanal/meta'].title, 'Testkanal'); assert.equal(d['agent/status'].youtube, 'falscher_kanal'); assert.match(x.t.log[0], /«Zweitkanal» verbunden statt «Testkanal»/);
  assert.equal(Object.keys(d['kanal/public'].rows).length, 55); assert.equal(d['kanal/analytics'], undefined); assert.equal(x.t.rufe.includes('Reports.query'), false);
  assert.throws(() => x.run('kurve', vid('e', 5)), /neuVerbinden/);
  x.run('neuVerbinden'); assert.ok(x.t.rufe.includes('invalidateAuth'));
});
test('Kanal ohne Angabe, unbekannter Kanal, Konto ohne Kanal', () => {
  assert.throws(() => g({ kanal: '@gibtsnicht' }).run('einrichten'), /gibt es auf YouTube nicht/);
  assert.throws(() => g({ mein: 'keiner' }).run('einrichten'), /kein YouTube-Kanal/);
  const x = g({ kanal: '@TestKanal' }); x.run('einrichten'); assert.equal(x.docs()['agent/status'].youtube, 'ok', 'Grossschreibung egal');
});
test('Ausfälle: Kontingent, gesperrte Zahlen, doppelter Start', () => {
  const x = g(); x.run('einrichten'); const vorher = x.docs();
  x.t.jetzt += 864e5; x.t.kaputt = { 'Videos.list': 'The request cannot be completed because you have exceeded your quota.', 'Reports.query': 'Forbidden', 'Search.list': 'quota' };
  x.run('tageslauf'); const d = x.docs();
  assert.deepEqual(d['kanal/public'], vorher['kanal/public'], 'alte Zahlen bleiben'); assert.deepEqual(d['kanal/analytics'], vorher['kanal/analytics']); assert.deepEqual(d['kanal/library'], vorher['kanal/library']);
  assert.match(d['agent/status'].log.map((l) => l.text).join(' '), /Tageskontingent/); assert.equal(d['agent/status'].youtube, 'gesperrt');
  x.t.kaputt = {}; x.t.props.set('laeuft', String(x.t.jetzt)); assert.throws(() => x.run('jetzt'), /läuft gerade schon/);
  x.t.jetzt += 7 * 6e4; x.run('jetzt'); assert.equal(x.t.props.has('laeuft'), false, 'ein Absturz blockiert höchstens 6 Minuten');
});
test('Radar: beobachteter Kanal, Shorts-Liste fehlt, Suche', () => {
  const x = g(); x.run('speichern', 'quellen/bob', '{"handle":"@bob"}', 'set'); x.run('speichern', 'quellen/weg', '{"handle":"@weg"}', 'set'); x.run('einrichten'); const d = x.docs();
  assert.equal(d['kanal/quellen'].items.bob.channelId, BOB); assert.equal(d['kanal/quellen'].items.bob.name, 'Bob'); assert.match(d['kanal/quellen'].items.weg.error, /nicht gefunden/);
  assert.ok(d['kanal/radar'].items[vid('b', 2)].times > 50); assert.equal(d['kanal/radar'].items[vid('b', 5)], undefined, 'Übliches bleibt draussen');
  assert.equal(x.run('suche', 'shadow story', 7), 6); assert.equal(x.t.letzteSuche.q, 'shadow story');
  const e = x.docs(); assert.equal(e['kanal/radar'].items[vid('s', 1)].source, 'suche'); assert.deepEqual(e['agent/suche'].worte, ['shadow story']); assert.ok(e['kanal/radar'].items[vid('b', 2)], 'Radar bleibt');
  assert.throws(() => x.run('suche', '  ', 7), /fehlt/);
});
test('Speicher: grosse Einträge, Löschen, Umlaute, fremde Pfade', () => {
  const x = g(), gross = { items: Object.fromEntries(Array.from({ length: 900 }, (_, i) => [vid('q', i), { title: 'Zufällig «ä» ' + (Math.sin(i) * 1e9).toString(36) + (Math.cos(i) * 1e9).toString(36), n: i }])) };
  x.run('speichern', 'chat/haupt', JSON.stringify(gross), 'set'); assert.deepEqual(x.docs()['chat/haupt'], gross); assert.ok([...x.t.props.keys()].filter((k) => k.includes('#')).length > 1);
  x.run('speichern', 'chat/haupt', '{"msgs":[]}', 'set'); assert.equal([...x.t.props.keys()].filter((k) => k.includes('#')).length, 0, 'keine Reste');
  x.run('speichern', 'chat/haupt', JSON.stringify(gross), 'set'); x.run('speichern', 'chat/haupt', '', 'delete'); assert.equal(x.t.props.size, 0);
  x.run('speichern', 'todos/a', '{"a":{"x":1,"y":[1]},"text":"ü"}', 'set'); x.run('speichern', 'todos/a', '{"a":{"y":[2]}}', 'update'); assert.deepEqual(x.docs()['todos/a'], { a: { x: 1, y: [2] }, text: 'ü' });
  for (const p of ['claude/x', 'laeuft', 'todos/../x/y', 'todos/a#0', '__proto__/a']) assert.throws(() => x.run('speichern', p, '{}', 'set'), /Speicherort/, p);
  for (const f of ['schreiben_', 'claude_', 'lesen_']) assert.throws(() => x.run(f), /not found/);
  assert.equal(x.t.offen, 0);
});
test('Daten mitnehmen: eigene Notizen kommen, frische Zahlen bleiben', () => {
  const x = g(); x.run('einrichten');
  const alt = { art: 'kanal-agent', docs: { 'kanal/meta': { channelId: OWN, title: 'Testkanal', subs: 1 }, 'kanal/library': { items: { [vid('e', 2)]: { title: 'Alter Titel', hook: 'Hook' }, [vid('x', 1)]: { title: 'Gelöscht' } } }, 'kanal/public': { asOf: 'x', rows: { [vid('e', 2)]: { views: 5, days: { 1: 400 } } } },
    'todos/t': { text: 'Aufgabe' }, 'berichte/2026-06-01': { at: '2026-06-01T05:00:00Z', text: 'alt' }, 'verlauf/2026-06-01': { date: '2026-06-01', subs: 60 } } };
  assert.equal(x.run('einspielen', JSON.stringify(alt)), 5); const d = x.docs(), l = d['kanal/library'].items[vid('e', 2)];
  assert.equal(l.hook, 'Hook'); assert.match(l.title, /Stuck/); assert.equal(d['kanal/meta'].subs, 74); assert.ok(d['kanal/public'].rows[vid('e', 2)].views > 900); assert.equal(d['kanal/public'].rows[vid('e', 2)].days[1], 400);
  assert.equal(d['todos/t'].text, 'Aufgabe'); assert.equal(d['verlauf/2026-06-01'].subs, 60);
  assert.throws(() => x.run('einspielen', '{"a":1}'), /keine Daten/); alt.docs['kanal/meta'].channelId = ZWEIT; assert.throws(() => x.run('einspielen', JSON.stringify(alt)), /gehören zum Kanal/);
});
test('Ausstiegskurve eines Videos', () => {
  const x = g(); x.run('einrichten'); const r = JSON.parse(x.run('kurve', vid('e', 6)));
  assert.equal(r.punkte.length, 100); assert.match(r.fazit.text, /Nach 3 Sekunden sind noch \d+ % dabei/); assert.ok(r.fazit.drop >= 20); assert.throws(() => x.run('kurve', 'x'), /Ungültig/);
});

const KEY = 'sk-ant-' + 'x'.repeat(30), antwort = (text, extra = {}) => ({ body: { content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 1000 }, ...extra } });
test('Claude: Schlüssel prüfen, Kosten zählen, Deckel, nie zurückgeben', () => {
  const x = g({ claude: (url, p, body) => { x.t.letzte = { url, p, body }; return antwort('ok'); } });
  assert.throws(() => x.run('schluessel', 'abc', 5), /kein Claude-Schlüssel/); assert.equal(JSON.parse(x.run('laden')).claude.da, false);
  const st = JSON.parse(x.run('schluessel', KEY, 1)); assert.equal(st.da, true); assert.equal(st.deckel, 1); assert.equal(st.usd, 0.024);
  assert.equal(x.t.letzte.url, 'https://api.anthropic.com/v1/messages'); assert.equal(x.t.letzte.p.headers['x-api-key'], KEY); assert.equal('temperature' in x.t.letzte.body, false);
  assert.equal(x.run('laden').includes(KEY), false, 'der Schlüssel verlässt den Server nie');
  x.t.props.set('kosten', JSON.stringify({ monat: '2026-06', usd: 1 })); const n = x.t.rufe.length; assert.throws(() => x.run('frage', '{"messages":[]}'), /\[deckel\]/); assert.equal(x.t.rufe.length, n);
  x.t.jetzt += 20 * 864e5; x.run('frage', '{"messages":[{"role":"user","content":"a"}]}'); assert.ok(JSON.parse(x.run('laden')).claude.usd < 0.03, 'neuer Monat');
  x.t.claude = () => ({ code: 401, body: { error: {} } }); assert.throws(() => x.run('schluessel', KEY + 'y', 5), /schluessel_falsch/); assert.equal(x.t.props.get('claude'), KEY, 'alter Schlüssel bleibt');
  x.run('schluessel', 'weg', 5); assert.equal(x.t.props.has('claude'), false);
});
test('Claude schreibt die Tagesanalyse, bei Fehlern gilt die einfache', () => {
  let art = 'gut';
  const x = g({ props: { claude: KEY }, claude: (u, p, b) => { x.t.letzte = b; if (art === 'aus') return { code: 529, body: {} }; if (art === 'kurz') return antwort('{"ber', { stop_reason: 'max_tokens' });
    return antwort(JSON.stringify({ bericht: '## Das Wichtigste\nVon Claude.', warum: [{ id: vid('b', 2), text: 'Klare Gefahr.' }, { id: 'fremd', text: 'x' }], ideen: [{ title: 'My Shadow Quit', hook: 'My shadow left.', story: 'S', why: 'W', seconds: 30 }] })); } });
  x.run('speichern', 'quellen/bob', '{"handle":"@bob"}', 'set'); x.run('einrichten'); let d = x.docs();
  assert.match(d['berichte/2026-06-15'].text, /Von Claude/); assert.equal(d['kanal/radar'].items[vid('b', 2)].why, 'Klare Gefahr.'); assert.equal(d['kanal/radar'].items.fremd, undefined); assert.equal(d['ideen/agent-2026-06-15-1'].title, 'My Shadow Quit');
  assert.ok(x.t.letzte.output_config.format.schema.required.includes('bericht')); assert.match(x.t.letzte.messages[0].content, /GEPLANTE UPLOADS/);
  for (const a of ['aus', 'kurz']) { art = a; x.t.jetzt += 864e5; x.run('tageslauf'); }
  d = x.docs(); assert.match(d['berichte/2026-06-17'].text, /## Das Wichtigste/); assert.doesNotMatch(d['berichte/2026-06-17'].text, /Von Claude/);
});
test('Die App-Seite', () => { const o = g().run('doGet'); assert.equal(o.datei, 'Index'); assert.match(o.viewport, /device-width/); });
