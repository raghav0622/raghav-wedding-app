import './profiles/family-stub.mjs';
import './env.mjs';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../assets/store.js';
import { doc } from './lib/cache.mjs';

function ev(id) { return (Store.get('schedule').events || []).find(e => e.id === id); }

describe('family-only record replaces a public stub', { concurrency: false }, () => {
  test('the private record is what the admin sees', () => {
    assert.equal(ev('fam').title, 'Family havan');
    assert.equal(ev('fam').private, true);
    assert.equal(ev('fam').notes, 'keep me');
    assert.equal(ev('fam').venue, 'Home shrine');
    assert.equal(ev('gfam').title, 'Groom family');
    assert.equal(ev('gfam').notes, 'keep groom');
    assert.equal(ev('bfam').title, 'Bride family');
    assert.equal(ev('bfam').notes, 'keep bride');
    assert.equal(ev('stay').title, 'Stays public');
    assert.equal(doc('schedule').events.find(e => e.id === 'fam').title, 'Public stub');
    assert.equal(doc('schedule_g').events.find(e => e.id === 'gfam').title, 'Groom stub');
    assert.equal(doc('schedule_b').events.find(e => e.id === 'bfam').title, 'Bride stub');
  });

  test('the next saves remove the stubs and keep the family records', () => {
    Store.set('schedule', { events: Store.get('schedule').events });
    for (const [id, notes, title] of [['fam', 'keep me', 'Family havan'], ['gfam', 'keep groom', 'Groom family'], ['bfam', 'keep bride', 'Bride family']]) {
      assert.equal(ev(id).title, title, id);
      assert.equal(ev(id).private, true, id);
      assert.equal(ev(id).notes, notes, id);
    }
    assert.equal(ev('stay').title, 'Stays public');
    assert.equal(ev('stay').private || false, false);
    assert.equal((doc('schedule').events || []).some(e => e.id === 'fam'), false);
    assert.equal((doc('schedule_g').events || []).some(e => e.id === 'gfam'), false);
    assert.equal((doc('schedule_b').events || []).some(e => e.id === 'bfam'), false);
    assert.equal(doc('schedule').events.some(e => e.id === 'stay'), true);
    assert.equal(doc('schedule__p').fam._fam, 1);
    assert.equal(doc('schedule__p').fam.notes, 'keep me');
    assert.equal(doc('schedule__pg').gfam._fam, 1);
    assert.equal(doc('schedule__pb').bfam._fam, 1);
    Store.set('schedule', { events: Store.get('schedule').events });
    assert.equal(ev('fam').title, 'Family havan');
    assert.equal(ev('fam').notes, 'keep me');
    assert.equal(ev('gfam').notes, 'keep groom');
    assert.equal(ev('bfam').notes, 'keep bride');
    assert.equal(doc('schedule__p').fam._fam, 1);
    assert.equal(doc('schedule__pg').gfam.notes, 'keep groom');
    assert.equal(doc('schedule__pb').bfam.notes, 'keep bride');
    assert.equal(ev('stay').title, 'Stays public');
  });
});
