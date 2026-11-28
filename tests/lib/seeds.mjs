function saved(data) {
  return { data, rev: 4, dirty: false };
}

const joint = { id: 'joint-seed', title: 'Wedding', side: 'both', date: '2026-12-12', venue: 'Joint hall' };

export const board = [
  { id: 'msg-both', text: 'Welcome everyone', side: 'both', by: 'Raghav', at: '2026-11-01T00:00:00.000Z' },
  { id: 'msg-groom', text: 'GROOM-ONLY-MSG', side: 'groom', by: 'C. Goyal', at: '2026-11-02T00:00:00.000Z' },
  { id: 'msg-bride', text: 'BRIDE-ONLY-MSG', side: 'bride', by: 'Mehak', at: '2026-11-03T00:00:00.000Z' },
];

// What a groom admin already has on the phone from the bride's side.
export const groomSessionCache = {
  _messages: board,
  schedule: saved({ events: [{ ...joint }] }),
  schedule_b: saved({ events: [{ id: 'bride-pub', title: 'Haldi', side: 'bride', date: '2026-12-11', venue: 'Bride home' }] }),
  'schedule__pb': saved({
    'bride-pub': { notes: 'bride private note', duties: [{ job: 'Decor', who: 'Neha' }] },
    'bride-fam': { _fam: 1, title: 'Private ritual', side: 'bride', date: '2026-12-10', private: true, notes: 'family only' },
  }),
  rooms_b: saved({ rooms: { b1: { party: 'Mitruka' } }, cap: { b1: 3 }, venues: [], side: 'bride' }),
  'rooms_b__p': saved({ b1: { phone: '9000000001', notes: 'bride room' } }),
  checklists_b: saved({ lists: [{ id: 'bl', name: 'Bride list', items: [{ id: 'bi', text: 'Mehndi', done: false }] }] }),
  contacts_b: saved({ items: [{ id: 'bc', name: 'Bride contact', phone: '9000000002', role: 'Family' }] }),
};

// What a bride admin already has on the phone from the groom's side.
export const brideSessionCache = {
  _messages: board,
  schedule: saved({ events: [{ ...joint }] }),
  schedule_g: saved({ events: [{ id: 'groom-pub', title: 'Baraat', side: 'groom', date: '2026-12-12', venue: 'Sadan' }] }),
  'schedule__pg': saved({
    'groom-pub': { notes: 'groom private note', nek: [{ id: 'nk', item: 'Sehra', who: 'Pandit', amt: 101 }], duties: [{ job: 'Horse', who: 'Raj' }] },
    'groom-fam': { _fam: 1, title: 'Private tilak', side: 'groom', date: '2026-12-10', private: true, notes: 'groom family' },
  }),
  rooms: saved({ rooms: { '207': { party: 'Goyal' } }, cap: { '207': 4 } }),
  'rooms__p': saved({ '207': { phone: '9000000003', notes: 'groom room' } }),
  checklists: saved({ lists: [{ id: 'gl', name: 'Groom list', items: [{ id: 'gi', text: 'Sherwani', done: true }] }] }),
  contacts: saved({ items: [{ id: 'gc', name: 'Groom contact', phone: '9000000004', role: 'Family' }] }),
};

export const viewerCache = {
  _messages: board,
  schedule: saved({ events: [{ id: 'j-pub', title: 'Wedding', side: 'both', date: '2026-12-12', venue: 'Hall' }] }),
  schedule_g: saved({ events: [{ id: 'g-pub', title: 'Baraat', side: 'groom', date: '2026-12-12', venue: 'Sadan' }] }),
  schedule_b: saved({ events: [{ id: 'b-pub', title: 'Haldi', side: 'bride', date: '2026-12-11', venue: 'Home' }] }),
  'schedule__p': saved({
    'j-pub': { notes: 'SECRET-JOINT', nek: [{ id: 'n', item: 'SECRET-NEK', amt: 10 }], duties: [{ job: 'SECRET-DUTY', who: 'Hidden' }] },
    'fam-hidden': { _fam: 1, title: 'SECRET-FAMILY', side: 'both', date: '2026-12-09', private: true, notes: 'SECRET-FAM-NOTE' },
  }),
  'schedule__pg': saved({ 'g-pub': { notes: 'SECRET-GROOM', duties: [{ job: 'Horse', who: 'SECRET-WHO' }] } }),
  'schedule__pb': saved({ 'b-pub': { notes: 'SECRET-BRIDE' } }),
  rooms: saved({ rooms: { '207': { party: 'Sharma' } }, cap: {} }),
  'rooms__p': saved({ '207': { phone: 'SECRET-PHONE', notes: 'SECRET-ROOM' } }),
  rooms_b: saved({ rooms: { b1: { party: 'Mitruka' } }, cap: {}, side: 'bride', venues: [] }),
  checklists: saved({ lists: [{ id: 'gl', name: 'Packing' }] }),
  contacts: saved({ items: [{ id: 'gc', name: 'Caterer', phone: '888' }] }),
};

export const sideWinsCache = {
  schedule: saved({ events: [
    { id: 'same', title: 'Joint copy', side: 'both', date: '2026-12-12', venue: 'Joint hall' },
    { id: 'only-joint', title: 'Only joint', side: 'both', date: '2026-12-11' },
  ] }),
  schedule_g: saved({ events: [
    { id: 'same', title: 'Groom copy', side: 'groom', date: '2026-12-12', venue: 'Groom street' },
    { id: 'both-docs', title: 'Groom duplicate', side: 'groom', date: '2026-12-10', venue: 'Groom side' },
  ] }),
  schedule_b: saved({ events: [
    { id: 'bride-only', title: 'Mehndi', side: 'bride', date: '2026-12-10' },
    { id: 'both-docs', title: 'Bride duplicate', side: 'bride', date: '2026-12-10', venue: 'Bride side' },
  ] }),
};

export const familyStubCache = {
  schedule: saved({ events: [
    { id: 'fam', title: 'Public stub', side: 'both', date: '2026-12-12', status: 'planned', venue: 'Stub hall' },
    { id: 'stay', title: 'Stays public', side: 'both', date: '2026-12-11' },
  ] }),
  schedule_g: saved({ events: [{ id: 'gfam', title: 'Groom stub', side: 'groom', date: '2026-12-12' }] }),
  schedule_b: saved({ events: [{ id: 'bfam', title: 'Bride stub', side: 'bride', date: '2026-12-11' }] }),
  'schedule__p': saved({
    fam: { _fam: 1, title: 'Family havan', side: 'both', date: '2026-12-12', status: 'planned', private: true, notes: 'keep me', venue: 'Home shrine' },
  }),
  'schedule__pg': saved({
    gfam: { _fam: 1, title: 'Groom family', side: 'groom', date: '2026-12-12', private: true, notes: 'keep groom' },
  }),
  'schedule__pb': saved({
    bfam: { _fam: 1, title: 'Bride family', side: 'bride', date: '2026-12-11', private: true, notes: 'keep bride' },
  }),
};

export const messageCache = { _messages: board };
