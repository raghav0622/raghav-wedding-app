// Install browser stand-ins before any app module is imported.
// Each signed-in email has its own test file so Node starts a fresh process
// (node --test isolates files) and store.js reads the session at import time.
const jar = new Map();

export function clearCookies() { jar.clear(); }

function storage(seed) {
  const data = new Map(Object.entries(seed || {}));
  return {
    getItem(k) { return data.has(k) ? data.get(k) : null; },
    setItem(k, v) { data.set(String(k), String(v)); },
    removeItem(k) { data.delete(k); },
    clear() { data.clear(); },
    key(i) { return [...data.keys()][i] ?? null; },
    get length() { return data.size; },
  };
}

const seed = {};
if (process.env.TEST_CACHE) seed['raghavkimehak:v3'] = process.env.TEST_CACHE;
if (process.env.TEST_EMAIL) {
  seed['mr-session'] = JSON.stringify({
    uid: 'uid-' + process.env.TEST_EMAIL.toLowerCase(),
    email: process.env.TEST_EMAIL,
    displayName: process.env.TEST_NAME || '',
    photoURL: '',
  });
}
if (process.env.TEST_SIDE) seed['mr-side'] = process.env.TEST_SIDE;
if (process.env.TEST_DATASIDE) seed['mr-dataside'] = process.env.TEST_DATASIDE;

const bus = new EventTarget();
globalThis.addEventListener = (type, fn, opts) => bus.addEventListener(type, fn, opts);
globalThis.removeEventListener = (type, fn, opts) => bus.removeEventListener(type, fn, opts);
globalThis.dispatchEvent = ev => bus.dispatchEvent(ev);
globalThis.window = globalThis;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.localStorage = storage(seed);
globalThis.sessionStorage = storage();

const docBus = new EventTarget();
const documentMock = {
  visibilityState: 'visible',
  body: { appendChild() {}, removeChild() {} },
  documentElement: {},
  querySelector() { return null; },
  querySelectorAll() { return []; },
  getElementById() { return null; },
  createElement() {
    return { style: {}, setAttribute() {}, appendChild() {}, remove() {}, click() {}, addEventListener() {} };
  },
  addEventListener(type, fn, opts) { docBus.addEventListener(type, fn, opts); },
  removeEventListener(type, fn, opts) { docBus.removeEventListener(type, fn, opts); },
};
Object.defineProperty(documentMock, 'cookie', {
  configurable: true,
  get() { return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; '); },
  set(raw) {
    const part = String(raw).split(';')[0];
    const i = part.indexOf('=');
    if (i < 0) return;
    const key = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (/max-age=0/.test(String(raw))) jar.delete(key);
    else jar.set(key, value);
  },
});
globalThis.document = documentMock;
