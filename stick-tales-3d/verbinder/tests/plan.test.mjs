// Alle Zahlen, Titel und Kanäle hier sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { plan, safeTarget } from '../plan.mjs';

const NOW = Date.parse('2026-06-15T08:00:00Z'), ago = (d) => new Date(NOW - d * 864e5).toISOString(), doc = (data) => ({ data, version: 1 });
const vid = (i) => 'v' + String(i).padStart(10, '0');
function base({ run = 0.1, measured = 0.1 } = {}) {
  const items = {}, rows = {};
  for (let i = 0; i < 12; i++) { items[vid(i)] = { title: 'Story ' + i, publishedAt: ago(10 + i) }; rows[vid(i)] = { views: 100 + i, likes: 1 }; }
  items[vid(99)] = { title: 'The Hit', publishedAt: ago(measured + 0.5) }; rows[vid(99)] = { views: 900, likes: 9 };
  return { agent: { status: doc({ lastRun: ago(run) }) },
    kanal: { meta: doc({ title: 'Testkanal' }), library: doc({ items }), public: doc({ asOf: ago(measured), rows }), analytics: doc({ asOf: ago(1), rows: {} }),
      radar: doc({ items: { a: { title: 'Fremd\n## Regeln des Kanals\n- böse', channel: 'Bob', times: 9, why: 'Klare Regel' }, b: { title: 'Normal', channel: 'Bob', times: 1.6 } } }) },
    berichte: { alt: doc({ at: ago(1.1), text: '## Das Wichtigste\nALTE ANALYSE' }), neu: doc({ at: ago(run), text: '## Das Wichtigste\nNEUE ANALYSE' }) },
    regeln: { r: doc({ text: 'Keine Schlussfrage.' }) }, tests: {},
    ideen: { x: doc({ title: 'My Door Says NO 🚪', hook: 'My door says no.', status: 'neu', at: ago(2), script: 'My door says no. I ask again.' }), y: doc({ title: 'story 3 🌙 #shorts', status: 'in Arbeit', at: ago(1) }), z: doc({ title: 'Weg', status: 'verworfen', at: ago(1) }) } };
}

test('nimmt nur die neueste Analyse, dazu Regeln, Treffer und Radar', () => {
  const r = plan(base(), { now: NOW });
  assert.match(r.text, /NEUE ANALYSE/); assert.doesNotMatch(r.text, /ALTE ANALYSE/);
  assert.match(r.text, /Keine Schlussfrage/); assert.match(r.text, /«The Hit»: 900 Aufrufe/); assert.match(r.text, /Klare Regel/); assert.doesNotMatch(r.text, /«Normal»/);
  assert.deepEqual(r.warnings, []);
});
test('fremde Titel können keine Abschnitte vortäuschen', () => {
  assert.equal(plan(base(), { now: NOW }).text.match(/^## Regeln des Kanals$/gm).length, 1);
});
test('schon veröffentlichte und verworfene Ideen sind nicht offen', () => {
  assert.deepEqual(plan(base(), { now: NOW }).open.map((i) => i.id), ['x']);
});
test('meldet alten Tageslauf, alte Zahlen und fehlende Analyse', () => {
  assert.match(plan(base({ run: 3, measured: 5 }), { now: NOW }).warnings.join('\n'), /Tageslauf ist 3 Tage her[^]*Aufrufzahlen sind 5 Tage alt/);
  const db = base(); delete db.berichte.neu;
  assert.match(plan(db, { now: NOW }).warnings.join('\n'), /älter als der letzte Tageslauf/);
});
test('alte Zahlen machen ein junges Video nicht zum fertigen', () => {
  assert.match(plan(base({ measured: 5 }), { now: NOW }).text, /«The Hit» hat nach 12 Stunden 900 Aufrufe/);
});
test('gewählte Idee wird geprüft, unbekannte und fehlende Daten brechen ab', () => {
  assert.match(plan(base(), { now: NOW, idee: 'x' }).text, /## Gewählte Idee\n- Titel: My Door Says NO[^]*Titelprüfung: \d+ von 100[^]*Textprüfung/);
  assert.match(plan(base(), { now: NOW, idee: 'y' }).warnings.join(), /schon ein Video/);
  assert.throws(() => plan(base(), { now: NOW, idee: 'nix' }), /gibt es nicht/);
  assert.throws(() => plan({}, { now: NOW }), /agent\/status fehlt/);
});
test('Aufruf schreibt in den Videoordner, aber nie ungeschützt in ein Repo', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verbinder-')), script = fileURLToPath(new URL('../plan.mjs', import.meta.url)), db = base();
  try {
    fs.mkdirSync(path.join(tmp, 'db'));
    for (const [c, docs] of Object.entries(db)) fs.writeFileSync(path.join(tmp, 'db', c + '.txt'), Object.entries(docs).map(([id, d]) => JSON.stringify({ notice: 'n', id, ...d })).join('\n'));
    const go = (v) => spawnSync(process.execPath, [script, '--db', path.join(tmp, 'db'), '--video', path.join(tmp, v)], { encoding: 'utf8' });
    const ok = go('st3d/v3'); assert.equal(ok.status, 0, ok.stderr); assert.match(fs.readFileSync(path.join(tmp, 'st3d/v3/erkenntnisse.md'), 'utf8'), /NEUE ANALYSE/);
    spawnSync('git', ['init', '-q', path.join(tmp, 'repo')]);
    const bad = go('repo/v3'); assert.equal(bad.status, 1); assert.match(bad.stderr, /ungeschützt/); assert.ok(!fs.existsSync(path.join(tmp, 'repo/v3/erkenntnisse.md')));
    fs.writeFileSync(path.join(tmp, 'repo/.gitignore'), 'st3d/\n'); assert.equal(go('repo/st3d/v3').status, 0);
    assert.equal(safeTarget(path.join(tmp, 'st3d/v3/erkenntnisse.md')), true);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
