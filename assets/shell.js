// Shared navigation, optional Google sign-in, autosave status, undo, install support.
// Phones: compact top bar + bottom tab bar (5 main pages) + "More" sheet.
// Wide screens: all links in the top bar.
// Not signed in (or not an admin) = view mode.
// Add new pages to PAGES. `tab: true` puts it in the phone tab bar; `admin: true` hides it for view-only people.
// A page whose <body> has data-admin-only is blocked for view-only people.
import { Store } from './store.js';

const I = {
  home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  today: '<path d="M7 2v3M17 2v3M3 9h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><circle cx="12" cy="15" r="2.2"/>',
  guests: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.6.1 4.4 2 4.9 4.8"/>',
  rooms: '<path d="M3 20V10l9-6 9 6v10"/><path d="M8 20v-5h8v5M3 20h18"/>',
  schedule: '<path d="M4 6h16M4 12h10M4 18h13"/><circle cx="19" cy="12" r="1.4"/>',
  more: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

const PAGES = [
  { href: '/', label: 'Home', tab: 'home' },
  { href: '/today', label: 'Today', tab: 'today' },
  { href: '/guests', label: 'Guests', tab: 'guests' },
  { href: '/rooms', label: 'Aggarwal Sadan Rooms', short: 'Rooms', tab: 'rooms' },
  { href: '/schedule', label: 'Schedule', tab: 'schedule' },
  { href: '/arrivals', label: 'Arrivals' },
  { href: '/vehicles', label: 'Vehicles' },
  { href: '/food', label: 'Food count' },
  { href: '/checklists', label: 'Checklists' },
  { href: '/photos', label: 'Photo checklist' },
  { href: '/contacts', label: 'Contacts', admin: true },
  { href: '/messages', label: 'Messages', admin: true },
  { href: '/tasks', label: 'Tasks', admin: true },
  { href: '/shopping', label: 'Shopping', admin: true },
  { href: '/budget', label: 'Budget', admin: true },
  { href: '/shagun', label: 'Shagun', admin: true },
  { href: '/print', label: 'Print sheets', admin: true },
  { href: '/admins', label: 'Admins & backup', admin: true },
  { href: '/guest', label: 'Guest programme page' },
  { href: '/debug', label: 'Diagnostics' },
];
let installEvt = null;
const here = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
const visible = () => PAGES.filter(p => !p.admin || Store.canEdit());

// ---- top bar ----
const nav = document.createElement('nav');
nav.className = 'nav';
nav.innerHTML = '<a class="brand" href="/">#RAGHAVKIMEHAK</a><div class="links"></div>' +
  '<div class="sync"><span id="syncMsg" aria-live="polite"></span>' +
  '<button class="sbtn main" id="retry" type="button" hidden>Retry</button>' +
  '<button class="sbtn" id="install" type="button" hidden>Install</button>' +
  '<button class="sbtn" id="auth" type="button">Sign in</button></div>';
document.body.prepend(nav);
const $ = s => nav.querySelector(s);

// ---- bottom tab bar (phones) ----
const tabs = document.createElement('nav');
tabs.className = 'tabbar'; tabs.setAttribute('aria-label', 'Main');
document.body.appendChild(tabs);
const sheet = document.createElement('div');
sheet.className = 'sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'More pages');
document.body.appendChild(sheet);
const closeSheet = () => sheet.classList.remove('on');
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

function drawLinks() {
  const links = $('.links'); links.textContent = '';
  visible().filter(p => p.href !== '/guest' && p.href !== '/debug').forEach(p => {
    const a = document.createElement('a');
    a.href = p.href; a.textContent = p.label;
    if (p.href === here) a.setAttribute('aria-current', 'page');
    links.appendChild(a);
  });
  const main = PAGES.filter(p => p.tab);
  const inMore = !main.some(p => p.href === here);
  tabs.innerHTML = main.map(p => `<a href="${p.href}" ${p.href === here ? 'aria-current="page"' : ''}>${svg(p.tab)}<span>${p.short || p.label}</span></a>`).join('') +
    `<button type="button" id="moreBtn" ${inMore ? 'aria-current="page"' : ''}>${svg('more')}<span>More</span></button>`;
  const rest = visible().filter(p => !p.tab);
  sheet.innerHTML = `<div class="sheetin"><div class="grab"></div><div class="sgrid">${rest.map(p =>
    `<a href="${p.href}" ${p.href === here ? 'aria-current="page"' : ''}>${p.label}</a>`).join('')}</div>
    ${installEvt ? '<button class="btn" type="button" id="install2" style="width:100%;justify-content:center;margin-top:12px">Install as app</button>' : ''}
    <p class="note" style="text-align:center">iPhone: Share → Add to Home Screen to install.</p></div>`;
  tabs.querySelector('#moreBtn').onclick = () => sheet.classList.add('on');
  const i2 = sheet.querySelector('#install2'); if (i2) i2.onclick = install;
}

// ---- admin-only page guard ----
const adminOnly = document.body.hasAttribute('data-admin-only');
const block = document.createElement('section');
block.className = 'band';
block.innerHTML = '<h2>Admins only</h2><p class="note">This page is only for the family admins. Sign in with an admin Google account, or <a href="/">go to Home</a>.</p>';

// ---- confirm dialog ----
const dlg = document.createElement('div');
dlg.className = 'ov';
dlg.innerHTML = '<div class="dlg" role="alertdialog" aria-modal="true"><p id="askTxt" style="margin-top:0"></p>' +
  '<div class="acts" style="justify-content:flex-end"><button class="btn ghost" id="askNo" type="button">Cancel</button>' +
  '<button class="btn" id="askYes" type="button"></button></div></div>';
document.body.appendChild(dlg);
export function ask(text, yes) {
  return new Promise(res => {
    dlg.querySelector('#askTxt').textContent = text;
    dlg.querySelector('#askYes').textContent = yes;
    dlg.classList.add('on');
    const done = v => { dlg.classList.remove('on'); res(v); };
    dlg.querySelector('#askYes').onclick = () => done(true);
    dlg.querySelector('#askNo').onclick = () => done(false);
  });
}

const msg = t => { $('#syncMsg').textContent = t; };
const fmt = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// ---- bottom notice bar, optionally with an action (Undo) ----
const toast = document.createElement('div');
toast.className = 'toast'; toast.setAttribute('role', 'status');
toast.innerHTML = '<span></span><button type="button" hidden></button>';
document.body.appendChild(toast);
let tt = null;
function notice(text, action, ms = 6000) {
  toast.querySelector('span').textContent = text;
  const b = toast.querySelector('button');
  b.hidden = !action; if (action) { b.textContent = action.label; b.onclick = () => { action.run(); toast.classList.remove('on'); }; }
  toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), ms);
}
Store.on('notice', t => notice(t));

// Call just before deleting: remembers the sections, then offers "Undo" for 10 seconds.
// Returns true so it can sit where a confirm used to be.
export function undoMark(...sections) {
  const before = sections.map(s => [s, Store.get(s)]);
  setTimeout(() => notice('Deleted', { label: 'Undo', run: () => before.forEach(([s, d]) => Store.replace(s, d)) }, 10000), 0);
  return true;
}

function status() {
  const cloud = Store.mode === 'cloud', u = Store.user(), edit = Store.canEdit();
  document.body.classList.toggle('viewonly', !edit);
  $('#auth').hidden = !cloud;
  $('#auth').textContent = u ? 'Sign out' : 'Sign in';
  $('#retry').hidden = !(cloud && u && Store.state() === 'error');
  drawLinks();
  const main = document.querySelector('main');
  if (adminOnly && main) {
    const blocked = Store.ready() && !edit;
    main.hidden = blocked;
    if (blocked && !block.isConnected) main.after(block);
    if (!blocked) block.remove();
  }
  nav.dataset.state = !cloud ? 'local' : Store.state();
  if (!cloud) return msg('Saved on this device');
  if (Store.state() === 'error' && u) return msg('Not saved — ' + Store.error());
  if (!u) return msg('View only');
  if (!edit) return msg('View only · ' + (u.email || ''));
  const st = Store.state();
  if (st === 'saving') return msg('Saving…');
  const ls = Store.lastSaved();
  msg(st === 'saved' ? 'Saved ✓' : ls ? `Saved ${fmt(ls.at)}` : 'Live');
}
Store.on('status', status);
Store.on('error', e => msg('Cloud error: ' + (e.code || e.message || e)));

$('#auth').addEventListener('click', async () => {
  try { Store.user() ? await Store.signOut() : await Store.signIn(); }
  catch (e) { msg((Store.user() ? 'Sign-out' : 'Sign-in') + ' failed: ' + (e.code || e.message)); }
});
$('#retry').addEventListener('click', () => Store.retry());

// ---- install as an app (Android / desktop Chrome; iPhone: Share → Add to Home Screen) ----
async function install() { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#install').hidden = true; drawLinks(); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install').hidden = false; drawLinks(); });
$('#install').addEventListener('click', install);
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

// entrance animation only on first paint (re-renders stay still)
setTimeout(() => document.body.classList.add('entered'), 900);
// falling marigold petals on the Home header
if (here === '/' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const top = document.querySelector('.top');
  if (top) {
    const p = document.createElement('div'); p.className = 'petals'; p.setAttribute('aria-hidden', 'true');
    p.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7.3 + (i % 3) * 5) % 100}%;animation-duration:${7 + (i % 5) * 1.6}s;animation-delay:${-(i * 1.1)}s;--dx:${(i % 2 ? 1 : -1) * (20 + (i % 4) * 15)}px"></i>`).join('');
    top.prepend(p);
  }
}
status();
Store.init();
