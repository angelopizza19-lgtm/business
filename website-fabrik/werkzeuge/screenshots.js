// Macht von jeder Startseite Bilder für Handy und Desktop: node website-fabrik/werkzeuge/screenshots.js
// Mit "voll" als Argument zusätzlich die ganze Seite und alle Unterseiten (Ordner screens/voll, nicht im Git).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const wurzel = path.join(__dirname, '..'), ausgabe = path.join(wurzel, 'ausgabe'), ziel = path.join(wurzel, 'screens');
const voll = process.argv[2] === 'voll';
const typen = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };

(async () => {
  const server = http.createServer((q, a) => {
    let p = path.join(ausgabe, decodeURIComponent(q.url.split('?')[0]));
    if (p.endsWith(path.sep)) p += 'index.html';
    fs.readFile(p, (f, d) => { a.writeHead(f ? 404 : 200, { 'content-type': typen[path.extname(p)] || 'text/plain', 'content-security-policy': "default-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'none'" }); a.end(d); });
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  const basis = `http://127.0.0.1:${server.address().port}`;
  const sites = ['demos', 'kunden', 'vorschau'].flatMap(a => fs.existsSync(path.join(ausgabe, a)) ? fs.readdirSync(path.join(ausgabe, a), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => `${a}/${e.name}`) : []);
  fs.mkdirSync(path.join(ziel, 'voll'), { recursive: true });
  const browser = await chromium.launch();
  let fehler = 0;
  for (const [art, viewport] of [['handy', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: art === 'handy' ? 2 : 1, isMobile: art === 'handy', hasTouch: art === 'handy' });
    for (const s of sites) {
      const seite = await ctx.newPage(), name = s.replace(/^(demos|kunden)\//, '').replace('/', '-');
      seite.on('console', m => m.type() === 'error' && (fehler++, console.log('FEHLER', s, m.text())));
      seite.on('request', r => r.url().startsWith(basis) || (fehler++, console.log('FREMDE ANFRAGE', s, r.url())));
      for (const u of ['index', 'leistungen', 'ueber-uns', 'kontakt', 'impressum', 'datenschutz']) {
        await seite.goto(`${basis}/${s}/${u}.html`, { waitUntil: 'load' });
        const breit = await seite.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (breit > 0) { fehler++; console.log('ZU BREIT', s, u, art, breit); }
        const klein = await seite.evaluate(() => [...document.querySelectorAll('a,button')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5 && !e.matches('.sprung'); }).map(e => e.textContent.trim()));
        if (klein.length) { fehler++; console.log('KNOPF UNTER 44px', s, u, art, klein); }
        if (u === 'index') await seite.screenshot({ path: path.join(ziel, `${name}-${art}.png`) });
        if (voll) {
          await seite.evaluate(async () => { document.querySelectorAll('img').forEach(i => i.loading = 'eager'); await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
          await seite.screenshot({ path: path.join(ziel, 'voll', `${name}-${u}-${art}.png`), fullPage: true });
        }
      }
      await seite.close();
    }
  }
  await browser.close(); server.close();
  console.log(`${sites.length} Websites fotografiert, ${fehler} Probleme`);
  process.exit(fehler ? 1 : 0);
})();
