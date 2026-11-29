// Data layer for the wedding planner.
// - Autosave: every change is kept on this phone at once and saved to Firebase
//   a moment later. No Save button.
// - Live: other people's changes arrive by themselves (Firestore listeners).
// - Messages and admins are written straight away as their own documents.
// If firebase-config.js is not filled in, the app runs in device-only mode.
import { firebaseConfig } from './firebase-config.js';
import { describe } from './audit.js';
import { allowedAuthReturn, authBridgeUrl, parseAuthBridgeHash } from '../hosting/bridge.mjs';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';

// Google accepts only https://<authDomain>/__/auth/handler for this project.
// authDomain must stay the firebaseapp.com host in firebase-config.js. Using the
// PWA / Vercel host (the /__/auth proxy) makes Google return redirect_uri_mismatch.
export function authDomainForSignIn(config) {
  return String(config?.authDomain || '').trim().replace(/^https?:\/\//, '').split('/')[0];
}
export function googleRedirectUri(authDomain) {
  const host = String(authDomain || '').trim().replace(/^https?:\/\//, '').split('/')[0];
  return host ? `https://${host}/__/auth/handler` : '';
}
// signInWithRedirect from the Vercel page cannot finish: browsers block the
// firebaseapp.com helper's storage, so getRedirectResult comes back empty.
// Phones, desktops, and the installed app all go to auth-bridge.html instead.
export function wantsRedirectSignIn() {
  return false;
}

// Google's token arrives in the hash with a nonce this device stored before leaving.
let googleHandoff = null;
let googleHandoffProblem = null;
function readHandoff() {
  const hash = typeof location !== 'undefined' && location ? String(location.hash || '') : '';
  if (!/(?:^|[&#])g_(?:at|id)=/.test(hash)) return;
  let expect = '';
  try { expect = sessionStorage.getItem('mr-auth-nonce') || ''; } catch (e) {}
  const parsed = parseAuthBridgeHash(hash, expect);
  try { sessionStorage.removeItem('mr-auth-nonce'); } catch (e) {}
  try {
    if (parsed) sessionStorage.setItem('mr-auth-pending', String(Date.now()));
    else sessionStorage.removeItem('mr-auth-pending');
  } catch (e) {}
  try {
    if (typeof history !== 'undefined' && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
  } catch (e) {}
  if (parsed) googleHandoff = parsed;
  else googleHandoffProblem = Object.assign(new Error('Sign-in could not be finished on this device'), { code: 'auth/invalid-credential' });
}
readHandoff();

export function startGoogleSignIn() {
  const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const here = `${location.origin}${location.pathname}${location.search}`;
  if (!allowedAuthReturn(here)) {
    const err = new Error('This address cannot finish sign-in');
    err.code = 'auth/unauthorized-domain';
    throw err;
  }
  sessionStorage.setItem('mr-auth-nonce', nonce);
  location.assign(authBridgeUrl(here, nonce));
}
const KEY = 'raghavkimehak:v3';
// Private fields (phone numbers, notes) of public pages are stored in a separate
// admin-only document "<section>__p", so non-admins never receive them.
// schedule.nek = who performs each nek/rasam + shagun amounts → admins only
const PRIVATE = { rooms: ['phone', 'notes'], rooms_b: ['phone', 'notes'], schedule: ['nek', 'duties', 'notes'] };
// Rooms and Checklists are kept separately for each side: "rooms" / "checklists" = groom's side,
// "rooms_b" / "checklists_b" = bride's side. Pages just ask for "rooms" and get their own side's copy.
export const SIDED = ['rooms', 'checklists', 'contacts'];
const BASE = ['rooms', 'rooms_b', 'schedule', 'contacts', 'contacts_b', 'checklists', 'checklists_b'];
// schedule private fields (nek, duties, notes) and family-only functions are split by the function's side:
// schedule__p = joint functions (all admins), schedule__pg = groom's side, schedule__pb = bride's side
const SCHED_P = ['schedule__p', 'schedule__pg', 'schedule__pb'];
// the programme itself is also split by side: schedule = joint functions, schedule_g = groom's side, schedule_b = bride's side.
// Guests read all three (their side is their own choice); a side's admins never receive the other side's functions.
const SCHED_PUB = ['schedule', 'schedule_g', 'schedule_b'];
const SECTIONS = [...BASE, 'schedule_g', 'schedule_b', ...Object.keys(PRIVATE).filter(s => s !== 'schedule').map(s => s + '__p'), ...SCHED_P];
const isPriv = s => /__p[gb]?$/.test(s);
export const DATA_SECTIONS = BASE;
// Admins (signed in with Google) can change everything and see all private data.
// Everyone else - signed in or not - can only view the public parts.
// OWNERS are permanent admins (also hard-coded in firestore.rules).
// More admins are added from the Admins page and stored in Firestore at config/admins.
export const OWNERS = ['cgoyal200@gmail.com', 'nandinigoyal000@gmail.com', 'iamraghavgoyal@gmail.com', 'mehakmitruka@gmail.com', 'nanumitruka@gmail.com', 'vipultorm@gmail.com', 'sandeepmitruka6@gmail.com', 'vaibhavmitruka8654@gmail.com', 'manojkumarmitruka@gmail.com'];
// Which side each admin plans for. The super admin can switch between sides; bride-side admins
// see bride's-side functions; every other admin (incl. ones added later) is groom's side.
export const SUPER_ADMIN = 'iamraghavgoyal@gmail.com';
export const BRIDE_ADMINS = ['mehakmitruka@gmail.com', 'nanumitruka@gmail.com', 'vipultorm@gmail.com', 'sandeepmitruka6@gmail.com', 'vaibhavmitruka8654@gmail.com', 'manojkumarmitruka@gmail.com'];
// Admin roles live in the app, not only in the database rules: permanent owners here, plus admins added on the
// Admins page (config/admins → roles: { email: 'groom' | 'bride' }). The app checks these itself and remembers them
// on the phone; the database rules check the same list so nobody can get around the app.
export const OWNER_ROLES = { 'cgoyal200@gmail.com': 'groom', 'nandinigoyal000@gmail.com': 'groom', 'iamraghavgoyal@gmail.com': 'super', 'mehakmitruka@gmail.com': 'bride', 'nanumitruka@gmail.com': 'bride', 'vipultorm@gmail.com': 'bride', 'sandeepmitruka6@gmail.com': 'bride', 'vaibhavmitruka8654@gmail.com': 'bride', 'manojkumarmitruka@gmail.com': 'bride' };
let extraRoles = {};        // filled from config/admins (and the phone's saved copy)
export const roleOf = email => { email = (email || '').toLowerCase(); return OWNER_ROLES[email] || extraRoles[email] || ''; };
// '' = super admin (both sides); otherwise 'groom' / 'bride'
export const adminSide = email => { const r = roleOf(email); return r === 'super' ? '' : r === 'bride' ? 'bride' : 'groom'; };
// documents only one side may read (must match firestore.rules)
export const BRIDE_ONLY = s => /^(rooms|checklists|contacts)_b(__p)?$/.test(s) || s === 'schedule__pb';
export const GROOM_ONLY = s => /^(rooms|checklists|contacts)(__p)?$/.test(s) || s === 'schedule__pg';
// sections only admins can read (must match privateSection() in firestore.rules)
const ADMIN_ONLY = ['rooms', 'rooms_b', 'contacts', 'contacts_b', 'checklists', 'checklists_b', 'rooms__p', 'rooms_b__p', ...SCHED_P];
// where the records live inside each section with private fields
const recs = (s, d) => s.startsWith('rooms') ? Object.entries(d.rooms || {}) : ((SCHED_PUB.includes(s) ? d.events : s.startsWith('checklists') ? d.lists : d.items) || []).map(x => [x.id, x]);
const SAVE_DELAY = 700;         // ms after the last change
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const DEFAULTS = {
  rooms: () => ({ rooms: {}, cap: {} }),
  rooms_b: () => ({ rooms: {}, cap: {}, venues: [], side: 'bride' }),   // bride's side starts empty: no built-in venue
  checklists_b: () => ({ lists: [] }),
  contacts_b: () => ({ items: [] }),
  contacts: () => ({ items: [] }),
  checklists: () => ({ lists: [] }),
  schedule: () => ({ events: [] }),
};
const fresh = s => (DEFAULTS[s] || (() => ({})))();

// ---- merging: when someone else saved first, combine instead of throwing changes away ----
const LISTKEY = { rooms: 'rooms', rooms_b: 'rooms', schedule: 'events', schedule_g: 'events', schedule_b: 'events', checklists: 'lists', checklists_b: 'lists' };
const listOf = (s, d) => isPriv(s) ? d : (d || {})[LISTKEY[s] || 'items'];
const idsOf = (s, d) => { const l = listOf(s, d); return !l ? [] : Array.isArray(l) ? l.map(x => x && x.id).filter(Boolean) : Object.keys(l); };
function merge(s, remote, local, deleted, baseIds) {
  const del = new Set(deleted || []);
  if (isPriv(s)) {
    const base = Array.isArray(baseIds) ? new Set(baseIds) : null;
    const out = { ...(remote || {}) };
    for (const [k, v] of Object.entries(local || {})) {
      if (del.has(k)) continue;
      if (!base || out[k] !== undefined || !base.has(k)) out[k] = v;   // no base: union; with base: drop keys the server removed
    }
    del.forEach(k => delete out[k]);
    return out;
  }
  const k = LISTKEY[s] || 'items';
  const out = { ...(remote || {}), ...(local || {}) };            // other fields: local wins
  for (const [f, v] of Object.entries(remote || {})) if (f !== k && v && typeof v === 'object' && !Array.isArray(v) && local && local[f] && typeof local[f] === 'object') out[f] = { ...v, ...local[f] };
  const R = (remote || {})[k], L = (local || {})[k];
  if (Array.isArray(R) || Array.isArray(L)) {
    const base = Array.isArray(baseIds) ? new Set(baseIds) : null;
    const lmap = new Map((L || []).filter(x => x && x.id).map(x => [x.id, x]));
    let res;
    if (!base) {
      res = (L || []).filter(x => x && !del.has(x.id));
      (R || []).forEach(x => { if (x && !lmap.has(x.id) && !del.has(x.id)) res.push(x); });
    } else {
      res = (R || []).filter(x => x && !del.has(x.id)).map(x => lmap.get(x.id) || x);
      (L || []).forEach(x => { if (x && x.id && !del.has(x.id) && !base.has(x.id) && !res.some(y => y.id === x.id)) res.push(x); });
    }
    out[k] = res;
  } else {
    const base = Array.isArray(baseIds) ? new Set(baseIds) : null;
    const o = {};
    if (!base) Object.assign(o, R || {}, L || {});
    else {
      Object.assign(o, R || {});
      for (const id of Object.keys(L || {})) if (!del.has(id) && (o[id] !== undefined || !base.has(id))) o[id] = L[id];
    }
    del.forEach(id => delete o[id]);
    out[k] = o;
  }
  return out;
}

const listeners = {};
const emit = (ev, d) => (listeners[ev] || []).forEach(f => f(d));

function readCache() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
function writeCache() { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) {} }
let refused = new Set();   // programme parts the database refused (rules not up to date)
let confirmed = new Set();   // sections whose first snapshot has arrived (so a rev-0 save cannot overwrite the server copy)
function denySection(s) {
  console.warn('[planner] no access to', s);
  const e = entry(s);
  e.dirty = false; e.deleted = [];   // keep the phone's copy — never replace it with an empty document and write that back
  refused.add(s);
  writeCache();
  emit('refused', s); emit('change');
}
function shouldHold(s) {
  const e = cache[s];
  return Store.mode === 'cloud' && !!e?.dirty && !refused.has(s) && !confirmed.has(s) && !(e.rev > 0);
}
let cache = readCache();
// admin roles saved on this phone, so the app knows who is who straight away (before the database answers)
function setRoles(r) { extraRoles = { ...(r || {}) }; cache._roles = extraRoles; }
setRoles(cache._roles || Object.fromEntries((cache._admins || []).map(e => [e, 'groom'])));   // { [section]: { data, rev, dirty, updatedAt, updatedBy }, _messages, _admins }
const entry = s => (cache[s] ||= { data: fresh(s), rev: 0, dirty: false });

let fb = null;             // { db, auth, fs, au }
let user = null;
// ---- session: remember who was signed in on this phone, so each page opens straight away
// (admin pages, edit buttons, cached data) instead of waiting for Google sign-in to be re-checked.
// Firebase still confirms the sign-in in the background; saving waits for that.
const SESSION = 'mr-session';
function readSession() { try { return JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch (e) { return null; } }
function saveSession(u) {
  try {
    if (u) localStorage.setItem(SESSION, JSON.stringify({ uid: u.uid, email: u.email, displayName: u.displayName || '', photoURL: u.photoURL || '' }));
    else localStorage.removeItem(SESSION);
  } catch (e) {}
  document.cookie = `mr-auth=${u ? 1 : 0};path=/;max-age=${60 * 60 * 24 * 60};SameSite=Lax`;
}
let provisional = readSession();   // last known user, until Firebase answers
let authKnown, authReady = new Promise(r => authKnown = r);   // resolves once Firebase has confirmed who is signed in
let logQueue = [];                 // activity lines made before the sign-in was confirmed
let ready = false;
let loaded = false;          // first data from Firebase has arrived
let waiting = new Set();
function got(k) { if (!waiting.delete(k) || waiting.size || loaded) return; loaded = true; Store._tidy(); emit('loaded'); emit('status'); }
let unsub = [];
let timer = null;
let saving = false;
let state = 'idle';        // idle | saving | saved | error
let lastError = '';

function noteDeleted(s, e, next) {
  if (!e.baseIds) e.baseIds = idsOf(s, e.data);   // ids at the last clean save, so a merge can tell a remote delete from a local add
  const now = new Set(idsOf(s, next));
  const gone = idsOf(s, e.data).filter(id => !now.has(id));
  if (gone.length) e.deleted = [...new Set([...(e.deleted || []), ...gone])].filter(id => !now.has(id));
  else if (e.deleted) e.deleted = e.deleted.filter(id => !now.has(id));
}
function setState(s, err = '') { state = s; lastError = err; emit('status'); }
function why(err) {
  const c = (err && (err.code || err.message)) || String(err);
  if (/permission/.test(c)) return 'permission denied: publish firestore.rules in Firebase and check you are signed in as an admin';
  if (/not-found|does not exist|NOT_FOUND/i.test(c)) return 'Firestore database not created yet';
  if (/no connection|unavailable|offline/i.test(c)) return 'cannot reach Firebase (no internet, or Firestore database not created)';
  return c;
}
function fail(err) { console.error('[planner]', err); setState('error', why(err)); }

export const Store = {
  // 'pending' = Firebase configured but not started yet: view mode until sign-in is confirmed.
  // 'local' = no Firebase configured (device-only, full editing). 'offline' = Firebase failed to load: view cached data only.
  mode: (firebaseConfig && firebaseConfig.apiKey) ? 'pending' : 'local',
  newId: id,
  on(ev, f) { (listeners[ev] ||= []).push(f); },
  // which side's Rooms/Checklists this person works on
  dataSide() {
    const u = this.user(); if (!u) return 'groom';
    const fixed = adminSide(u.email); if (fixed) return fixed;
    try {
      // Super admin: rooms, checklists and contacts follow the function side when that is one side.
      const view = localStorage.getItem('mr-side');
      if (view === 'bride' || view === 'groom') return view;
      return localStorage.getItem('mr-dataside') === 'bride' ? 'bride' : 'groom';
    } catch (e) { return 'groom'; }
  },
  setDataSide(v) { try { localStorage.setItem('mr-dataside', v); } catch (e) {} emit('dataside', v); emit('change'); },
  sec(s) { return SIDED.includes(s) && this.dataSide() === 'bride' ? s + '_b' : s; },
  get(s, raw) {
    if (!raw) s = this.sec(s);
    if (!this.canRead(s)) return fresh(s);   // never hand back the other side's phone copy
    const d = structuredClone(entry(s).data);
    if (s === 'schedule') {                        // add the side programmes this person may see
      d.events ||= [];
      for (const ps of SCHED_PUB.slice(1)) if (this.canRead(ps)) for (const ev of (entry(ps).data || {}).events || []) {
        const copy = structuredClone(ev), i = d.events.findIndex(e => e.id === copy.id);
        if (i >= 0) d.events[i] = copy; else d.events.push(copy);   // the side document wins when the same function was also left in the joint one
      }
    }
    if (s === 'schedule' && this.canEdit()) {     // admins: add private fields + family-only functions they may see
      for (const ps of SCHED_P) {
        if (!this.canRead(ps)) continue;
        for (const [k, x] of Object.entries(entry(ps).data || {})) {
          if (x && x._fam) { const ev = structuredClone(x); delete ev._fam; const row = { ...ev, id: k }, i = d.events.findIndex(e => e.id === k); if (i >= 0) d.events[i] = row; else d.events.push(row); }
          else { const ev = d.events.find(e => e.id === k); if (ev) Object.assign(ev, structuredClone(x)); }
        }
      }
    } else if (PRIVATE[s] && this.canEdit() && this.canRead(s + '__p')) {   // admins: merge private fields back in
      const p = entry(s + '__p').data || {};
      for (const [k, r] of recs(s, d)) if (p[k]) Object.assign(r, p[k]);
    }
    return d;
  },
  // may this person read this document? (mirrors firestore.rules)
  canRead(s) {
    if (s === 'schedule_g' || s === 'schedule_b') {   // side programmes: everyone except the other side's admins
      if (!this.canEdit() || this.mode === 'local') return true;
      const side = adminSide(this.user()?.email);
      return !side || side === (s === 'schedule_g' ? 'groom' : 'bride');
    }
    if (!ADMIN_ONLY.includes(s)) return true;
    if (!this.canEdit()) return false;
    if (this.mode === 'local') return true;
    const side = adminSide(this.user()?.email);
    if (!side) return true;                          // super admin
    if (BRIDE_ONLY(s)) return side === 'bride';
    if (GROOM_ONLY(s)) return side === 'groom';
    return true;
  },
  // which private document a function's hidden details go to
  _schedPubDoc(e) { const t = e.side === 'groom' ? 'schedule_g' : e.side === 'bride' ? 'schedule_b' : 'schedule'; return this.canRead(t) ? t : 'schedule'; },
  _schedDoc(e) {
    const ps = e.side === 'groom' ? 'schedule__pg' : e.side === 'bride' ? 'schedule__pb' : 'schedule__p';
    return this.canRead(ps) && !refused.has(ps) ? ps : null;
  },
  // once everything has loaded for an admin: move any private fields still sitting in a public
  // document (saved before they became private) into the admin-only "__p" document
  _tidy() {
    if (!this.canEdit() || this.mode !== 'cloud') return;
    for (const s of Object.keys(PRIVATE)) if (this.hasPrivate(s, entry(s).data)) this.set(s, this.get(s, true), { silent: true, raw: true });
    // super admin: one side's function details still sitting in the joint document → move them to that side's document
    if (this.canRead('schedule__pg') && this.canRead('schedule__pb') && !['schedule_g', 'schedule_b', 'schedule__pg', 'schedule__pb'].some(p => refused.has(p))) {
      const ev = entry('schedule').data.events || [], jp = entry('schedule__p').data || {};
      if (Object.keys(jp).some(k => { const e = ev.find(x => x.id === k) || jp[k]; return e && (e.side === 'groom' || e.side === 'bride'); }))
        this.set('schedule', this.get('schedule', true), { silent: true, raw: true });
    }
    // one-time fixes to saved data (each runs once, then is remembered in rooms.fixes)
    const R = this.get('rooms', true), fixes = R.fixes || [];
    // Aggarwal Sadan rooms that were the wrong way round: swap their bookings (phones/notes follow, as they are keyed by room)
    const SWAPS = [['210', '211'], ['208', '209']];
    let changedR = false;
    for (const [x, y] of SWAPS) {
      const tag = `swap-${x}-${y}`; if (fixes.includes(tag)) continue;
      for (const m of [R.rooms ||= {}, R.cap ||= {}]) { const a = m[x], b = m[y]; delete m[x]; delete m[y]; if (a !== undefined) m[y] = a; if (b !== undefined) m[x] = b; }
      fixes.push(tag); changedR = true;
    }
    if (changedR) { R.fixes = fixes; this.set('rooms', R, { raw: true }); }
  },
  hasPrivate(s, d) { if (s === 'schedule' && (d.events || []).some(e => e.private || (this.canRead('schedule_g') && this.canRead('schedule_b') && (e.side === 'groom' || e.side === 'bride')))) return true; return !!PRIVATE[s] && recs(s, d).some(([, r]) => PRIVATE[s].some(f => Array.isArray(r[f]) ? r[f].length : r[f])); },
  set(s, data, opts = {}) {
    if (!this.canEdit()) return;
    if (!opts.raw) s = this.sec(s);
    if (!this.canRead(s) || refused.has(s)) return;
    const before = opts.silent ? null : this.get(s, true);   // for the activity log
    const full = data;
    if (s === 'schedule') {                        // split: public part / private parts by side
      const pub = structuredClone(data), parts = Object.fromEntries(SCHED_P.map(p => [p, {}]));
      const pubs = { schedule_g: { events: [] }, schedule_b: { events: [] } }, joint = [];
      const writable = t => this.canRead(t) && !refused.has(t);
      const own = adminSide(this.user()?.email) === 'bride' ? 'schedule_b' : 'schedule_g';
      const ownSide = own === 'schedule_b' ? 'bride' : 'groom';
      const jointIds = new Set((entry('schedule').data.events || []).map(x => x.id));
      const ownIds = new Set((entry(own).data.events || []).map(x => x.id));
      let dropped = 0;
      for (const original of pub.events || []) {
        let e = original;
        let dest = e.side === 'groom' ? 'schedule_g' : e.side === 'bride' ? 'schedule_b' : 'schedule';
        if (!writable(dest)) {
          // never file the other side's function into the joint programme (that document is readable by everyone)
          if (ownIds.has(e.id) && dest === own) continue;                         // this side's copy is refused: leave it
          if (jointIds.has(e.id)) dest = 'schedule';                              // already joint from before the split: don't delete the only copy
          else if (ownIds.has(e.id) && writable(own)) { dest = own; e = { ...e, side: ownSide }; }   // side change the account cannot store
          else { dropped++; continue; }
        }
        const privName = dest === 'schedule_g' ? 'schedule__pg' : dest === 'schedule_b' ? 'schedule__pb' : 'schedule__p';
        const canPriv = writable(privName);
        if (e.private) {
          if (!canPriv) { dropped++; continue; }
          const x = { ...e, _fam: 1 }; delete x.id; parts[privName][e.id] = x;    // family-only: whole function is private
          continue;
        }
        if (canPriv) {
          const x = {}; PRIVATE.schedule.forEach(f => { if (Array.isArray(e[f]) ? e[f].length : e[f]) x[f] = e[f]; delete e[f]; });
          if (Object.keys(x).length) parts[privName][e.id] = x;
        } else PRIVATE.schedule.forEach(f => delete e[f]);
        (dest === 'schedule' ? joint : pubs[dest].events).push(e);
      }
      const put = (p, next) => {
        if (!writable(p)) return;
        const pe = entry(p);
        const canon = d => (p === 'schedule_g' || p === 'schedule_b') ? { events: (d && d.events) || [] } : (d || {});
        if (JSON.stringify(canon(pe.data)) === JSON.stringify(canon(next)) && !(pe.deleted || []).length) return;
        noteDeleted(p, pe, next); pe.data = next; pe.dirty = true;
      };
      for (const p of SCHED_P) put(p, parts[p]);
      put('schedule_g', pubs.schedule_g); put('schedule_b', pubs.schedule_b);
      if (dropped) emit('notice', "A function for the other side was not saved.");
      pub.events = joint;
      data = pub;
    } else if (PRIVATE[s]) {                       // split private fields out
      const pub = structuredClone(data), priv = {};
      for (const [k, r] of recs(s, pub)) {
        const x = {}; PRIVATE[s].forEach(f => { if (Array.isArray(r[f]) ? r[f].length : r[f]) x[f] = r[f]; delete r[f]; });
        if (Object.keys(x).length) priv[k] = x;
      }
      if (this.canRead(s + '__p') && !refused.has(s + '__p')) { const pe = entry(s + '__p'); noteDeleted(s + '__p', pe, priv); pe.data = priv; pe.dirty = true; }
      data = pub;
    }
    const e = entry(s); noteDeleted(s, e, data); e.data = data; e.dirty = true; writeCache();
    if (before && s === 'schedule') {           // log each side's functions where only that side can read it
      const saved = this.get(s, true);         // what was actually stored (a function for the other side may have been left out)
      const grp = e => e.side === 'groom' ? 'groom' : e.side === 'bride' ? 'bride' : 'both';
      for (const g of ['both', 'groom', 'bride']) {
        const pick = d => ({ ...d, events: (d.events || []).filter(e => grp(e) === g) });
        this.log(s, describe('schedule', pick(before), pick(saved)), g);
      }
    } else if (before) this.log(s, describe(s.replace(/_b$/, ''), before, full));
    if (this.canSync()) { clearTimeout(timer); setState('saving'); timer = setTimeout(() => this.flush(), SAVE_DELAY); }
    else emit('status');
  },
  // set + tell every page to redraw (used by Undo and Restore)
  replace(s, data, raw) { this.set(s, data, { raw }); emit('change'); },
  state() { return state; },
  error() { return lastError; },
  pending() { return SECTIONS.some(s => cache[s]?.dirty); },
  user() { return user || (this.mode !== 'offline' && provisional) || null; },
  // true when this phone already has data to show (no need for a full loading screen)
  refusedParts() { return [...refused]; },
  warm() { return SECTIONS.some(s => (cache[s]?.rev || 0) > 0) || (cache._messages || []).length > 0; },
  ready() { return ready; },
  loaded() { return loaded || this.mode === 'local' || this.mode === 'offline'; },
  canSync() { return this.mode === 'cloud' && !!user; },
  canEdit() { const u = this.user(); return this.mode === 'local' || (!!u && this.admins().includes((u.email || '').toLowerCase())); },
  admins() { return [...new Set([...OWNERS, ...Object.keys(extraRoles)])]; },
  extraAdmins() { return Object.keys(extraRoles).filter(e => !OWNERS.includes(e)).sort(); },
  roleOf(email) { return roleOf(email); },
  who() { const u = this.user(); return u ? (u.displayName || u.email) : 'Me'; },
  lastSaved() {
    const e = SECTIONS.map(s => cache[s]).filter(x => x?.updatedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return e ? { at: e.updatedAt, by: e.updatedBy } : null;
  },

  async init() {
    if (!firebaseConfig || !firebaseConfig.apiKey) { ready = true; emit('status'); return this.mode; }
    try {
      const [app, fs, au] = await Promise.all([
        import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js'), import(SDK + 'firebase-auth.js')]);
      const domain = authDomainForSignIn(firebaseConfig);
      const cfg = { ...firebaseConfig, ...(domain ? { authDomain: domain } : {}) };
      const a = app.initializeApp(cfg);
      // No Firestore IndexedDB persistence: it can stall on iPhone and silently block saving.
      // This file keeps its own copy in localStorage for offline viewing instead.
      fb = { db: fs.getFirestore(a), auth: au.getAuth(a), fs, au };
      this.mode = 'cloud';
      au.onAuthStateChanged(fb.auth, u => this._onUser(u));
      if (googleHandoffProblem) emit('authError', googleHandoffProblem);
      if (googleHandoff) {
        const token = googleHandoff;
        googleHandoff = null;
        try {
          await au.signInWithCredential(fb.auth, au.GoogleAuthProvider.credential(token.idToken || null, token.accessToken || null));
        } catch (e) { emit('authError', e); }
        finally { try { sessionStorage.removeItem('mr-auth-pending'); } catch (err) {} }
      }
      try { await au.getRedirectResult(fb.auth); }   // an older sign-in that already left for Google
      catch (e) { emit('authError', e); }
    } catch (e) { this.mode = 'offline'; ready = true; emit('error', e); }
    emit('status');
    return this.mode;
  },

  async _onUser(u) {
    unsub.forEach(f => f()); unsub = [];
    user = u; provisional = null; saveSession(u); authKnown();
    const { fs, db } = fb;
    // admins list first (decides what this person may read). Public parts are readable without signing in.
    cache._log = [];
    if (!u) { setRoles({}); for (const s of ADMIN_ONLY) cache[s] = { data: fresh(s), rev: 0, dirty: false }; }
    else await new Promise(res => {
      let first = true;
      unsub.push(fs.onSnapshot(fs.doc(db, 'config', 'admins'), snap => {
        const d = snap.exists() ? snap.data() : {};
        // older list (emails only) = groom's side; the super admin saves it in the new form once
        const roles = d.roles || Object.fromEntries((d.emails || []).map(e => [e, 'groom']));
        setRoles(roles);
        if (snap.exists() && !d.roles && (d.emails || []).length && this.isSuper()) this.setAdmins(roles).catch(() => {});
        writeCache(); emit('status'); emit('change');
        if (first) { first = false; res(); }
      }, err => {
        // only admins may read the admins list: anyone else is simply not an admin
        if (err && err.code === 'permission-denied') { setRoles({}); writeCache(); emit('status'); emit('change'); }
        else fail(err);
        if (first) { first = false; res(); }
      }));
    });
    ready = true; emit('status');
    // live sections
    loaded = false; waiting = new Set();
    for (const s of SECTIONS) {
      if (!this.canRead(s)) { cache[s] = { data: fresh(s), rev: 0, dirty: false }; continue; }   // never keep what this person may not see
      waiting.add(s);
      unsub.push(fs.onSnapshot(fs.doc(db, 'planner', s), snap => { confirmed.add(s); this._remote(s, snap); got(s); }, err => {
        // refused by the rules (e.g. rules not published yet): show nothing for this part, keep everything else working
        if (err && err.code === 'permission-denied') denySection(s);
        else fail(err);
        got(s);
      }));
    }
    waiting.add('_messages');
    // live activity log (admins only)
    // log = joint things; log_g / log_b = one side's rooms, checklists and functions
    if (this.isSuper()) {
      const cols = {};
      const cols2 = ['log', ...(this.canRead('rooms') ? ['log_g'] : []), ...(this.canRead('rooms_b') ? ['log_b'] : [])];
      for (const c of cols2) {
        const lq = fs.query(fs.collection(db, c), fs.orderBy('at', 'desc'), fs.limit(400));
        unsub.push(fs.onSnapshot(lq, snap => {
          cols[c] = snap.docs.map(d => ({ id: d.id, col: c, ...d.data() }))
            .filter(x => c !== 'log' || !SIDED.includes(String(x.section || '').replace(/_b$/, '')) || this.canRead(x.section));   // older entries saved before the split
          cache._log = Object.values(cols).flat().sort((x, y) => y.at.localeCompare(x.at) || (y.n || 0) - (x.n || 0)).slice(0, 600);
          writeCache(); emit('log');
        }, err => console.error('[log]', err)));
      }
      if (!adminSide(u?.email) && u) this._moveOldLogs();
    }
    // live messages: everyone can read, only admins post (see firestore.rules)
    const q = fs.query(fs.collection(db, 'messages'), fs.orderBy('at', 'desc'), fs.limit(200));
    unsub.push(fs.onSnapshot(q, snap => {
      cache._messages = snap.docs.map(d => ({ id: d.id, ...d.data() })); writeCache(); emit('change'); got('_messages');
    }, err => { fail(err); got('_messages'); }));
    if (this.pending() && this.canEdit()) this.flush();   // changes made offline / before closing
    if (logQueue.length && this.canEdit()) { const q = logQueue; logQueue = []; q.forEach(r => { const { col, ...row } = r; if (col === 'log' || this.canRead(col === 'log_b' ? 'rooms_b' : 'rooms')) fs.addDoc(fs.collection(db, col), { ...row, uid: user.uid, email: (user.email || '').toLowerCase() }).catch(err => console.error('[log]', err)); }); } else logQueue = [];
  },

  _remote(s, snap, force) {
    const e = entry(s);
    if (!snap.exists()) {
      return;   // nothing saved yet
    }
    const d = snap.data(), r = d.rev || 0;
    if (!force) {
      if (r === e.rev || (e.inflight && r === e.inflight)) return;   // our own write echoing back / no change
      if (r < e.rev) return;                                           // stale
    }
    if (e.dirty) {          // keep our unsent changes on top of the newer saved version, then save again
      cache[s] = { data: merge(s, d.data, e.data, e.deleted, e.baseIds), rev: r, dirty: true, deleted: e.deleted, baseIds: e.baseIds, updatedAt: d.updatedAt, updatedBy: d.updatedBy };
      writeCache(); emit('change'); emit('status');
      if (this.canSync() && this.canEdit()) { clearTimeout(timer); timer = setTimeout(() => this.flush(), SAVE_DELAY); }
      return;
    }
    cache[s] = { data: d.data, rev: r, dirty: false, updatedAt: d.updatedAt, updatedBy: d.updatedBy };
    writeCache(); emit('change'); emit('status');
    if (this.canEdit() && this.hasPrivate(s, d.data)) setTimeout(() => this.set(s, this.get(s)), 1500);   // move old phone/notes into the private doc
  },

  // Save every changed section now.
  async flush() {
    clearTimeout(timer);
    if (!this.canSync() || !this.canEdit() || saving) return;
    saving = true; setState('saving');
    const { fs, db } = fb;
    try {
      for (const s of SECTIONS) {
       try {
       if (!this.canRead(s) || refused.has(s)) { if (cache[s]) cache[s].dirty = false; continue; }   // never write what this person may not see, or what the database refused
       if (shouldHold(s)) continue;   // rev 0 and not yet loaded: wait for the snapshot so we merge instead of writing a blank document
       for (let attempt = 0; attempt < 3; attempt++) {
        const e = cache[s]; if (!e?.dirty) break;
        const ref = fs.doc(db, 'planner', s);
        const sent = e.data;
        let next = 0;
        const ok = await Promise.race([
          fs.runTransaction(db, async tx => {
            const cur = await tx.get(ref);
            const curRev = cur.exists() ? (cur.data().rev || 0) : 0;
            if (curRev !== e.rev) return false;
            next = curRev + 1;
            e.inflight = next;
            tx.set(ref, { data: sent, rev: next, updatedAt: new Date().toISOString(), updatedBy: this.who() });
            return true;
          }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('no connection')), 20000)),
        ]).finally(() => { e.inflight = 0; });
        const live = cache[s];   // a listener may have replaced the entry meanwhile
        if (ok) {
          live.rev = Math.max(live.rev || 0, next); live.updatedAt = new Date().toISOString(); live.updatedBy = this.who();
          if (live.data === sent) { live.dirty = false; live.deleted = []; live.baseIds = null; }
          break;
        }
        // someone saved in between: merge our changes onto theirs and try again
        const snap = await fs.getDoc(ref);
        if (snap.exists()) { const d = snap.data(); cache[s] = { ...live, data: merge(s, d.data, live.data, live.deleted, live.baseIds), rev: d.rev || 0, dirty: true, deleted: live.deleted, baseIds: live.baseIds }; emit('change'); }
        else { live.rev = 0; }
       }
       } catch (err) {
        if (err && (err.code === 'permission-denied' || /permission/i.test(String(err.message || '')))) { denySection(s); continue; }
        throw err;
       }
      }
      writeCache();
      setState(this.pending() ? 'saving' : 'saved');
    } catch (err) {
      fail(err);
    } finally {
      saving = false;
      if (this.pending()) timer = setTimeout(() => this.flush(), state === 'error' ? 15000 : SAVE_DELAY);
    }
  },
  retry() { this.flush(); },

  signIn() {
    // Leaves this page for the Firebase host. Google's redirect_uri stays the firebaseapp.com handler.
    startGoogleSignIn();
  },
  // Try briefly to send unsaved changes, then sign out no matter what
  // (anything not sent stays on this phone and goes out at the next admin sign-in).
  async signOut() {
    clearTimeout(timer);
    if (!fb) { provisional = null; saveSession(null); return; }
    try { await Promise.race([this.flush(), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
    await fb.au.signOut(fb.auth);
  },

  // ---- admins ----
  // roles: { email: 'groom' | 'bride' } for the admins added here (owners are fixed). Super admin only.
  async setAdmins(roles) {
    if (this.mode !== 'local') await authReady;
    if (!this.isSuper()) throw new Error('Only the super admin can change admins');
    const clean = {};
    for (const [e0, r] of Object.entries(roles || {})) {
      const e = e0.trim().toLowerCase();
      if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && !OWNERS.includes(e) && (r === 'groom' || r === 'bride')) clean[e] = r;
    }
    const old = { ...extraRoles }, S = { groom: "groom's side", bride: "bride's side" };
    this.log('admins', [
      ...Object.keys(clean).filter(e => !old[e]).map(e => `made ${e} an admin (${S[clean[e]]})`),
      ...Object.keys(clean).filter(e => old[e] && old[e] !== clean[e]).map(e => `moved ${e} to the ${S[clean[e]]}`),
      ...Object.keys(old).filter(e => !clean[e]).map(e => `removed ${e} as admin`)]);
    if (this.canSync()) { const { fs, db } = fb; await fs.setDoc(fs.doc(db, 'config', 'admins'), { roles: clean, emails: Object.keys(clean), updatedBy: this.who(), updatedAt: new Date().toISOString() }); }
    setRoles(clean); writeCache(); emit('change'); emit('status');
  },

  // ---- activity log: who did what, in plain words (admins only) ----
  // the activity log is for the super admin only
  isSuper() { const u = this.user(); return this.mode === 'local' || (!!u && (u.email || '').toLowerCase() === SUPER_ADMIN); },
  logs(sections) { const L = cache._log || []; return sections ? L.filter(x => sections.includes(x.section)) : L.slice(); },
  // group: 'groom' / 'bride' / 'both' for schedule lines (which side's function changed)
  log(section, lines, group) {
    if (!lines || !lines.length || !this.canEdit()) return;
    const col = /_b$/.test(section) || group === 'bride' ? 'log_b' : SIDED.includes(section) || group === 'groom' ? 'log_g' : 'log';
    const u = this.user(), at = new Date().toISOString(), by = u ? (u.displayName || u.email) : 'You';
    const rows = lines.map((text, i) => ({ at, by, email: (u?.email || '').toLowerCase(), uid: u?.uid || 'local', section, text, n: i }));
    if (this.isSuper()) cache._log = [...rows.slice().reverse().map(r => ({ ...r, col, id: 'tmp-' + id() })), ...(cache._log || [])].slice(0, 600);
    writeCache(); emit('log'); emit('action', lines.length > 1 ? `${lines[0]} (+${lines.length - 1} more)` : lines[0]);
    if (!this.canSync() && this.mode !== 'local') { logQueue.push(...rows.map(r => ({ ...r, col }))); return; }
    if (col !== 'log' && !this.canRead(col === 'log_b' ? 'rooms_b' : 'rooms')) return;   // e.g. a groom-side admin touching a bride's-side function
    if (this.canSync()) { const { fs, db } = fb; rows.forEach(r => { try { fs.addDoc(fs.collection(db, col), r).catch(err => console.error('[log]', err)); } catch (err) { console.error('[log]', err); } }); }
  },
  // one time (super admin): move room/checklist entries written before the split out of the shared log
  async _moveOldLogs() {
    try {
      const { fs, db } = fb;
      const snap = await fs.getDocs(fs.query(fs.collection(db, 'log'), fs.where('section', 'in', ['rooms', 'rooms_b', 'checklists', 'checklists_b', 'contacts', 'contacts_b']), fs.limit(400)));
      for (const d of snap.docs) {
        const x = d.data(), col = /_b$/.test(x.section) ? 'log_b' : 'log_g';
        await fs.addDoc(fs.collection(db, col), { ...x, uid: user.uid });
        await fs.deleteDoc(d.ref);
      }
    } catch (err) { console.error('[log move]', err); }
  },

  // ---- message board ----
  // side admins only receive 'both' and their own side. Guests still get every message here;
  // the pages hide the other side. The super admin receives both.
  messages() {
    const all = (cache._messages || []).slice();
    if (!this.canEdit() || this.isSuper() || this.mode === 'local') return all;
    const own = adminSide(this.user()?.email);
    if (!own) return all;
    return all.filter(m => { const s = m.side || 'both'; return s === 'both' || s === own; });
  },
  _canPostSide(side) {
    side = side || 'both';
    if (side === 'both' || this.mode === 'local' || this.isSuper()) return true;
    const own = adminSide(this.user()?.email);
    return !own || own === side;
  },
  // side: 'both' (everyone), 'groom' or 'bride' (shown to that side only)
  async post(text, side = 'both') {
    if (!this.canEdit()) throw new Error('View only');
    if (!this._canPostSide(side)) throw new Error('You can only post for your own side');
    if (this.mode !== 'local') { await authReady; if (!this.canEdit()) throw new Error('View only'); }
    const m = { text, side, by: this.who(), uid: user?.uid || 'local', at: new Date().toISOString() };
    this.log('messages', [`posted a message: “${text.length > 80 ? text.slice(0, 80) + '…' : text}”`], side);
    if (this.canSync()) { const { fs, db } = fb; await fs.addDoc(fs.collection(db, 'messages'), m); return; }
    m.id = id(); cache._messages = [m, ...(cache._messages || [])]; writeCache(); emit('change');
  },
  async pinMessage(mid, pinned) {
    const cur = (cache._messages || []).find(x => x.id === mid);
    if (cur && !this._canPostSide(cur.side)) return;
    if (this.mode !== 'local') await authReady;
    if (!this.canEdit()) return;
    { const m = (cache._messages || []).find(x => x.id === mid); this.log('messages', [`${pinned ? 'pinned' : 'unpinned'} the message “${String(m?.text || '').slice(0, 60)}”`], m?.side); }
    if (this.canSync()) { const { fs, db } = fb; await fs.updateDoc(fs.doc(db, 'messages', mid), { pinned: !!pinned }); return; }
    const m = (cache._messages || []).find(x => x.id === mid); if (m) m.pinned = !!pinned; writeCache(); emit('change');
  },
  async removeMessage(mid) {
    const cur = (cache._messages || []).find(x => x.id === mid);
    if (cur && !this._canPostSide(cur.side)) return;
    if (this.mode !== 'local') await authReady;
    if (!this.canEdit()) return;
    { const m = (cache._messages || []).find(x => x.id === mid); this.log('messages', [`deleted the message “${String(m?.text || '').slice(0, 60)}”`], m?.side); }
    if (this.canSync()) { const { fs, db } = fb; await fs.deleteDoc(fs.doc(db, 'messages', mid)); return; }
    cache._messages = (cache._messages || []).filter(m => m.id !== mid); writeCache(); emit('change');
  },
  mine(m) { return m.uid === (this.user()?.uid || 'local'); },
  email() { return (this.user()?.email || '').toLowerCase(); },
  // Backup of what this person may see. scope says whether the file has one side or both,
  // so restoring it later does not wipe the side that was never in the file.
  backup() {
    const own = adminSide(this.user()?.email);
    const d = { exportedAt: new Date().toISOString(), by: this.email(), scope: this.isSuper() ? 'both' : (own || 'groom') };
    for (const s of DATA_SECTIONS) if (this.canRead(s)) d[s] = this.get(s, true);
    d.messages = this.messages();
    return d;
  },
  normalizeBackup(d) {
    d = d || {};
    const role = roleOf(d.by);
    const scope = d.scope === 'bride' || d.scope === 'groom' || d.scope === 'both' ? d.scope : role === 'bride' || role === 'groom' ? role : 'both';
    const out = {};
    const groomSec = s => s === 'rooms' || s === 'checklists' || s === 'contacts';
    const brideSec = s => s === 'rooms_b' || s === 'checklists_b' || s === 'contacts_b';
    for (const s of DATA_SECTIONS) {
      if (!d[s] || !this.canRead(s)) continue;
      if (scope === 'groom' && brideSec(s)) continue;
      if (scope === 'bride' && groomSec(s)) continue;
      out[s] = d[s];
    }
    if (out.schedule && scope !== 'both' && this.canRead('schedule_g') && this.canRead('schedule_b')) {
      const other = scope === 'bride' ? 'groom' : 'bride';
      const events = (out.schedule.events || []).filter(e => e.side !== other);
      const ids = new Set(events.map(e => e.id));
      for (const e of this.get('schedule').events || []) if (e.side === other && !ids.has(e.id)) events.push(structuredClone(e));
      out.schedule = { ...out.schedule, events };
    }
    return out;
  },
};

// try to save before the page goes away (no "Leave site?" popup)
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Store.pending()) Store.flush(); });
addEventListener('pagehide', () => { if (Store.pending()) Store.flush(); });
export const __test = { merge, noteDeleted, denySection };
