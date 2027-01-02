#!/usr/bin/env node
/* Rezept: hält nach dem Bau fest, woraus ein Video besteht, damit der Kanal-Agent daraus lernen kann.
   Liest, was die Produktion ohnehin hinterlässt (vo.json, tl.json, Szenendatei, fertiges mp4, plan.json vom Upload).

   node stick-tales-3d/verbinder/rezept.mjs --video st3d/v3 --titel "In This Town, …" --idee ID --db st3d/.work/db
        [--text beschreibung.txt] [--zeit 2026-12-30T17:00] [--format short3d|short2d|lang2d] [--test NAME] [--plan upload/v3/plan.json]
        [--mechanik ID] [--art erfunden|wahr] [--loop ja|nein] [--szene datei.js] [--mp4 datei.mp4] [--stimmzeiten tl.json]

   Schreibt rezept.json und schreiben.json (für db_write_files) in den Videoordner. Braucht kein Netz und ändert nichts im Speicher. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readDb } from '../../kanal-agent/agent/agent.mjs';
import { safeTarget } from './plan.mjs';

const E = createRequire(import.meta.url)('../../kanal-agent/app/engine.js'), Ln = createRequire(import.meta.url)('../../kanal-agent/app/lernen.js');
export const FORMATE = { short3d: 'Short in 3D', short2d: 'Short in 2D', lang2d: 'langes Erklärvideo in 2D' };
const json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const slug = (t) => Ln.plain(t).normalize('NFKD').replace(/[^a-z0-9 ]/g, '').trim().replace(/ +/g, '-').slice(0, 50).replace(/-$/, '');

/* ---------- Aus den Produktionsdateien ---------- */
// Zählt die Einträge der obersten Ebene in «SHOTS=[…]». Texte und Kommentare werden übersprungen.
export function zaehleShots(js) {
  const m = /\bSHOTS\s*=\s*\[/.exec(js || ''); if (!m) return null;
  let tief = 1, n = 0, neu = true;
  for (let i = m.index + m[0].length; i < js.length; i++) {
    const c = js[i];
    if (c === '/' && js[i + 1] === '/') { i = js.indexOf('\n', i); if (i < 0) return null; continue; }
    if (c === '/' && js[i + 1] === '*') { i = js.indexOf('*/', i) + 1; if (i < 1) return null; continue; }
    if (tief === 1 && neu && !/[\s,\]]/.test(c)) { n++; neu = false; }
    if (c === '"' || c === "'" || c === '`') { for (i++; i < js.length && js[i] !== c; i++) if (js[i] === '\\') i++; continue; }
    if ('([{'.includes(c)) tief++; else if (')]}'.includes(c)) { if (!--tief) return n; } else if (c === ',' && tief === 1) neu = true;
  }
  return null;
}
// tl.json gibt es in zwei Formen: Shorts mit «sents», lange Videos mit «lines».
export function ausZeiten(tl) {
  const s = tl && (tl.sents || tl.lines); if (!Array.isArray(s) || !s.length) return null;
  const words = s.reduce((n, x) => n + (Array.isArray(x.words) ? x.words.length : String(x.p || x.t || '').split(/\s+/).filter(Boolean).length), 0), text = s.map((x) => line(x.p || x.t)), ende = s[s.length - 1].e, dauer = E.num(tl.dur) || E.num(ende);
  return { laenge: dauer ? +dauer.toFixed(1) : null, woerter: words, woerterProS: dauer ? +(words / dauer).toFixed(2) : null, hook: hook(text), saetze: s.length };
}
// Ein erster Satz mit bis zu drei Wörtern («Don't blink!») braucht den zweiten dazu, sonst fehlt die Mechanik.
const hook = (t) => (t.length ? line(t[0].split(/\s+/).length <= 3 && t[1] ? `${t[0]} ${t[1]}` : t[0]).slice(0, 200) : null);
export function ausStimme(vo) {
  if (!vo || !Array.isArray(vo.lines)) return null;
  const text = vo.lines.map((l) => line(l.t || (l.parts || []).map((p) => p.t).join(' ')));
  return { stimme: vo.narrator || null, stimmTempo: E.num(vo.speed), stimmen: new Set([vo.narrator, ...vo.lines.flatMap((l) => [l.v, ...(l.parts || []).map((p) => p.v)])].filter(Boolean)).size, hook: hook(text), woerter: text.join(' ').split(/\s+/).filter(Boolean).length };
}
export function ausVideo(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:format=duration', '-of', 'json', file], { encoding: 'utf8' }); if (r.status !== 0) return null;
  const j = JSON.parse(r.stdout || '{}'), s = (j.streams || [])[0] || {}, [a, b] = String(s.r_frame_rate || '0/1').split('/').map(Number);
  return { laenge: E.num((j.format || {}).duration) ? +(+j.format.duration).toFixed(1) : null, breite: s.width || null, hoehe: s.height || null, fps: b ? Math.round(a / b) : null };
}
const finde = (dir, re) => { try { return fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)); } catch { return []; } };
export function sammle(dir, a = {}) {
  const name = path.basename(path.resolve(dir)), nimm = (...l) => l.flat().find((f) => f && fs.existsSync(f)) || null;
  const f = {
    vo: nimm(a.stimme, path.join(dir, 'vo.json'), finde(dir, /^vo\w*\.json$/)), tl: nimm(a.stimmzeiten, path.join(dir, 'tl.json'), finde(dir, /^(tl\w*|\w+\.tl)\.json$/)),
    szene: nimm(a.szene, path.join(dir, '..', 'js', 'src', name + '.js'), path.join(dir, 'szene.js'), path.join(dir, 'szenen.js'), finde(dir, /\.js$/).filter((x) => /\bSHOTS\s*=\s*\[/.test(fs.readFileSync(x, 'utf8')))),
    mp4: nimm(a.mp4, path.join(dir, 'final.mp4'), finde(dir, /\.mp4$/).sort((x, y) => fs.statSync(y).size - fs.statSync(x).size)), skript: nimm(path.join(dir, 'skript.txt')),
  };
  const js = f.szene ? fs.readFileSync(f.szene, 'utf8') : '', kopf = f.skript ? Object.fromEntries([...fs.readFileSync(f.skript, 'utf8').matchAll(/^@(\w+)\s*=\s*(.+)$/gm)].map((m) => [m[1], m[2].trim()])) : {};
  return { dateien: f, vo: f.vo ? ausStimme(json(f.vo)) : kopf.voice ? { stimme: kopf.voice, stimmTempo: E.num(kopf.speed) } : null, tl: f.tl ? ausZeiten(json(f.tl)) : null, shots: zaehleShots(js), mp4: f.mp4 ? ausVideo(f.mp4) : null, dreiD: /\/js\/src$/.test(f.szene ? path.dirname(path.resolve(f.szene)) : '') || /\bmakeHat\b|\bstage\('/.test(js) };
}

/* ---------- Rezept ---------- */
// «2026-12-30T17:00» ohne Zone ist Schweizer Zeit.
export function zeitpunkt(t) {
  if (!t) return null; const m = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?$/.exec(t); if (!m || !Number.isFinite(Date.parse(t))) throw new Error(`Zeit «${t}» ist unklar. Beispiel: 2026-12-30T17:00`); if (m[3]) return new Date(t).toISOString();
  const u = Date.parse(t.replace(' ', 'T') + (t.length <= 16 ? ':00Z' : 'Z'));
  const lokal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(u)).replace(' ', 'T');
  return new Date(u - (Date.parse(lokal + 'Z') - u)).toISOString();
}
export function rezept({ dir, args: a = {}, teile, db = null, plan = null, alt = null, now = Date.now() }) {
  const idee = a.idee ? ((db || {}).ideen || {})[a.idee] : null; if (a.idee && db && !idee) throw new Error(`Idee «${a.idee}» gibt es nicht.`);
  const i = idee ? idee.data : {}, title = line(a.titel || (plan && plan.ziel && plan.ziel.title) || i.title); if (!title) throw new Error('Der Titel fehlt: --titel "…" oder --plan plan.json angeben.');
  const text = a.text ? (fs.existsSync(a.text) ? fs.readFileSync(a.text, 'utf8') : a.text) : (plan && plan.ziel && plan.ziel.text) || '', t = teile, v = t.mp4 || {}, laenge = v.laenge || (t.tl || {}).laenge || null;
  const format = a.format || (v.breite && v.hoehe && v.breite > v.hoehe ? 'lang2d' : t.dreiD ? 'short3d' : 'short2d'); if (!FORMATE[format]) throw new Error(`Format «${format}» ist unbekannt. Möglich: ${Object.keys(FORMATE).join(', ')}`);
  const satz = (t.tl || {}).hook || (t.vo || {}).hook || i.hook || null, art = a.art || (/^\s*true story/i.test(text) ? 'wahr' : /^\s*fiction/i.test(text) ? 'erfunden' : i.kind || null);
  if (a.mechanik && !Ln.MECHANIKEN[a.mechanik]) throw new Error(`Mechanik «${a.mechanik}» ist unbekannt. Möglich: ${Object.keys(Ln.MECHANIKEN).join(', ')}`);
  const m = a.mechanik ? { id: a.mechanik, sicher: 'gesetzt' } : i.mechanik ? { id: i.mechanik, sicher: 'gesetzt' } : Ln.mechanikOf(title, `${satz || ''} ${text}`, art), schnitte = t.shots ? t.shots - 1 : null, geplant = zeitpunkt(a.zeit || (plan && plan.ziel && plan.ziel.publishAt));
  const r = { v: 1, quelle: 'produktion', at: new Date(now).toISOString(), ordner: path.basename(path.resolve(dir)), title, hook: satz, mechanik: m.id, sicher: m.sicher, serie: E.seriesOf(title), art, format, laenge, einstellungen: t.shots, schnitteProS: schnitte !== null && laenge ? +(schnitte / laenge).toFixed(2) : null,
    woerter: (t.tl || {}).woerter || (t.vo || {}).woerter || null, woerterProS: (t.tl || {}).woerterProS || null, stimme: (t.vo || {}).stimme || null, stimmTempo: (t.vo || {}).stimmTempo || null, stimmen: (t.vo || {}).stimmen || null, loop: a.loop ? /^(ja|1|true)$/i.test(a.loop) : null, bild: v.breite ? `${v.breite}x${v.hoehe}` : null, fps: v.fps || null, test: a.test || null, ideeId: a.idee || null, geplant, videoId: null, prognose: null };
  // Die Vorhersage zählt nur, wenn sie vor dem Upload feststeht. Darum bleibt eine schon gespeicherte stehen.
  if (alt && alt.prognose && alt.title === title) r.prognose = alt.prognose;
  else if (db && format !== 'lang2d') {
    const d = (c, id) => ((db[c] || {})[id] || {}).data || {}, liste = (c) => Object.entries(db[c] || {}).map(([id, x]) => ({ id, ...x.data }));
    const s = Ln.lernen({ library: d('kanal', 'library').items, analytics: d('kanal', 'analytics'), pub: d('kanal', 'public'), rezepte: liste('rezepte'), tests: liste('tests'), ideen: [{ id: 'dieses', status: 'in Arbeit', title, hook: satz, seconds: laenge, kind: art, mechanik: m.id, merkmale: { stimme: r.stimme, woerterProS: r.woerterProS, schnitteProS: r.schnitteProS, format, loop: r.loop } }] }), p = (s.ideen || {}).dieses;
    if (p) r.prognose = { mitte: p.mitte, von: p.von, bis: p.bis, chance: p.chance, latte: s.latte, at: r.at, zahlenVom: s.zahlenVom };
  }
  return r;
}

export function ziel(dir, name) {
  const direkt = path.join(fs.realpathSync(dir), name); if (safeTarget(direkt)) return direkt;
  const neben = path.join(fs.realpathSync(dir), '.work', name); fs.mkdirSync(path.dirname(neben), { recursive: true }); if (safeTarget(neben)) return neben;
  throw new Error(`${direkt} läge ungeschützt in einem Git-Repo. Anderen Ordner nehmen, zum Beispiel st3d/v3.`);
}
export function argumente(l = process.argv.slice(2)) { const a = {}; l.forEach((x, i) => { if (x.startsWith('--')) a[x.slice(2)] = l[i + 1] === undefined || l[i + 1].startsWith('--') ? 'ja' : l[i + 1]; }); return a; }

function main() {
  const a = argumente(); if (!a.video) { console.error('Aufruf: node rezept.mjs --video st3d/v3 --titel "…" --idee ID --db st3d/.work/db'); process.exit(2); }
  if (!fs.existsSync(a.video)) throw new Error(`Den Ordner ${a.video} gibt es nicht.`);
  const file = ziel(a.video, 'rezept.json'), alt = json(file), db = a.db ? readDb(a.db).db : null, plan = a.plan ? json(a.plan) : null; if (a.plan && !plan) throw new Error(`${a.plan} ist nicht lesbar.`);
  const teile = sammle(a.video, a), r = rezept({ dir: a.video, args: a, teile, db, plan, alt: alt && alt.rezept }), id = (alt && alt.id) || `${(r.geplant || r.at).slice(0, 10)}-${slug(r.title) || r.ordner}`;
  fs.writeFileSync(file, JSON.stringify({ id, rezept: r }, null, 2) + '\n');
  // Fertig zum Speichern in der App: rezepte/<id>, dazu die Idee als «in Arbeit».
  const doc = ziel(a.video, 'rezept-doc.json'), v = db && db.rezepte[id] && db.rezepte[id].version, w = [{ op: 'set', path: 'rezepte/' + id, ...(v ? { ifVersion: v } : {}), file_path: doc }]; fs.writeFileSync(doc, JSON.stringify(r));
  const i = db && a.idee ? db.ideen[a.idee] : null; if (i && i.data.status === 'neu') { const f = ziel(a.video, 'idee-doc.json'); fs.writeFileSync(f, JSON.stringify({ status: 'in Arbeit' })); w.push({ op: 'merge', path: 'ideen/' + a.idee, ifVersion: i.version, file_path: f }); }
  const out = ziel(a.video, 'schreiben.json'); fs.writeFileSync(out, JSON.stringify(w) + '\n');
  const fehlt = [['laenge', 'Länge'], ['einstellungen', 'Einstellungen'], ['woerterProS', 'Sprechtempo'], ['stimme', 'Stimme'], ['geplant', 'Termin (--zeit)'], ['loop', 'Schleife (--loop ja|nein)']].filter(([k]) => r[k] === null).map(([, n]) => n);
  console.log(`REZEPT: ${r.title}\nMechanik ${Ln.mechanikName(r.mechanik)} (Sicherheit ${r.sicher}), ${FORMATE[r.format]}, ${r.laenge ?? '?'} s, ${r.einstellungen ?? '?'} Einstellungen, ${r.schnitteProS ?? '?'} Schnitte und ${r.woerterProS ?? '?'} Wörter pro Sekunde`);
  console.log(r.prognose ? `VORHERSAGE: ${Ln.spanne(r.prognose)} Aufrufe nach 7 Tagen, Chance auf einen Ausbruch etwa ${r.prognose.chance} %` : `VORHERSAGE: keine (${r.format === 'lang2d' ? 'für lange Videos fehlen noch Vergleichswerte' : db ? 'zu wenig Zahlen, oder das Video ist schon veröffentlicht' : 'ohne --db'})`);
  if (['mittel', 'tief'].includes(r.sicher)) console.log('ACHTUNG: Die Mechanik ist geraten. Stimmt sie nicht, mit --mechanik setzen: ' + Object.keys(Ln.MECHANIKEN).join(', '));
  if (fehlt.length) console.log('ACHTUNG: Nicht gefunden: ' + fehlt.join(', '));
  console.log(`BEREIT: ${out} (Inhalt für db_write_files)`);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) { try { main(); } catch (e) { console.error('Abbruch: ' + e.message); process.exit(1); } }
