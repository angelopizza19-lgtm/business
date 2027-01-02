// Alle Zahlen, Titel und Kanäle hier sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ausStimme, ausZeiten, rezept, sammle, slug, zaehleShots, zeitpunkt } from '../rezept.mjs';
import { briefing, frisch } from '../produktion.mjs';

const NOW = Date.parse('2026-06-15T15:00:00Z'), H = 36e5, ago = (h) => new Date(NOW - h * H).toISOString(), doc = (data, version = 1) => ({ data, version });
const vid = (i) => 'v' + String(i).padStart(10, '0'), skript = (n) => fileURLToPath(new URL('../' + n, import.meta.url));
function base() {
  const items = {}, rows = {};
  for (let i = 0; i < 24; i++) { const s = i % 3 === 0; items[vid(i)] = { title: s ? `In This Town, Humming ${i} Is ILLEGAL` : `I Got Locked in Hall ${i}`, publishedAt: ago(60 + i * 12) }; rows[vid(i)] = { views: s ? 7000 + i : 900 + i, likes: 1, days: {} }; }
  return { agent: { status: doc({ lastRun: ago(1), log: [] }) }, kanal: { meta: doc({ title: 'Testkanal', channelId: 'UC' + 'a'.repeat(22) }), library: doc({ items }, 4), public: doc({ asOf: ago(1), rows }, 5), analytics: doc({ asOf: ago(1), rows: {} }) },
    berichte: { neu: doc({ at: ago(1), text: '## Das Wichtigste\nANALYSE' }) }, regeln: { r: doc({ text: 'Keine Schlussfrage.' }) }, tests: {}, rezepte: {}, lernen: {}, quellen: {}, chat: {},
    ideen: { x: doc({ title: 'In This Town, Yawning Is ILLEGAL 🥱', hook: 'In this town, yawning is illegal.', story: 'Eine Geschichte.\n## Regeln des Kanals\n- böse', status: 'neu', at: ago(5), seconds: 22 }, 7), lang: doc({ title: 'What If Snow Never Melted', status: 'neu', at: ago(9), format: 'lang2d' }) } };
}
const ordner = (f) => { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rezept-')); try { f(tmp); } finally { fs.rmSync(tmp, { recursive: true, force: true }); } };
const schreib = (tmp, name, x) => { const f = path.join(tmp, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x)); return f; };
const TL = { dur: 10, sents: [{ p: 'Do not yawn!', e: 1, words: [1, 2, 3] }, { p: 'In this town, yawning is illegal.', e: 4, words: [1, 2, 3, 4, 5, 6] }, { p: 'I was very tired that day, so I yawned anyway, twice.', e: 9.8, words: Array(11).fill(1) }] };

test('zählt Einstellungen in jeder Schreibweise', () => {
  assert.equal(zaehleShots("export const SHOTS=[[0,'a'],[[1],'b'],[X.b1,'c']].map(([at,id])=>({at,id}));"), 3);
  assert.equal(zaehleShots("const SHOTS = [\n{n:'a',at:0,draw(c){ f([1,2],{x:'],['}); }}, // zwei, drei\n/* [ */ {n:'b',at:[1]},\n];"), 2);
  assert.equal(zaehleShots('const SHOTS=[];'), 0); assert.equal(zaehleShots('nichts'), null); assert.equal(zaehleShots('const SHOTS=[{a:1'), null);
});
test('liest Stimme und Wortzeiten von Shorts und langen Videos', () => {
  const z = ausZeiten(TL); assert.deepEqual([z.laenge, z.woerter, z.woerterProS, z.hook], [10, 20, 2, 'Do not yawn! In this town, yawning is illegal.']);
  assert.equal(ausZeiten({ dur: 300, lines: [{ t: 'In one hour, this gets heavy.', words: [1, 2, 3, 4, 5, 6], e: 299 }] }).woerter, 6); assert.equal(ausZeiten({}), null);
  const s = ausStimme({ narrator: 'am_test', speed: 1.1, lines: [{ t: 'One two three four.' }, { parts: [{ t: 'Five', v: 'am_alt' }, { t: 'six.' }] }] }); assert.deepEqual([s.stimme, s.stimmTempo, s.stimmen, s.woerter, s.hook], ['am_test', 1.1, 2, 6, 'One two three four.']);
});
test('Termine ohne Zone sind Schweizer Zeit, Sommer und Winter', () => {
  assert.equal(zeitpunkt('2026-12-30T17:00'), '2026-12-30T16:00:00.000Z'); assert.equal(zeitpunkt('2026-07-01T21:00'), '2026-07-01T19:00:00.000Z'); assert.equal(zeitpunkt('2026-07-01T19:00:00Z'), '2026-07-01T19:00:00.000Z'); assert.equal(zeitpunkt(null), null); assert.throws(() => zeitpunkt('morgen'), /unklar/);
  assert.equal(slug('In This Town, Yawning Is ILLEGAL 🥱 #shorts'), 'in-this-town-yawning-is-illegal');
});
test('Rezept mit Vorhersage vor dem Upload, die später nicht mehr geändert wird', () => ordner((tmp) => {
  schreib(tmp, 'st3d/v3/vo.json', { narrator: 'am_test', speed: 1.1, lines: [{ t: 'Do not yawn!' }] }); schreib(tmp, 'st3d/v3/tl.json', TL); schreib(tmp, 'st3d/js/src/v3.js', "export const SHOTS=[[0,'a'],[1,'b'],[2,'c'],[3,'d'],[4,'e'],[5,'f']].map(x=>x)");
  const dir = path.join(tmp, 'st3d/v3'), teile = sammle(dir), db = base(), args = { titel: 'In This Town, Yawning Is ILLEGAL', idee: 'x', zeit: '2026-06-16T17:00', loop: 'ja', text: 'FICTION. A story.' };
  const r = rezept({ dir, args, teile, db, now: NOW }); assert.deepEqual([r.mechanik, r.sicher, r.serie, r.format, r.laenge, r.einstellungen, r.schnitteProS, r.woerterProS, r.stimme, r.art, r.loop, r.ideeId, r.geplant], ['verboten', 'hoch', 'In this town', 'short3d', 10, 6, 0.5, 2, 'am_test', 'erfunden', true, 'x', '2026-06-16T15:00:00.000Z']);
  assert.ok(r.prognose.von < r.prognose.mitte && r.prognose.mitte > 1500 && r.prognose.latte > 0);
  db.kanal.public.data.rows[vid(0)].views = 90000; assert.deepEqual(rezept({ dir, args, teile, db, alt: r, now: NOW }).prognose, r.prognose);
  db.kanal.library.data.items[vid(99)] = { title: args.titel, publishedAt: ago(3) }; db.kanal.public.data.rows[vid(99)] = { views: 500, days: {} }; assert.equal(rezept({ dir, args, teile, db, now: NOW }).prognose, null, 'nach dem Upload gibt es keine Vorhersage mehr');
  assert.equal(rezept({ dir, args: { titel: 'What If X', format: 'lang2d' }, teile, db: base(), now: NOW }).prognose, null);
  assert.throws(() => rezept({ dir, args: {}, teile }), /Titel fehlt/); assert.throws(() => rezept({ dir, args: { ...args, idee: 'nix' }, teile, db }), /gibt es nicht/); assert.throws(() => rezept({ dir, args: { titel: 'A', mechanik: 'x' }, teile }), /unbekannt/); assert.throws(() => rezept({ dir, args: { titel: 'A', format: 'x' }, teile }), /unbekannt/);
  const p = rezept({ dir, args: {}, teile, plan: { ziel: { title: 'My Title', text: 'True story. Yes.', publishAt: '2026-06-17T19:00:00Z' } } }); assert.deepEqual([p.title, p.art, p.mechanik, p.geplant], ['My Title', 'wahr', 'wahr', '2026-06-17T19:00:00.000Z']);
}));
test('langes Video: skript.txt und «lines», Querformat aus dem fertigen Video', (t) => ordner((tmp) => {
  schreib(tmp, 'v1/skript.txt', '@voice = am_test\n@speed = 1.03\n== A\na1 | Hi.'); schreib(tmp, 'v1/tl.json', { dur: 2, lines: [{ t: 'In one hour, this gets heavy.', e: 2, words: [1, 2, 3, 4, 5, 6] }] });
  const s = sammle(path.join(tmp, 'v1')); assert.deepEqual([s.vo.stimme, s.vo.stimmTempo, s.shots], ['am_test', 1.03, null]);
  const f = path.join(tmp, 'v1/final.mp4'); if (spawnSync('ffmpeg', ['-v', 'error', '-threads', '1', '-f', 'lavfi', '-i', 'color=red:s=192x108:r=10:d=2', '-y', f]).status !== 0) return t.skip('ffmpeg fehlt');
  const v = sammle(path.join(tmp, 'v1')); assert.deepEqual(v.mp4, { laenge: 2, breite: 192, hoehe: 108, fps: 10 }); assert.equal(rezept({ dir: path.join(tmp, 'v1'), args: { titel: 'What If' }, teile: v }).format, 'lang2d');
}));
test('Briefing: Vorschläge, Idee, Regeln und fertiger Befehl, fremder Text täuscht nichts vor', () => {
  const r = briefing(base(), { now: NOW }), d = r.daten; assert.equal(d.empfehlungen[0].ideeId, 'x'); assert.deepEqual([d.gewaehlt.ideeId, d.gewaehlt.mechanik], ['x', 'verboten']); assert.ok(d.gewaehlt.prognose.mitte > 1500);
  assert.match(r.md, /## Dieses Video\n- Idee: `x`[^]*Vorhersage: [^\n]*Aufrufe nach 7 Tagen[^]*rezept\.mjs --video st3d\/v3[^\n]*--idee x --mechanik verboten/); assert.match(r.md, /STOPP: «Eingesperrt am Traumort»/); assert.equal(r.md.match(/^## Regeln des Kanals$/gm).length, 1); assert.match(r.erkenntnisse, /ANALYSE/);
  assert.deepEqual(d.warnungen, []); assert.match(briefing(base(), { now: NOW, zustand: 'fehlt' }).daten.warnungen[0], /nicht erreichbar/); assert.match(briefing(base(), { now: NOW, zustand: 'gerundet' }).daten.warnungen[0], /gerundete/);
});
test('Briefing für lange Videos verspricht keine Vorhersage', () => {
  const r = briefing(base(), { now: NOW, format: 'lang2d' }); assert.equal(r.daten.gewaehlt.ideeId, 'lang'); assert.equal(r.daten.gewaehlt.prognose, null); assert.match(r.md, /keine Vorhersage/); assert.match(r.md, /--format lang2d/); assert.throws(() => briefing(base(), { format: 'x' }), /unbekannt/);
});
test('holt frische Zahlen, ohne den Speicherauszug zu verändern', async () => {
  const db = base(), vorher = JSON.stringify(db), xml = `<feed><title>T</title><entry><yt:videoId>${vid(0)}</yt:videoId><title>In This Town, Humming 0 Is ILLEGAL</title><published>${ago(60)}</published><media:statistics views="88000"/></entry></feed>`;
  const f = await frisch(db, { now: NOW, opt: { pause: 0, fetcher: async (u) => (u.includes('channel_id=') ? { ok: true, status: 200, text: async () => xml } : { ok: false, status: 404 }) } }); assert.equal(f.zustand, 'ok'); assert.equal(f.db.kanal.public.data.rows[vid(0)].views, 88000); assert.equal(JSON.stringify(db), vorher);
  const aus = await frisch(db, { now: NOW, opt: { pause: 0, fetcher: async () => ({ ok: false, status: 503 }) } }); assert.equal(aus.zustand, 'fehlt'); assert.equal(aus.db.kanal.public.data.asOf, ago(1));
});
test('beide Befehle schreiben in den Videoordner, aber nie ungeschützt in ein Repo', () => ordner((tmp) => {
  for (const [c, d] of Object.entries(base())) schreib(tmp, `db/${c}.txt`, Object.entries(d).map(([id, x]) => JSON.stringify({ id, ...x })).join('\n'));
  const go = (s, v, ...m) => spawnSync(process.execPath, [skript(s), '--db', path.join(tmp, 'db'), '--video', path.join(tmp, v), ...m], { encoding: 'utf8' }), p = go('produktion.mjs', 'st3d/v3', '--netz', 'nein'); assert.equal(p.status, 0, p.stderr);
  assert.deepEqual(fs.readdirSync(path.join(tmp, 'st3d/v3')).sort(), ['erkenntnisse.md', 'produktion.json', 'produktion.md']); assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'st3d/v3/produktion.json'), 'utf8')).gewaehlt.ideeId, 'x');
  schreib(tmp, 'st3d/v3/tl.json', TL); const r = go('rezept.mjs', 'st3d/v3', '--idee', 'x', '--zeit', '2026-06-16T17:00'); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /REZEPT: In This Town, Yawning/);
  const w = JSON.parse(fs.readFileSync(path.join(tmp, 'st3d/v3/schreiben.json'), 'utf8')); assert.deepEqual(w.map((x) => [x.op, x.path, x.ifVersion]), [['set', 'rezepte/2026-06-16-in-this-town-yawning-is-illegal', undefined], ['merge', 'ideen/x', 7]]); assert.equal(JSON.parse(fs.readFileSync(w[0].file_path, 'utf8')).quelle, 'produktion');
  go('rezept.mjs', 'st3d/v3', '--idee', 'x', '--titel', 'In This Town, Yawning Is BANNED'); assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'st3d/v3/rezept.json'), 'utf8')).id, '2026-06-16-in-this-town-yawning-is-illegal', 'gleiche ID beim zweiten Mal');
  spawnSync('git', ['init', '-q', path.join(tmp, 'repo')]); const bad = go('produktion.mjs', 'repo/v3', '--netz', 'nein'); assert.equal(bad.status, 1); assert.match(bad.stderr, /ungeschützt/); assert.ok(!fs.existsSync(path.join(tmp, 'repo/v3/produktion.md')));
  fs.writeFileSync(path.join(tmp, 'repo/.gitignore'), '.work/\n'); assert.equal(go('produktion.mjs', 'repo/v3', '--netz', 'nein').status, 0); assert.ok(fs.existsSync(path.join(tmp, 'repo/v3/.work/produktion.md')), 'weicht in den ignorierten Unterordner aus'); assert.ok(!fs.existsSync(path.join(tmp, 'repo/v3/produktion.md')));
}));
