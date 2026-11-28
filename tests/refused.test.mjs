import './profiles/super.mjs';
import './env.mjs';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, __test } from '../assets/store.js';
import { phone } from './lib/cache.mjs';

describe('permission denied', { concurrency: false }, () => {
  test('a refused section keeps the phone copy and ignores the next save', () => {
    const warnings = [];
    const orig = console.warn;
    console.warn = (...parts) => warnings.push(parts.map(String).join(' '));
    let refused = '';
    Store.on('refused', section => { refused = section; });
    try {
      Store.set('checklists', { lists: [{ id: 'a', name: 'A', items: [] }, { id: 'b', name: 'B', items: [] }] });
      Store.set('checklists', { lists: [{ id: 'a', name: 'A2', items: [] }] });
      assert.deepEqual(phone().checklists.deleted, ['b']);
      __test.denySection('checklists');
      assert.equal(refused, 'checklists');
      assert.ok(warnings.some(line => line.includes('no access to') && line.includes('checklists')));
      assert.equal(phone().checklists.dirty, false);
      assert.deepEqual(phone().checklists.deleted, []);
      assert.equal(phone().checklists.data.lists.length, 1);
      assert.equal(phone().checklists.data.lists[0].name, 'A2');
      assert.ok(Store.refusedParts().includes('checklists'));
      Store.set('checklists', { lists: [] });
      assert.equal(phone().checklists.data.lists[0].name, 'A2');
      assert.equal(phone().checklists.dirty, false);
    } finally {
      console.warn = orig;
    }
  });

  test('refusing the bride private document leaves it in place and still saves the groom programme', () => {
    Store.set('schedule', { events: [
      { id: 'bf', title: 'Secret', side: 'bride', date: '2026-12-10', private: true, notes: 'keep' },
      { id: 'gf', title: 'Baraat', side: 'groom', date: '2026-12-12', notes: 'groom note' },
    ] });
    __test.denySection('schedule__pb');
    assert.equal(phone()['schedule__pb'].data.bf._fam, 1);
    assert.equal(phone()['schedule__pb'].data.bf.notes, 'keep');
    assert.equal(phone()['schedule__pb'].dirty, false);
    const seen = Store.get('schedule').events;
    Store.set('schedule', { events: seen.concat([{ id: 'more', title: 'Another', side: 'bride', date: '2026-12-11', private: true, notes: 'new' }]) });
    assert.equal(phone()['schedule__pb'].data.bf.notes, 'keep');
    assert.equal(phone()['schedule__pb'].data.more, undefined);
    assert.equal(phone().schedule_g.data.events.some(e => e.id === 'gf'), true);
    assert.equal(phone().schedule_g.data.events.find(e => e.id === 'gf').notes, undefined);
    assert.equal(phone()['schedule__pg'].data.gf.notes, 'groom note');
  });
});
