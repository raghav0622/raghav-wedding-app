// Small shared helpers for pages.
export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const dd = d => new Date(d + 'T00:00:00');
export const dShort = d => d ? dd(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
export const dLong = d => dd(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export const rupees = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
export const digits = p => String(p || '').replace(/[^\d+]/g, '');
export const waNum = p => { let d = digits(p).replace(/^\+/, ''); if (d.length === 10) d = '91' + d; if (d.length === 11 && d[0] === '0') d = '91' + d.slice(1); return d; };
export const waLink = (phone, text) => `https://wa.me/${phone ? waNum(phone) : ''}${text ? '?text=' + encodeURIComponent(text) : ''}`;
export const mapLink = place => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
const NAMES = { 'iamraghavgoyal@gmail.com': 'Raghav', 'nandinigoyal000@gmail.com': 'Nandini', 'cgoyal200@gmail.com': 'C. Goyal' };
export const nameOf = email => { if (NAMES[email]) return NAMES[email]; const n = String(email || '').split('@')[0].replace(/[._\d]+/g, ' ').trim(); return n ? n.replace(/\b\w/g, c => c.toUpperCase()) : email; };

export const ICON = {
  call: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="#1fa855" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
};

// Call + WhatsApp buttons for a phone number (empty string if no phone)
export const phoneBtns = (phone, label = '') => phone
  ? `<a class="ic" href="tel:${esc(digits(phone))}" aria-label="Call ${esc(label)}">${ICON.call}</a><a class="ic wa" href="${esc(waLink(phone))}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(label)}">${ICON.wa}</a>`
  : '';

// Segmented choice buttons inside a form
export function seg(el, opts, val) {
  el.innerHTML = opts.map(([k, l]) => `<button type="button" class="chip" data-v="${esc(k)}" aria-pressed="${k === val}">${esc(l)}</button>`).join('');
  el.dataset.val = val;
}
document.addEventListener('click', e => {
  const t = e.target.closest('.seg .chip'); if (!t || t.disabled) return;
  const p = t.parentElement;
  if (p.dataset.multi != null) { t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true'); return; }
  p.dataset.val = t.dataset.v; p.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === t));
});
export const multiVal = el => [...el.querySelectorAll('.chip[aria-pressed=true]')].map(c => c.dataset.v);
export function multi(el, opts, vals) {
  el.dataset.multi = '';
  el.innerHTML = opts.map(k => `<button type="button" class="chip" data-v="${esc(k)}" aria-pressed="${vals.includes(k)}">${esc(k)}</button>`).join('');
}

// Simple modal open/close for an .ov element
export function modal(ov) {
  const close = () => ov.classList.remove('on');
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return { open: () => ov.classList.add('on'), close };
}

// Download a text file (vCard, etc.)
export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ?q=... from Home search pre-fills a page's search box
export const qParam = () => new URLSearchParams(location.search).get('q') || '';
export const people = g => +g.count || 0;
// local date n days from a yyyy-mm-dd string
export const addDays = (d, n) => { const x = dd(d); x.setDate(x.getDate() + n); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
