// Shared navigation, Google login screen, Save / Refetch bar.
// Add new pages to PAGES. `admin: true` hides the link for view-only people.
// A page whose <body> has data-admin-only is blocked for view-only people.
import { Store } from './store.js';

const PAGES = [
  { href: '/', label: 'Home' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/rooms', label: 'Aggarwal Sadan Rooms' },
  { href: '/tasks', label: 'Tasks', admin: true },
  { href: '/contacts', label: 'Contacts' },
  { href: '/messages', label: 'Messages' },
  { href: '/admins', label: 'Admins', admin: true },
];
const here = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';

// ---- nav ----
const nav = document.createElement('nav');
nav.className = 'nav';
nav.innerHTML = '<a class="brand" href="/">#RAGHAVKIMEHAK</a><div class="links"></div>' +
  '<div class="sync"><span id="syncMsg" aria-live="polite"></span>' +
  '<button class="sbtn" id="refetch" type="button">Refetch</button>' +
  '<button class="sbtn main" id="save" type="button">Save</button>' +
  '<button class="sbtn" id="auth" type="button"></button></div>';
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

// ---- login screen ----
const gate = document.createElement('div');
gate.className = 'gate';
gate.innerHTML = '<div class="gcard"><p class="gtag">#RAGHAVKIMEHAK</p><h1>Mehak &amp; Raghav<br>wedding planner</h1>' +
  '<p class="gsub">9–12 December 2026 · Sri Ganganagar</p>' +
  '<button class="gbtn" id="gIn" type="button"><svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Sign in with Google</button>' +
  '<p class="gsub" id="gMsg">Family admins can edit. Everyone else can view.</p></div>';
document.body.appendChild(gate);
gate.querySelector('#gIn').addEventListener('click', async () => {
  gate.querySelector('#gMsg').textContent = 'Opening Google…';
  try { await Store.signIn(); } catch (e) { gate.querySelector('#gMsg').textContent = 'Sign-in failed: ' + (e.code || e.message); }
});

// ---- admin-only page guard ----
const adminOnly = document.body.hasAttribute('data-admin-only');
const block = document.createElement('section');
block.className = 'band';
block.innerHTML = '<h2>Admins only</h2><p class="note">This page is only for the family admins. <a href="/">Go to Home</a>.</p>';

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

function status() {
  const cloud = Store.mode === 'cloud', u = Store.user(), edit = Store.canEdit();
  document.body.classList.toggle('viewonly', !edit);
  gate.classList.toggle('on', cloud && Store.ready() && !u);
  $('#refetch').hidden = !(cloud && u);
  $('#save').hidden = !(cloud && u && edit);
  $('#auth').hidden = !(cloud && u);
  $('#auth').textContent = 'Sign out';
  $('#save').disabled = !Store.dirty();
  drawLinks();
  const main = document.querySelector('main');
  if (adminOnly && main) {
    const blocked = Store.ready() && !edit;
    main.hidden = blocked;
    if (blocked && !block.isConnected) main.after(block);
    if (!blocked) block.remove();
  }
  if (!cloud) return msg('Device-only mode');
  if (!u) return msg('');
  if (!edit) return msg('View only · ' + (u.email || ''));
  if (Store.dirty()) return msg('Unsaved changes');
  const ls = Store.lastSaved();
  msg(ls ? `Saved ${fmt(ls.at)} · ${ls.by}` : 'Up to date');
}
Store.on('status', status);
Store.on('error', e => msg('Cloud error: ' + (e.code || e.message || e)));

$('#auth').addEventListener('click', async () => {
  if (Store.dirty() && Store.canEdit() && !(await ask('You have unsaved changes. Sign out anyway?', 'Sign out'))) return;
  try { await Store.signOut(); } catch (e) { msg('Sign-out failed'); }
});
$('#save').addEventListener('click', async () => {
  msg('Saving…');
  try {
    const r = await Store.save();
    if (r.conflict.length) {
      const over = await ask('Someone else saved newer changes since you last refetched. Overwrite them with yours, or cancel and Refetch first?', 'Overwrite');
      if (over) await Store.save(true);
    }
    status();
  } catch (e) { msg('Save failed: ' + (e.code || e.message)); }
});
$('#refetch').addEventListener('click', async () => {
  if (Store.dirty() && Store.canEdit() && !(await ask('You have unsaved changes on this phone. Refetch will replace them with the saved version.', 'Refetch anyway'))) return;
  msg('Fetching…');
  try { await Store.refetch(); } catch (e) { msg('Refetch failed: ' + (e.code || e.message)); }
});
window.addEventListener('beforeunload', e => { if (Store.mode === 'cloud' && Store.canEdit() && Store.dirty()) { e.preventDefault(); e.returnValue = ''; } });

status();
Store.init();
