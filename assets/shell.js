// Shared app chrome (Bootstrap 5): top navbar, phone tab bar + "More" sheet,
// photo loading screen, NProgress, autosave status, sign-in, undo toast, install.
// Not signed in (or not an admin) = view mode.
// Add pages to PAGES: `tab` puts it in the phone tab bar, `admin` hides it from view-only people.
// A page whose <body> has data-admin-only is blocked for view-only people.
import { Store, adminSide } from './store.js';
import { askSide, getSide, setSide, setForcedSide, sideLocked } from './ui.js';
import './touch.js';

const PAGES = [
  { href: '/', label: 'Home', icon: 'house-heart', tab: 1 },
  { href: '/today', label: 'Today', icon: 'calendar-day', tab: 1 },
  { href: '/schedule', label: 'Schedule', icon: 'clock-history', tab: 1 },
  { href: '/checklists', label: 'Checklists', icon: 'ui-checks', tab: 1, admin: true },
  { href: '/rooms', label: 'Rooms', icon: 'building', tab: 1, admin: true },
  { href: '/contacts', label: 'Contacts', icon: 'person-lines-fill', admin: true },
  { href: '/messages', label: 'Messages', icon: 'chat-heart', admin: true },
  { href: '/print', label: 'Print', icon: 'printer', admin: true },
  { href: '/admins', label: 'Admins & backup', icon: 'shield-lock', admin: true },
  { href: '/guest', label: 'Guest page', icon: 'envelope-heart' },
  { href: '/debug', label: 'Diagnostics', icon: 'activity', admin: true },
];
const PHOTOS = ['/img/couple-1.jpg', '/img/couple-2.jpg', '/img/couple-3.jpg'];
let installEvt = null;
const here = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
const visible = () => PAGES.filter(p => !p.admin || Store.canEdit());
const NP = () => window.NProgress;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// opened from the home-screen app (not a browser tab): never offer to install
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (standalone) document.documentElement.classList.add('is-app');

// ---------- loaders: shimmer placeholders + top bar until the first data arrives ----------
// On later page switches this phone already has the data, so the page shows at once and syncs quietly.
const warm = Store.warm();
if (Store.mode !== 'local' && !warm) document.body.classList.add('is-loading');
if (window.NProgress) NProgress.configure({ showSpinner: false, trickleSpeed: 140, minimum: 0.12 });
if (window.NProgress && Store.mode !== 'local' && !warm) NProgress.start();
function loadedNow() { if (!document.body.classList.contains('is-loading')) return; document.body.classList.remove('is-loading'); window.NProgress && NProgress.done(); }
Store.on('loaded', loadedNow);
setTimeout(loadedNow, 8000);

// ---------- top navbar ----------
const nav = document.createElement('nav');
nav.className = 'navbar navbar-dark app-nav sticky-top navbar-expand-lg';
nav.innerHTML = `<div class="container-fluid px-3 gap-2 flex-nowrap">
  <a class="navbar-brand me-0 me-lg-3" href="/"><span class="hk">#<b>RAGHAV</b><i>ki</i><b>MEHAK</b></span></a>
  <ul class="navbar-nav d-none d-lg-flex flex-row flex-wrap gap-1 me-auto" id="links"></ul>
  <div class="d-flex align-items-center gap-2 ms-auto" style="min-width:0">
    <span class="sync-dot off" id="dot"></span><span class="sync-msg" id="syncMsg" aria-live="polite"></span>
    <button class="btn btn-gold btn-sm" id="retry" type="button" hidden>Retry</button>
    <button class="btn btn-outline-light btn-nav d-none d-lg-inline-flex" id="install" type="button" hidden><i class="bi bi-download"></i>Install</button>
    <div class="user-wrap"><button class="user-chip" id="userChip" type="button" hidden aria-haspopup="menu" aria-expanded="false"></button>
      <div class="user-menu" id="umenu" role="menu" hidden></div></div>
    <button class="btn btn-outline-light btn-nav" id="auth" type="button"><i class="bi bi-google"></i><span>Sign in</span></button>
  </div></div>`;
document.body.prepend(nav);
const $ = s => nav.querySelector(s);

// ---------- loading screen with photos (first open of a session) ----------
let splash = null;
try {
  if (!sessionStorage.getItem('mr-splash') && document.body.dataset.splash !== 'off') {
    sessionStorage.setItem('mr-splash', '1');
    splash = document.createElement('div'); splash.id = 'splash'; splash.setAttribute('aria-hidden', 'true');
    splash.innerHTML = PHOTOS.map(p => `<div class="ph" style="background-image:url('${p}')"></div>`).join('') +
      '<div class="stack"><div class="card-ph">' + PHOTOS.map(p => `<img src="${p.replace('.jpg', '-1080.jpg')}" alt="" decoding="async">`).join('') + '</div>' +
      '<div class="txt"><div class="tag"><span class="hk">#<b>RAGHAV</b><i>ki</i><b>MEHAK</b></span></div><h1>Raghav &amp; Mehak</h1><div class="when">9 – 12 December 2026 · Sri Ganganagar</div><div class="bar"><i></i></div></div></div>';
    document.body.prepend(splash);
    const ph = [...splash.querySelectorAll('.ph')], fr = [...splash.querySelectorAll('.card-ph img')];
    let k = Math.floor(Math.random() * ph.length);
    const show = on => { ph[k].classList.toggle('on', on); fr[k].classList.toggle('on', on); };
    requestAnimationFrame(() => show(true));
    const rot = setInterval(() => { show(false); k = (k + 1) % ph.length; show(true); }, 1300);
    const t0 = Date.now();
    const hide = () => { if (!splash) return; clearInterval(rot); splash.classList.add('out'); const s = splash; splash = null; setTimeout(() => s.remove(), 800); };
    splash.addEventListener('click', hide);
    Store.on('status', () => { if (Store.ready()) setTimeout(hide, Math.max(0, (reduce ? 600 : 2400) - (Date.now() - t0))); });
    setTimeout(hide, 4500);
  }
} catch (e) {}

// ---------- phone tab bar + More sheet ----------
const tabs = document.createElement('nav');
tabs.className = 'tabbar d-lg-none'; tabs.setAttribute('aria-label', 'Main');
document.body.appendChild(tabs);
const sheet = document.createElement('div');
sheet.className = 'offcanvas offcanvas-bottom more-sheet'; sheet.tabIndex = -1; sheet.id = 'more'; sheet.setAttribute('aria-label', 'More pages');
document.body.appendChild(sheet);

function drawLinks() {
  const tabsNow = visible().filter(p => p.tab);
  tabs.style.gridTemplateColumns = `repeat(${tabsNow.length + 1},1fr)`;
  const extra = visible().filter(p => !p.tab);
  const extraHere = extra.some(p => p.href === here);
  $('#links').innerHTML = tabsNow.map(p =>
    `<li class="nav-item"><a class="nav-link${p.href === here ? ' active' : ''}" href="${p.href}"${p.href === here ? ' aria-current="page"' : ''}><i class="bi bi-${p.icon} me-1"></i>${p.label}</a></li>`).join('') +
    `<li class="nav-item dropdown"><a class="nav-link dropdown-toggle${extraHere ? ' active' : ''}" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false"><i class="bi bi-grid me-1"></i>More</a>
     <ul class="dropdown-menu dropdown-menu-end shadow border-0 rounded-4 p-2">${extra.map(p => `<li><a class="dropdown-item rounded-3 py-2${p.href === here ? ' active' : ''}" href="${p.href}"><i class="bi bi-${p.icon} me-2"></i>${p.label}</a></li>`).join('')}</ul></li>`;
  const main = tabsNow;
  const inMore = !main.some(p => p.href === here);
  tabs.innerHTML = main.map(p => `<a href="${p.href}" class="${p.href === here ? 'active' : ''}"${p.href === here ? ' aria-current="page"' : ''}><i class="bi bi-${p.icon}${p.href === here && p.icon !== 'clock-history' && p.icon !== 'calendar-day' ? '-fill' : ''}"></i><span>${p.short || p.label}</span></a>`).join('') +
    `<button type="button" class="${inMore ? 'active' : ''}" data-bs-toggle="offcanvas" data-bs-target="#more" aria-controls="more"><i class="bi bi-grid${inMore ? '-fill' : ''}"></i><span>More</span></button>`;
  sheet.innerHTML = `<div class="grab"></div><div class="offcanvas-body pt-2"><div class="more-grid">${visible().filter(p => !p.tab).map(p =>
    `<a href="${p.href}" class="${p.href === here ? 'active' : ''}"><i class="bi bi-${p.icon}"></i>${p.label}</a>`).join('')}</div>
    ${!standalone && installEvt ? '<button class="btn btn-primary w-100 mt-3" type="button" id="install2"><i class="bi bi-download"></i>Install as app</button>' : ''}
    ${standalone ? '' : '<p class="text-center text-mute small mt-3 mb-0">iPhone: Share <i class="bi bi-box-arrow-up"></i> → Add to Home Screen to install.</p>'}</div>`;
  const i2 = sheet.querySelector('#install2'); if (i2) i2.onclick = install;
}

// ---------- admin-only page guard ----------
const adminOnly = document.body.hasAttribute('data-admin-only');
// Rooms and Checklists are kept separately for each side. Show whose list this is;
// the super admin gets a switch between the two.
const SIDED_PAGE = ['/rooms', '/checklists', '/contacts'].includes(here);
let dsEl = null;
function drawDataSide(adm, canSwitch) {
  if (!SIDED_PAGE) return;
  const hero = document.querySelector('.hero .container'); if (!hero) return;
  if (!adm) { if (dsEl) { dsEl.remove(); dsEl = null; } return; }
  if (!dsEl) { dsEl = document.createElement('div'); dsEl.className = 'data-side'; hero.querySelector('h1').after(dsEl);
    dsEl.addEventListener('click', e => {
      const b = e.target.closest('[data-ds]'); if (!b || b.dataset.ds === Store.dataSide()) return;
      if (getSide() !== 'all') setSide(b.dataset.ds);
      Store.setDataSide(b.dataset.ds);
    }); }
  const s = Store.dataSide(), L = { groom: "Groom's side", bride: "Bride's side" };
  const html = canSwitch
    ? `<div class="ds-switch" role="group" aria-label="Whose list">${['groom', 'bride'].map(k => `<button type="button" data-ds="${k}" class="${k === s ? 'on' : ''}" aria-pressed="${k === s}"><i class="bi bi-${k === 'groom' ? 'person-hearts' : 'flower1'}"></i>${L[k]}</button>`).join('')}</div>`
    : `<span class="ds-tag ${s}"><i class="bi bi-${s === 'groom' ? 'person-hearts' : 'flower1'}"></i>${L[s]}</span>`;
  if (dsEl.innerHTML !== html) dsEl.innerHTML = html;
}
Store.on('dataside', () => { status(); if (typeof drawActivity === 'function') drawActivity(); });
const block = document.createElement('section');
block.className = 'container page';
block.innerHTML = '<div class="card p-4 text-center lock-card"><i class="bi bi-shield-lock display-6 text-mute"></i><h2 class="mt-2">Admins only</h2><p class="text-mute mb-3" id="lockTxt"></p><div class="d-flex flex-wrap gap-2 justify-content-center"><button class="btn btn-primary" type="button" id="lockAuth"></button><a class="btn btn-outline-secondary" href="/">Go to Home</a></div></div>';
block.querySelector('#lockAuth').addEventListener('click', async () => {
  if (Store.user()) { try { sessionStorage.removeItem('mr-hi'); } catch (e) {} await Store.signOut(); }   // switch account: out first, then pick the admin one
  $('#auth').click();
});
function drawLock() {
  const u = Store.user();
  block.querySelector('#lockTxt').textContent = u ? `${u.email} is not an admin. Sign in with an admin Google account to open this page.` : 'Sign in with an admin Google account to open this page.';
  block.querySelector('#lockAuth').innerHTML = u ? '<i class="bi bi-arrow-left-right"></i>Use another account' : '<i class="bi bi-google"></i>Sign in';
  block.querySelector('#lockAuth').hidden = Store.mode !== 'cloud';
}

// ---------- confirm dialog ----------
const dlg = document.createElement('div');
dlg.className = 'modal fade'; dlg.tabIndex = -1;
dlg.innerHTML = '<div class="modal-dialog modal-dialog-centered sheet"><div class="modal-content"><div class="modal-body pt-4"><p id="askTxt" class="mb-0"></p></div>' +
  '<div class="modal-footer"><button class="btn btn-outline-secondary" id="askNo" type="button">Cancel</button><button class="btn btn-primary" id="askYes" type="button"></button></div></div></div>';
document.body.appendChild(dlg);
export function ask(text, yes) {
  return new Promise(res => {
    dlg.querySelector('#askTxt').textContent = text;
    dlg.querySelector('#askYes').textContent = yes;
    const m = window.bootstrap ? window.bootstrap.Modal.getOrCreateInstance(dlg) : null;
    if (!m) { res(confirm(text)); return; }
    let v = false;
    // a tap or Esc while the sheet is still sliding in would be ignored by Bootstrap: wait for it to finish
    let up = false; dlg.addEventListener('shown.bs.modal', () => { up = true; }, { once: true });
    const hide = () => up ? m.hide() : dlg.addEventListener('shown.bs.modal', () => m.hide(), { once: true });
    const esc = e => { if (e.key === 'Escape') { v = false; hide(); } };   // Esc = Cancel, wherever the focus is
    const finish = () => { dlg.removeEventListener('hidden.bs.modal', finish); document.removeEventListener('keydown', esc); res(v); };
    dlg.addEventListener('hidden.bs.modal', finish); document.addEventListener('keydown', esc);
    dlg.querySelector('#askYes').onclick = () => { v = true; hide(); };
    dlg.querySelector('#askNo').onclick = () => { v = false; hide(); };
    m.show();
  });
}

// ---------- toast (with optional Undo) ----------
const tw = document.createElement('div'); tw.className = 'toast-wrap';
tw.innerHTML = '<div class="toast app-toast fade" role="status" aria-live="polite"><div class="d-flex align-items-center gap-2 p-2 ps-3"><span class="flex-grow-1" id="tTxt"></span><button class="btn btn-gold btn-sm" id="tBtn" type="button" hidden></button></div></div>';
document.body.appendChild(tw);
const toastEl = tw.querySelector('.toast');
let tt = null;
function notice(text, action, ms = 6000) {
  tw.querySelector('#tTxt').textContent = text;
  const b = tw.querySelector('#tBtn');
  b.hidden = !action; if (action) { b.textContent = action.label; b.onclick = () => { action.run(); toastEl.classList.remove('show'); }; }
  toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), ms);
}
Store.on('notice', t => notice(t));
// Call just before deleting: remembers the sections, then offers Undo for 10 seconds.
export function undoMark(...sections) {
  // "!name" = that exact section; otherwise this person's own side's copy (Rooms, Checklists)
  const before = sections.map(s => { const raw = s[0] === '!' ? s.slice(1) : Store.sec(s); return [raw, Store.get(raw, true)]; });
  setTimeout(() => notice('Deleted', { label: 'Undo', run: () => before.forEach(([s, d]) => Store.replace(s, d, true)) }, 10000), 0);
  return true;
}
export { notice };

// ---------- status ----------
const msg = (t, cls = '') => { const m = $('#syncMsg'); m.textContent = t; m.className = 'sync-msg' + (cls === 'err' ? ' err' : ''); $('#dot').className = 'sync-dot ' + cls; };
const fmt = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
let wasSaving = false;
function status() {
  const cloud = Store.mode === 'cloud', u = Store.user(), edit = Store.canEdit();
  const adm = cloud && u && edit;
  setForcedSide(adm ? adminSide(u.email) : '', adm && !adminSide(u.email));
  drawDataSide(adm, adm && !adminSide(u.email));
  document.body.classList.toggle('viewonly', !edit);
  document.body.classList.toggle('can-edit', edit);
  $('#auth').hidden = !cloud || !!u;          // signed in: sign out lives in the user menu
  $('#auth').querySelector('span').textContent = u ? 'Sign out' : 'Sign in'; $('#auth').setAttribute('aria-label', u ? 'Sign out' : 'Sign in with Google'); $('#auth').title = u ? 'Sign out' : 'Sign in';
  drawWho(u, edit);
  $('#auth').querySelector('i').className = u ? 'bi bi-box-arrow-right' : 'bi bi-google';
  $('#retry').hidden = !(cloud && u && Store.state() === 'error');
  drawLinks();
  const main = document.querySelector('main');
  if (adminOnly && main) {
    main.hidden = !edit;                       // never show an admin page until an admin is confirmed
    document.body.classList.toggle('gated', !edit);   // …nor its header figures (counts, side, totals)
    const blocked = Store.ready() && !edit;
    if (blocked) drawLock();
    if (blocked && !block.isConnected) main.after(block);
    if (!blocked) block.remove();
  }
  const st = Store.state();
  const saving = cloud && edit && st === 'saving';
  if (NP()) { if (saving && !wasSaving) NP().start(); if (!saving && wasSaving) NP().done(); }
  wasSaving = saving;
  if (Store.mode === 'pending' || (cloud && !Store.loaded())) return msg(warm ? 'Syncing…' : 'Loading…', 'saving');
  if (Store.mode === 'offline') return msg('Offline — view only', 'err');
  if (!cloud) return msg('On this device', 'off');
  if (st === 'error' && u) return msg('Not saved — ' + Store.error(), 'err');
  if (!u || !edit) return msg('View only', 'off');
  if (saving) return msg('Saving…', 'saving');
  const ls = Store.lastSaved();
  msg(st === 'saved' ? 'Saved' : ls ? `Saved ${fmt(ls.at)}` : 'Live');
}
Store.on('status', status);
Store.on('error', e => msg('Cloud error: ' + (e.code || e.message || e), 'err'));

$('#auth').addEventListener('click', async () => {
  if (Store.user()) {
    const u = Store.user();
    if (!await ask(`Sign out${u.email ? ' of ' + u.email : ''}? You'll be in view mode until you sign in again.`, 'Sign out')) return;
  }
  const b = $('#auth'); const html = b.innerHTML; b.disabled = true;
  b.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span><span>' + (Store.user() ? 'Signing out' : 'Opening Google') + '</span>';
  const out = !!Store.user();
  try {
    if (out) {
      try { sessionStorage.removeItem('mr-hi'); } catch (e) {}
      await Store.signOut();
      // hard refresh so nothing from the admin session stays on screen
      try { sessionStorage.setItem('mr-splash', '1'); } catch (e) {}
      if (adminOnly) location.replace('/'); else location.reload();
      return;
    }
    await Store.signIn();
  }
  catch (e) { authFail(e, out); }
  finally { b.disabled = false; b.innerHTML = html; status(); }
});
$('#retry').addEventListener('click', () => Store.retry());

// ---------- install ----------
async function install() {
  if (!installEvt) return;
  installEvt.prompt(); const c = await installEvt.userChoice; installEvt = null; $('#install').hidden = true; drawLinks();
  if (c && c.outcome === 'accepted') { try { localStorage.setItem('mr-install', 'done'); } catch (e) {} hideInstallCard(); }
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (standalone) return; installEvt = e; $('#install').hidden = false; drawLinks(); if (icard) drawInstallCard(); });
addEventListener('appinstalled', () => { try { localStorage.setItem('mr-install', 'done'); } catch (e) {} hideInstallCard(); });

// ---------- "Install the app" card on a first visit ----------
const UA = navigator.userAgent;
const iOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inApp = /FBAN|FBAV|Instagram|Line\/|WhatsApp|wv\)/.test(UA);
let icard = null;
function installDue() {
  if (standalone) return false;
  let v = ''; try { v = localStorage.getItem('mr-install') || ''; } catch (e) {}
  if (v === 'done') return false;
  if (v.startsWith('later:') && Date.now() < +v.slice(6)) return false;   // "Not now" → ask again in a week
  return true;
}
function drawInstallCard() {
  const how = installEvt ? '' :
    inApp ? `Open this page in ${iOS ? 'Safari' : 'Chrome'} first (tap <i class="bi bi-three-dots"></i> → Open in browser), then add it to your home screen.` :
    iOS ? (/CriOS/.test(UA) ? 'Tap <b>Share</b> <i class="bi bi-box-arrow-up"></i> in the address bar, then <b>Add to Home Screen</b>.'
                            : 'Tap <b>Share</b> <i class="bi bi-box-arrow-up"></i> at the bottom, then <b>Add to Home Screen</b> <i class="bi bi-plus-square"></i>.')
        : 'Tap the browser menu <i class="bi bi-three-dots-vertical"></i>, then <b>Install app</b> or <b>Add to Home screen</b>.';
  icard.innerHTML = `<button class="ic-x" type="button" data-ic="later" aria-label="Not now"><i class="bi bi-x-lg"></i></button>
    <img src="/icons/icon-192.png" alt="" width="52" height="52">
    <div class="ic-t"><b>Get the wedding app</b><span>One tap from your home screen — opens full screen and works with weak signal.</span>
      ${how ? `<p class="ic-how">${how}</p>` : ''}
      <div class="ic-b">${installEvt ? '<button class="btn btn-gold btn-sm" type="button" data-ic="go"><i class="bi bi-download"></i>Install</button>' : ''}
        <button class="btn btn-link btn-sm" type="button" data-ic="later">Not now</button></div></div>`;
}
function hideInstallCard() { if (!icard) return; const c = icard; icard = null; c.classList.remove('show'); setTimeout(() => c.remove(), 400); }
function showInstallCard() {
  if (icard || !installDue()) return;
  if (document.querySelector('#splash, #sideAsk.show, .modal.show')) { setTimeout(showInstallCard, 1500); return; }   // wait for the welcome screens
  icard = document.createElement('div'); icard.className = 'install-card'; icard.setAttribute('role', 'dialog'); icard.setAttribute('aria-label', 'Install the app');
  drawInstallCard(); document.body.appendChild(icard);
  requestAnimationFrame(() => requestAnimationFrame(() => icard && icard.classList.add('show')));
  icard.addEventListener('click', e => {
    const b = e.target.closest('[data-ic]'); if (!b) return;
    if (b.dataset.ic === 'go') install();
    else { try { localStorage.setItem('mr-install', 'later:' + (Date.now() + 7 * 864e5)); } catch (e) {} hideInstallCard(); }
  });
}
if (installDue()) setTimeout(showInstallCard, 4000);
$('#install').addEventListener('click', install);
// ---------- updates: when a new version is published, everyone must refresh ----------
function authReturnPending() {
  const q = `${location.search || ''}${location.hash || ''}`;
  if (/(?:^|[?&#])(authType|firebaseError|providerId|g_at|g_id)=/.test(q)) return true;
  try {
    const t = +sessionStorage.getItem('mr-auth-pending');
    if (t && Date.now() - t < 60000) return true;
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i) || '';
      if (/^firebase:/i.test(k) && /redirect|pending/i.test(k)) return true;
    }
  } catch (e) {}
  return false;
}
if ('serviceWorker' in navigator) {
  const hadSW = !!navigator.serviceWorker.controller;   // first ever visit: taking control is not an update
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').then(reg => {
    // apps left open in the background: look for a new version when brought back, and every 20 minutes
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 20 * 60 * 1000);
  }).catch(() => {}));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !authReturnPending()) updateNow(); });
}
let updating = false;
function updateNow() {
  if (updating) return; updating = true;
  const o = document.createElement('div'); o.className = 'update-ov'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'updT');
  o.innerHTML = `<div class="update-card"><div class="side-ask-tag"><span class="hk">#<b>RAGHAV</b><i>ki</i><b>MEHAK</b></span></div><i class="bi bi-stars"></i>
    <h2 id="updT">New version available</h2><p>The app has been updated. Refresh to keep using it — your changes are saved first.</p>
    <button class="btn btn-gold btn-lg w-100" type="button"><i class="bi bi-arrow-clockwise"></i>Update now</button><small>Updating automatically in <b>10</b>s</small></div>`;
  document.body.appendChild(o); document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => o.classList.add('show'));
  const btn = o.querySelector('button'), sec = o.querySelector('small b');
  let n = 10, t = setInterval(() => { n--; sec.textContent = n; if (n <= 0) go(); }, 1000);
  async function go() {
    if (authReturnPending()) { clearInterval(t); o.remove(); document.body.style.overflow = ''; updating = false; return; }
    clearInterval(t); btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>Updating…';
    try { if (Store.pending() && Store.canSync()) await Promise.race([Store.flush(), new Promise(r => setTimeout(r, 3000))]); } catch (e) {}
    try { sessionStorage.setItem('mr-splash', '1'); } catch (e) {}
    location.reload();
  }
  btn.addEventListener('click', go); btn.focus();
}

// ---------- NProgress on page changes ----------
if (NP() && Store.mode === 'local') NP().done();
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || !NP() || a.target === '_blank' || e.metaKey || e.ctrlKey) return;
  const u = new URL(a.href, location.href);
  if (u.origin === location.origin && u.pathname !== location.pathname) NP().start();
});
addEventListener('pageshow', () => NP() && NP().done());

// ---------- faster page switches: fetch the other pages ahead of time ----------
const fetched = new Set([location.pathname]);
function prefetch(href) {
  let u; try { u = new URL(href, location.href); } catch (e) { return; }
  if (u.origin !== location.origin || fetched.has(u.pathname) || /\.(png|jpe?g|json|xlsx|pdf)$/i.test(u.pathname)) return;
  fetched.add(u.pathname);
  const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.appendChild(l);
}
['touchstart', 'mouseover', 'focusin'].forEach(ev => document.addEventListener(ev, e => { const a = e.target.closest && e.target.closest('a[href]'); if (a) prefetch(a.href); }, { passive: true }));
// after the page settles, warm up the main tabs too
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => visible().forEach(p => prefetch(p.href)));

// ---------- remember where you were on each page (back / tab switches land in the same spot) ----------
const SCROLL = 'mr-scroll:' + location.pathname;
addEventListener('pagehide', () => { try { sessionStorage.setItem(SCROLL, String(Math.round(scrollY))); } catch (e) {} });
{
  let y = 0; try { y = +sessionStorage.getItem(SCROLL) || 0; } catch (e) {}
  const nav0 = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (y > 0 && nav0 && nav0.type === 'back_forward') {
    const go = () => scrollTo(0, y);
    requestAnimationFrame(go); Store.on('loaded', () => requestAnimationFrame(go));
  }
}

// ---------- offline / back online ----------
addEventListener('offline', () => notice("You're offline — changes stay on this phone and save when you're back."));
addEventListener('online', () => { notice('Back online', null, 2500); if (Store.pending() && Store.canSync()) Store.flush(); });

// ---------- Activity accordion (admins only): who did what on this page ----------
const LOG_SECTIONS = { '/': null, '/today': null, '/schedule': ['schedule'], '/rooms': ['rooms'], '/checklists': ['checklists'],
  '/contacts': ['contacts'], '/messages': ['messages'], '/admins': ['admins', 'rooms', 'rooms_b', 'schedule', 'contacts', 'contacts_b', 'checklists', 'checklists_b'] };
const SECTION_NAME = { rooms: 'Rooms', schedule: 'Schedule', rooms_b: "Rooms (bride's side)", contacts: 'Contacts', contacts_b: "Contacts (bride's side)", checklists: 'Checklists', checklists_b: "Checklists (bride's side)", messages: 'Messages', admins: 'Admins' };
const mainEl = document.querySelector('main');
let actLimit = 30;
const ago = iso => { const s = (Date.now() - new Date(iso)) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
const esc2 = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const firstName = n => String(n || '').split(/[\s@]/)[0] || 'Someone';
let act = null;
if (mainEl && here in LOG_SECTIONS) {
  act = document.createElement('section');
  act.className = 'accordion activity super-only mt-4';
  act.innerHTML = `<div class="accordion-item"><h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#actlog" aria-expanded="false" aria-controls="actlog">
    <i class="bi bi-clock-history me-2"></i><span class="fw-bold">Activity</span><span class="ms-2 small text-mute" id="actCount"></span></button></h2>
    <div id="actlog" class="accordion-collapse collapse"><div class="accordion-body p-0"><div id="actList"></div></div></div></div>`;
  mainEl.appendChild(act);
}
function drawActivity() {
  if (!act) return;
  act.hidden = !Store.isSuper();
  if (act.hidden) return;
  const sec = LOG_SECTIONS[here] && (here === '/admins' ? LOG_SECTIONS[here] : LOG_SECTIONS[here].map(s => Store.sec(s)));
  const L = Store.logs(sec);
  act.querySelector('#actCount').textContent = L.length ? `${L.length} change${L.length > 1 ? 's' : ''} · last ${ago(L[0].at)} by ${firstName(L[0].by)}` : 'no changes yet';
  let day = '';
  act.querySelector('#actList').innerHTML = L.length ? L.slice(0, actLimit).map(x => {
    const d = new Date(x.at).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    const head = d !== day ? (day = d, `<div class="act-day">${d}</div>`) : '';
    return head + `<div class="act-row"><span class="act-av">${esc2(firstName(x.by)[0] || '?')}</span><div class="act-txt"><b>${esc2(firstName(x.by))}</b> ${esc2(x.text)}
      <div class="act-meta">${new Date(x.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} · ${ago(x.at)}${sec === null || sec.length > 1 ? ' · ' + (SECTION_NAME[x.section] || x.section) : ''}</div></div></div>`;
  }).join('') + (L.length > actLimit ? '<div class="p-2 text-center"><button class="btn btn-light border btn-sm" type="button" id="actMore">Show more</button></div>' : '')
    : '<p class="text-mute p-3 mb-0">No changes recorded yet. Every edit made from now on shows up here.</p>';
  const more = act.querySelector('#actMore'); if (more) more.onclick = () => { actLimit += 50; drawActivity(); };
}
Store.on('log', drawActivity); Store.on('status', drawActivity);
setInterval(drawActivity, 60000);

// ---------- first-paint animation + petals on Home ----------
setTimeout(() => document.body.classList.add('entered'), 1100);
if (here === '/' && !reduce) {
  const top = document.querySelector('.hero');
  if (top) {
    const p = document.createElement('div'); p.className = 'petals'; p.setAttribute('aria-hidden', 'true');
    p.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 7.3 + (i % 3) * 5) % 100}%;animation-duration:${8 + (i % 5) * 1.6}s;animation-delay:${-(i * 1.1)}s;--dx:${(i % 2 ? 1 : -1) * (20 + (i % 4) * 15)}px"></i>`).join('');
    top.prepend(p);
  }
}
// ask "which side are you from?" once, after the loading screen
// (waits until sign-in is known, so admins with a fixed side are never asked)
if (!getSide()) {
  const ask1 = () => { const go = () => setTimeout(() => { if (!sideLocked()) askSide(); }, 300); Store.loaded() ? go() : Store.on('loaded', go); };
  splash ? setTimeout(ask1, 2700) : ask1();
}
status();
Store.init();

// ---------- who is signed in (chip in the top bar) ----------
function drawWho(u, edit) {
  const el = $('#userChip'); if (!el) return;
  if (!u) { el.hidden = true; el.innerHTML = ''; return; }
  const name = (u.displayName || u.email || '').split(/[ @]/)[0];
  const side = adminSide(u.email);
  const role = !edit ? 'Viewer' : side === '' ? 'Super admin' : side === 'bride' ? "Bride's side" : "Groom's side";
  const cls = !edit ? 'v' : side === '' ? 's' : side === 'bride' ? 'b' : 'g';
  const av = u.photoURL ? `<img src="${u.photoURL.replace(/"/g, '')}" alt="" referrerpolicy="no-referrer">` : `<b>${(name[0] || '?').toUpperCase()}</b>`;
  const html = `<span class="av">${av}</span><span class="nm">${name.replace(/[<>&"]/g, '')}<small class="${cls}">${role}</small></span><i class="bi bi-chevron-down caret"></i>`;
  if (el.innerHTML !== html) el.innerHTML = html;
  const safe = v => String(v || '').replace(/[<>&"]/g, '');
  const menu = `<div class="um-head"><span class="av">${av}</span><div><b>${safe(u.displayName || name)}</b><span>${safe(u.email)}</span><small class="${cls}">${role}</small></div></div>
    ${edit && side === '' ? `<div class="um-label">Show functions for</div><div class="um-seg">${[['groom', "Groom's"], ['bride', "Bride's"], ['all', 'Both']].map(([k, l]) => `<button type="button" data-um="view" data-v="${k}" class="${getSide() === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
    ${edit ? `<a class="um-item" role="menuitem" href="/admins"><i class="bi bi-shield-lock"></i>Admins &amp; backup</a><a class="um-item" role="menuitem" href="/debug"><i class="bi bi-activity"></i>Diagnostics &amp; privacy check</a>` : ''}
    ${!standalone && installEvt ? '<button type="button" class="um-item" role="menuitem" data-um="install"><i class="bi bi-download"></i>Install app</button>' : ''}
    <button type="button" class="um-item" role="menuitem" data-um="refresh"><i class="bi bi-arrow-clockwise"></i>Refresh app</button>
    <div class="um-sep"></div>
    <button type="button" class="um-item danger" role="menuitem" data-um="out"><i class="bi bi-box-arrow-right"></i>Sign out</button>`;
  if ($('#umenu').innerHTML !== menu) $('#umenu').innerHTML = menu;
  el.hidden = false; el.title = `${u.email} · ${role}`;
}

// ---------- full-screen loader while switching pages ----------
const rov = document.createElement('div'); rov.className = 'route-ov'; rov.setAttribute('aria-hidden', 'true');
rov.innerHTML = '<div class="ro-card"><div class="ro-ring"><span>R<i class="rk">ki</i>M</span></div><div class="ro-tag"><span class="hk">#<b>RAGHAV</b><i>ki</i><b>MEHAK</b></span></div><div class="ro-dots"><i></i><i></i><i></i></div></div>';
document.body.appendChild(rov);
let navFlag = false; try { navFlag = sessionStorage.getItem('mr-nav') === '1'; sessionStorage.removeItem('mr-nav'); } catch (e) {}
if (navFlag && !reduce) {                       // arriving from another page: start covered, then reveal
  rov.classList.add('show', 'instant');
  const reveal = () => { rov.classList.remove('instant'); requestAnimationFrame(() => rov.classList.remove('show')); };
  (warm || Store.loaded()) ? setTimeout(reveal, 180) : (Store.on('loaded', reveal), setTimeout(reveal, 3000));
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || a.target === '_blank' || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
  try { sessionStorage.setItem('mr-nav', '1'); } catch (err) {}
  if (!reduce) rov.classList.add('show');
});
addEventListener('pageshow', e => { if (e.persisted) rov.classList.remove('show', 'instant'); });

// ---------- a small notice for every change you make ----------
Store.on('action', text => { if (!text) return; notice('✓ ' + text.charAt(0).toUpperCase() + text.slice(1), null, 3000); });
Store.on('status', () => {
  const u = Store.user(); if (!u || Store.mode !== 'cloud' || !Store.ready()) return;
  try { if (sessionStorage.getItem('mr-hi') === u.email) return; sessionStorage.setItem('mr-hi', u.email); } catch (e) { return; }
  notice(`Signed in as ${(u.displayName || u.email)}${Store.canEdit() ? '' : ' — view only'}`, null, 3000);
});

// user menu (tap the chip)
{
  const chip = $('#userChip'), menu = $('#umenu');
  const close = () => { menu.hidden = true; menu.classList.remove('show'); chip.setAttribute('aria-expanded', 'false'); };
  chip.addEventListener('click', e => { e.stopPropagation(); if (!menu.hidden) return close(); menu.hidden = false; requestAnimationFrame(() => menu.classList.add('show')); chip.setAttribute('aria-expanded', 'true'); });
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-um]'); if (!b) return;
    const k = b.dataset.um;
    if (k === 'view') { setSide(b.dataset.v); if (b.dataset.v === 'groom' || b.dataset.v === 'bride') Store.setDataSide(b.dataset.v); status(); return; }      // keep the menu open to show the change
    close();
    if (k === 'out') $('#auth').click();
    else if (k === 'install') install();
    else if (k === 'refresh') { try { sessionStorage.setItem('mr-splash', '1'); } catch (err) {} navigator.serviceWorker?.getRegistration().then(r => r && r.update()).finally(() => location.reload()); }
  });
  document.addEventListener('click', e => { if (!menu.hidden && e.target.isConnected && !e.target.closest('.user-wrap')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { close(); chip.focus(); } });
}

// ---------- sign-in problems, in plain words (shown as a notice: the status text is hidden on small phones) ----------
function authFail(e, out) {
  const c = (e && (e.code || e.message)) || '';
  const t = out ? 'Sign-out failed — check the internet and try again.'
    : /popup-closed|cancelled-popup|user-cancelled/.test(c) ? 'Sign-in was closed before finishing. Tap Sign in and pick your Google account.'
    : /popup-blocked/.test(c) ? 'The browser blocked the Google window. Allow pop-ups for this site, or add the app to your home screen.'
    : /unauthorized-domain/.test(c) ? 'This web address is not allowed for sign-in yet (Firebase → Authentication → Settings → Authorized domains).'
    : /network/.test(c) ? 'No internet — sign-in needs a connection.'
    : /redirect_uri|invalid-auth|argument-error|internal-error|invalid-credential/.test(c) ? 'Sign-in did not finish. Check the internet and try again.'
    : 'Sign-in failed: ' + c;
  msg(out ? 'Sign-out failed' : 'Sign-in failed', 'err');
  notice(t, { label: 'Try again', run: () => $('#auth').click() }, 9000);
}
Store.on('authError', e => authFail(e, false));

// ---------- if the database refuses part of the programme, say so (instead of functions silently missing) ----------
function drawRefused() {
  const parts = Store.refusedParts(); let el = document.getElementById('refusedBar');
  if (!parts.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'refusedBar'; el.className = 'refused-bar'; el.setAttribute('role', 'status'); document.querySelector('main')?.before(el); }
  const name = p => p === 'schedule_g' ? "groom's side programme" : p === 'schedule_b' ? "bride's side programme" : p;
  el.innerHTML = `<i class="bi bi-exclamation-triangle-fill"></i><div><b>The database refused ${parts.map(name).join(' and ')}</b> — that part was left as it is, and changes to it are not being saved. Publish the latest Firestore rules.</div>`;
}
Store.on('refused', drawRefused);
