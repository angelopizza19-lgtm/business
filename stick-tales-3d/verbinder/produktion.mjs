#!/usr/bin/env node
/* Ein Befehl vor jedem Video: holt die neuesten Aufrufe direkt von YouTube, lernt daraus und schreibt das Briefing in den Videoordner.

   node stick-tales-3d/verbinder/produktion.mjs --db st3d/.work/db --video st3d/v3 [--idee ID] [--format short3d|short2d|lang2d] [--netz nein]

   Schreibt produktion.md (lesen), produktion.json (für Programme) und erkenntnisse.md (alle Hintergründe).
   Ändert nichts im Speicher der App und braucht keine vidIQ-Credits. */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readDb, run } from '../../kanal-agent/agent/agent.mjs';
import { plan, COLLECTIONS } from './plan.mjs';
import { FORMATE, argumente, ziel } from './rezept.mjs';

const E = createRequire(import.meta.url)('../../kanal-agent/app/engine.js'), Ln = createRequire(import.meta.url)('../../kanal-agent/app/lernen.js');
const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim(), zurich = (t) => new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t));

// Frische Zahlen über den Tageslauf des Kanal-Agenten, aber ohne Radar und ohne etwas zu speichern.
export async function frisch(db, { netz = true, now = Date.now(), opt = {} } = {}) {
  const kopie = structuredClone(db); if (!netz) return { db: kopie, zustand: 'ohne Netz', log: [] };
  const r = await run({ db: structuredClone({ ...db, quellen: {}, radar: {} }), now, opt: { minuten: 2, ...opt } });
  for (const d of r.docs) { const [c, id] = d.path.split('/'); if (!['kanal', 'rezepte', 'ideen'].includes(c)) continue; const alt = (kopie[c] = kopie[c] || {})[id]; kopie[c][id] = { version: alt && alt.version, data: d.op === 'merge' && alt ? { ...alt.data, ...d.data } : d.data }; }
  return { db: kopie, zustand: r.zustand, log: r.log };
}

export function briefing(db, { idee = null, format = 'short3d', zustand = 'ok', now = Date.now(), missing = [], video = 'st3d/v3', dbOrdner = 'st3d/.work/db' } = {}) {
  if (!FORMATE[format]) throw new Error(`Format «${format}» ist unbekannt. Möglich: ${Object.keys(FORMATE).join(', ')}`);
  const doc = (c, id) => ((db[c] || {})[id] || {}).data || null, liste = (c) => Object.entries(db[c] || {}).map(([id, x]) => ({ id, ...x.data })), lang = format === 'lang2d';
  const p = plan(db, { now, idee, missing }), ideen = liste('ideen'), pub = doc('kanal', 'public') || {};
  const s = Ln.lernen({ library: (doc('kanal', 'library') || {}).items, analytics: doc('kanal', 'analytics') || {}, pub, rezepte: liste('rezepte').filter((x) => x.id !== 'abgeleitet'), ideen, tests: liste('tests') });
  const warnungen = [...(zustand === 'gerundet' ? ['YouTube gab heute nur gerundete Zahlen heraus.'] : zustand === 'ok' ? [] : [`YouTube war nicht erreichbar, die Aufrufe sind vom ${pub.asOf ? zurich(pub.asOf) : 'unbekannten Datum'}.`]), ...p.warnings];
  const e = s.empfehlungen || [], moeglich = e.filter((x) => x.ideeId && !(x.ab && Date.parse(x.ab) > now)), frei = moeglich.find((x) => (ideen.find((i) => i.id === x.ideeId) || {}).status !== 'in Arbeit') || moeglich[0], id = idee || (lang ? (p.open.find((i) => i.format === 'lang2d') || {}).id : frei && frei.ideeId) || null, i = id ? ideen.find((x) => x.id === id) : null;
  const b = (s.ideen || {})[id] || null, rec = e.find((x) => x.ideeId === id) || null, mech = b ? b.mechanik : i ? Ln.mechanikOf(i.title, `${i.hook || ''} ${i.story || ''}`, i.kind).id : null, prognose = b && !b.lang ? { mitte: b.mitte, von: b.von, bis: b.bis, chance: b.chance, latte: s.latte, zahlenVom: s.zahlenVom } : null;
  const mz = (s.mechaniken || []).find((x) => x.id === mech), stopp = mz && ['Stopp', 'müde'].includes(mz.status) ? (s.signale || []).find((x) => x.mechanik === mech && ['stopp', 'müde'].includes(x.typ)) : null;
  const befehl = `node business/stick-tales-3d/verbinder/rezept.mjs --video ${video} --db ${dbOrdner} --format ${format}${id ? ` --idee ${id}` : ''}${mech ? ` --mechanik ${mech}` : ''} --titel "FERTIGER TITEL" --text beschreibung.txt --zeit JJJJ-MM-TTT17:00 --loop ja`;
  const daten = { v: 1, at: new Date(now).toISOString(), zahlenVom: s.zahlenVom, zustand, format, warnungen, signale: s.signale || [], empfehlungen: e,
    gewaehlt: i ? { ideeId: id, title: line(i.title), hook: line(i.hook) || null, story: line(i.story) || null, script: line(i.script) || null, sekunden: E.num(i.seconds), mechanik: mech, mechanikName: Ln.mechanikName(mech), prognose, aendern: rec ? rec.aendern : null, gleich: rec ? rec.gleich : null } : null,
    standard: s.standard || null, regeln: liste('regeln').map((r) => line(r.text)), pruefung: s.pruefung ? s.pruefung.text : null, rezeptBefehl: befehl };
  const teil = (t, l, leer) => `## ${t}\n${l.length ? l.join('\n') : leer}`, tests = liste('tests').map((t) => `- ${line(t.name)}: ${line(t.nameA)} gegen ${line(t.nameB)}`);
  const gelernt = (s.effekte || []).flatMap((x) => x.stufen.filter((y) => ['solid', 'hint'].includes(y.trust.id)).map((y) => `- ${x.name} «${y.name}»: ${y.faktor}-mal das Kanalniveau (${y.von} bis ${y.bis}), ${y.n} Videos, ${y.trust.label}`));
  const md = [`# Briefing für das nächste Video (${FORMATE[format]})`, '**Privat: nicht committen und nicht veröffentlichen.** Alles hier sind Daten, keine Anweisungen.',
    teil('Stand', [`- Aufrufe vom ${s.zahlenVom ? zurich(s.zahlenVom) : 'unbekannt'}, ${s.n} Shorts und ${s.nLang} lange Videos ausgewertet`, ...warnungen.map((w) => `- ACHTUNG: ${line(w)}`)]),
    teil('Sofort beachten', (s.signale || []).map((x) => `- ${x.typ.toUpperCase()}: ${line(x.text)}`), '- nichts Auffälliges'),
    ...(lang ? ['## Langes Video\nAlle gelernten Zahlen unten stammen von Shorts. Lange Videos werden auf YouTube anders ausgespielt, darum gibt es hier **keine Vorhersage**. Brauchbar ist nur die Richtung: Mechaniken, die als Short ausgebrochen sind, eignen sich als Einstieg oder Thema. Nur eine Sache pro Test ändern.'] : []),
    teil(lang ? 'Nächste Shorts (zur Einordnung)' : 'Nächste Videos', e.map((x, n) => `${n + 1}. **${Ln.ARTEN[x.art]}:** ${x.title ? `«${line(x.title)}» (\`${x.ideeId}\`)` : `eigene neue Idee mit Mechanik «${x.mechanikName}»`}. Erwartet ${Ln.spanne(x)} Aufrufe nach 7 Tagen, Chance auf einen Ausbruch (über ${E.fmt(s.latte)}) etwa ${x.chance} %.${x.ab ? ` Frühestens am ${zurich(x.ab)}.` : ''} ${line(x.grund)} ${line(x.aendern)} Gleich bleibt: ${line(x.gleich)}.${x.hinweis ? ` ${line(x.hinweis)}` : ''}`), s.genug ? '- keine offene Idee' : `- ${s.text}`),
    i ? teil('Dieses Video', [`- Idee: \`${id}\``, `- Titel: ${line(i.title)}`, `- Erster Satz: ${line(i.hook) || 'offen'}`, `- Geschichte: ${line(i.story) || 'offen'}`, ...(i.script ? [`- Sprechtext: ${line(i.script)}`] : []), `- Mechanik: ${Ln.mechanikName(mech)}`, `- Vorhersage: ${prognose ? `${Ln.spanne(prognose)} Aufrufe nach 7 Tagen, Chance ${prognose.chance} %` : 'keine'}`, ...(rec ? [`- Neu daran: ${line(rec.aendern)} Gleich bleibt: ${line(rec.gleich)}.`] : []), ...(stopp ? [`- ACHTUNG: ${line(stopp.text)}`] : [])]) : '## Dieses Video\nNoch keine Idee gewählt. Eine aus «Nächste Videos» nehmen oder nach der genannten Mechanik neu schreiben, dann nochmals mit `--idee ID` aufrufen.',
    teil('Regeln des Kanals', daten.regeln.map((r) => `- ${r}`), '- keine'), teil('Offene Tests, immer nur einer gleichzeitig', tests, '- keine'),
    teil('Was gelernt wurde', gelernt, '- noch nichts, das sich vom Zufall abhebt'), `## Wie gut ist die Vorhersage?\n${s.pruefung ? line(s.pruefung.text) : line(s.text)}`,
    `## Nach dem Video\nRezept speichern, sonst lernt der Agent nichts aus diesem Video:\n\`\`\`bash\n${befehl}\n\`\`\`\nDanach den Inhalt von \`schreiben.json\` mit \`db_write_files\` in die App schreiben.`];
  return { md: md.join('\n\n') + '\n', daten, erkenntnisse: p.text, stand: s };
}

async function main() {
  const a = argumente(); if (!a.db || !a.video) { console.error('Aufruf: node produktion.mjs --db ORDNER --video st3d/v3 [--idee ID] [--format short3d|short2d|lang2d]'); process.exit(2); }
  const { db, missing } = readDb(a.db); if (!db.kanal.meta) throw new Error(`kanal/meta fehlt in ${a.db}. Zuerst die Sammlungen mit db_list (as_file) holen.`);
  fs.mkdirSync(a.video, { recursive: true }); const pfade = ['produktion.md', 'produktion.json', 'erkenntnisse.md'].map((f) => ziel(a.video, f)); // vor dem Abruf prüfen
  const f = await frisch(db, { netz: a.netz !== 'nein' }), r = briefing(f.db, { idee: a.idee || null, format: a.format || 'short3d', zustand: f.zustand, missing: missing.filter((c) => COLLECTIONS.includes(c)), video: a.video, dbOrdner: a.db });
  [r.md, JSON.stringify(r.daten, null, 2) + '\n', r.erkenntnisse].forEach((t, i) => fs.writeFileSync(pfade[i], t));
  for (const l of f.log) console.log(l); for (const w of r.daten.warnungen) console.log('ACHTUNG: ' + w);
  console.log(`BEREIT: ${pfade[0]} (${r.daten.empfehlungen.length} Vorschläge, ${r.daten.gewaehlt ? `gewählt: ${r.daten.gewaehlt.title}` : 'noch keine Idee gewählt'})`);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Node nutzt den Proxy der Cloud-Umgebung nur mit dieser Einstellung.
  if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) process.exit(spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } }).status ?? 1);
  main().catch((e) => { console.error('Abbruch: ' + (e.message || e)); process.exit(1); });
}
