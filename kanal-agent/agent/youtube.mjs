/* Öffentliche YouTube-Zahlen ohne Anmeldung und ohne Credits: RSS-Listen, sonst die öffentliche Kanalseite (gerundet).
   Wird vom Tageslauf und vom Verbinder zu Stick Tales benutzt. */
import { createRequire } from 'node:module';
const E = createRequire(import.meta.url)('../app/engine.js');

export const FEED = 'https://www.youtube.com/feeds/videos.xml?';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();

/* ---------- Abrufen ---------- */
// YouTube antwortet manchmal minutenlang mit 503, 500 oder 404. Darum wachsen die Pausen, und «Retry-After» wird beachtet.
const WARTEN = [0, 1, 3, 8, 20];
export async function get(url, { tries = 3, pause = 1500, fetcher = fetch, bis = Infinity } = {}) {
  let last;
  const hole = (u) => fetcher(u, { redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; rss-reader)', 'accept-language': 'en' } });
  for (let i = 0; i < tries; i++) {
    if (i) { const w = pause && Math.max(pause * WARTEN[Math.min(i, 4)], Math.min(last.nach || 0, 90) * 1000); if (Date.now() + w > bis) break; await wait(w); }
    try {
      let r = await hole(url), ort = url;
      for (let k = 0; k < 3 && r.status >= 300 && r.status < 400; k++) {
        const z = new URL((r.headers && r.headers.get('location')) || '', ort);
        // Eine Weiterleitung weg von YouTube ist die Bot-Prüfung. Die wird nicht umgangen, sondern gemeldet.
        if (z.protocol !== 'https:' || !/(^|\.)youtube\.com$/.test(z.hostname)) throw Object.assign(new Error('YouTube verlangt eine Prüfung im Browser'), { status: r.status, pruefung: true });
        ort = z.href; r = await hole(ort);
      }
      if (r.ok) return await r.text();
      last = Object.assign(new Error(`HTTP ${r.status}`), { status: r.status, nach: +((r.headers && r.headers.get('retry-after')) || 0) || 0 });
      if (r.status === 401 || r.status === 403) break;
    } catch (e) { last = e; if (e.pruefung || /allowlist|403|ERR_PROXY|tunnel/i.test(String(e.cause || e))) break; }
  }
  throw last;
}

/* ---------- RSS ---------- */
export function parseFeed(xml) {
  const pick = (s, re) => { const m = re.exec(s); return m ? decode(m[1]) : null; }, head = xml.split('<entry>')[0];
  return { name: pick(head, /<author>\s*<name>([\s\S]*?)<\/name>/) || pick(head, /<title>([\s\S]*?)<\/title>/),
    videos: xml.split('<entry>').slice(1).map((e) => ({ id: pick(e, /<yt:videoId>([\w-]{11})<\/yt:videoId>/), title: pick(e, /<title>([\s\S]*?)<\/title>/), publishedAt: pick(e, /<published>([\s\S]*?)<\/published>/),
      views: E.num(pick(e, /<media:statistics views="(\d+)"/)), likes: E.num(pick(e, /<media:starRating count="(\d+)"/)), channel: pick(e, /<author>\s*<name>([\s\S]*?)<\/name>/),
      desc: (pick(e, /<media:description>([\s\S]*?)<\/media:description>/) || '').slice(0, 300) || null, lang: /<link[^>]+href="[^"]*\/watch\?/.test(e) })).filter((v) => v.id) };
}
export async function shorts(channelId, opt) {
  // UUSH… ist die Shorts-Liste eines Kanals. Gibt es sie nicht, gilt der ganze Kanal.
  try { const f = parseFeed(await get(`${FEED}playlist_id=UUSH${channelId.slice(2)}`, { ...opt, tries: 2 })); if (f.videos.length) return { ...f, onlyShorts: true }; } catch (e) { if (!e.status || e.pruefung) throw e; }
  return { ...parseFeed(await get(`${FEED}channel_id=${channelId}`, opt)), onlyShorts: false };
}
export async function resolveHandle(handle, opt) {
  const html = await get(`https://www.youtube.com/${encodeURIComponent(handle).replace('%40', '@')}`, opt);
  const m = /feeds\/videos\.xml\?channel_id=(UC[\w-]{22})/.exec(html) || /youtube\.com\/channel\/(UC[\w-]{22})/.exec(html);
  if (!m) throw new Error('Kanal nicht gefunden');
  return m[1];
}

/* ---------- Öffentliche Kanalseite ---------- */
// «1.4K views», «23 thousand views», «12,345 views», «No views». Mit K, M oder B ist die Zahl abgerundet.
export function zahlAus(text) {
  if (/^\s*no\b/i.test(text || '')) return { n: 0, gerundet: false };
  const m = /(\d[\d.,]*)\s*(k|m|b|thousand|million|billion)?\b/i.exec(text || ''); if (!m) return null;
  const f = { k: 1e3, t: 1e3, m: 1e6, b: 1e9 }[(m[2] || '')[0]?.toLowerCase()] || 1, n = f === 1 ? +m[1].replace(/[.,]/g, '') : +m[1].replace(',', '.') * f;
  return Number.isFinite(n) ? { n: Math.round(n), gerundet: f > 1 } : null;
}
const suche = (o, k, out = []) => { if (o && typeof o === 'object') { if (o[k]) out.push(o[k]); for (const v of Object.values(o)) suche(v, k, out); } return out; };
export function parseSeite(html) {
  const m = /ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/.exec(html); let j; try { j = JSON.parse(m[1]); } catch { return null; }
  const labels = (o) => suche(o, 'accessibilityLabel').filter((c) => typeof c === 'string'), videos = [], da = new Set(), dazu = (id, title, text, lang, laenge) => { const z = zahlAus(text); if (!/^[\w-]{11}$/.test(id || '') || !title || !z || da.has(id)) return; da.add(id); videos.push({ id, title, views: z.n, gerundet: z.gerundet, likes: null, publishedAt: null, lang, ...(laenge ? { length: E.seconds(laenge) } : {}) }); };
  for (const l of suche(j, 'shortsLockupViewModel')) { const a = /^([\s\S]*), ([^,]*(?:,\d{3})*[^,]*) views? - play short$/i.exec(l.accessibilityText || ''); if (a) dazu(String(l.entityId || '').slice(-11), a[1], a[2], false); }
  for (const l of suche(j, 'lockupViewModel')) if (l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') { const x = (l.metadata || {}).lockupMetadataViewModel || {}, t = labels(x).find((c) => /\bviews?$/i.test(c)), d = suche(l, 'thumbnailBadgeViewModel').map((b) => b.text).find((c) => /^[\d:]+$/.test(c || '')); dazu(l.contentId, (x.title || {}).content, t, true, d); }
  const about = suche(j, 'aboutChannelViewModel')[0] || {}, kopf = suche(j, 'pageHeaderViewModel')[0], kopfText = kopf ? labels(kopf).join(' | ') : '', zahl = (t) => (t ? zahlAus(t) : null), teil = (re) => (re.exec(kopfText) || [])[1];
  return { videos, subs: zahl(about.subscriberCountText || teil(/(\d[\d.,]* ?\w*) subscribers?/i)), views: zahl(about.viewCountText), anzahl: zahl(about.videoCountText || teil(/(\d[\d.,]* ?\w*) videos?\b/i)) };
}
const seite = async (id, tab, opt) => { const s = parseSeite(await get(`https://www.youtube.com/channel/${id}/${tab}`, { ...opt, tries: 2 })); if (!s) throw new Error('Kanalseite nicht lesbar'); return s; };
// Abos, Aufrufe und Anzahl Videos stehen auf der Info-Seite. Das ersetzt vidIQ für den täglichen Kanalstand.
export const kanalstand = (id, opt) => seite(id, 'about', opt);

/* ---------- Eigene Videos: jede Quelle versuchen, bis eine antwortet ---------- */
export async function eigeneRss(id, opt) {
  const rest = id.slice(2), out = { videos: [], quelle: null, fehler: [] }, alle = new Map(), nimm = async (q, tries) => { for (const v of parseFeed(await get(FEED + q, { ...opt, tries })).videos) if (!alle.has(v.id)) alle.set(v.id, v); };
  for (const [name, q] of [['Kanalliste', 'channel_id=' + id], ['Uploads', 'playlist_id=UU' + rest], ['Shorts-Liste', 'playlist_id=UUSH' + rest]]) {
    try { await nimm(q, 3); out.quelle = 'rss'; out.liste = name; break; } catch (e) { out.fehler.push({ name, text: e.message, status: e.status || null, pruefung: !!e.pruefung }); if (e.pruefung) break; }
  }
  // Die beliebtesten Shorts liefern genaue Zahlen und Daten für ältere Videos, die in der normalen Liste fehlen.
  if (out.quelle) for (const q of ['UUPS', ...(out.liste === 'Shorts-Liste' ? ['UULF'] : [])]) try { await nimm(`playlist_id=${q}${rest}`, 1); } catch { /* gibt es nicht bei jedem Kanal */ }
  out.videos = [...alle.values()]; return out;
}
export async function eigeneSeite(id, opt) {
  const out = { videos: [], quelle: null, fehler: [] };
  for (const tab of ['shorts', 'videos']) try { const s = await seite(id, tab, opt); for (const v of s.videos) if (!out.videos.some((x) => x.id === v.id)) out.videos.push(v); if (s.videos.length) out.quelle = 'seite'; } catch (e) { out.fehler.push({ name: `Kanalseite /${tab}`, text: e.message, status: e.status || null, pruefung: !!e.pruefung }); if (e.pruefung) break; }
  return out;
}
