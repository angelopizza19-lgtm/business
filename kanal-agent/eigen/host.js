/* Verbindet die App mit deinem eigenen Server in Google Apps Script.
   Gibt der App die gleichen Dienste, die sie sonst von Claude bekommt: Speicher und Claude-Antworten. */
(function () {
  'use strict';
  const store = new Map(), subs = new Set();
  let claude = { da: false, usd: 0, deckel: 5 }, geladen = 0;
  const fehler = (e) => { const m = String((e && e.message) || e || 'Fehler').replace(/^(\w*(Error|Exception)): /, '').trim(), c = /\[(\w+)\]/.exec(m); return Object.assign(new Error(m), { code: c ? c[1] : 'server' }); };
  const run = (name, ...args) => new Promise((ok, no) => { google.script.run.withSuccessHandler(ok).withFailureHandler((e) => no(fehler(e)))[name](...args); });
  const klon = (x) => JSON.parse(JSON.stringify(x));
  const objekt = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const mische = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = objekt(v) && objekt(o[k]) ? mische(o[k], v) : v; return o; };

  /* Speicher: sofort anzeigen, dann beim Server sichern. Klappt das nicht, gilt wieder der alte Stand. */
  const teil = (c) => ({ docs: [...store.keys()].filter((k) => k.startsWith(c + '/')).sort().map((k) => ({ id: k.slice(c.length + 1), data: () => klon(store.get(k)) })) });
  const melde = (c) => { for (const s of subs) if (!c || s.c === c) s.f(teil(s.c)); };
  const setze = (pfad, d) => { if (d === undefined) store.delete(pfad); else store.set(pfad, d); melde(pfad.split('/')[0]); };
  async function schreibe(pfad, neu, art, teilstueck) {
    const vorher = store.get(pfad), text = teilstueck === undefined ? '' : JSON.stringify(teilstueck);
    setze(pfad, neu);
    try { await run('speichern', pfad, text, art); } catch (e) { setze(pfad, vorher); throw e; }
  }
  async function laden() {
    const r = JSON.parse(await run('laden'));
    store.clear();
    for (const [k, d] of Object.entries(r.docs)) store.set(k, d);
    claude = r.claude; geladen = Date.now();
    melde();
  }
  const db = {
    doc: (pfad) => ({
      get: async () => ({ exists: store.has(pfad), data: () => klon(store.get(pfad)) }),
      set: (d) => schreibe(pfad, klon(d), 'set', d),
      update: (d) => schreibe(pfad, mische(store.get(pfad) || {}, klon(d)), 'update', d),
      delete: () => schreibe(pfad, undefined, 'delete'),
    }),
    collection: (c) => ({ onSnapshot: (f) => { subs.add({ c, f }); f(teil(c)); } }),
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && geladen && Date.now() - geladen > 10 * 6e4) laden().catch(() => {}); });

  /* Claude über den eigenen Schlüssel. Werkzeuge der App laufen hier, die Anfrage selbst läuft auf dem Server. */
  async function sample(input, o = {}) {
    const messages = typeof input === 'string' ? [{ role: 'user', content: input }] : klon(input);
    const tools = (o.tools || []).map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
    const weg = o.signal ? new Promise((_, no) => { const f = () => no(Object.assign(new Error(''), { code: 'cancelled' })); if (o.signal.aborted) f(); else o.signal.addEventListener('abort', f, { once: true }); }) : null;
    let text = '';
    const sources = [];
    for (let runde = 0; runde < 8; runde++) {
      const antwort = run('frage', JSON.stringify({ messages, tools, web: !!o.webSearch }));
      const r = JSON.parse(await (weg ? Promise.race([antwort, weg]) : antwort));
      claude = r.claude;
      if (r.stop === 'refusal') throw Object.assign(new Error(''), { code: 'refused', text });
      for (const b of r.content) if (b.type === 'text') { text += b.text; for (const q of b.citations || []) if (q.url && !sources.some((s) => s.url === q.url)) sources.push({ url: q.url, title: q.title || '' }); }
      if (o.onText && text) o.onText({ text });
      if (r.stop !== 'tool_use' && r.stop !== 'pause_turn') return { text: text.trim(), sources, truncated: r.stop === 'max_tokens' };
      messages.push({ role: 'assistant', content: r.content });
      if (r.stop === 'tool_use') {
        const ergebnisse = [];
        for (const b of r.content.filter((x) => x.type === 'tool_use')) {
          try { const t = o.tools.find((x) => x.name === b.name); if (!t) throw new Error('Unbekanntes Werkzeug'); const e = await t.execute(b.input || {}); ergebnisse.push({ type: 'tool_result', tool_use_id: b.id, content: typeof e === 'string' ? e : JSON.stringify(e) }); }
          catch (e) { ergebnisse.push({ type: 'tool_result', tool_use_id: b.id, content: String(e.message || 'Fehler'), is_error: true }); }
        }
        messages.push({ role: 'user', content: ergebnisse });
        if (text) text += '\n\n';
      }
    }
    return { text: text.trim(), sources, truncated: true };
  }
  sample.json = async (input, o) => {
    const t = (await sample(input, o)).text, a = t.search(/[[{]/), z = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
    try { return JSON.parse(t.slice(a, z + 1)); } catch { throw Object.assign(new Error(''), { code: 'invalid_json' }); }
  };
  sample.limits = async () => ({ tools: { maxCount: 16 }, webSearch: { maxSearches: 3 } });

  const dienste = { db: async () => { await laden(); return db; }, sample: async () => { if (!geladen) await laden(); return claude.da ? sample : null; } };
  window.KanalHost = {
    use: async (name) => (dienste[name] ? dienste[name]() : null),
    claude: () => claude,
    lauf: async () => { const t = await run('jetzt'); await laden(); return t; },
    suche: async (wort, tage) => { const n = await run('suche', wort, tage); await laden(); return n; },
    kurve: async (id) => JSON.parse(await run('kurve', id)),
    einspielen: async (text) => { const n = await run('einspielen', text); await laden(); return n; },
    schluessel: async (wert, deckel) => { claude = JSON.parse(await run('schluessel', wert, deckel)); return claude; },
  };
})();
