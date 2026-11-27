// Data layer for the wedding planner.
// - Rooms, tasks and schedule: changes are kept on this phone straight away;
//   "Save" pushes them to Firebase, "Refetch" pulls the latest.
// - Messages post straight to Firebase (each message is its own document).
// If firebase-config.js is not filled in, the app runs in device-only mode.
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const KEY = 'raghavkimehak:v2';
const SECTIONS = ['rooms', 'tasks', 'schedule', 'contacts'];
// Admins can change everything and see Tasks. Everyone else who signs in can only view.
// OWNERS are permanent admins (also hard-coded in firestore.rules).
// More admins are added from the Admins page and stored in Firestore at config/admins.
export const OWNERS = ['cgoyal200@gmail.com', 'nandinigoyal000@gmail.com', 'iamraghavgoyal@gmail.com'];
const ADMIN_ONLY = ['tasks'];   // sections only admins can read
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const DEFAULTS = {
  rooms: () => ({ rooms: {}, cap: {} }),
  tasks: () => ({ items: [] }),
  contacts: () => ({ items: [] }),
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
function writeCache(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }
let cache = readCache();   // { [section]: { data, rev, dirty, updatedAt, updatedBy }, _messages: [...] }
const entry = s => (cache[s] ||= { data: fresh(s), rev: 0, dirty: false });

let fb = null;             // { db, auth, fs, au }
let user = null;
let ready = false;

export const Store = {
  mode: 'local',
  newId: id,
  on(ev, f) { (listeners[ev] ||= []).push(f); },
  get(s) { return structuredClone(entry(s).data); },
  set(s, data) { if (!this.canEdit()) return; const e = entry(s); e.data = data; e.dirty = true; writeCache(cache); emit('status'); },
  dirty() { return SECTIONS.some(s => cache[s]?.dirty); },
  user() { return user; },
  ready() { return ready; },
  canSync() { return this.mode === 'cloud' && !!user; },
  canEdit() { return this.mode === 'local' || (!!user && this.admins().includes((user.email || '').toLowerCase())); },
  isAdmin() { return this.canEdit(); },
  admins() { return [...new Set([...OWNERS, ...(cache._admins || [])])]; },
  extraAdmins() { return (cache._admins || []).filter(e => !OWNERS.includes(e)); },
  async setAdmins(list) {
    if (!this.canEdit()) throw new Error('Only admins can change admins');
    const clean = [...new Set(list.map(e => e.trim().toLowerCase()).filter(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))].filter(e => !OWNERS.includes(e));
    if (this.canSync()) { const { fs, db } = fb; await fs.setDoc(fs.doc(db, 'config', 'admins'), { emails: clean, updatedBy: this.who(), updatedAt: new Date().toISOString() }); }
    cache._admins = clean; writeCache(cache); emit('change'); emit('status');
  },
  async loadAdmins() {
    if (!this.canSync()) return;
    const { fs, db } = fb;
    const snap = await fs.getDoc(fs.doc(db, 'config', 'admins'));
    cache._admins = snap.exists() ? (snap.data().emails || []) : [];
    writeCache(cache);
  },
  lastSaved() {
    const e = SECTIONS.map(s => cache[s]).filter(x => x?.updatedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return e ? { at: e.updatedAt, by: e.updatedBy } : null;
  },
  who() { return user ? (user.displayName || user.email) : 'Me'; },

  async init() {
    if (!firebaseConfig || !firebaseConfig.apiKey) { ready = true; emit('status'); return this.mode; }
    try {
      const [app, fs, au] = await Promise.all([
        import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js'), import(SDK + 'firebase-auth.js')]);
      const a = app.initializeApp(firebaseConfig);
      fb = { db: fs.getFirestore(a), auth: au.getAuth(a), fs, au };
      this.mode = 'cloud';
      au.onAuthStateChanged(fb.auth, async u => {
        user = u;
        if (u) { try { await this.loadAdmins(); } catch (e) { emit('error', e); } }
        ready = true; emit('status'); emit('change');
        if (u) {
          try { if (!this.dirty() || !this.canEdit()) await this.refetch(); else await this.refetchMessages(); }
          catch (e) { emit('error', e); }
        }
      });
    } catch (e) { this.mode = 'local'; ready = true; emit('error', e); }
    emit('status');
    return this.mode;
  },
  async signIn() {
    const { au, auth } = fb;
    const p = new au.GoogleAuthProvider();
    try { await au.signInWithPopup(auth, p); }
    catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') await au.signInWithRedirect(auth, p); else throw e; }
  },
  async signOut() { await fb.au.signOut(fb.auth); },

  // Pull latest from Firebase. Replaces unsaved local changes.
  async refetch() {
    if (!this.canSync()) throw new Error('Sign in to refetch');
    const { fs, db } = fb;
    await this.loadAdmins();
    for (const s of SECTIONS) {
      if (ADMIN_ONLY.includes(s) && !this.canEdit()) { cache[s] = { data: fresh(s), rev: 0, dirty: false }; continue; }
      const snap = await fs.getDoc(fs.doc(db, 'planner', s));
      cache[s] = snap.exists()
        ? { data: snap.data().data, rev: snap.data().rev || 0, dirty: false, updatedAt: snap.data().updatedAt, updatedBy: snap.data().updatedBy }
        : { data: fresh(s), rev: 0, dirty: s === 'schedule' && this.canEdit() };   // first run: offer to save default schedule
    }
    await this.refetchMessages(true);
    writeCache(cache); emit('change'); emit('status');
  },

  // Push changed sections. If someone saved in between, returns {conflict:[...]} unless force.
  async save(force = false) {
    if (!this.canSync() || !this.canEdit()) throw new Error('Only editors can save');
    const { fs, db } = fb;
    const conflict = [];
    for (const s of SECTIONS) {
      const e = cache[s]; if (!e?.dirty) continue;
      const ref = fs.doc(db, 'planner', s);
      const ok = await fs.runTransaction(db, async tx => {
        const cur = await tx.get(ref);
        const curRev = cur.exists() ? (cur.data().rev || 0) : 0;
        if (!force && curRev !== e.rev) return false;
        const now = new Date().toISOString(), by = this.who();
        tx.set(ref, { data: e.data, rev: curRev + 1, updatedAt: now, updatedBy: by });
        Object.assign(e, { rev: curRev + 1, dirty: false, updatedAt: now, updatedBy: by });
        return true;
      });
      if (!ok) conflict.push(s);
    }
    writeCache(cache); emit('status');
    return { conflict };
  },

  // ---- message board ----
  messages() { return (cache._messages || []).slice(); },
  async refetchMessages(quiet) {
    if (!this.canSync()) return;
    const { fs, db } = fb;
    const q = fs.query(fs.collection(db, 'messages'), fs.orderBy('at', 'desc'), fs.limit(200));
    const snap = await fs.getDocs(q);
    cache._messages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    writeCache(cache);
    if (!quiet) emit('change');
  },
  async post(text) {
    if (!this.canEdit()) throw new Error('View only');
    const m = { text, by: this.who(), uid: user?.uid || 'local', at: new Date().toISOString() };
    if (this.canSync()) {
      const { fs, db } = fb;
      const ref = await fs.addDoc(fs.collection(db, 'messages'), m);
      m.id = ref.id;
    } else m.id = id();
    cache._messages = [m, ...(cache._messages || [])];
    writeCache(cache); emit('change');
  },
  async removeMessage(mid) {
    if (this.canSync()) { const { fs, db } = fb; await fs.deleteDoc(fs.doc(db, 'messages', mid)); }
    cache._messages = (cache._messages || []).filter(m => m.id !== mid);
    writeCache(cache); emit('change');
  },
  mine(m) { return m.uid === (user?.uid || 'local'); },
};
