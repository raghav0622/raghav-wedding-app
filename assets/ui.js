// Small shared helpers for pages (Bootstrap 5 based).
export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const dd = d => new Date(d + 'T00:00:00');
export const dShort = d => d ? dd(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
export const dLong = d => dd(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export const digits = p => String(p || '').replace(/[^\d+]/g, '');
export const waNum = p => { let d = digits(p).replace(/^\+/, ''); if (d.length === 10) d = '91' + d; if (d.length === 11 && d[0] === '0') d = '91' + d.slice(1); return d; };
export const waLink = (phone, text) => `https://wa.me/${phone ? waNum(phone) : ''}${text ? '?text=' + encodeURIComponent(text) : ''}`;
// ---------- locations: only an exact spot (from "Use my location") or a map link someone pasted ----------
// Never a Google search on a venue name, which can open the wrong place.
// Stored as "lat,lng" or an https link (e.g. https://maps.app.goo.gl/…).
const LATLNG = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
export function cleanLoc(v) {
  v = String(v || '').trim(); if (!v) return '';
  const m = v.match(LATLNG); if (m) return `${(+m[1]).toFixed(6)},${(+m[2]).toFixed(6)}`;
  const u = v.match(/https?:\/\/\S+/); if (u) return u[0];
  return null;   // not a link or coordinates
}
export const locHref = loc => { if (!loc) return ''; if (/^https?:\/\//.test(loc)) return loc; const m = String(loc).match(LATLNG); return m ? `https://www.google.com/maps?q=${m[1]},${m[2]}` : ''; };
export const locBtn = (loc, cls = 'btn btn-light border btn-sm') => { const h = locHref(loc); return h ? `<a class="${cls} text-nowrap" href="${esc(h)}" target="_blank" rel="noopener"><i class="bi bi-geo-alt-fill" style="color:var(--rani)"></i>Map</a>` : ''; };
// Sheet to set a location: "Use my location" (GPS) or paste a map link / coordinates. Resolves to the new value, '' to remove, null if cancelled.
export function pickLocation(current = '', title = 'Location') {
  return new Promise(res => {
    let el = document.getElementById('locAsk');
    if (!el) {
      el = document.createElement('div'); el.className = 'modal fade'; el.id = 'locAsk'; el.tabIndex = -1; el.setAttribute('aria-labelledby', 'locT');
      el.innerHTML = `<div class="modal-dialog modal-dialog-centered sheet"><form class="modal-content" autocomplete="off">
        <div class="modal-header"><h2 class="modal-title" id="locT"></h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
        <div class="modal-body">
          <button class="btn btn-primary w-100 mb-2" type="button" id="locGps"><i class="bi bi-crosshair"></i>Use my location</button>
          <p class="small text-mute mb-3">Stand at the venue and tap this — it saves the exact spot.</p>
          <label class="form-label" for="locIn">Or paste a Google Maps link / coordinates</label>
          <input id="locIn" class="form-control" inputmode="url" placeholder="https://maps.app.goo.gl/…  or  29.9038, 73.8772">
          <p class="small text-mute mt-1 mb-0">In Google Maps: open the place → Share → Copy link.</p>
          <p class="small mt-2 mb-0" id="locMsg" aria-live="polite"></p>
        </div>
        <div class="modal-footer justify-content-between"><button class="btn btn-outline-danger" type="button" id="locDel">Remove</button>
          <div class="d-flex gap-2"><button class="btn btn-light border" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit">Save</button></div></div>
      </form></div>`;
      document.body.appendChild(el);
    }
    const inp = el.querySelector('#locIn'), msg = el.querySelector('#locMsg'), gps = el.querySelector('#locGps');
    el.querySelector('#locT').textContent = title; inp.value = current || ''; msg.textContent = ''; el.querySelector('#locDel').hidden = !current;
    let done = false; const finish = v => { if (done) return; done = true; m && m.hide(); res(v); };
    gps.onclick = () => {
      if (!navigator.geolocation) { msg.textContent = 'This phone cannot share its location here — paste a map link instead.'; return; }
      gps.disabled = true; msg.textContent = 'Finding where you are…';
      navigator.geolocation.getCurrentPosition(p => {
        gps.disabled = false; inp.value = `${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)}`;
        msg.textContent = `Got it (accurate to about ${Math.round(p.coords.accuracy)} m). Tap Save.`;
      }, e => { gps.disabled = false; msg.textContent = e.code === 1 ? 'Location permission was refused. Allow it in the browser settings, or paste a map link.' : 'Could not get your location — try again outdoors, or paste a map link.'; },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    };
    el.querySelector('form').onsubmit = e => { e.preventDefault(); const v = cleanLoc(inp.value); if (v === null) { msg.textContent = 'That is not a map link or coordinates. Use the button above, or paste a link from Google Maps.'; return; } finish(v); };
    el.querySelector('#locDel').onclick = () => finish('');
    el.addEventListener('hidden.bs.modal', () => finish(null), { once: true });
    const m = window.bootstrap && window.bootstrap.Modal.getOrCreateInstance(el);
    if (m) m.show(); else { const v = prompt('Paste a Google Maps link or coordinates', current); finish(v === null ? null : cleanLoc(v) ?? current); }
  });
}

// Same thing inside a form: an input + "Use my location" button. Returns { get(), set(v) }; get() is null if invalid.
export function locInput(box, value = '') {
  box.innerHTML = `<div class="input-group"><input class="form-control" inputmode="url" placeholder="Paste Google Maps link or coordinates" aria-label="Location link or coordinates">
    <button class="btn btn-outline-primary" type="button"><i class="bi bi-crosshair"></i><span class="d-none d-sm-inline">Use my location</span><span class="d-sm-none">Here</span></button></div>
    <div class="small text-mute mt-1" aria-live="polite">Tap “Use my location” at the venue, or in Google Maps: Share → Copy link.</div>`;
  const inp = box.querySelector('input'), btn = box.querySelector('button'), msg = box.querySelector('div.small');
  inp.value = value || '';
  btn.onclick = () => {
    if (!navigator.geolocation) { msg.textContent = 'This phone cannot share its location here — paste a map link instead.'; return; }
    btn.disabled = true; msg.textContent = 'Finding where you are…';
    navigator.geolocation.getCurrentPosition(p => { btn.disabled = false; inp.value = `${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)}`; msg.textContent = `Location set (accurate to about ${Math.round(p.coords.accuracy)} m).`; },
      e => { btn.disabled = false; msg.textContent = e.code === 1 ? 'Location permission was refused — allow it in browser settings, or paste a map link.' : 'Could not get your location — paste a map link instead.'; },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  };
  return {
    get() { const v = cleanLoc(inp.value); if (v === null) { msg.textContent = 'That is not a map link or coordinates.'; msg.classList.add('text-danger'); inp.focus(); } else msg.classList.remove('text-danger'); return v; },
    set(v) { inp.value = v || ''; },
  };
}

// ---------- time picker in AM / PM (the phone's own clock can show 24-hour) ----------
export function timeSelect(sel, value = '') {
  const opts = [['', '—']];
  for (let mins = 0; mins < 24 * 60; mins += 15) { const v = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`; opts.push([v, t12(v)]); }
  if (value && !opts.some(o => o[0] === value)) { opts.push([value, t12(value)]); opts.sort((a, b) => a[0].localeCompare(b[0])); }
  sel.innerHTML = opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  sel.value = value || '';
}
const NAMES = { 'mehakmitruka@gmail.com': 'Mehak', 'iamraghavgoyal@gmail.com': 'Raghav', 'nandinigoyal000@gmail.com': 'Nandini', 'cgoyal200@gmail.com': 'C. Goyal' };
export const nameOf = email => { if (NAMES[email]) return NAMES[email]; const n = String(email || '').split('@')[0].replace(/[._\d]+/g, ' ').trim(); return n ? n.replace(/\b\w/g, c => c.toUpperCase()) : email; };
export const qParam = () => new URLSearchParams(location.search).get('q') || '';
export const addDays = (d, n) => { const x = dd(d); x.setDate(x.getDate() + n); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

// Call + WhatsApp buttons for a phone number (empty if no phone, e.g. for view-only people)
export const phoneBtns = (phone, label = '') => phone
  ? `<a class="btn btn-light btn-icon border" href="tel:${esc(digits(phone))}" aria-label="Call ${esc(label)}"><i class="bi bi-telephone-fill"></i></a><a class="btn btn-wa btn-icon border" href="${esc(waLink(phone))}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(label)}"><i class="bi bi-whatsapp"></i></a>`
  : '';

// Stat tiles inside a hero: [[big, small], ...]
export const stats = (el, arr) => { el.innerHTML = arr.map(([b, s]) => `<div class="col"><div class="stat"><b>${esc(b)}</b><span>${esc(s)}</span></div></div>`).join(''); };

// Filter chips: [[key,label],...]
export const chips = (el, opts, val, attr = 'f') => { el.innerHTML = opts.map(([k, l]) => `<button class="chip${k === val ? ' active' : ''}" type="button" data-${attr}="${esc(k)}" aria-pressed="${k === val}">${esc(l)}</button>`).join(''); };

// Segmented single choice inside a form
export function seg(el, opts, val) {
  el.innerHTML = opts.map(([k, l]) => `<button type="button" class="chip${k === val ? ' active' : ''}" data-v="${esc(k)}" aria-pressed="${k === val}">${esc(l)}</button>`).join('');
  el.dataset.val = val; delete el.dataset.multi;
}
// Multi choice
export function multi(el, opts, vals) {
  el.dataset.multi = '';
  el.innerHTML = opts.map(k => `<button type="button" class="chip${vals.includes(k) ? ' active' : ''}" data-v="${esc(k)}" aria-pressed="${vals.includes(k)}">${esc(k)}</button>`).join('');
}
export const multiVal = el => [...el.querySelectorAll('.chip.active')].map(c => c.dataset.v);
document.addEventListener('click', e => {
  const t = e.target.closest('.seg .chip'); if (!t || t.disabled) return;
  const p = t.parentElement;
  if (p.dataset.multi != null) { const on = !t.classList.contains('active'); t.classList.toggle('active', on); t.setAttribute('aria-pressed', on); return; }
  p.dataset.val = t.dataset.v; p.querySelectorAll('.chip').forEach(c => { c.classList.toggle('active', c === t); c.setAttribute('aria-pressed', c === t); });
});

// Bootstrap modal wrapper (falls back to a plain toggle if Bootstrap failed to load)
export function modal(el) {
  const bs = () => window.bootstrap && window.bootstrap.Modal.getOrCreateInstance(el);
  return {
    open: () => { const m = bs(); if (m) m.show(); else { el.classList.add('show'); el.style.display = 'block'; } },
    close: () => { const m = bs(); if (m) m.hide(); else { el.classList.remove('show'); el.style.display = 'none'; } },
    el,
  };
}

// Show a spinner on a button while an async job runs
export async function busy(btn, job) {
  if (!btn || btn.disabled) return;
  const html = btn.innerHTML; btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border" role="status" aria-hidden="true"></span>' + btn.textContent.trim();
  try { return await job(); } finally { btn.disabled = false; btn.innerHTML = html; }
}

// Download a text file
export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- which side is this visitor from? (remembered on this phone) ----------
// 'groom' | 'bride' | 'all'. Events have side: 'both' (default) | 'groom' | 'bride'.
export const SIDES = [['both', 'Both sides'], ['groom', "Groom's side"], ['bride', "Bride's side"]];
const SIDE_KEY = 'mr-side';
// an admin's side is fixed by their account (set by the page shell); the super admin and visitors choose
let forced = '', allowAll = false;      // allowAll: only the super admin may see both sides at once
export const sideLocked = () => !!forced;
export function setForcedSide(v, all = false) {
  if (v === forced && all === allowAll) return; forced = v || ''; allowAll = all;
  if (forced) { const el = document.getElementById('sideAsk'); const m = el && window.bootstrap && window.bootstrap.Modal.getInstance(el); if (m) m.hide(); }
  window.dispatchEvent(new CustomEvent('sidechange', { detail: getSide() }));
}
export function getSide() {
  if (forced) return forced;
  let v = '';
  try { v = localStorage.getItem(SIDE_KEY) || ''; } catch (e) {}
  if (!v) { const m = document.cookie.match(/(?:^|;\s*)mr-side=(\w+)/); v = m ? m[1] : ''; }
  return v === 'all' && !allowAll ? '' : v;   // guests must pick groom or bride
}
export function setSide(v) {
  try {
    if (v === 'groom' || v === 'bride') localStorage.setItem('mr-dataside', v);
    else if (v === 'all') {
      const cur = localStorage.getItem(SIDE_KEY);
      if (cur === 'groom' || cur === 'bride') localStorage.setItem('mr-dataside', cur);
    }
    localStorage.setItem(SIDE_KEY, v);
  } catch (e) {}
  document.cookie = `${SIDE_KEY}=${v};path=/;max-age=${60 * 60 * 24 * 400};SameSite=Lax`;
  window.dispatchEvent(new CustomEvent('sidechange', { detail: v }));
}
// family-only functions are hidden from guests (admins always have a side setting or see all)
export const sideOk = (e, side = getSide()) => (!e.private || !!forced || allowAll) && (side === 'all' || !e.side || e.side === 'both' || (!!side && e.side === side));   // no side chosen yet: joint things only
export const sideLabel = s => s === 'groom' ? "Groom's side" : s === 'bride' ? "Bride's side" : s === 'all' ? 'Everything' : '';
// small "Showing: Groom's side · change" button
export const sideBadge = () => { const s = getSide();
  if (forced) return `<span class="side-badge locked"><i class="bi bi-people-fill"></i>${esc(sideLabel(s))}</span>`;
  return `<button type="button" class="side-badge" data-side-pick><i class="bi bi-people-fill"></i>${s && s !== 'all' ? esc(sideLabel(s)) : 'All functions'}<span>change</span></button>`; };

// Ask once (first visit) — or again when the visitor taps "change"
export function askSide(force = false) {
  if (forced || (!force && getSide())) return;
  let el = document.getElementById('sideAsk');
  if (!el) {
    el = document.createElement('div');
    el.className = 'modal fade'; el.id = 'sideAsk'; el.tabIndex = -1;
    el.setAttribute('data-bs-backdrop', 'static'); el.setAttribute('aria-labelledby', 'sideAskT');
    el.innerHTML = `<div class="modal-dialog modal-dialog-centered sheet"><div class="modal-content side-ask">
      <div class="modal-body p-4 text-center">
        <div class="side-ask-tag"><span class="hk">#<b>RAGHAV</b><i>ki</i><b>MEHAK</b></span></div>
        <h2 class="modal-title mb-1" id="sideAskT">Welcome! Which side are you from?</h2>
        <p class="text-mute mb-4">We'll show you the functions for your side. You can change this any time.</p>
        <div class="d-grid gap-3">
          <button class="side-opt groom" type="button" data-side="groom"><i class="bi bi-person-hearts"></i><span><b>Groom's side</b><small>Raghav's family &amp; friends</small></span></button>
          <button class="side-opt bride" type="button" data-side="bride"><i class="bi bi-flower1"></i><span><b>Bride's side</b><small>Mehak's family &amp; friends</small></span></button>
        </div>
        <button class="btn btn-link mt-3 text-mute" type="button" data-side="all" data-all-only>Show me everything</button>
      </div></div></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-side]'); if (!b) return;
      setSide(b.dataset.side);
      const m = window.bootstrap && window.bootstrap.Modal.getOrCreateInstance(el); m ? m.hide() : el.remove();
    });
  }
  el.querySelector('[data-all-only]').hidden = !allowAll;
  const m = window.bootstrap && window.bootstrap.Modal.getOrCreateInstance(el, { backdrop: 'static', keyboard: false });
  if (m) m.show(); else { let v = ''; while (!/bride|groom/i.test(v)) v = prompt("Which side are you from? Type groom or bride", 'groom') || ''; setSide(/bride/i.test(v) ? 'bride' : 'groom'); }
}
document.addEventListener('click', e => { if (e.target.closest('[data-side-pick]')) askSide(true); });
