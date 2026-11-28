import './profiles/guest.mjs';
import './env.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../assets/store.js';
import { registerViewerTests } from './lib/viewer-workflow.mjs';

registerViewerTests('signed-out guest');

test('nobody is signed in', () => {
  assert.equal(Store.user(), null);
  assert.equal(Store.email(), '');
});
