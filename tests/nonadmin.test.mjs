import './profiles/nonadmin.mjs';
import './env.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OWNERS, Store } from '../assets/store.js';
import { registerViewerTests } from './lib/viewer-workflow.mjs';

registerViewerTests('signed-in non-admin');

test('this account is not an admin', () => {
  assert.equal(Store.email(), 'guest@example.com');
  assert.equal(OWNERS.includes(Store.email()), false);
  assert.equal(Store.admins().includes(Store.email()), false);
});
