// Alle Zahlen, Titel und Kanäle hier sind erfunden. Braucht Playwright mit Chromium, sonst wird übersprungen.
// Bilder zum Ansehen: BILDER=ordner node --test tests/oberflaeche.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const R = createRequire(import.meta.url), L = R('../app/lernen.js'), APP = fileURLToPath(new URL('../app/', import.meta.url));
let pw = null; try { pw = R('playwright'); } catch { /* nicht installiert */ }

const NOW = Date.now(), H = 36e5, ago = (h) => new Date(NOW - h * H).toISOString();
export function daten({ stand = true } = {}) {
  let z = 5; const r = () => (z = (z * 16807) % 2147483647) / 2147483647, kurve = (h) => Math.exp(-L.reife([]).at(h).m), library = {}, rows = {}, reihe = {}, analytics = {};
  const art = { v: ['In This Town, WHISTLING Is ILLEGAL 🎵', 9000], g: ['I Got Locked in a Giant Library for 3 Days', 1000], h: ['In This Town, Every WISH Costs a Tooth', 1300], s: ['In This Town, Everyone Hears Your SECRETS 🤫', 5200], l: ['In This Town, Every Chair Is ALIVE', 1100] };
  [...'gggghggglgghggglghglv', ...'sghvsglvhv', 's'].forEach((k, i, all) => {
    const id = 'v' + String(i).padStart(10, '0'), alter = 7 + (all.length - 1 - i) * 12, end = art[k][1] * Math.exp((r() - 0.5) * 0.9) * (i === all.length - 1 ? 4 : 1), bei = (h) => Math.round(end * kurve(h));
    library[id] = { title: art[k][0].replace(/( \p{Extended_Pictographic}|$)/u, ` ${i + 1}$1`), publishedAt: ago(alter), durationS: 18 + (i * 5) % 19 }; rows[id] = { views: bei(alter), likes: 9 + i, days: {} }; reihe[id] = [8, 20, 44, 92, alter].filter((h) => h <= alter).map((h) => [h, bei(h)]);
    if (alter > 90) analytics[id] = { views: bei(alter), engagedViews: Math.round(bei(alter) * 0.6), averageViewDuration: 17, averageViewPercentage: 70 + i, subscribersGained: i % 4 };
  });
  const pub = { asOf: ago(0.2), genau: true, rows, reihe }, ideen = { a: { title: 'In This Town, Yawning Is ILLEGAL 🥱', hook: 'In this town, yawning is illegal.', story: 'Alle halten sich den Mund zu. Dann kommt ein sehr langweiliger Lehrer.', why: 'Verbot im Alltag', status: 'neu', at: ago(5), seconds: 24, kind: 'erfunden' }, b: { title: 'In This Town, Your LIES Are Loud', hook: 'In this town, every lie makes a noise.', story: 'Der Held lügt im Bus.', status: 'in Arbeit', at: ago(30), seconds: 26 }, c: { title: 'She Waved at the Same Cloud 300 Times', hook: 'She waved again.', story: 'Eine Wolke winkt zurück.', status: 'neu', at: ago(50), seconds: 25 } };
  const s = L.lernen({ library, analytics: { rows: analytics }, pub, ideen: Object.entries(ideen).map(([id, x]) => ({ id, ...x })), rezepte: [{ quelle: 'produktion', title: library.v0000000024.title, prognose: { mitte: 3000, von: 1200, bis: 7600 } }] });
  return { kanal: { meta: { title: 'Testkanal', handle: '@test', channelId: 'UC' + 'a'.repeat(22), subs: 123, views: 98765, videos: 32, asOf: ago(0.2) }, library: { items: library }, public: pub, analytics: { asOf: ago(20), rows: analytics } }, verlauf: { a: { date: ago(48).slice(0, 10), subs: 110, views: 80000 }, b: { date: ago(24).slice(0, 10), subs: 118, views: 90000 }, c: { date: ago(1).slice(0, 10), subs: 123, views: 98765 } }, ideen,
    agent: { status: { lastRun: ago(0.2), youtube: 'ok', log: [{ at: ago(0.2), text: 'Öffentliche Zahlen für 15 eigene Videos gelesen.' }] } }, berichte: { x: { at: ago(0.1), by: 'agent', text: '## Das Wichtigste\nTest.' } }, regeln: { r: { text: 'Keine Schlussfrage.' } }, ...(stand ? { lernen: { stand: s } } : {}) };
}
const HOST = (docs) => {
  const db = docs, hoerer = {}, melde = (c) => (hoerer[c] || []).forEach((f) => f({ docs: Object.entries(db[c] || {}).map(([id, d]) => ({ id, data: () => structuredClone(d) })) })), mische = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? mische({ ...a[k] }, v) : v; return a; };
  window.schrieb = []; const speicher = { collection: (c) => ({ onSnapshot: (f) => { (hoerer[c] = hoerer[c] || []).push(f); setTimeout(() => melde(c), 5); } }), doc: (p) => { const [c, id] = p.split('/'); db[c] = db[c] || {}; return { get: async () => ({ exists: id in db[c], data: () => db[c][id] }), set: async (d) => { db[c][id] = d; window.schrieb.push([p, d]); melde(c); }, update: async (d) => { db[c][id] = mische({ ...db[c][id] }, d); window.schrieb.push([p, d]); melde(c); }, delete: async () => { delete db[c][id]; melde(c); } }; } };
  window.claude = { use: async (n) => { if (n === 'db') return speicher; throw new Error('nicht da'); } };
};
async function seite(b, docs, { breite = 390, dunkel = false } = {}) {
  const srv = http.createServer((q, a) => { const f = path.join(APP, path.basename(new URL(q.url, 'http://x').pathname) || 'index.html'); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] }); a.end(fs.readFileSync(f)); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); srv.unref(); const url = `http://127.0.0.1:${srv.address().port}/index.html`, p = await b.newPage({ viewport: { width: breite, height: breite < 600 ? 844 : 900 }, colorScheme: dunkel ? 'dark' : 'light' }), fehler = [];
  p.on('pageerror', (e) => fehler.push(String(e))); await p.route(/^https:/, (r) => r.abort()); await p.addInitScript(HOST, docs); await p.goto(url + '#produktion');
  return { p, fehler, url, zu: async () => { await p.close(); srv.closeAllConnections(); srv.close(); } };
}
const bild = async (p, name) => { if (process.env.BILDER) { fs.mkdirSync(process.env.BILDER, { recursive: true }); await p.screenshot({ path: path.join(process.env.BILDER, name + '.png'), fullPage: true }); } };

test('Bereich «Produktion» auf Handy und Computer', { skip: !pw && 'Playwright fehlt' }, async () => {
  const b = await pw.chromium.launch();
  try {
    for (const [name, o] of [['handy', {}], ['computer', { breite: 1280 }], ['dunkel', { dunkel: true }]]) {
      const { p, fehler, zu } = await seite(b, daten(), o); await p.waitForSelector('#p-karten .card'); await p.waitForTimeout(150); await bild(p, 'produktion-' + name);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nichts ragt seitlich heraus'); assert.deepEqual(fehler, []);
      const text = await p.innerText('#s-produktion'); assert.match(text, /Jetzt nachlegen/); assert.match(text, /Gelernt aus 32 Videos/); assert.match(text, /Chance auf einen Ausbruch/); assert.match(text, /Vor dem Upload gespeichert/); assert.match(text, /Eingesperrt am Traumort/); assert.doesNotMatch(text, /undefined|NaN|null|ß/); assert.ok(await p.locator('#p-karten .card').count() >= 2);
      await p.evaluate(() => { location.hash = 'ueberblick'; }); await p.waitForSelector('#u-weiter:not([hidden])'); assert.match(await p.innerText('#u-weiter'), /Jetzt nachlegen/); assert.match(await p.innerText('#u-tun'), /^Als Nächstes: «In This Town, Your LIES Are Loud»/); await p.waitForTimeout(150); await bild(p, 'ueberblick-' + name); await p.click('#u-weiter button'); await p.waitForSelector('#s-produktion', { state: 'visible' });
      await p.evaluate(() => { location.hash = 'ideen'; }); await p.waitForSelector('#i-liste .card'); assert.match(await p.innerText('#i-liste'), /Alltägliches ist verboten: .* Aufrufe erwartet/); await bild(p, 'ideen-' + name); await zu();
    }
  } finally { await b.close(); }
});
test('ohne gespeichertes Lernen rechnet die App selbst, die Mechanik lässt sich ändern', { skip: !pw && 'Playwright fehlt' }, async () => {
  const b = await pw.chromium.launch();
  try {
    const { p, fehler, zu } = await seite(b, daten({ stand: false }), { breite: 1280 }); await p.waitForSelector('#p-karten .card', { timeout: 20000 });
    await p.click('#p-jung-body .link >> nth=0'); await p.waitForSelector('#dlg[open]'); assert.match(await p.innerText('#d-mechanik'), /automatisch: Geheimes wird sichtbar/); await bild(p, 'detail');
    await p.selectOption('#d-mechanik', 'haken'); await p.click('#d-form button'); await p.waitForFunction(() => window.schrieb.length > 0); const w = await p.evaluate(() => window.schrieb[0]); assert.equal(w[0], 'kanal/library'); assert.equal(Object.values(w[1].items)[0].mechanik, 'haken');
    await p.waitForFunction(() => /Wunsch mit Haken/.test(document.querySelector('#p-jung-body tr').innerText), null, { timeout: 20000 }); assert.deepEqual(fehler, []); await zu();
    const leer = await seite(b, { kanal: { meta: { title: 'T' } } }); await leer.p.waitForFunction(() => /Erst 0 Shorts/.test(document.body.innerText), null, { timeout: 20000 }); assert.deepEqual(leer.fehler, []); await leer.zu();
  } finally { await b.close(); }
});
