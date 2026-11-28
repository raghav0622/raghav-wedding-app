import './env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { OWNERS, OWNER_ROLES, BRIDE_ADMINS, SUPER_ADMIN, roleOf, adminSide, BRIDE_ONLY, GROOM_ONLY, Store } from '../assets/store.js';

const BRIDE = ['nanumitruka@gmail.com', 'vipultorm@gmail.com', 'sandeepmitruka6@gmail.com', 'vaibhavmitruka8654@gmail.com', 'manojkumarmitruka@gmail.com'];

test('bride-side family accounts are permanent owners', () => {
  for (const email of BRIDE) {
    assert.equal(email, email.toLowerCase());
    assert.ok(OWNERS.includes(email), email);
    assert.ok(BRIDE_ADMINS.includes(email), email);
    assert.equal(OWNER_ROLES[email], 'bride');
    assert.equal(roleOf(email), 'bride');
    assert.equal(roleOf(email.slice(0, 4).toUpperCase() + email.slice(4)), 'bride');
    assert.equal(adminSide(email), 'bride');
    assert.ok(Store.admins().includes(email));
    assert.equal(Store.extraAdmins().includes(email), false);
  }
  assert.equal(adminSide(SUPER_ADMIN), '');
  assert.equal(roleOf('cgoyal200@gmail.com'), 'groom');
  assert.equal(roleOf('nandinigoyal000@gmail.com'), 'groom');
  assert.equal(roleOf('mehakmitruka@gmail.com'), 'bride');
  assert.deepEqual([...BRIDE_ADMINS].sort(), Object.entries(OWNER_ROLES).filter(([, role]) => role === 'bride').map(([email]) => email).sort());
  for (const email of OWNERS) assert.equal(email, email.toLowerCase());
  assert.deepEqual([...OWNERS].sort(), Object.keys(OWNER_ROLES).sort());
});

test('firestore.rules owners match the app, including the bride-side accounts', () => {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'firestore.rules');
  const text = fs.readFileSync(file, 'utf8');
  const block = text.match(/let owners = \{([\s\S]*?)\};/);
  assert.ok(block, 'owners map');
  const rules = {};
  for (const match of block[1].matchAll(/'([^']+)'\s*:\s*'(super|groom|bride)'/g)) rules[match[1]] = match[2];
  assert.deepEqual(rules, OWNER_ROLES);
  for (const email of BRIDE) assert.equal(rules[email], 'bride');
});

test('side-only document names match the rules', () => {
  for (const name of ['rooms_b', 'rooms_b__p', 'checklists_b', 'checklists_b__p', 'contacts_b', 'contacts_b__p', 'schedule__pb']) {
    assert.equal(BRIDE_ONLY(name), true, name);
    assert.equal(GROOM_ONLY(name), false, name);
  }
  for (const name of ['rooms', 'rooms__p', 'checklists', 'checklists__p', 'contacts', 'contacts__p', 'schedule__pg']) {
    assert.equal(GROOM_ONLY(name), true, name);
    assert.equal(BRIDE_ONLY(name), false, name);
  }
  assert.equal(GROOM_ONLY('schedule_g'), false);
  assert.equal(BRIDE_ONLY('schedule_b'), false);
  assert.equal(BRIDE_ONLY('schedule'), false);
  assert.equal(GROOM_ONLY('schedule__p'), false);
});
