// Shared navigation and cloud Save / Refetch bar.
// Add new pages to PAGES.
import { Store } from './store.js';

const PAGES = [
  ['/', 'Home'],
  ['/rooms', 'Aggarwal Sadan Rooms'],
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
const links = nav.querySelector('.links');
PAGES.forEach(([href, label]) => {
  const a = document.createElement('a');
  a.href = href; a.textContent = label;
  if (href === here) a.setAttribute('aria-current', 'page');
  links.appendChild(a);
});
document.body.prepend(nav);

// ---- confirm dialog (window.confirm is avoided for a nicer phone UI) ----
const dlg = document.createElement('div');
dlg.className = 'ov'; dlg.id = 'askOv';
dlg.innerHTML = '<div class="dlg" role="alertdialog" aria-modal="true"><p id="askTxt" style="margin-top:0"></p>' +
  '<div class="acts" style="justify-content:flex-end"><button class="btn ghost" id="askNo" type="button">Cancel</button>' +
  '<button class="btn" id="askYes" type="button"></button></div></div>';
document.body.appendChild(dlg);
function ask(text, yes) {
  return new Promise(res => {
    dlg.querySelector('#askTxt').textContent = text;
    dlg.querySelector('#askYes').textContent = yes;
    dlg.classList.add('on');
    const done = v => { dlg.classList.remove('on'); res(v); };
    dlg.querySelector('#askYes').onclick = () => done(true);
    dlg.querySelector('#askNo').onclick = () => done(false);
  });
}

const $ = s => nav.querySelector(s);
const msg = t => { $('#syncMsg').textContent = t; };
const fmt = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function status() {
  const cloud = Store.mode === 'cloud', u = Store.user();
  $('#save').hidden = $('#refetch').hidden = !(cloud && u);
  $('#auth').hidden = !cloud;
  $('#auth').textContent = u ? 'Sign out' : 'Sign in with Google';
  $('#save').disabled = !Store.dirty();
  if (!cloud) return msg('Device-only mode');
  if (!u) return msg('Sign in to save & refetch');
  if (Store.dirty()) return msg('Unsaved changes');
  const ls = Store.lastSaved();
  msg(ls ? `Saved ${fmt(ls.at)} · ${ls.by}` : 'Up to date');
}
Store.on('status', status);
Store.on('error', e => msg('Cloud error: ' + (e.code || e.message || e)));

$('#auth').addEventListener('click', async () => {
  try { Store.user() ? await Store.signOut() : await Store.signIn(); }
  catch (e) { msg('Sign-in failed: ' + (e.code || e.message)); }
});
$('#save').addEventListener('click', async () => {
  msg('Saving…');
  try {
    const r = await Store.save();
    if (r.conflict.length) {
      const over = await ask('Someone else saved newer changes since you last refetched. Overwrite them with yours, or cancel and Refetch first?', 'Overwrite');
      if (over) { await Store.save(true); } else { status(); return; }
    }
    status();
  } catch (e) { msg('Save failed: ' + (e.code || e.message)); }
});
$('#refetch').addEventListener('click', async () => {
  if (Store.dirty() && !(await ask('You have unsaved changes on this device. Refetch will replace them with the saved version.', 'Refetch anyway'))) return;
  msg('Fetching…');
  try { await Store.refetch(); } catch (e) { msg('Refetch failed: ' + (e.code || e.message)); }
});
window.addEventListener('beforeunload', e => { if (Store.mode === 'cloud' && Store.user() && Store.dirty()) { e.preventDefault(); e.returnValue = ''; } });

status();
Store.init();
