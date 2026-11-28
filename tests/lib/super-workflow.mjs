import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DATA_SECTIONS, Store } from '../../assets/store.js';
import { getSide, setForcedSide, setSide } from '../../assets/ui.js';
import { doc } from './cache.mjs';

const nek = item => [{ id: 'n-' + item, item, who: 'Pandit', amt: 251 }];
const duties = job => [{ job, who: 'Helper' }];

const source = [
  { id: 'joint', title: 'Wedding', side: 'both', date: '2026-12-12', time: '19:00', venue: 'Hall', notes: 'joint secret', nek: nek('Sindoor'), duties: duties('Welcome') },
  { id: 'open', title: 'Mehfil', date: '2026-12-13', time: '11:00', venue: 'Lawn' },
  { id: 'groom', title: 'Baraat', side: 'groom', date: '2026-12-12', time: '16:00', notes: 'groom secret', nek: nek('Sehra'), duties: duties('Horse') },
  { id: 'bride', title: 'Haldi', side: 'bride', date: '2026-12-11', time: '10:00', notes: 'bride secret', nek: nek('Haldi'), duties: duties('Decor') },
  { id: 'gfam', title: 'Private tilak', side: 'groom', date: '2026-12-10', private: true, notes: 'groom family', nek: nek('Tilak'), duties: duties('Welcome') },
  { id: 'bfam', title: 'Private mehndi', side: 'bride', date: '2026-12-10', private: true, notes: 'bride family', nek: nek('Mehndi'), duties: duties('Music') },
  { id: 'jfam', title: 'Family havan', side: 'both', date: '2026-12-09', private: true, notes: 'joint family', nek: nek('Havan'), duties: duties('Fire') },
];

function programme() { return Store.get('schedule').events || []; }
function byId(id) { return programme().find(e => e.id === id); }
function homeOf(e) {
  if (e.private || e.notes || e.nek || e.duties) {
    return e.side === 'groom' ? 'schedule__pg' : e.side === 'bride' ? 'schedule__pb' : 'schedule__p';
  }
  return null;
}

function assertRoundTrip() {
  assert.equal(programme().length, source.length);
  for (const e of source) {
    const got = byId(e.id);
    assert.ok(got, e.id);
    assert.equal(got.title, e.title);
    assert.equal(got.side, e.side);
    assert.equal(!!got.private, !!e.private);
    assert.equal(got.notes, e.notes);
    assert.deepEqual(got.nek, e.nek);
    assert.deepEqual(got.duties, e.duties);
    assert.equal(got.date, e.date);
  }
}

function assertSplit() {
  const joint = doc('schedule').events || [];
  const groom = doc('schedule_g').events || [];
  const bride = doc('schedule_b').events || [];
  for (const e of source) {
    const pubList = e.side === 'groom' ? groom : e.side === 'bride' ? bride : joint;
    const privName = e.side === 'groom' ? 'schedule__pg' : e.side === 'bride' ? 'schedule__pb' : 'schedule__p';
    if (e.private) {
      assert.equal(joint.some(x => x.id === e.id), false, e.id);
      assert.equal(groom.some(x => x.id === e.id), false, e.id);
      assert.equal(bride.some(x => x.id === e.id), false, e.id);
      const bag = doc(privName)[e.id];
      assert.equal(bag._fam, 1, e.id);
      assert.equal(bag.id, undefined, e.id);
      assert.equal(bag.title, e.title);
      assert.equal(bag.notes, e.notes);
      assert.deepEqual(bag.nek, e.nek);
    } else {
      const pub = pubList.find(x => x.id === e.id);
      assert.ok(pub, 'public ' + e.id);
      assert.equal(pub.title, e.title);
      assert.equal(pub.venue, e.venue);
      assert.equal(pub.time, e.time);
      assert.equal(pub.notes, undefined, e.id);
      assert.equal(pub.nek, undefined, e.id);
      assert.equal(pub.duties, undefined, e.id);
      const home = homeOf(e);
      if (home) {
        assert.equal(doc(home)[e.id].notes, e.notes);
        assert.deepEqual(doc(home)[e.id].nek, e.nek);
        assert.deepEqual(doc(home)[e.id].duties, e.duties);
        assert.equal(doc(home)[e.id]._fam, undefined);
        assert.equal(doc(home)[e.id].title, undefined);
      }
    }
    for (const p of ['schedule__p', 'schedule__pg', 'schedule__pb']) {
      if (p === (e.side === 'groom' ? 'schedule__pg' : e.side === 'bride' ? 'schedule__pb' : 'schedule__p')) continue;
      assert.equal(doc(p)?.[e.id], undefined, `${p} should not hold ${e.id}`);
    }
  }
}

describe('super admin', { concurrency: false }, () => {
  test('can see and switch both sides', () => {
    assert.equal(Store.email(), 'iamraghavgoyal@gmail.com');
    assert.equal(Store.mode, 'pending');
    assert.equal(Store.canEdit(), true);
    assert.equal(Store.isSuper(), true);
    assert.equal(Store.roleOf(Store.email()), 'super');
    assert.equal(Store.dataSide(), 'groom');
    const docs = ['schedule', 'schedule_g', 'schedule_b', 'schedule__p', 'schedule__pg', 'schedule__pb', 'rooms', 'rooms_b', 'rooms__p', 'rooms_b__p', 'checklists', 'checklists_b', 'contacts', 'contacts_b'];
    for (const name of docs) assert.equal(Store.canRead(name), true, name);
    Store.setDataSide('bride');
    assert.equal(Store.dataSide(), 'bride');
    assert.equal(Store.sec('rooms'), 'rooms_b');
    assert.equal(Store.sec('checklists'), 'checklists_b');
    localStorage.setItem('mr-side', 'groom');
    assert.equal(Store.dataSide(), 'groom');
    assert.equal(Store.sec('contacts'), 'contacts');
    localStorage.setItem('mr-side', 'bride');
    assert.equal(Store.dataSide(), 'bride');
    localStorage.removeItem('mr-side');
    Store.setDataSide('groom');
    assert.equal(Store.dataSide(), 'groom');
    assert.deepEqual(Store.messages().map(m => m.id).sort(), ['msg-both', 'msg-bride', 'msg-groom']);
    assert.equal(Store._canPostSide('bride'), true);
    assert.equal(Store._canPostSide('groom'), true);
    assert.equal(Store._canPostSide('both'), true);
  });

  test('splits joint, groom and bride functions, including family-only, and a second save keeps them', () => {
    Store.set('schedule', { events: source });
    assertRoundTrip();
    assertSplit();
    assert.ok(Store.logs().some(l => /Wedding/.test(l.text)));
    Store.set('schedule', { events: programme() });
    assertRoundTrip();
    assertSplit();
    Store.set('schedule', { events: programme() });
    assertRoundTrip();
    assertSplit();
  });

  test('room phones stay private on each side; contact phones stay on the admin document', () => {
    Store.set('rooms', { rooms: { '207': { party: 'Goyal', phone: '9811111111', notes: 'groom room' } }, cap: {} }, { raw: true });
    Store.set('rooms_b', { rooms: { m1: { party: 'Mitruka', phone: '9822222222', notes: 'bride room' } }, cap: {}, side: 'bride', venues: [] }, { raw: true });
    assert.equal(doc('rooms').rooms['207'].phone, undefined);
    assert.equal(doc('rooms').rooms['207'].notes, undefined);
    assert.equal(doc('rooms').rooms['207'].party, 'Goyal');
    assert.equal(doc('rooms__p')['207'].phone, '9811111111');
    assert.equal(doc('rooms_b').rooms.m1.notes, undefined);
    assert.equal(doc('rooms_b__p').m1.phone, '9822222222');
    assert.equal(doc('rooms_b__p').m1.notes, 'bride room');
    Store.setDataSide('bride');
    assert.equal(Store.get('rooms').rooms.m1.phone, '9822222222');
    Store.setDataSide('groom');
    assert.equal(Store.get('rooms').rooms['207'].notes, 'groom room');
    Store.set('checklists', { lists: [{ id: 'gl', name: 'Groom pack', items: [{ id: 'i', text: 'Sherwani', done: false }] }] }, { raw: true });
    Store.set('checklists_b', { lists: [{ id: 'bl', name: 'Bride pack', items: [] }] }, { raw: true });
    Store.set('contacts', { items: [{ id: 'gc', name: 'Pandit', phone: '9833333333', role: 'Priest' }] }, { raw: true });
    Store.set('contacts_b', { items: [{ id: 'bc', name: 'Mehndi', phone: '9844444444', role: 'Artist' }] }, { raw: true });
    assert.equal(doc('checklists').lists[0].id, 'gl');
    assert.equal(doc('checklists_b').lists[0].name, 'Bride pack');
    assert.equal(doc('contacts').items[0].phone, '9833333333');
    assert.equal(doc('contacts_b').items[0].phone, '9844444444');
    const copy = Store.backup();
    assert.equal(copy.scope, 'both');
    assert.equal(copy.rooms.rooms['207'].phone, '9811111111');
    assert.equal(copy.rooms_b.rooms.m1.phone, '9822222222');
    assert.ok(copy.checklists_b);
    assert.equal(copy.messages.length, 3);
  });

  test('show functions for moves rooms, checklists and contacts, and both keeps the side just shown', () => {
    setForcedSide('', true);
    setSide('bride');
    assert.equal(getSide(), 'bride');
    assert.equal(Store.dataSide(), 'bride');
    assert.equal(Store.get('rooms').rooms.m1.party, 'Mitruka');
    assert.equal(Store.get('rooms').rooms['207'], undefined);
    assert.equal(Store.get('checklists').lists[0].name, 'Bride pack');
    assert.equal(Store.get('contacts').items[0].name, 'Mehndi');
    setSide('groom');
    assert.equal(Store.dataSide(), 'groom');
    assert.equal(Store.get('rooms').rooms['207'].party, 'Goyal');
    assert.equal(Store.get('rooms').rooms.m1, undefined);
    assert.equal(Store.get('checklists').lists[0].name, 'Groom pack');
    assert.equal(Store.get('contacts').items[0].name, 'Pandit');
    setSide('all');
    assert.equal(getSide(), 'all');
    assert.equal(Store.dataSide(), 'groom');
    assert.equal(localStorage.getItem('mr-dataside'), 'groom');
    assert.equal(Store.get('rooms').rooms['207'].party, 'Goyal');
    assert.equal(Store.get('checklists').lists[0].name, 'Groom pack');
    assert.equal(Store.get('contacts').items[0].name, 'Pandit');
    setSide('bride');
    setSide('all');
    assert.equal(getSide(), 'all');
    assert.equal(Store.dataSide(), 'bride');
    assert.equal(localStorage.getItem('mr-dataside'), 'bride');
    assert.equal(Store.get('rooms').rooms.m1.party, 'Mitruka');
    assert.equal(Store.get('rooms').rooms['207'], undefined);
    assert.equal(Store.get('checklists').lists[0].name, 'Bride pack');
    assert.equal(Store.get('contacts').items[0].name, 'Mehndi');
  });

  test('restoring a bride-side backup keeps the live groom functions and drops groom rooms', () => {
    Store.set('schedule', { events: [
      { id: 'live-groom', title: 'Live baraat', side: 'groom', date: '2026-12-12' },
      { id: 'live-bride', title: 'Live haldi', side: 'bride', date: '2026-12-11' },
      { id: 'live-joint', title: 'Live wedding', side: 'both', date: '2026-12-12' },
    ] });
    const out = Store.normalizeBackup({
      scope: 'bride',
      by: 'mehakmitruka@gmail.com',
      rooms: { rooms: { '207': { party: 'Should not restore' } }, cap: {} },
      rooms_b: { rooms: { b9: { party: 'Bride restore' } }, cap: {}, side: 'bride', venues: [] },
      checklists: { lists: [{ id: 'no', name: 'No' }] },
      checklists_b: { lists: [{ id: 'yes', name: 'Yes' }] },
      contacts: { items: [{ id: 'no', name: 'No' }] },
      contacts_b: { items: [{ id: 'yes', name: 'Yes', phone: '1' }] },
      schedule: { events: [
        { id: 'file-bride', title: 'File mehndi', side: 'bride', date: '2026-12-10' },
        { id: 'file-groom', title: 'File baraat', side: 'groom', date: '2026-12-12' },
        { id: 'file-joint', title: 'File sangeet', side: 'both', date: '2026-12-09' },
      ] },
    });
    assert.equal(out.rooms, undefined);
    assert.equal(out.checklists, undefined);
    assert.equal(out.contacts, undefined);
    assert.equal(out.rooms_b.rooms.b9.party, 'Bride restore');
    assert.equal(out.checklists_b.lists[0].id, 'yes');
    assert.equal(out.contacts_b.items[0].id, 'yes');
    const ids = out.schedule.events.map(e => e.id);
    assert.ok(ids.includes('file-bride'));
    assert.ok(ids.includes('file-joint'));
    assert.equal(ids.includes('file-groom'), false);
    assert.ok(ids.includes('live-groom'));
    assert.equal(out.schedule.events.find(e => e.id === 'live-groom').title, 'Live baraat');
    for (const section of DATA_SECTIONS) if (out[section]) Store.replace(section, out[section], true);
    assert.equal(doc('rooms').rooms['207'].party, 'Goyal');
    assert.equal(doc('rooms__p')['207'].phone, '9811111111');
    assert.equal(doc('checklists').lists[0].name, 'Groom pack');
    assert.equal(doc('contacts').items[0].name, 'Pandit');
    assert.equal(doc('rooms_b').rooms.b9.party, 'Bride restore');
    assert.equal(doc('checklists_b').lists[0].name, 'Yes');
    assert.equal(doc('contacts_b').items[0].name, 'Yes');
    assert.equal(doc('schedule_g').events.find(e => e.id === 'live-groom').title, 'Live baraat');
    assert.equal((doc('schedule_g').events || []).some(e => e.id === 'file-groom'), false);
    assert.equal(doc('schedule_b').events.find(e => e.id === 'file-bride').title, 'File mehndi');

    const groomFile = Store.normalizeBackup({
      scope: 'groom',
      by: 'cgoyal200@gmail.com',
      rooms: { rooms: { '207': { party: 'Groom from file' } }, cap: {} },
      rooms_b: { rooms: { b9: { party: 'Wipe bride' } }, cap: {}, side: 'bride', venues: [] },
      checklists: { lists: [{ id: 'g2', name: 'Groom from file' }] },
      checklists_b: { lists: [{ id: 'wipe', name: 'Wipe' }] },
      contacts: { items: [{ id: 'g2', name: 'Groom from file', phone: '9' }] },
      contacts_b: { items: [{ id: 'wipe', name: 'Wipe', phone: '0' }] },
      schedule: { events: [
        { id: 'live-groom', title: 'Baraat from file', side: 'groom', date: '2026-12-12' },
        { id: 'file-bride', title: 'Should not replace', side: 'bride', date: '2026-12-11' },
      ] },
    });
    assert.equal(groomFile.rooms_b, undefined);
    assert.equal(groomFile.checklists_b, undefined);
    assert.equal(groomFile.contacts_b, undefined);
    assert.equal(groomFile.schedule.events.some(e => e.title === 'Should not replace'), false);
    assert.equal(groomFile.schedule.events.find(e => e.id === 'file-bride').title, 'File mehndi');
    for (const section of DATA_SECTIONS) if (groomFile[section]) Store.replace(section, groomFile[section], true);
    assert.equal(doc('rooms').rooms['207'].party, 'Groom from file');
    assert.equal(doc('checklists').lists[0].name, 'Groom from file');
    assert.equal(doc('contacts').items[0].name, 'Groom from file');
    assert.equal(doc('rooms_b').rooms.b9.party, 'Bride restore');
    assert.equal(doc('checklists_b').lists[0].name, 'Yes');
    assert.equal(doc('contacts_b').items[0].name, 'Yes');
    assert.equal(doc('schedule_g').events.find(e => e.id === 'live-groom').title, 'Baraat from file');
    assert.equal(doc('schedule_b').events.find(e => e.id === 'file-bride').title, 'File mehndi');
  });
});
