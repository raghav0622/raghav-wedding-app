// Touch feel: ripple on tap, a light buzz on Android, swipe-down to close sheets,
// and a soft reveal of the page's cards when it first opens.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

// ---------- ripple + haptic ----------
const TAP = 'button, .btn, a.list-group-item, .list-group-item-action, .chip, .tabbar a, .tabbar button, .more-grid a, .cell:not(.lob), .side-opt, a.tile, .tile[role=button], a.card, .act-row, [data-ripple]';
const buzz = ms => { try { if (coarse && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
document.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const el = e.target.closest(TAP);
  if (!el || el.disabled || el.closest('[data-no-ripple]')) return;
  el.classList.add('pressing');
  const off = () => { el.classList.remove('pressing'); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); };
  addEventListener('pointerup', off); addEventListener('pointercancel', off);
  if (reduce) return;
  const r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
  const cs = getComputedStyle(el);
  if (cs.position === 'static') el.style.position = 'relative';
  el.classList.add('rpl-host');
  const s = document.createElement('span'); s.className = 'rpl';
  s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  el.appendChild(s); setTimeout(() => s.remove(), 650);
}, { passive: true });
// a tiny buzz for actions that change something
document.addEventListener('click', e => {
  const el = e.target.closest('.btn-primary, .btn-gold, .btn-success, .btn-danger, .btn-outline-danger, .form-check-input, [data-a="done"]');
  if (el) buzz(el.matches('.btn-danger, .btn-outline-danger') ? [12, 40, 12] : 10);
}, { passive: true });

// ---------- bottom sheets: drag down to close (phones) ----------
document.addEventListener('touchstart', e => {
  const dlg = e.target.closest('.modal.show .modal-dialog.sheet, .offcanvas.show.offcanvas-bottom');
  if (!dlg || innerWidth >= 576 && !dlg.classList.contains('offcanvas')) return;
  const body = e.target.closest('.modal-body, .offcanvas-body');
  if (body && body.scrollTop > 0) return;                       // let the content scroll first
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;
  const y0 = e.touches[0].clientY, t0 = Date.now(); let dy = 0, moving = false;
  const move = ev => {
    dy = Math.max(0, ev.touches[0].clientY - y0);
    if (!moving && dy > 8) { moving = true; dlg.style.transition = 'none'; }
    if (moving) { dlg.style.transform = `translateY(${dy}px)`; if (ev.cancelable) ev.preventDefault(); }
  };
  const end = () => {
    removeEventListener('touchmove', move); removeEventListener('touchend', end); removeEventListener('touchcancel', end);
    dlg.style.transition = '';
    const fast = dy / Math.max(1, Date.now() - t0) > 0.6;
    if (moving && (dy > 110 || (fast && dy > 40))) {
      const host = dlg.closest('.modal') || dlg;
      const inst = window.bootstrap && (host.classList.contains('modal') ? bootstrap.Modal.getInstance(host) : bootstrap.Offcanvas.getInstance(host));
      if (host.getAttribute('data-bs-backdrop') === 'static' && host.classList.contains('modal')) { dlg.style.transform = ''; return; }
      dlg.style.transform = ''; if (inst) inst.hide();
    } else dlg.style.transform = '';
  };
  addEventListener('touchmove', move, { passive: false }); addEventListener('touchend', end); addEventListener('touchcancel', end);
}, { passive: true });

// ---------- soft reveal of cards on first open ----------
// Only while the page is first appearing — later redraws (autosave, live updates) never re-animate.
if (!reduce && 'IntersectionObserver' in window) {
  const SEL = 'main .card, main .tl > li, main .list-group-item, main .tile, main .cell, main .dayh, main .glance > *, main section > h2';
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const t = en.target; t.classList.add('in'); io.unobserve(t); setTimeout(() => { t.classList.remove('rv', 'in'); t.style.removeProperty('--d'); }, 1100); } }), { rootMargin: '0px 0px -6% 0px' });
  let open = true, n = 0;
  const tag = root => {
    if (!open || !root.querySelectorAll) return;
    const list = root.matches && root.matches(SEL) ? [root] : [...root.querySelectorAll(SEL)];
    list.forEach(el => { if (el.classList.contains('rv')) return; el.classList.add('rv'); el.style.setProperty('--d', Math.min(n++ % 12, 11) * 35 + 'ms'); io.observe(el); });
  };
  const start = () => {
    const main = document.querySelector('main'); if (!main) return;
    tag(main);
    const mo = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(tag)));
    mo.observe(main, { childList: true, subtree: true });
    // after the page has settled, stop animating and show anything not yet revealed
    setTimeout(() => { open = false; mo.disconnect(); }, 2500);
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
}
