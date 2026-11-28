import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../../assets/store.js';
import { KEY } from './cache.mjs';

const closed = ['rooms', 'rooms_b', 'rooms__p', 'rooms_b__p', 'checklists', 'checklists_b', 'contacts', 'contacts_b', 'schedule__p', 'schedule__pg', 'schedule__pb'];

export function registerViewerTests(label) {
  describe(label, { concurrency: false }, () => {
    test('can read both side programmes and cannot read private documents or rooms', () => {
      assert.equal(Store.mode, 'pending');
      assert.equal(Store.canEdit(), false);
      assert.equal(Store.isSuper(), false);
      assert.equal(Store.canRead('schedule'), true);
      assert.equal(Store.canRead('schedule_g'), true);
      assert.equal(Store.canRead('schedule_b'), true);
      for (const name of closed) assert.equal(Store.canRead(name), false, name);
      const events = Store.get('schedule').events || [];
      assert.deepEqual(events.map(e => e.id).sort(), ['b-pub', 'g-pub', 'j-pub']);
      assert.equal(JSON.stringify(events).includes('SECRET'), false);
      const joint = events.find(e => e.id === 'j-pub');
      assert.equal(joint.notes, undefined);
      assert.equal(joint.nek, undefined);
      assert.equal(joint.duties, undefined);
      assert.equal(events.find(e => e.id === 'g-pub').notes, undefined);
      assert.equal(events.find(e => e.id === 'b-pub').notes, undefined);
      assert.deepEqual(Store.get('rooms'), { rooms: {}, cap: {} });
      assert.deepEqual(Store.get('checklists'), { lists: [] });
      assert.deepEqual(Store.get('contacts'), { items: [] });
      assert.equal(JSON.stringify(Store.get('rooms_b', true)).includes('Mitruka'), false);
    });

    test('sees every message and cannot change data', async () => {
      assert.deepEqual(Store.messages().map(m => m.id).sort(), ['msg-both', 'msg-bride', 'msg-groom']);
      await assert.rejects(() => Store.post('hello', 'both'), /View only/);
      await assert.rejects(() => Store.post('hello', 'bride'), /View only/);
      const before = localStorage.getItem(KEY);
      Store.set('schedule', { events: [] });
      Store.set('rooms', { rooms: { x: { party: 'nope', phone: '1', notes: 'no' } }, cap: {} });
      Store.set('schedule_b', { events: [{ id: 'hack', title: 'Hack', side: 'bride', date: '2026-12-11' }] }, { raw: true });
      assert.equal(localStorage.getItem(KEY), before);
      assert.equal((Store.get('schedule').events || []).some(e => e.id === 'j-pub'), true);
    });
  });
}
