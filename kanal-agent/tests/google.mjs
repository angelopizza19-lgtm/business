// Nachgebaute Google-Dienste, damit Code.gs ohne Google-Konto geprüft werden kann. Alle Zahlen und Namen sind erfunden.
import vm from 'node:vm';
import { gzipSync, gunzipSync } from 'node:zlib';
import { baue } from '../eigen/bau.mjs';

export const OWN = 'UC' + 'a'.repeat(22), ZWEIT = 'UC' + 'z'.repeat(22), BOB = 'UC' + 'b'.repeat(22);
export const vid = (p, i) => p + String(i).padStart(10, '0');
export function google({ kanal = '', mein = OWN, jetzt = Date.now(), claude = null, props = {} } = {}) {
  const t = { jetzt, props: new Map(Object.entries(props)), rufe: [], trigger: [], log: [], gesperrt: false, kaputt: {}, claude, offen: 0 };
  const vor = (tage) => new Date(t.jetzt - tage * 864e5).toISOString();
  const V = {}, neu = (id, c, title, tage, views, extra = {}) => { V[id] = { id, c, title, at: vor(tage), views, likes: Math.round(views / 50), dauer: 'PT34S', privacy: 'public', ...extra }; };
  for (let i = 0; i < 55; i++) neu(vid('e', i), OWN, i % 3 ? `I Got Stuck in Place ${i}` : `In This Town, Nobody Says ${i}`, i + 0.5, 1000 + ((i * 37) % 400), { dauer: `PT${24 + (i % 5) * 6}S` });
  neu(vid('p', 1), OWN, 'Planned Story', 0.1, 0, { privacy: 'private', publishAt: vor(-1) });
  for (let i = 0; i < 12; i++) neu(vid('b', i), BOB, 'Bob Story ' + i, 3 + i, i === 2 ? 90000 : 1000 + i);
  for (let i = 0; i < 6; i++) neu(vid('s', i), 'UC' + String(i).repeat(22), 'Found ' + i, 5, 5e5);
  const K = { [OWN]: ['Testkanal', '@testkanal'], [ZWEIT]: ['Zweitkanal', '@zweitkanal'], [BOB]: ['Bob', '@bob'] };
  const eins = (n) => { t.rufe.push(n); if (t.kaputt[n]) throw new Error(t.kaputt[n]); };
  const kanalObj = (id) => (K[id] ? { id, snippet: { title: K[id][0], customUrl: K[id][1], publishedAt: '2026-10-01T10:00:00Z' }, statistics: { subscriberCount: '74', viewCount: '67000', videoCount: '55' }, contentDetails: { relatedPlaylists: { uploads: 'UU' + id.slice(2) } } } : null);
  const api = {
    YouTube: {
      Channels: { list: (teile, p) => { eins('Channels.list'); const id = p.mine ? mein : p.id || Object.keys(K).find((k) => K[k][1] === p.forHandle); const c = kanalObj(id); return { items: c ? [c] : [] }; } },
      PlaylistItems: { list: (teile, p) => { eins('PlaylistItems.list'); if (p.maxResults < 1 || p.maxResults > 50) throw new Error('invalid maxResults');
        const shorts = p.playlistId.startsWith('UUSH'), c = 'UC' + p.playlistId.slice(shorts ? 4 : 2), alle = Object.values(V).filter((v) => v.c === c && (v.privacy === 'public' || c === mein)).sort((a, b) => (a.at < b.at ? 1 : -1)), ab = Number(p.pageToken || 0);
        if (shorts && c === BOB) throw new Error('API call to youtube.playlistItems.list failed with error: The playlist identified with the request\'s playlistId parameter cannot be found.');
        return { items: alle.slice(ab, ab + p.maxResults).map((v) => ({ contentDetails: { videoId: v.id } })), ...(ab + p.maxResults < alle.length ? { nextPageToken: String(ab + p.maxResults) } : {}) }; } },
      Videos: { list: (teile, p) => { eins('Videos.list'); const ids = p.id.split(','); if (ids.length > 50) throw new Error('too many ids'); return { items: ids.map((i) => V[i]).filter(Boolean).map((v) => ({ id: v.id, snippet: { title: v.title, channelTitle: (K[v.c] || ['Fremd'])[0], channelId: v.c, publishedAt: v.at }, contentDetails: { duration: v.dauer }, statistics: { viewCount: String(v.views), likeCount: String(v.likes) }, status: { privacyStatus: v.privacy, ...(v.publishAt ? { publishAt: v.publishAt } : {}) } })) }; } },
      Search: { list: (teile, p) => { eins('Search.list'); t.letzteSuche = p; return { items: Object.values(V).filter((v) => v.id[0] === 's').map((v) => ({ id: { videoId: v.id } })) }; } },
    },
    YouTubeAnalytics: { Reports: { query: (p) => {
      eins('Reports.query'); if (p.ids !== 'channel==' + mein) throw new Error('API call to youtubeAnalytics.reports.query failed with error: Forbidden');
      if (p.dimensions === 'video') { if (!p.sort || p.maxResults > 200) throw new Error('invalid'); const m = p.metrics.split(',');
        return { columnHeaders: ['video', ...m].map((name) => ({ name })), rows: p.startIndex > 1 ? [] : Object.values(V).filter((v) => v.c === mein && v.views).map((v) => [v.id, ...m.map((k) => ({ views: v.views - 20, engagedViews: Math.round(v.views * 0.6), averageViewPercentage: 80 + (v.views % 40), averageViewDuration: 27, estimatedMinutesWatched: 400, subscribersGained: 2, likes: v.likes, comments: 1, shares: 1 })[k])]) }; }
      if (p.dimensions === 'day') return { rows: Array.from({ length: 30 }, (_, i) => [new Date(t.jetzt - (32 - i) * 864e5).toISOString().slice(0, 10), 1000 + i, 600 + i, 3, 1]) };
      if (p.dimensions === 'elapsedVideoTimeRatio') return { rows: Array.from({ length: 100 }, (_, i) => [(i + 1) / 100, 1.2 - i * 0.004 - (i > 50 ? 0.25 : 0)]) };
      throw new Error('unbekannter Bericht'); } } },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => t.props.get(k) ?? null, getProperties: () => Object.fromEntries(t.props), deleteProperty: (k) => { t.props.delete(k); },
      setProperty: (k, v) => { api._setze({ [k]: v }); }, setProperties: (o) => { api._setze(o); } }) },
    _setze: (o) => { for (const [k, v] of Object.entries(o)) { if (Buffer.byteLength(v) > 9216) throw new Error('Argument too large: value'); t.props.set(k, String(v)); } if ([...t.props].reduce((s, [k, v]) => s + k.length + Buffer.byteLength(v), 0) > 512000) throw new Error('You have exceeded the property storage quota.'); },
    LockService: { getScriptLock: () => ({ waitLock: () => { if (t.offen) throw new Error('Lock timeout'); t.offen++; }, releaseLock: () => { t.offen--; } }) },
    ScriptApp: { AuthMode: { FULL: 'FULL' }, requireAllScopes: (m) => { if (m !== 'FULL') throw new Error('AuthMode'); t.rufe.push('requireAllScopes'); }, getProjectTriggers: () => t.trigger.map((n) => ({ getHandlerFunction: () => n })), invalidateAuth: () => { t.rufe.push('invalidateAuth'); },
      newTrigger: (n) => { const b = new Proxy({}, { get: (_, k) => (k === 'create' ? () => t.trigger.push(n) : () => b) }); return b; } },
    Utilities: { formatDate: (d, tz, f) => { if (f !== 'yyyy-MM-dd') throw new Error('Format'); return new Intl.DateTimeFormat('sv-SE', { timeZone: tz }).format(d); },
      newBlob: (x) => { const b = typeof x === 'string' ? Buffer.from(x) : Buffer.from(x); return { b, getBytes: () => [...b].map((n) => (n > 127 ? n - 256 : n)), getDataAsString: () => b.toString() }; },
      gzip: (x) => api.Utilities.newBlob(gzipSync(x.b)), ungzip: (x) => api.Utilities.newBlob(gunzipSync(x.b)), base64Encode: (x) => Buffer.from(x.map((n) => n & 255)).toString('base64'), base64Decode: (x) => [...Buffer.from(x, 'base64')] },
    UrlFetchApp: { fetch: (url, p) => { t.rufe.push('fetch'); const r = t.claude(url, p, JSON.parse(p.payload)); return { getResponseCode: () => r.code || 200, getContentText: () => JSON.stringify(r.body) }; } },
    HtmlService: { createHtmlOutputFromFile: (n) => { const o = { datei: n, setTitle: (x) => { o.titel = x; return o; }, addMetaTag: (a, b) => { o[a] = b; return o; } }; return o; } },
    console: { log: (x) => t.log.push(x), warn: (x) => t.log.push(x) },
  };
  class Uhr extends Date { constructor(...a) { if (a.length) super(...a); else super(t.jetzt); } static now() { return t.jetzt; } }
  const ctx = vm.createContext({ ...api, Date: Uhr, Intl });
  vm.runInContext(baue(kanal)['Code.gs'], ctx, { filename: 'Code.gs' });
  const docs = () => JSON.parse(vm.runInContext('laden()', ctx)).docs;
  // Wie google.script.run: nur öffentliche Funktionen, nur einfache Werte.
  const run = (name, ...a) => { if (name.endsWith('_') || typeof ctx[name] !== 'function') throw new Error('Script function not found: ' + name); const r = ctx[name](...JSON.parse(JSON.stringify(a))); return r === undefined ? null : r; };
  return { t, ctx, run, docs, V };
}
