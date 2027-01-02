// Baut aus dem Quelltext die Dateien, die in Google Apps Script eingefügt werden, und die Einrichtungsseite.
//   node eigen/bau.mjs [@kanal] [Adresse der App in Claude]     -> eigen/fertig/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const hier = fileURLToPath(new URL('.', import.meta.url)), lies = (p) => readFileSync(hier + p, 'utf8');

function einmal(text, alt, neu) {
  if (text.split(alt).length !== 2) throw new Error('Nicht genau einmal gefunden: ' + String(alt).slice(0, 80));
  return text.replace(alt, () => neu);
}
// Apps Script hält «//» in Vorlagentexten einer HTML-Datei für einen Kommentar. In Adressen hilft «:/\/», das bedeutet in JavaScript das Gleiche.
const skript = (js) => {
  const s = js.replace(/:\/\//g, ':/\\/');
  if (/<\/script|<!--/i.test(s)) throw new Error('Der Quelltext würde das Skript vorzeitig beenden.');
  new Function(s);
  return `<script>\n${s}</script>`;
};
export function baue(kanal = '') {
  if (!/^@?[\w.\-]{0,60}$/.test(kanal)) throw new Error('Ungültiger Kanalname');
  const engine = lies('../app/engine.js');
  let html = lies('../app/index.html');
  html = einmal(html, '<link rel="stylesheet" href="style.css">', `<style>\n${lies('../app/style.css')}</style>`);
  html = html.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/<script type="module">[\s\S]*?<\/script>\n/, '');
  html = einmal(html, '<script src="engine.js"></script>\n<script src="lernen.js"></script>\n<script src="app.js"></script>', [engine, lies('../app/lernen.js'), lies('host.js'), lies('../app/app.js')].map(skript).join('\n'));
  const code = einmal(lies('server.js'), "const KANAL = '';", `const KANAL = '${kanal}';`) + '\n/* ---------- Rechenkern, der gleiche wie in der App ---------- */\n' + engine;
  return { 'Code.gs': code, 'Index.html': html, 'appsscript.json': lies('appsscript.json') };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = baue(process.argv[2] || '');
  mkdirSync(hier + 'fertig', { recursive: true });
  for (const [n, t] of Object.entries(f)) { writeFileSync(hier + 'fertig/' + n, t); console.log(n, Math.round(t.length / 1024) + ' KB'); }
  // Einrichtungsseite: lädt die drei Texte daneben und kopiert sie auf Knopfdruck.
  mkdirSync(hier + 'fertig/seite', { recursive: true });
  let seite = lies('einrichten.html');
  if (process.argv[3]) seite = seite.replace('href="#app"', `href="${process.argv[3]}"`);
  for (const [n, t] of [['index.html', seite], ['code.txt', f['Code.gs']], ['app.txt', f['Index.html']], ['rechte.txt', f['appsscript.json']]]) writeFileSync(hier + 'fertig/seite/' + n, t);
}
