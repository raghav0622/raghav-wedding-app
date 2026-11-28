import './profiles/side-wins.mjs';
import './env.mjs';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../assets/store.js';
import { doc } from './lib/cache.mjs';

function ev(id) { return (Store.get('schedule').events || []).find(e => e.id === id); }

describe('the same function id in two documents', { concurrency: false }, () => {
  test('the side copy wins over the joint document', () => {
    const same = ev('same');
    assert.equal(same.title, 'Groom copy');
    assert.equal(same.side, 'groom');
    assert.equal(same.venue, 'Groom street');
    assert.equal(ev('only-joint').title, 'Only joint');
    assert.equal(ev('bride-only').title, 'Mehndi');
    assert.equal((Store.get('schedule').events || []).length, 4);
  });

  test('when both side documents contain the id, the bride copy is the one shown', () => {
    assert.equal(ev('both-docs').title, 'Bride duplicate');
    assert.equal(ev('both-docs').side, 'bride');
    assert.equal(ev('both-docs').venue, 'Bride side');
  });

  test('saving stores the winning copy and drops the joint stub', () => {
    Store.set('schedule', { events: Store.get('schedule').events });
    assert.equal(ev('same').title, 'Groom copy');
    assert.equal((doc('schedule').events || []).some(e => e.id === 'same'), false);
    assert.equal(doc('schedule_g').events.find(e => e.id === 'same').title, 'Groom copy');
    assert.equal((doc('schedule_b').events || []).some(e => e.id === 'same'), false);
    assert.equal(ev('both-docs').title, 'Bride duplicate');
    assert.equal(doc('schedule_b').events.find(e => e.id === 'both-docs').title, 'Bride duplicate');
    assert.equal((doc('schedule_g').events || []).some(e => e.id === 'both-docs'), false);
    assert.equal(doc('schedule').events.find(e => e.id === 'only-joint').title, 'Only joint');
    assert.equal(doc('schedule_b').events.find(e => e.id === 'bride-only').title, 'Mehndi');
  });
});
