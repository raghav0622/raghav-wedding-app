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
export const mapLink = place => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
const NAMES = { 'iamraghavgoyal@gmail.com': 'Raghav', 'nandinigoyal000@gmail.com': 'Nandini', 'cgoyal200@gmail.com': 'C. Goyal' };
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
