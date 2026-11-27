// Data layer for the wedding planner.
// - Every change is kept in this browser straight away (works offline).
// - "Save" pushes your changes to Firebase (Firestore) so the family sees them.
// - "Refetch" pulls the latest from Firebase.
// If firebase-config.js is not filled in, the app runs in device-only mode.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const KEY = 'raghavkimehak:v2';
const SECTIONS = ['rooms'];               // add new pages' sections here
const DEFAULTS = { rooms: () => ({ rooms: {}, cap: {} }) };

const listeners = {};
const emit = (ev, d) => (listeners[ev] || []).forEach(f => f(d));

function readCache() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
}
function writeCache(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
let cache = readCache();               // { [section]: { data, rev, dirty, updatedAt, updatedBy } }
const entry = s => (cache[s] ||= { data: (DEFAULTS[s] || (() => ({})))(), rev: 0, dirty: false });

let fb = null;                          // { db, auth, fs, au }
let user = null;

export const Store = {
  mode: 'local',
  on(ev, f) { (listeners[ev] ||= []).push(f); },
  get(s) { return structuredClone(entry(s).data); },
  set(s, data) { const e = entry(s); e.data = data; e.dirty = true; writeCache(cache); emit('status'); },
  dirty() { return SECTIONS.some(s => cache[s]?.dirty); },
  user() { return user; },
  lastSaved() {
    const e = SECTIONS.map(s => cache[s]).filter(x => x?.updatedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return e ? { at: e.updatedAt, by: e.updatedBy } : null;
  },

  async init() {
    if (!firebaseConfig || !firebaseConfig.apiKey) { emit('status'); return this.mode; }
    try {
      const [app, fs, au] = await Promise.all([
        import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js'), import(SDK + 'firebase-auth.js')]);
      const a = app.initializeApp(firebaseConfig);
      fb = { db: fs.getFirestore(a), auth: au.getAuth(a), fs, au };
      this.mode = 'cloud';
      au.onAuthStateChanged(fb.auth, async u => {
        user = u; emit('status');
        if (u && !this.dirty()) { try { await this.refetch(); } catch (e) { emit('error', e); } }
      });
    } catch (e) { this.mode = 'local'; emit('error', e); }
    emit('status');
    return this.mode;
  },
  async signIn() { const { au, auth } = fb; await au.signInWithPopup(auth, new au.GoogleAuthProvider()); },
  async signOut() { await fb.au.signOut(fb.auth); },

  // Pull latest from Firebase. Overwrites unsaved local changes.
  async refetch() {
    if (!fb || !user) throw new Error('Sign in to refetch');
    const { fs, db } = fb;
    for (const s of SECTIONS) {
      const snap = await fs.getDoc(fs.doc(db, 'planner', s));
      if (snap.exists()) {
        const d = snap.data();
        cache[s] = { data: d.data, rev: d.rev || 0, dirty: false, updatedAt: d.updatedAt, updatedBy: d.updatedBy };
      } else {
        cache[s] = { data: (DEFAULTS[s] || (() => ({})))(), rev: 0, dirty: false };
      }
    }
    writeCache(cache); emit('change'); emit('status');
  },

  // Push changed sections. If someone saved in between, returns {conflict:[sections]} unless force.
  async save(force = false) {
    if (!fb || !user) throw new Error('Sign in to save');
    const { fs, db } = fb;
    const conflicts = [];
    for (const s of SECTIONS) {
      const e = cache[s]; if (!e?.dirty) continue;
      const ref = fs.doc(db, 'planner', s);
      const ok = await fs.runTransaction(db, async tx => {
        const cur = await tx.get(ref);
        const curRev = cur.exists() ? (cur.data().rev || 0) : 0;
        if (!force && curRev !== e.rev) return false;
        const now = new Date().toISOString();
        const by = user.displayName || user.email;
        tx.set(ref, { data: e.data, rev: curRev + 1, updatedAt: now, updatedBy: by });
        Object.assign(e, { rev: curRev + 1, dirty: false, updatedAt: now, updatedBy: by });
        return true;
      });
      if (!ok) conflicts.push(s);
    }
    writeCache(cache); emit('status');
    return { conflict: conflicts };
  },

};
