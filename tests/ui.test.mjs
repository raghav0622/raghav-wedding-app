import './env.mjs';
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { clearCookies } from './env.mjs';
import { getSide, setSide, setForcedSide, sideOk, sideLocked, sideBadge } from '../assets/ui.js';

function reset() {
  setForcedSide('', false);
  localStorage.removeItem('mr-side');
  clearCookies();
}

describe('which functions a visitor sees', { concurrency: false }, () => {
  test('no side chosen yet: joint things only, family-only hidden', () => {
    reset();
    assert.equal(getSide(), '');
    assert.equal(sideLocked(), false);
    assert.equal(sideOk({ title: 'Wedding', side: 'both' }), true);
    assert.equal(sideOk({ title: 'Mehfil' }), true);
    assert.equal(sideOk({ title: 'Baraat', side: 'groom' }), false);
    assert.equal(sideOk({ title: 'Haldi', side: 'bride' }), false);
    assert.equal(sideOk({ title: 'Secret', side: 'both', private: true }), false);
    assert.equal(sideOk({ title: 'Secret', private: true }), false);
    assert.match(sideBadge(), /All functions/);
    assert.match(sideBadge(), /change/);
  });

  test('a guest who picked the groom side still cannot see family-only functions', () => {
    reset();
    setSide('groom');
    assert.equal(getSide(), 'groom');
    assert.equal(sideLocked(), false);
    assert.equal(sideOk({ side: 'groom' }), true);
    assert.equal(sideOk({ side: 'bride' }), false);
    assert.equal(sideOk({ side: 'both' }), true);
    assert.equal(sideOk({}), true);
    assert.equal(sideOk({ side: 'groom', private: true }), false);
    assert.equal(sideOk({ side: 'both', private: true }), false);
    localStorage.removeItem('mr-side');
    assert.equal(getSide(), 'groom');
  });

  test('a guest who picked the bride side is the mirror image', () => {
    reset();
    setSide('bride');
    assert.equal(getSide(), 'bride');
    assert.equal(sideOk({ side: 'bride' }), true);
    assert.equal(sideOk({ side: 'groom' }), false);
    assert.equal(sideOk({ side: 'both' }), true);
    assert.equal(sideOk({ side: 'bride', private: true }), false);
    assert.match(sideBadge(), /Bride/);
  });

  test('choosing everything is ignored until an admin unlocks it', () => {
    reset();
    setSide('all');
    assert.equal(getSide(), '');
    assert.equal(sideOk({ side: 'groom' }), false);
    assert.equal(sideOk({ side: 'bride' }, 'bride'), true);
    assert.equal(sideOk({ side: 'both' }, ''), true);
  });

  test('a groom admin is locked to the groom side and can see that side\'s family-only functions', () => {
    reset();
    setForcedSide('groom');
    assert.equal(getSide(), 'groom');
    assert.equal(sideLocked(), true);
    assert.equal(sideOk({ side: 'groom', private: true }), true);
    assert.equal(sideOk({ side: 'both', private: true }), true);
    assert.equal(sideOk({ side: 'bride', private: true }), false);
    assert.equal(sideOk({ side: 'bride' }), false);
    assert.match(sideBadge(), /locked/);
    assert.match(sideBadge(), /Groom/);
  });

  test('a bride admin is locked to the bride side', () => {
    reset();
    setForcedSide('bride');
    assert.equal(getSide(), 'bride');
    assert.equal(sideLocked(), true);
    assert.equal(sideOk({ side: 'bride', private: true }), true);
    assert.equal(sideOk({ side: 'groom', private: true }), false);
    assert.equal(sideOk({ side: 'groom' }), false);
    assert.equal(sideOk({ side: 'both' }), true);
    assert.match(sideBadge(), /Bride/);
  });

  test('the super admin can show both sides, including family-only functions', () => {
    reset();
    setForcedSide('', true);
    setSide('all');
    assert.equal(getSide(), 'all');
    assert.equal(sideLocked(), false);
    assert.equal(sideOk({ side: 'bride', private: true }), true);
    assert.equal(sideOk({ side: 'groom', private: true }), true);
    assert.equal(sideOk({ private: true }), true);
  });
});
