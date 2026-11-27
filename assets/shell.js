// Shared navigation, optional Google sign-in, autosave status, install support.
// Not signed in (or not an admin) = view mode.
// Add new pages to PAGES. `admin: true` hides the link for view-only people.
// A page whose <body> has data-admin-only is blocked for view-only people.
import { Store } from './store.js';

const PAGES = [
  { href: '/', label: 'Home' },
  { href: '/today', label: 'Today' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/guests', label: 'Guests' },
  { href: '/rooms', label: 'Aggarwal Sadan Rooms' },
  { href: '/arrivals', label: 'Arrivals' },
  { href: '/vehicles', label: 'Vehicles' },
  { href: '/food', label: 'Food count' },
  { href: '/contacts', label: 'Contacts', admin: true },
  { href: '/messages', label: 'Messages', admin: true },
  { href: '/tasks', label: 'Tasks', admin: true },
  { href: '/shopping', label: 'Shopping', admin: true },
  { href: '/budget', label: 'Budget', admin: true },
  { href: '/shagun', label: 'Shagun', admin: true },
  { href: '/admins', label: 'Admins', admin: true },
];
const here = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';

// ---- nav ----
const nav = document.createElement('nav');
nav.className = 'nav';
nav.innerHTML = '<a class="brand" href="/">#RAGHAVKIMEHAK</a><div class="links"></div>' +
  '<div class="sync"><span id="syncMsg" aria-live="polite"></span>' +
  '<button class="sbtn main" id="retry" type="button" hidden>Retry</button>' +
  '<button class="sbtn" id="install" type="button" hidden>Install app</button>' +
  '<button class="sbtn" id="auth" type="button">Sign in</button></div>';
document.body.prepend(nav);
const $ = s => nav.querySelector(s);

function drawLinks() {
  const links = $('.links'); links.textContent = '';
  PAGES.filter(p => !p.admin || Store.canEdit()).forEach(p => {
    const a = document.createElement('a');
    a.href = p.href; a.textContent = p.label;
    if (p.href === here) a.setAttribute('aria-current', 'page');
    links.appendChild(a);
  });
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

// ---- small notice (e.g. someone else edited at the same time) ----
const toast = document.createElement('div');
toast.className = 'toast'; toast.setAttribute('role', 'status');
document.body.appendChild(toast);
let tt = null;
Store.on('notice', t => { toast.textContent = t; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 6000); });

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
  if (!cloud) return msg('Saved on this device');
  if (Store.state() === 'error' && u) return msg('Problem — ' + Store.error());
  if (!u) return msg('View only · sign in to edit');
  if (!edit) return msg('View only · ' + (u.email || ''));
  const st = Store.state();
  if (st === 'saving') return msg('Saving…');
  if (st === 'error') return msg('Not saved — ' + Store.error());
  const ls = Store.lastSaved();
  msg(st === 'saved' ? 'All changes saved ✓' : ls ? `Last change ${fmt(ls.at)} · ${ls.by}` : 'Live');
}
Store.on('status', status);
Store.on('error', e => msg('Cloud error: ' + (e.code || e.message || e)));

$('#auth').addEventListener('click', async () => {
  try { Store.user() ? await Store.signOut() : await Store.signIn(); }
  catch (e) { msg((Store.user() ? 'Sign-out' : 'Sign-in') + ' failed: ' + (e.code || e.message)); }
});

// ---- install as an app (Android / desktop Chrome; iPhone: Share → Add to Home Screen) ----
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install').hidden = false; });
$('#install').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#install').hidden = true; });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
$('#retry').addEventListener('click', () => Store.retry());

status();
Store.init();
