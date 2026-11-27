// Data layer for the wedding planner.
// - Autosave: every change is kept on this phone at once and saved to Firebase
//   a moment later. No Save button.
// - Live: other people's changes arrive by themselves (Firestore listeners).
// - Messages and admins are written straight away as their own documents.
// If firebase-config.js is not filled in, the app runs in device-only mode.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const KEY = 'raghavkimehak:v3';
// Private fields (phone numbers, notes) of public pages are stored in a separate
// admin-only document "<section>__p", so non-admins never receive them.
const PRIVATE = { guests: ['phone', 'notes'], rooms: ['phone', 'notes'], arrivals: ['phone', 'notes'], vehicles: ['phone'] };
const BASE = ['rooms', 'tasks', 'schedule', 'contacts', 'guests', 'arrivals', 'budget', 'shagun', 'vehicles', 'shopping', 'photos', 'checklists'];
const SECTIONS = [...BASE, ...Object.keys(PRIVATE).map(s => s + '__p')];
export const DATA_SECTIONS = BASE;
// Admins (signed in with Google) can change everything and see all private data.
// Everyone else - signed in or not - can only view the public parts.
// OWNERS are permanent admins (also hard-coded in firestore.rules).
// More admins are added from the Admins page and stored in Firestore at config/admins.
export const OWNERS = ['cgoyal200@gmail.com', 'nandinigoyal000@gmail.com', 'iamraghavgoyal@gmail.com'];
// sections only admins can read (must match privateSection() in firestore.rules)
const ADMIN_ONLY = ['tasks', 'budget', 'contacts', 'shagun', 'shopping', ...Object.keys(PRIVATE).map(s => s + '__p')];
// where the records live inside each section with private fields
const recs = (s, d) => s === 'rooms' ? Object.entries(d.rooms || {}) : (d.items || []).map(x => [x.id, x]);
const SAVE_DELAY = 700;         // ms after the last change
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const DEFAULTS = {
  rooms: () => ({ rooms: {}, cap: {} }),
  tasks: () => ({ items: [] }),
  contacts: () => ({ items: [] }),
  guests: () => ({ items: [] }),
  arrivals: () => ({ items: [] }),
  budget: () => ({ items: [] }),
  shagun: () => ({ items: [] }),
  vehicles: () => ({ items: [] }),
  shopping: () => ({ items: [] }),
  photos: () => ({ items: [] }),
  checklists: () => ({ lists: [] }),
  schedule: () => ({ events: [
    { id: id(), date: '2026-12-09', time: '', title: 'Haldi', venue: 'Mitruka Bhawan, Hanumangarh Town', notes: '' },
    { id: id(), date: '2026-12-10', time: '', title: 'Baan', venue: 'Mitruka Bhawan, Hanumangarh Town', notes: '' },
    { id: id(), date: '2026-12-11', time: '09:30', title: 'Carnival', venue: 'Aggarwal Sadan, Padampur bypass road, Sri Ganganagar', notes: '' },
    { id: id(), date: '2026-12-11', time: '13:00', title: 'Bhaat', venue: 'Aggarwal Sadan, Padampur bypass road, Sri Ganganagar', notes: '' },
    { id: id(), date: '2026-12-12', time: '', title: 'Wedding & reception', venue: 'Anandam Resort, Sri Ganganagar', notes: '' },
  ] }),
};
const fresh = s => (DEFAULTS[s] || (() => ({})))();

const listeners = {};
const emit = (ev, d) => (listeners[ev] || []).forEach(f => f(d));

function readCache() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
function writeCache() { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) {} }
let cache = readCache();   // { [section]: { data, rev, dirty, updatedAt, updatedBy }, _messages, _admins }
const entry = s => (cache[s] ||= { data: fresh(s), rev: 0, dirty: false });

let fb = null;             // { db, auth, fs, au }
let user = null;
let ready = false;
let unsub = [];
let timer = null;
let saving = false;
let state = 'idle';        // idle | saving | saved | error
let lastError = '';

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
  mode: 'local',
  newId: id,
  on(ev, f) { (listeners[ev] ||= []).push(f); },
  get(s) {
    const d = structuredClone(entry(s).data);
    if (PRIVATE[s] && this.canEdit()) {           // admins: merge private fields back in
      const p = entry(s + '__p').data || {};
      for (const [k, r] of recs(s, d)) if (p[k]) Object.assign(r, p[k]);
    }
    return d;
  },
  hasPrivate(s, d) { return !!PRIVATE[s] && recs(s, d).some(([, r]) => PRIVATE[s].some(f => r[f])); },
  set(s, data) {
    if (!this.canEdit()) return;
    if (PRIVATE[s]) {                              // split private fields out
      const pub = structuredClone(data), priv = {};
      for (const [k, r] of recs(s, pub)) {
        const x = {}; PRIVATE[s].forEach(f => { if (r[f]) x[f] = r[f]; delete r[f]; });
        if (Object.keys(x).length) priv[k] = x;
      }
      const pe = entry(s + '__p'); pe.data = priv; pe.dirty = true;
      data = pub;
    }
    const e = entry(s); e.data = data; e.dirty = true; writeCache();
    if (this.canSync()) { clearTimeout(timer); setState('saving'); timer = setTimeout(() => this.flush(), SAVE_DELAY); }
    else emit('status');
  },
  // set + tell every page to redraw (used by Undo and Restore)
  replace(s, data) { this.set(s, data); emit('change'); },
  state() { return state; },
  error() { return lastError; },
  pending() { return SECTIONS.some(s => cache[s]?.dirty); },
  user() { return user; },
  ready() { return ready; },
  canSync() { return this.mode === 'cloud' && !!user; },
  canEdit() { return this.mode === 'local' || (!!user && this.admins().includes((user.email || '').toLowerCase())); },
  admins() { return [...new Set([...OWNERS, ...(cache._admins || [])])]; },
  extraAdmins() { return (cache._admins || []).filter(e => !OWNERS.includes(e)); },
  who() { return user ? (user.displayName || user.email) : 'Me'; },
  lastSaved() {
    const e = SECTIONS.map(s => cache[s]).filter(x => x?.updatedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return e ? { at: e.updatedAt, by: e.updatedBy } : null;
  },

  async init() {
    if (!firebaseConfig || !firebaseConfig.apiKey) { ready = true; emit('status'); return this.mode; }
    try {
      const [app, fs, au] = await Promise.all([
        import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js'), import(SDK + 'firebase-auth.js')]);
      const a = app.initializeApp(firebaseConfig);
      let db;
      try { db = fs.initializeFirestore(a, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }); }
      catch (e) { db = fs.getFirestore(a); }
      fb = { db, auth: au.getAuth(a), fs, au };
      this.mode = 'cloud';
      au.onAuthStateChanged(fb.auth, u => this._onUser(u));
    } catch (e) { this.mode = 'local'; ready = true; emit('error', e); }
    emit('status');
    return this.mode;
  },

  async _onUser(u) {
    unsub.forEach(f => f()); unsub = [];
    user = u;
    const { fs, db } = fb;
    // admins list first (decides what this person may read). Public parts are readable without signing in.
    if (!u) { cache._admins = []; cache._messages = []; for (const s of ADMIN_ONLY) cache[s] = { data: fresh(s), rev: 0, dirty: false }; }
    else await new Promise(res => {
      let first = true;
      unsub.push(fs.onSnapshot(fs.doc(db, 'config', 'admins'), snap => {
        cache._admins = snap.exists() ? (snap.data().emails || []) : [];
        writeCache(); emit('status'); emit('change');
        if (first) { first = false; res(); }
      }, err => { fail(err); if (first) { first = false; res(); } }));
    });
    ready = true; emit('status');
    // live sections
    for (const s of SECTIONS) {
      if (ADMIN_ONLY.includes(s) && !this.canEdit()) { cache[s] = { data: fresh(s), rev: 0, dirty: false }; continue; }
      unsub.push(fs.onSnapshot(fs.doc(db, 'planner', s), snap => this._remote(s, snap), fail));
    }
    // live messages (admins only)
    if (!this.canEdit()) { cache._messages = []; emit('change'); return; }
    const q = fs.query(fs.collection(db, 'messages'), fs.orderBy('at', 'desc'), fs.limit(200));
    unsub.push(fs.onSnapshot(q, snap => {
      cache._messages = snap.docs.map(d => ({ id: d.id, ...d.data() })); writeCache(); emit('change');
    }, fail));
    if (this.pending() && this.canEdit()) this.flush();   // changes made offline / before closing
  },

  _remote(s, snap, force) {
    const e = entry(s);
    if (!snap.exists()) {
      // first ever run: an admin seeds the defaults (e.g. the five functions)
      if (this.canEdit() && e.rev === 0) { e.dirty = true; this.flush(); }
      return;
    }
    const d = snap.data(), r = d.rev || 0;
    if (!force) {
      if (r === e.rev || (e.inflight && r === e.inflight)) return;   // our own write echoing back / no change
      if (r < e.rev) return;                                           // stale
    }
    if (e.dirty) emit('notice', 'Someone else changed this at the same time — showing their version. Please check your last change.');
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
        const e = cache[s]; if (!e?.dirty) continue;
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
        if (ok) {
          e.rev = next; e.updatedAt = new Date().toISOString(); e.updatedBy = this.who();
          if (e.data === sent) e.dirty = false;
        } else {   // someone saved in between: take theirs
          const snap = await fs.getDoc(ref);
          if (snap.exists()) this._remote(s, snap, true);
        }
      }
      writeCache();
      setState(this.pending() ? 'saving' : 'saved');
    } catch (err) {
      fail(err);
    } finally {
      saving = false;
      if (this.pending() && state !== 'error') timer = setTimeout(() => this.flush(), SAVE_DELAY);
    }
  },
  retry() { this.flush(); },

  async signIn() {
    const { au, auth } = fb;
    const p = new au.GoogleAuthProvider();
    try { await au.signInWithPopup(auth, p); }
    catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') await au.signInWithRedirect(auth, p); else throw e; }
  },
  async signOut() { await this.flush(); await fb.au.signOut(fb.auth); },

  // ---- admins ----
  async setAdmins(list) {
    if (!this.canEdit()) throw new Error('Only admins can change admins');
    const clean = [...new Set(list.map(e => e.trim().toLowerCase()).filter(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))].filter(e => !OWNERS.includes(e));
    if (this.canSync()) { const { fs, db } = fb; await fs.setDoc(fs.doc(db, 'config', 'admins'), { emails: clean, updatedBy: this.who(), updatedAt: new Date().toISOString() }); }
    cache._admins = clean; writeCache(); emit('change'); emit('status');
  },

  // ---- message board ----
  messages() { return (cache._messages || []).slice(); },
  async post(text) {
    if (!this.canEdit()) throw new Error('View only');
    const m = { text, by: this.who(), uid: user?.uid || 'local', at: new Date().toISOString() };
    if (this.canSync()) { const { fs, db } = fb; await fs.addDoc(fs.collection(db, 'messages'), m); return; }
    m.id = id(); cache._messages = [m, ...(cache._messages || [])]; writeCache(); emit('change');
  },
  async pinMessage(mid, pinned) {
    if (!this.canEdit()) return;
    if (this.canSync()) { const { fs, db } = fb; await fs.updateDoc(fs.doc(db, 'messages', mid), { pinned: !!pinned }); return; }
    const m = (cache._messages || []).find(x => x.id === mid); if (m) m.pinned = !!pinned; writeCache(); emit('change');
  },
  async removeMessage(mid) {
    if (this.canSync()) { const { fs, db } = fb; await fs.deleteDoc(fs.doc(db, 'messages', mid)); return; }
    cache._messages = (cache._messages || []).filter(m => m.id !== mid); writeCache(); emit('change');
  },
  mine(m) { return m.uid === (user?.uid || 'local'); },
  email() { return (user?.email || '').toLowerCase(); },
};

// try to save before the page goes away (no "Leave site?" popup)
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Store.pending()) Store.flush(); });
addEventListener('pagehide', () => { if (Store.pending()) Store.flush(); });
