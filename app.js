// APCJ Japan Plan. Saves to the shared Claude database when opened there, or to this device when run as an app.
{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLLS = ['days', 'items', 'bookings', 'stays', 'flights', 'meta'];
const D = {}, got = new Set(), pend = {}, busy = {}, timers = {}, open = new Set();
COLLS.forEach(c => D[c] = {});
let store = null, local = false, synced = false, sel = null, city = 'All', dirty = false, readOnly = false;

/* ---------- dates ---------- */
const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fmt = (s, o) => s && !isNaN(pd(s)) ? pd(s).toLocaleDateString('en-GB', o) : '';
const long = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
const short = s => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
const today = () => iso(new Date());
const gap = s => Math.round((pd(s) - pd(today())) / 864e5);

/* ---------- storage ---------- */
const LS = 'japan-plan-v1';
const localStore = () => {
  let all = {}; try { all = JSON.parse(localStorage.getItem(LS)) || {}; } catch {}
  const put = () => { try { localStorage.setItem(LS, JSON.stringify(all)); } catch { toast('This device is not letting the page save.'); } };
  return {
    watch(c, cb) { cb(Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => [k.slice(c.length + 1), v]))); },
    async update(p, d) { all[p] = { ...all[p], ...d }; put(); },
    async set(p, d) { all[p] = d; put(); },
    async del(p) { delete all[p]; put(); },
    replace(x) { all = x; put(); }
  };
};
const dbStore = db => ({
  watch(c, cb, bad) { db.collection(c).onSnapshot(s => { if (s.docs.length || !s.metadata?.fromCache) cb(Object.fromEntries(s.docs.map(d => [d.id, d.data()]))); }, bad); },
  update: (p, d) => db.doc(p).update(d), set: (p, d) => db.doc(p).set(d), del: p => db.doc(p).delete()
});

const all = c => Object.keys(D[c]).map(id => ({ id, ...D[c][id], ...pend[c + '/' + id] }));
const one = p => { const [c, id] = p.split('/'); return { ...D[c][id], ...pend[p] }; };
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
const say = t => $('sync').textContent = t;

function save(p, patch) {
  pend[p] = { ...pend[p], ...patch }; say('Saving…');
  clearTimeout(timers[p]); timers[p] = setTimeout(() => flush(p), 500);
}
async function flush(p) {
  clearTimeout(timers[p]);
  if (busy[p] || !pend[p] || !store) return;
  busy[p] = true; const sent = pend[p];
  try {
    await store.update(p, sent);
    const [c, id] = p.split('/'); D[c][id] = { ...D[c][id], ...sent };
    const left = {}; for (const k in pend[p]) if (pend[p][k] !== sent[k]) left[k] = pend[p][k];
    if (Object.keys(left).length) pend[p] = left; else delete pend[p];
    if (!Object.keys(pend).length) say(saved());
  } catch (e) { failed(e); delete pend[p]; render(); }
  busy[p] = false; if (pend[p]) flush(p);
}
const SYNCED = { live: 'Up to date and shared with the group', sending: 'Sending to the group…', offline: 'Saved on this phone. It will reach the group when you\'re back online.', refused: 'This phone can\'t reach the group\'s plan. Changes are kept here for now.', full: 'This phone is out of storage, so changes may not be saved.' };
let state = 'offline';
const saved = () => synced ? SYNCED[state] : local ? 'Saved on this device' : 'Saved and shared with the group';
const failed = e => { console.warn(e); say('Last change not saved'); toast('That didn\'t save. Check your signal, and that you\'ve been invited to edit this plan.'); };
async function put(p, d) {
  const [c, id] = p.split('/'); D[c][id] = d; render(true); say('Saving…');
  try { await store.set(p, d); say(saved()); } catch (e) { delete D[c][id]; failed(e); render(true); }
}
async function remove(p, what) {
  const [c, id] = p.split('/'), old = one(p); clearTimeout(timers[p]); delete pend[p]; delete D[c][id]; render(true);
  try { await store.del(p); say(saved()); toast(what + ' removed', () => put(p, old)); } catch (e) { D[c][id] = old; failed(e); render(true); }
}
const newId = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- small pieces ---------- */
let tt; function toast(t, undo) {
  const [s, b] = $('toast').children; s.textContent = t; b.hidden = !undo; b.onclick = () => { $('toast').hidden = true; undo?.(); };
  $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, undo ? 8000 : 4500);
}
const okUrl = u => /^https:\/\//i.test(u || '');
const fld = (p, f, v, label, type = 'text', ph = '') => `<label>${label}${type === 'area' ? `<textarea rows="2" id="${p}.${f}" data-p="${p}" data-f="${f}" placeholder="${esc(ph)}">${esc(v)}</textarea>` : `<input type="${type}" id="${p}.${f}" data-p="${p}" data-f="${f}" value="${esc(v)}" placeholder="${esc(ph)}">`}</label>`;
const title = (p, v, ph) => `<textarea rows="1" id="${p}.title" data-p="${p}" data-f="title" aria-label="${esc(ph)}" placeholder="${esc(ph)}">${esc(v)}</textarea>`;
const days = () => all('days').sort((a, b) => a.id < b.id ? -1 : 1);
const col = c => (CITY[c] || CITY.Travel)[1], kan = c => (CITY[c] || CITY.Travel)[0];
const itemsOn = d => all('items').filter(i => i.day === d).sort(byOrder);
const dayOpts = (cur, first) => (first ? `<option value="">${first}</option>` : '') + days().map(d => `<option value="${esc(d.id)}"${d.id === cur ? ' selected' : ''}>${short(d.id)} · ${esc(d.city)}</option>`).join('');

/* ---------- plan ---------- */
function itemHtml(i) {
  const p = 'items/' + i.id, bits = [i.ref && 'Ref ' + i.ref, i.cost, i.note].filter(Boolean).join(' · ');
  return `<div class="item${i.done ? ' done' : ''}"><input class="tick" type="checkbox" id="${p}.done" data-p="${p}" data-f="done" aria-label="Done: ${esc(i.title)}"${i.done ? ' checked' : ''}>
  <div class="t">${title(p, i.title, 'What are you doing?')}<input type="time" id="${p}.time" data-p="${p}" data-f="time" aria-label="Time" value="${esc(i.time)}"></div>
  <details data-k="${p}"${open.has(p) ? ' open' : ''}><summary>${esc(bits) || 'Add booking, link or note'}</summary><div class="more">
  ${fld(p, 'ref', i.ref, 'Booking reference')}${fld(p, 'cost', i.cost, 'Price note')}${fld(p, 'link', i.link, 'Link', 'url', 'https://')}
  <label>Move to<select id="${p}.day" data-p="${p}" data-f="day">${dayOpts(i.day)}</select></label>
  <div style="grid-column:1/-1">${fld(p, 'note', i.note, 'Note', 'area')}</div>
  <div class="row">${okUrl(i.link) ? `<a href="${esc(i.link)}" target="_blank" rel="noopener" style="align-self:center">Open link</a>` : ''}<button data-a="up" data-p="${p}">Move up</button><button data-a="down" data-p="${p}">Move down</button><button data-a="del" data-p="${p}">Remove</button></div></div></details></div>`;
}
const ideaHtml = (x, k, act) => `<div><h3 style="font-size:17px">${esc(x[1])}</h3><p>${esc(x[2])}</p><p class="sm">${x[4] ? '<span class="went">Ben and Ceri went</span> · ' : ''}<a href="${esc(x[3])}" target="_blank" rel="noopener">${/google\.com\/maps/.test(x[3]) ? 'Map' : 'Website'}</a></p><div class="act">${act(k)}</div></div>`;

function renderPlan() {
  const ds = days(); if (!ds.length) return;
  if (!D.days[sel]) sel = D.days[today()] ? today() : (ds.find(d => d.city !== 'Travel') || ds[0]).id;
  $('strip').innerHTML = ds.map(d => `<button data-a="day" data-d="${esc(d.id)}" style="--c:${col(d.city)}" aria-pressed="${d.id === sel}" aria-label="${long(d.id)}, ${esc(d.city)}"><small>${fmt(d.id, { weekday: 'short' })}</small><b>${pd(d.id).getDate()}</b><small>${kan(d.city)}</small></button>`).join('');
  const d = one('days/' + sel), p = 'days/' + sel, st = all('stays').find(s => s.from <= sel && sel < s.to), it = itemsOn(sel);
  const have = new Set(all('items').map(i => i.title));
  const near = IDEAS.map((x, k) => [x, k]).filter(([x]) => x[0] === d.city && !have.has(x[1]));
  $('day').innerHTML = `<div class="day" style="--c:${col(d.city)}"><div>
  <div class="dh"><div class="seal" aria-hidden="true">${kan(d.city)}</div><div><h2>${long(sel)}</h2><select id="${p}.city" data-p="${p}" data-f="city" aria-label="Where you are" style="margin-top:6px">${Object.keys(CITY).map(c => `<option${c === d.city ? ' selected' : ''}>${c}</option>`).join('')}</select></div></div>
  ${st ? `<div class="stay"><span class="dim">Tonight</span><b>${esc(st.title)}</b><a href="#bookings">Details</a></div>` : ''}
  ${it.map(itemHtml).join('') || '<p class="dim" style="padding:14px 0">Nothing planned yet. Add something below, or pick an idea.</p>'}
  <div class="row" style="border-top:1px solid var(--line);padding-top:14px"><button class="go" data-a="add">Add an activity</button><button data-a="copyday">Copy this day</button></div>
  <div class="two">${fld(p, 'food', d.food, 'Food ideas', 'area', 'Places to eat, dishes to try')}${fld(p, 'notes', d.notes, 'Notes', 'area', 'Meeting points, what to wear, who\'s doing what')}</div></div>
  <aside>${(d.tips || []).length ? `<div class="tips"><h3>Good to know</h3><ul>${d.tips.map(t => `<li>${esc(t.t)}${okUrl(t.u) ? ` <a href="${esc(t.u)}" target="_blank" rel="noopener">${esc(t.l || 'More')}</a>` : ''}</li>`).join('')}</ul></div>` : ''}
  ${near.length ? `<h3 style="margin-bottom:10px">Ideas for ${esc(d.city)}</h3><div class="ideas">${near.map(([x, k]) => ideaHtml(x, k, k => `<button data-a="idea" data-k="${k}" aria-label="Add ${esc(x[1])} to this day">Add</button>`)).join('')}</div>` : ''}</aside></div>`;
}
/* ---------- other tabs ---------- */
function renderIdeas() {
  $('cf').innerHTML = ['All', ...Object.keys(CITY).filter(c => c !== 'Travel')].map(c => `<button data-a="city" data-c="${c}"${CITY[c] ? ` style="--c:${col(c)}"` : ''} aria-pressed="${c === city}">${c}</button>`).join('');
  const have = new Set(all('items').map(i => i.title));
  $('ig').innerHTML = Object.keys(CITY).filter(c => c !== 'Travel' && (city === 'All' || c === city)).map(c => `<div><h3>${c} ${kan(c)}</h3><div class="ideas">${IDEAS.map((x, k) => [x, k]).filter(([x]) => x[0] === c).map(([x, k]) => ideaHtml(x, k, k => have.has(x[1]) ? '<span class="dim sm">In the plan</span>' : `<select data-idea="${k}" aria-label="Add ${esc(x[1])} to a day">${dayOpts('', 'Add to…')}</select>`)).join('')}</div></div>`).join('');
}
const due = b => { if (!b.by || b.done) return ''; const n = gap(b.by); return n < 0 ? '<span class="late">Overdue</span>' : n < 8 ? `<span class="late">${n ? 'In ' + n + (n > 1 ? ' days' : ' day') : 'Today'}</span>` : `By ${short(b.by)}`; };
const books = () => all('bookings').sort((a, b) => !!a.done - !!b.done || (a.by || '9') .localeCompare(b.by || '9') || byOrder(a, b));
function renderBookings() {
  $('bl').innerHTML = books().map(b => { const p = 'bookings/' + b.id; return `<div class="book${b.done ? ' done' : ''}"><input class="tick" type="checkbox" id="${p}.done" data-p="${p}" data-f="done" aria-label="Booked: ${esc(b.title)}"${b.done ? ' checked' : ''}><div>${title(p, b.title, 'What needs booking?')}<p class="sm" style="padding:0 6px">${due(b)}${okUrl(b.link) ? ` <a href="${esc(b.link)}" target="_blank" rel="noopener">Open website</a>` : ''}</p>${b.note ? `<p class="sm dim" style="padding:2px 6px">${esc(b.note)}</p>` : ''}
  <details data-k="${p}"${open.has(p) ? ' open' : ''}><summary class="sm dim" style="min-height:36px;padding:6px;cursor:pointer">${b.ref ? 'Ref ' + esc(b.ref) : 'Edit details'}</summary><div class="f3">${fld(p, 'by', b.by, 'Book by', 'date')}${fld(p, 'ref', b.ref, 'Booking reference')}${fld(p, 'link', b.link, 'Link', 'url', 'https://')}<div style="grid-column:1/-1">${fld(p, 'note', b.note, 'Note', 'area')}</div><div class="row"><button data-a="del" data-p="${p}">Remove</button></div></div></details></div></div>`; }).join('') + `<div class="row" style="border-top:1px solid var(--line);padding-top:14px"><button class="go" data-a="addb">Add a booking</button></div>`;
  $('sl').innerHTML = all('stays').sort((a, b) => (a.from || '').localeCompare(b.from || '')).map(s => { const p = 'stays/' + s.id; return `<div class="card">${fld(p, 'title', s.title, 'Name')}<div class="f3" style="padding-inline:0">${fld(p, 'from', s.from, 'Check in', 'date')}${fld(p, 'to', s.to, 'Check out', 'date')}${fld(p, 'price', s.price, 'Price')}${fld(p, 'pay', s.pay, 'When to pay')}${fld(p, 'ref', s.ref, 'Booking reference')}${fld(p, 'link', s.link, 'Link', 'url', 'https://')}</div><div class="row" style="margin-top:10px">${okUrl(s.link) ? `<a href="${esc(s.link)}" target="_blank" rel="noopener" style="align-self:center">Open link</a>` : ''}<a href="${esc(map((s.title || '') + ' ' + (s.city || 'Japan')))}" target="_blank" rel="noopener" style="align-self:center">Map</a><button data-a="del" data-p="${p}">Remove</button></div></div>`; }).join('') + '<div class="card"><button data-a="adds">Add a stay</button></div>';
  $('fl2').innerHTML = all('flights').sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || byOrder(a, b)).map(f => { const p = 'flights/' + f.id; return `<div class="card">${fld(p, 'title', f.title, 'Who')}<div class="f3" style="padding-inline:0">${fld(p, 'date', f.date, 'Date', 'date')}${fld(p, 'time', f.time, 'Leaves', 'time')}${fld(p, 'route', f.route, 'Route')}${fld(p, 'number', f.number, 'Flight numbers')}${fld(p, 'ref', f.ref, 'Booking reference')}</div>${fld(p, 'note', f.note, 'Note', 'area')}<div class="row" style="margin-top:10px"><button data-a="del" data-p="${p}">Remove</button></div></div>`; }).join('') + '<div class="card"><button data-a="addf">Add a flight</button></div>';
}
function renderTop() {
  const ds = days(); if (!ds.length) return; const a = ds[0].id, z = ds.at(-1).id, n = gap(a), m = one('meta/trip');
  if (m.title) { $('ttl').textContent = m.title; if (local) document.title = m.title; }
  $('dates').textContent = fmt(a, { day: 'numeric', ...(a.slice(0, 7) !== z.slice(0, 7) && { month: 'long' }) }) + '–' + fmt(z, { day: 'numeric', month: 'long', year: 'numeric' });
  const left = gap(z); $('s1').textContent = n > 0 ? n : left >= 0 ? 'Day ' + (1 - n) : '楽しい'; $('s1l').textContent = n > 0 ? (n === 1 ? 'day to go' : 'days to go') : left >= 0 ? 'of the trip' : 'hope it was fun';
  const b = books(), nx = b.find(x => !x.done); $('s2').textContent = nx ? nx.title : 'All booked'; $('s2d').textContent = nx?.by ? 'by ' + short(nx.by) : '';
  $('s3').textContent = b.filter(x => x.done).length + '/' + b.length;
}
// While someone is typing, update every other field where it stands. Rows added or removed appear once they leave the field.
function refresh() {
  if (days().length) renderTop();
  for (const e of document.querySelectorAll('main [data-p][data-f]')) {
    if (e === document.activeElement) continue; const [c, id] = e.dataset.p.split('/'); if (!D[c][id]) continue;
    const v = one(e.dataset.p)[e.dataset.f] ?? ''; if (e.type === 'checkbox') e.checked = !!v; else if (e.value !== String(v)) e.value = v;
  }
}
const typing = () => { const e = document.activeElement; return e?.dataset?.p && /INPUT|TEXTAREA/.test(e.tagName) && e.type !== 'checkbox'; };
function render(force) {
  if (!force && typing()) { dirty = true; refresh(); return; } dirty = false;
  if (!days().length) return;
  $('msg').hidden = true; const x = $('strip').scrollLeft;
  renderTop(); renderPlan(); renderIdeas(); renderBookings(); show(); $('strip').scrollLeft = x;
}
let shown = ''; function show() {
  const h = location.hash.slice(1), t = ['plan', 'ideas', 'bookings', 'useful'].includes(h) ? h : 'plan', ready = days().length;
  for (const s of document.querySelectorAll('main section')) s.hidden = s.id !== t || (s.id !== 'useful' && !ready);
  $('msg').hidden = !!ready || t === 'useful';
  for (const l of document.querySelectorAll('nav.tabs a')) l.hash === '#' + t ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
  if (!CSS.supports('field-sizing', 'content')) document.querySelectorAll('main section:not([hidden]) textarea').forEach(grow);
  if (shown !== t && ready) { if (shown) document.querySelector('nav.tabs').scrollIntoView(); shown = t; if (t === 'plan') centre(); }
}
const grow = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; };
const centre = () => { const s = $('strip'), b = s.querySelector('[aria-pressed=true]'); if (b) s.scrollLeft = b.offsetLeft - s.offsetLeft - s.clientWidth / 2 + 31; };

/* ---------- ordering ---------- */
function placeByTime(id) {
  const me = one('items/' + id); if (!me.time) return;
  const list = itemsOn(me.day), rest = list.filter(i => i.id !== id), at = list.findIndex(i => i.id === id);
  if (!list.some((i, k) => i.time && i.id !== id && ((k < at && i.time > me.time) || (k > at && i.time < me.time)))) return;
  let k = rest.findIndex(i => i.time && i.time > me.time); if (k < 0) k = rest.length;
  const a = rest[k - 1]?.order, b = rest[k]?.order; save('items/' + id, { order: a == null ? b - 1 : b == null ? a + 1 : (a + b) / 2 });
}
function step(id, d) {
  const l = itemsOn(one('items/' + id).day), k = l.findIndex(i => i.id === id), o = l[k + d]; if (!o) return;
  const far = l[k + 2 * d]; save('items/' + id, { order: far ? (o.order + far.order) / 2 : o.order + d }); render(true);
}
const lastOrder = d => Math.max(0, ...itemsOn(d).map(i => i.order || 0)) + 1;
const addIdea = (k, d) => { const x = IDEAS[k]; put('items/' + newId(), { day: d, order: lastOrder(d), title: x[1], link: x[3] }); toast(x[1] + ' added to ' + short(d)); };
async function copy(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok); } catch { toast('Copying isn\'t allowed here. Try opening the page in your browser.'); } }
function dayText(d) {
  const x = one('days/' + d), s = all('stays').find(s => s.from <= d && d < s.to);
  return [long(d) + ' – ' + x.city, ...itemsOn(d).map(i => '• ' + (i.time ? i.time + ' ' : '') + i.title + (i.ref ? ' (ref ' + i.ref + ')' : '')), x.food && 'Food: ' + x.food, x.notes && 'Notes: ' + x.notes, s && 'Staying: ' + s.title].filter(Boolean).join('\n');
}

/* ---------- moving a plan between devices ---------- */
let downloads = null;
const snapshot = () => { const o = {}; for (const c of COLLS) for (const { id, ...v } of all(c)) o[c + '/' + id] = v; return o; };
const planText = () => 'JAPANPLAN1' + JSON.stringify(snapshot());
async function saveFile() {
  const filename = 'APCJ Japan plan ' + today() + '.json', data = new Blob([planText()], { type: 'application/json' });
  if (!local) { try { await downloads.save({ filename, data }); toast('Plan file saved'); } catch (e) { console.warn(e); toast('The file wasn\'t saved. You can use "Copy the whole plan" instead.'); } return; }
  const l = document.createElement('a'); l.href = URL.createObjectURL(data); l.download = filename; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 60000);
}
// plan.lock is the plan encrypted with a passcode (AES-GCM, key from PBKDF2). It is unreadable without it.
async function openLock(raw) {
  const q = await fetch('plan.lock').catch(() => null); if (!q?.ok) throw Error('offline'); const box = await q.json();
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(raw), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: Sync.un(box.salt), iterations: 600000 }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Sync.un(box.iv) }, key, Sync.un(box.data)));
}
async function unlock(code) {
  const say2 = t => { const s = $('codemsg'); s ? s.textContent = t : toast(t); };
  const raw = code.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!raw) return say2('Type the passcode you were sent.');
  say2('Opening…');
  try { const text = await openLock(raw); if (SYNC_URL) await startSync(raw, text); else loadPlan(text); location.hash = 'plan'; }
  catch (e) { console.warn(e); say2(/offline|sync|fetch/i.test(e.message) ? 'The plan couldn\'t be downloaded. Check your signal and try again.' : 'That passcode didn\'t work. Check it and try again.'); }
}
async function startSync(raw, text) {
  const st = syncStore(SYNC_URL, raw, x => { state = x; if (synced && !Object.keys(pend).length) say(SYNCED[x]); });
  const go = () => { synced = true; $('imp').hidden = $('up').hidden = true; $('bkp').textContent = 'Changes sync to everyone who has the passcode, and still work with no signal. You can save a copy of the plan as a file here.'; store = null; got.clear(); begin(st); try { localStorage.setItem(LS + '-code', raw); } catch {} };
  if (st.has()) { go(); st.join().catch(console.warn); return; }
  await st.join(async () => JSON.parse(text.replace(/^JAPANPLAN1/, ''))); go();
}
function loadPlan(text) { // the app only: the shared plan is never overwritten from a file
  let o; try {
    o = JSON.parse(text.trim().replace(/^\uFEFF?JAPANPLAN1/, ''));
    if (!Object.keys(o).some(k => k.startsWith('days/')) || Object.entries(o).some(([k, v]) => !/^[a-z]+\/[\w-]+$/.test(k) || !COLLS.includes(k.split('/')[0]) || !v || typeof v !== 'object')) throw 0;
  } catch { toast('That isn\'t a plan file. On the shared planner, open Useful and use "Save plan file".'); return false; }
  const before = snapshot();
  const load = x => { for (const k in pend) { clearTimeout(timers[k]); delete pend[k]; } store.replace(x); sel = null; COLLS.forEach(c => store.watch(c, r => D[c] = r)); days().length ? render(true) : empty(); };
  load(o); location.hash = 'plan'; toast('Plan loaded', Object.keys(before).length ? () => load(before) : null); return true;
}

/* ---------- events ---------- */
document.addEventListener('input', e => {
  const t = e.target, { p, f } = t.dataset; if (!p) return;
  if (t.tagName === 'TEXTAREA' && !CSS.supports('field-sizing', 'content')) grow(t);
  if (t.type === 'checkbox') { save(p, { [f]: t.checked }); flush(p); render(true); return; }
  if (t.tagName === 'SELECT') { save(p, f === 'day' ? { day: t.value, order: lastOrder(t.value) } : { [f]: t.value }); if (f === 'day') toast('Moved to ' + short(t.value)); render(true); return; }
  save(p, { [f]: t.value }); dirty = true;
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'impfile') { const f = t.files[0]; if (f) { if (f.size > 5e6) toast('That file is too big to be a plan.'); else loadPlan(await f.text().catch(() => '')); } t.value = ''; return; } if (t.dataset.idea && t.value) addIdea(+t.dataset.idea, t.value);
  if (t.dataset.f === 'time' && t.dataset.p?.startsWith('items/')) placeByTime(t.dataset.p.slice(6));
});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'codeform') unlock($('code').value); });
document.addEventListener('focusout', e => { const p = e.target.dataset?.p; if (p && pend[p]) flush(p); setTimeout(() => dirty && render(), 300); });
document.addEventListener('toggle', e => { const k = e.target.dataset?.k; if (k) open[e.target.open ? 'add' : 'delete'](k); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const { a, p } = b.dataset;
  const add = (c, d, f = 'title') => { const id = newId(); put(c + '/' + id, d); if (c !== 'items') open.add(c + '/' + id); document.getElementById(`${c}/${id}.${f}`)?.focus(); };
  ({
    day() { sel = b.dataset.d; render(true); },
    add() { add('items', { day: sel, order: lastOrder(sel), title: '' }); },
    addb() { add('bookings', { title: '', order: 999 }); }, adds() { add('stays', { title: '' }); }, addf() { add('flights', { title: '' }); },
    idea() { addIdea(+b.dataset.k, sel); }, city() { city = b.dataset.c; renderIdeas(); },
    up() { step(p.slice(6), -1); }, down() { step(p.slice(6), 1); }, del() { remove(p, one(p).title || 'Entry'); },
    copyday() { copy(dayText(sel), 'Copied. Paste it into a message.'); },
    copyall() { copy(planText(), 'Whole plan copied'); },
    pick() { $('impfile').click(); }, savefile() { saveFile(); }, import() { if (loadPlan($('imptext').value)) $('imptext').value = ''; }
  })[a]?.();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) Object.keys(pend).forEach(flush); });
addEventListener('hashchange', () => { show(); fromLink(); });

/* ---------- start ---------- */
$('ph').innerHTML = PHRASES.map(p => `<div><b lang="ja">${p[0]}</b>${esc(p[1])}<br><span class="dim">${esc(p[2])}</span></div>`).join('');
const li = l => l.map(x => `<li><b>${x[1] ? `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a>` : esc(x[0])}</b><br>${esc(x[2])}</li>`).join('');
$('ul1').innerHTML = li(BEFORE); $('ul2').innerHTML = li(THERE);
function begin(s) {
  store = s; say(synced ? SYNCED[state] : local ? '' : 'Up to date');
  COLLS.forEach(c => store.watch(c, r => { D[c] = r; got.add(c); if (got.size === COLLS.length) { if (days().length) render(); else empty(); } }, e => { console.warn(e); $('msg').textContent = 'The plan couldn\'t be loaded. Sign in to Claude with the email address you were invited on, then open this page again.'; }));
}
const empty = () => { $('msg').innerHTML = local ? '<b>No plan on this phone yet.</b><form id="codeform" style="margin-top:10px;max-width:420px"><label for="code">Passcode</label><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX"><p id="codemsg" class="sm" role="status" style="min-height:24px;margin-top:4px"></p><button class="go">Open the plan</button></form><p class="sm dim" style="margin-top:14px"' + (SYNC_URL ? ' hidden' : '') + '>Have a newer plan file? <button data-a="pick" style="margin-left:4px">Upload plan file</button></p>' : 'This plan is empty.'; show(); };
const goLocal = () => { local = true; $('dl').hidden = false; $('imp').hidden = $('up').hidden = !!SYNC_URL; $('bkp').textContent = SYNC_URL ? 'Open the plan with your passcode first.' : 'This app keeps its own copy on this phone, so it works with no signal. Changes here are not sent to the shared plan. Uploading a plan file replaces what\'s here, and you can undo it straight afterwards.'; 
  const code = SYNC_URL && localStorage.getItem(LS + '-code'); if (code) startSync(code); else begin(SYNC_URL ? { watch: (c, cb) => cb({}) } : localStore());
  if (!code) fromLink(); };
const fromLink = () => { const m = local && /^#open-(.+)/.exec(location.hash); if (m) days().length ? location.hash = 'plan' : unlock(decodeURIComponent(m[1])); };
const boot = d => {
  if (d?.sel) sel = d.sel; Object.assign(pend, d?.pend || {});
  if (!window.claude?.use) return goLocal();
  $('bkp').textContent = 'Save the plan as a file, then upload it in the phone app to carry it offline. You can also copy it as text and paste it in.';
  window.claude.use('downloads').then(d => { downloads = d; $('dl').hidden = !d; }).catch(() => {});
  const slow = setTimeout(() => { if (!store) $('msg').textContent = 'Still waiting for the shared plan. Make sure you\'re signed in to Claude with the email address you were invited on.'; }, 10000);
  window.claude.use('db').then(db => { clearTimeout(slow); if (db) { begin(dbStore(db)); Object.keys(pend).forEach(p => flush(p)); } else $('msg').textContent = 'Sign in to Claude with the email address you were invited on to see and edit the plan.'; });
};
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ sel, pend }));
show(); hot?.ready ? hot.ready(boot) : boot(hot?.data);
if ('serviceWorker' in navigator && !window.claude && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
