import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../../assets/store.js';
import { doc, phone } from './cache.mjs';

// Groom and bride admins are mirror images. `side` is the account's own side.
export function registerSideTests(side) {
  const other = side === 'bride' ? 'groom' : 'bride';
  const ownSched = side === 'bride' ? 'schedule_b' : 'schedule_g';
  const ownPriv = side === 'bride' ? 'schedule__pb' : 'schedule__pg';
  const otherSched = side === 'bride' ? 'schedule_g' : 'schedule_b';
  const ownRooms = side === 'bride' ? 'rooms_b' : 'rooms';
  const otherRooms = side === 'bride' ? 'rooms' : 'rooms_b';
  const ownChecks = side === 'bride' ? 'checklists_b' : 'checklists';
  const otherChecks = side === 'bride' ? 'checklists' : 'checklists_b';
  const ownContacts = side === 'bride' ? 'contacts_b' : 'contacts';
  const otherContacts = side === 'bride' ? 'contacts' : 'contacts_b';
  const otherDocs = side === 'groom'
    ? ['schedule_b', 'schedule__pb', 'rooms_b', 'rooms_b__p', 'checklists_b', 'contacts_b']
    : ['schedule_g', 'schedule__pg', 'rooms', 'rooms__p', 'checklists', 'contacts'];
  const hiddenPub = side === 'groom' ? 'bride-pub' : 'groom-pub';
  const hiddenFam = side === 'groom' ? 'bride-fam' : 'groom-fam';
  const secrets = side === 'groom'
    ? ['bride private note', 'family only', '9000000001', 'Bride list', '9000000002', 'Haldi']
    : ['groom private note', 'groom family', '9000000003', 'Groom list', '9000000004', 'Baraat'];
  const notices = [];
  let snap = {};

  function events() { return Store.get('schedule').events || []; }
  function event(id) { return events().find(e => e.id === id); }
  function upsert(ev) {
    const list = events().filter(e => e.id !== ev.id);
    list.push(ev);
    Store.set('schedule', { events: list });
    return event(ev.id);
  }
  function visibleBlob() {
    return JSON.stringify(Store.get('schedule'))
      + JSON.stringify(Store.get('rooms'))
      + JSON.stringify(Store.get('checklists'))
      + JSON.stringify(Store.get('contacts'));
  }
  function assertOther(label) {
    for (const name of otherDocs) assert.deepEqual(doc(name), snap[name], `${label || name} changed ${name}`);
    for (const secret of secrets) assert.equal(visibleBlob().includes(secret), false, secret);
  }

  describe(`${side} admin`, { concurrency: false }, () => {
    before(() => {
      snap = {};
      for (const name of otherDocs) snap[name] = structuredClone(doc(name));
      Store.on('notice', m => notices.push(m));
    });

    test('is signed in on this side only', () => {
      const email = Store.email();
      assert.ok(email, 'session was not loaded');
      assert.equal(Store.mode, 'pending');
      assert.equal(Store.canEdit(), true);
      assert.equal(Store.isSuper(), false);
      assert.equal(Store.roleOf(email), side);
      assert.equal(Store.dataSide(), side);
      Store.setDataSide(other);
      assert.equal(Store.dataSide(), side, 'a side admin cannot switch data side');
      assert.equal(Store.sec('rooms'), ownRooms);
      assert.equal(Store.sec('checklists'), ownChecks);
      assert.equal(Store.sec('contacts'), ownContacts);
      const matrix = [
        ['schedule', true],
        ['schedule_g', side === 'groom'],
        ['schedule_b', side === 'bride'],
        ['schedule__p', true],
        ['schedule__pg', side === 'groom'],
        ['schedule__pb', side === 'bride'],
        ['rooms', side === 'groom'],
        ['rooms_b', side === 'bride'],
        ['rooms__p', side === 'groom'],
        ['rooms_b__p', side === 'bride'],
        ['checklists', side === 'groom'],
        ['checklists_b', side === 'bride'],
        ['contacts', side === 'groom'],
        ['contacts_b', side === 'bride'],
      ];
      for (const [name, ok] of matrix) assert.equal(Store.canRead(name), ok, name);
      assert.equal(event(hiddenPub), undefined);
      assert.equal(event(hiddenFam), undefined);
      assert.equal(event('joint-seed').title, 'Wedding');
      assertOther('initial');
    });

    test('nek, duties and notes for this side stay on the private document', () => {
      const saved = upsert({
        id: 'own-pub', title: 'Own function', side, date: '2026-12-12', time: '18:00', venue: 'Home',
        notes: 'own secret', nek: [{ id: 'n1', item: 'Coconut', who: 'Pandit', amt: 51 }],
        duties: [{ job: 'Welcome', who: 'Ana' }],
      });
      assert.equal(saved.notes, 'own secret');
      assert.equal(saved.nek[0].item, 'Coconut');
      const pub = doc(ownSched).events.find(e => e.id === 'own-pub');
      assert.equal(pub.notes, undefined);
      assert.equal(pub.nek, undefined);
      assert.equal(pub.duties, undefined);
      assert.equal(pub.title, 'Own function');
      assert.equal(doc(ownPriv)['own-pub'].notes, 'own secret');
      assert.equal(doc(ownPriv)['own-pub'].nek[0].item, 'Coconut');
      assert.equal(doc(ownPriv)['own-pub'].duties[0].job, 'Welcome');
      assert.equal(doc(ownPriv)['own-pub']._fam, undefined);
      assert.equal(doc('schedule').events.some(e => e.id === 'own-pub'), false);
      assertOther('private split');
    });

    test('a joint function keeps its private fields in the shared private document', () => {
      const saved = upsert({
        id: 'joint-note', title: 'Meeting', side: 'both', date: '2026-12-09',
        notes: 'shared secret', nek: [{ id: 'n', item: 'Coconut', amt: 51 }], duties: [{ job: 'Invite', who: 'Ana' }],
      });
      assert.equal(saved.notes, 'shared secret');
      const pub = doc('schedule').events.find(e => e.id === 'joint-note');
      assert.equal(pub.notes, undefined);
      assert.equal(pub.nek, undefined);
      assert.equal(pub.duties, undefined);
      assert.equal(doc('schedule__p')['joint-note'].notes, 'shared secret');
      assert.equal(doc(ownPriv)['joint-note'], undefined);
      assertOther('joint private');
    });

    test('a family-only function stays on the private document after another save', () => {
      upsert({ id: 'own-fam', title: 'Own family', side, date: '2026-12-10', private: true, notes: 'keep own', nek: [{ id: 'n', item: 'Rite', amt: 1 }] });
      let got = event('own-fam');
      assert.equal(got.private, true);
      assert.equal(got.notes, 'keep own');
      assert.equal((doc(ownSched).events || []).some(e => e.id === 'own-fam'), false);
      assert.equal((doc('schedule').events || []).some(e => e.id === 'own-fam'), false);
      assert.equal(doc(ownPriv)['own-fam']._fam, 1);
      upsert({ ...got, title: 'Own family revised' });
      got = event('own-fam');
      assert.equal(got.title, 'Own family revised');
      assert.equal(got.private, true);
      assert.equal(got.notes, 'keep own');
      assert.equal(doc(ownPriv)['own-fam']._fam, 1);
      assert.equal(doc(ownPriv)['own-fam'].title, 'Own family revised');
      assertOther('family resave');
    });

    test('flipping one of this side\'s functions to the other side keeps it here', () => {
      upsert({ id: 'own-flip', title: 'Stay put', side, date: '2026-12-12', notes: 'flip secret', duties: [{ job: 'Usher', who: 'Rae' }] });
      const n0 = notices.length;
      const flipped = upsert({ ...event('own-flip'), side: other });
      assert.equal(flipped.side, side);
      assert.equal(flipped.notes, 'flip secret');
      assert.equal(notices.length, n0, 'keeping the function should not warn');
      assert.ok(doc(ownSched).events.some(e => e.id === 'own-flip' && e.side === side));
      assert.equal((doc(otherSched)?.events || []).some(e => e.id === 'own-flip'), false);
      assert.equal(doc('schedule').events.some(e => e.id === 'own-flip'), false);
      assert.equal(doc(ownPriv)['own-flip'].notes, 'flip secret');
      assertOther('flip');
    });

    test('a new function for the other side is not saved', () => {
      const n0 = notices.length;
      const saved = upsert({
        id: 'other-new', title: 'Should drop', side: other, date: '2026-12-10', private: true,
        notes: 'do not store', nek: [{ id: 'n', item: 'Gold', amt: 1 }], duties: [{ job: 'X', who: 'Y' }],
      });
      assert.equal(saved, undefined);
      assert.ok(notices.slice(n0).some(m => /other side/.test(m)));
      assert.equal(event('other-new'), undefined);
      assertOther('dropped function');
    });

    test('cannot write the other side\'s rooms, checklists or contacts', () => {
      Store.set(otherRooms, { rooms: { hack: { party: 'Hacker', phone: '000', notes: 'x' } }, cap: {} }, { raw: true });
      Store.set(otherChecks, { lists: [{ id: 'hack', name: 'Hack', items: [] }] }, { raw: true });
      Store.set(otherContacts, { items: [{ id: 'hack', name: 'Hack', phone: '000', notes: 'x' }] }, { raw: true });
      assertOther('other documents');
    });

    test('own rooms keep phone and notes private, and lists land on this side', () => {
      const room = { party: 'Own family', phone: '9191919191', notes: 'window seat' };
      const body = { rooms: { '501': room }, cap: {} };
      if (side === 'bride') { body.venues = []; body.side = 'bride'; }
      Store.set(ownRooms, body, { raw: true });
      assert.equal(doc(ownRooms).rooms['501'].party, 'Own family');
      assert.equal(doc(ownRooms).rooms['501'].phone, undefined);
      assert.equal(doc(ownRooms).rooms['501'].notes, undefined);
      assert.equal(doc(ownRooms + '__p')['501'].phone, '9191919191');
      assert.equal(doc(ownRooms + '__p')['501'].notes, 'window seat');
      assert.equal(Store.get('rooms').rooms['501'].phone, '9191919191');
      Store.set('checklists', { lists: [{ id: 'own-list', name: 'Pack', items: [{ id: 'i', text: 'Outfit', done: true }] }] });
      Store.set('contacts', { items: [{ id: 'own-c', name: 'Decorator', phone: '9188888888', role: 'Decor' }] });
      assert.equal(doc(ownChecks).lists.some(l => l.id === 'own-list'), true);
      assert.equal((doc(otherChecks).lists || []).some(l => l.id === 'own-list'), false);
      assert.equal(doc(ownContacts).items.find(c => c.id === 'own-c').phone, '9188888888');
      assert.equal((doc(otherContacts).items || []).some(c => c.id === 'own-c'), false);
      assertOther('own lists');
    });

    test('messages, posts, pins and backups stay on this side', async () => {
      const ids = Store.messages().map(m => m.id).sort();
      assert.deepEqual(ids, ['msg-both', side === 'groom' ? 'msg-groom' : 'msg-bride'].sort());
      assert.equal(Store._canPostSide('both'), true);
      assert.equal(Store._canPostSide(side), true);
      assert.equal(Store._canPostSide(other), false);
      await assert.rejects(() => Store.post('nope', other), /own side/);
      const otherId = side === 'groom' ? 'msg-bride' : 'msg-groom';
      await Store.pinMessage(otherId, true);
      await Store.removeMessage(otherId);
      const raw = phone()._messages.find(m => m.id === otherId);
      assert.equal(raw.pinned, undefined);
      assert.equal(raw.text.endsWith('ONLY-MSG'), true);
      const copy = Store.backup();
      assert.equal(copy.scope, side);
      assert.equal(copy.by, Store.email());
      assert.ok(copy[ownRooms]);
      assert.equal(copy[otherRooms], undefined);
      assert.equal(copy[otherChecks], undefined);
      assert.equal(copy[otherContacts], undefined);
      assert.equal(copy.messages.some(m => m.side === other), false);
      const restored = Store.normalizeBackup({
        scope: 'both',
        by: 'iamraghavgoyal@gmail.com',
        rooms: { rooms: { '207': { party: 'Goyal file' } }, cap: {} },
        rooms_b: { rooms: { b9: { party: 'Bride file' } }, cap: {}, side: 'bride', venues: [] },
        checklists: { lists: [{ id: 'g', name: 'G' }] },
        checklists_b: { lists: [{ id: 'b', name: 'B' }] },
        contacts: { items: [{ id: 'g', name: 'G', phone: '1' }] },
        contacts_b: { items: [{ id: 'b', name: 'B', phone: '2' }] },
      });
      assert.equal(restored[otherRooms], undefined);
      assert.equal(restored[otherChecks], undefined);
      assert.equal(restored[otherContacts], undefined);
      assert.ok(restored[ownRooms]);
      assertOther('messages');
    });

    test('the shared programme and the other side are still intact', () => {
      assert.equal(event('joint-seed').title, 'Wedding');
      assertOther('final');
    });
  });
}
