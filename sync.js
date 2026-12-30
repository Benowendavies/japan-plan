// Syncs a plan between phones through a Firebase Realtime Database.
// Every value is encrypted on the phone with a key made from the passcode, and the plan's address is
// also made from the passcode, so the database never holds anything readable.
const Sync = {
  un: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
  b64: u => { let s = ''; for (const b of new Uint8Array(u)) s += String.fromCharCode(b); return btoa(s); },
  async keys(code) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('japan-plan-room-v1'), iterations: 600000 }, k, 384));
    return { room: [...bits.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  },
  async enc(key, v) { const iv = crypto.getRandomValues(new Uint8Array(12)); return Sync.b64(iv) + '.' + Sync.b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(v)))); },
  async dec(key, s) { const [i, d] = s.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Sync.un(i) }, key, Sync.un(d)))); }
};
// base = what the group has, queue = changes on this phone that haven't been sent yet.
function syncStore(url, code, status) {
  const LS = 'japan-plan-sync-v1', DEAD = '_x';
  let s = { base: {}, queue: {} }; try { s = { ...s, ...JSON.parse(localStorage.getItem(LS)) }; } catch {}
  if (s.code !== code) s = { code, base: {}, queue: {} };
  const watchers = {}; let keys, es, sending = false, retry, chain = Promise.resolve(), ready = false, last = 0, wait = 1000;
  const keep = () => { try { localStorage.setItem(LS, JSON.stringify(s)); } catch { status('full'); } };
  const view = () => { const o = {}; for (const src of [s.base, s.queue]) for (const p in src) o[p] = { ...o[p], ...src[p] }; for (const p in o) if (o[p][DEAD]) delete o[p]; else delete o[p][DEAD]; return o; };
  const emit = () => { const v = view(), by = {}; for (const c in watchers) by[c] = {}; for (const p in v) { const [c, id] = p.split('/'); if (by[c]) by[c][id] = v[p]; } for (const c in watchers) watchers[c](by[c]); };
  const root = () => `${url.replace(/\/+$/, '')}/plans/${keys.room}`;
  const tell = () => status(Object.keys(s.queue).length ? (ready && navigator.onLine ? 'sending' : 'offline') : ready ? 'live' : 'offline');

  async function send() {
    if (sending || !keys || !Object.keys(s.queue).length) return tell();
    sending = true; tell(); const sent = JSON.parse(JSON.stringify(s.queue)), body = {};
    try {
      for (const p in sent) for (const f in sent[p]) body[p.replace('/', '~') + '/' + f] = sent[p][f] === null ? null : f === DEAD ? 1 : await Sync.enc(keys.key, sent[p][f]);
      const r = await fetch(root() + '/docs.json?print=silent', { method: 'PATCH', body: JSON.stringify(body) });
      if (!r.ok) throw Error('sync ' + r.status);
      for (const p in sent) {
        s.base[p] = { ...s.base[p], ...sent[p] }; if (s.base[p][DEAD] === null) delete s.base[p][DEAD];
        for (const f in sent[p]) if (s.queue[p] && JSON.stringify(s.queue[p][f]) === JSON.stringify(sent[p][f])) delete s.queue[p][f];
        if (s.queue[p] && !Object.keys(s.queue[p]).length) delete s.queue[p];
      }
      keep(); wait = 1000; sending = false; Object.keys(s.queue).length ? send() : tell();
    } catch (e) { console.warn(e); sending = false; status('offline'); clearTimeout(retry); retry = setTimeout(send, wait = Math.min(wait * 2, 60000)); }
  }
  async function apply(kind, { path, data }) {
    const parts = path.split('/').filter(Boolean), docs = {}; let whole = false;
    if (!parts.length) { whole = kind === 'put'; for (const k in data || {}) { const [d, f] = k.split('/'); if (f) (docs[d] ||= {})[f] = data[k]; else docs[d] = data[k]; } }
    else if (parts.length === 1) { docs[parts[0]] = data; } else docs[parts[0]] = { [parts[1]]: data };
    const next = whole ? {} : s.base, partial = kind === 'patch' || parts.length > 1;
    for (const d in docs) {
      const p = d.replace('~', '/'), src = docs[d]; if (src === null) { delete next[p]; continue; }
      const o = partial ? { ...s.base[p] } : {};
      for (const f in src) { if (src[f] === null) delete o[f]; else if (f === DEAD) o[f] = 1; else try { o[f] = await Sync.dec(keys.key, src[f]); } catch { console.warn('unreadable value', p, f); } }
      next[p] = o;
    }
    s.base = next; keep(); emit();
  }
  function listen() {
    if (!keys) return; es?.close(); last = Date.now();
    es = new EventSource(root() + '/docs.json');
    for (const kind of ['put', 'patch']) es.addEventListener(kind, e => { last = Date.now(); const m = JSON.parse(e.data); chain = chain.then(() => apply(kind, m)).then(() => { ready = true; send(); }).catch(console.warn); });
    es.addEventListener('keep-alive', () => last = Date.now());
    es.onerror = () => { ready = false; tell(); };
    es.addEventListener('cancel', () => { ready = false; status('refused'); });
  }
  const wake = () => { if (!document.hidden && keys) { if (!ready || es?.readyState === 2 || Date.now() - last > 45000) listen(); send(); } };
  addEventListener('online', wake); addEventListener('offline', () => { ready = false; tell(); });
  document.addEventListener('visibilitychange', wake); addEventListener('pageshow', wake); setInterval(wake, 30000);

  const queue = (p, d) => { s.queue[p] = { ...s.queue[p], ...d }; keep(); send(); };
  return {
    has: () => Object.keys(view()).some(p => p.startsWith('days/')),
    // First use on a phone: check the passcode, fetch the plan, or upload the starting copy if the group has none.
    async join(first) {
      keys = await Sync.keys(code);
      if (!this.has()) {
        const r = await fetch(root() + '/docs.json'); if (!r.ok) throw Error('sync ' + r.status);
        const d = await r.json();
        if (d) await apply('put', { path: '/', data: d }); else { const x = await first(); for (const p in x) s.queue[p] = x[p]; keep(); emit(); }
      }
      listen(); send();
    },
    watch(c, cb) { watchers[c] = cb; const o = {}, v = view(); for (const p in v) if (p.startsWith(c + '/')) o[p.slice(c.length + 1)] = v[p]; cb(o); },
    async update(p, d) { queue(p, d); },
    async set(p, d) { queue(p, { ...d, [DEAD]: null }); emit(); },
    async del(p) { s.queue[p] = { [DEAD]: 1 }; keep(); send(); emit(); }
  };
}
