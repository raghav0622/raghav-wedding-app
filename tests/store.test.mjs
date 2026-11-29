import './env.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firebaseConfig } from '../assets/firebase-config.js';
import { allowedAuthReturn, authBridgeUrl, bridgeHandoffUrl, parseAuthBridgeHash } from '../hosting/bridge.mjs';
import { __test, authDomainForSignIn, googleRedirectUri, wantsRedirectSignIn } from '../assets/store.js';

const { merge, noteDeleted } = __test;

test('with baseIds, a remote delete is dropped and a local add is kept', () => {
  const remote = { events: [{ id: 'a', title: 'A-remote' }, { id: 'd', title: 'D-remote' }] };
  const local = { events: [{ id: 'a', title: 'A-local' }, { id: 'c', title: 'C-added' }, { id: 'b', title: 'B-still-here' }] };
  const out = merge('schedule', remote, local, [], ['a', 'b', 'd']);
  assert.deepEqual(out.events.map(e => [e.id, e.title]), [
    ['a', 'A-local'],
    ['d', 'D-remote'],
    ['c', 'C-added'],
  ]);
});

test('without baseIds, rows are unioned and a remote delete stays if the phone still has that row', () => {
  const remote = { events: [{ id: 'a', title: 'A-remote' }, { id: 'd', title: 'D-remote' }] };
  const local = { events: [{ id: 'a', title: 'A-local' }, { id: 'c', title: 'C-added' }, { id: 'b', title: 'B-still-here' }] };
  const out = merge('schedule', remote, local, [], undefined);
  assert.deepEqual(out.events.map(e => [e.id, e.title]), [
    ['a', 'A-local'],
    ['c', 'C-added'],
    ['b', 'B-still-here'],
    ['d', 'D-remote'],
  ]);
});

test('a listed delete is removed with or without a base', () => {
  const remote = { events: [{ id: 'a', title: 'A-remote' }, { id: 'b', title: 'B-remote' }] };
  const local = { events: [{ id: 'a', title: 'A-local' }, { id: 'b', title: 'B-local' }, { id: 'c', title: 'C-added' }] };
  const dropped = merge('schedule', remote, local, ['b'], ['a', 'b']);
  assert.deepEqual(dropped.events.map(e => e.id), ['a', 'c']);
  const union = merge('schedule', remote, local, ['b'], null);
  assert.deepEqual(union.events.map(e => e.id), ['a', 'c']);
});

test('private documents use the same base rule', () => {
  const remote = { a: { notes: 'remote' }, d: { notes: 'remote-only' } };
  const local = { a: { notes: 'local' }, b: { notes: 'deleted-on-server' }, c: { notes: 'added' } };
  const based = merge('schedule__p', remote, local, [], ['a', 'b', 'd']);
  assert.deepEqual(based, { a: { notes: 'local' }, d: { notes: 'remote-only' }, c: { notes: 'added' } });
  const open = merge('schedule__pg', remote, local, [], undefined);
  assert.deepEqual(open, { a: { notes: 'local' }, d: { notes: 'remote-only' }, b: { notes: 'deleted-on-server' }, c: { notes: 'added' } });
  const gone = merge('schedule__pb', remote, local, ['a'], ['a', 'b', 'd']);
  assert.equal(gone.a, undefined);
  assert.equal(gone.c.notes, 'added');
});

test('room maps drop a remote delete and still merge cap as a plain object', () => {
  const out = merge('rooms',
    { rooms: { a: { party: 'Remote' }, d: { party: 'Remote only' } }, cap: { a: 1, d: 2 }, fixes: ['server'] },
    { rooms: { a: { party: 'Local' }, b: { party: 'Still here' }, c: { party: 'Added' } }, cap: { a: 9, c: 4 }, fixes: ['phone'] },
    [],
    ['a', 'b', 'd']);
  assert.deepEqual(out.rooms, { a: { party: 'Local' }, d: { party: 'Remote only' }, c: { party: 'Added' } });
  assert.equal(out.rooms.b, undefined);
  assert.deepEqual(out.cap, { a: 9, d: 2, c: 4 });
  assert.deepEqual(out.fixes, ['phone']);
  const open = merge('rooms',
    { rooms: { a: { party: 'Remote' } }, cap: {} },
    { rooms: { a: { party: 'Local' }, b: { party: 'Kept' } }, cap: {} },
    [],
    undefined);
  assert.deepEqual(open.rooms, { a: { party: 'Local' }, b: { party: 'Kept' } });
});

test('noteDeleted remembers the base once and feeds a later merge', () => {
  const entry = { data: { events: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] } };
  const next = { events: [{ id: 'a', title: 'A2' }, { id: 'c', title: 'C' }] };
  noteDeleted('schedule', entry, next);
  assert.deepEqual(entry.baseIds, ['a', 'b']);
  assert.deepEqual(entry.deleted, ['b']);
  const base = entry.baseIds;
  noteDeleted('schedule', entry, { events: [{ id: 'a', title: 'A2' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }] });
  assert.equal(entry.baseIds, base);
  assert.deepEqual(entry.deleted, []);
  noteDeleted('schedule', entry, next);
  assert.deepEqual(entry.deleted, ['b']);
  entry.data = next;
  const remote = { events: [{ id: 'a', title: 'A-remote' }, { id: 'b', title: 'B-remote' }] };
  const merged = merge('schedule', remote, entry.data, entry.deleted, entry.baseIds);
  assert.deepEqual(merged.events.map(e => [e.id, e.title]), [['a', 'A2'], ['c', 'C']]);
});

test('noteDeleted on a private map uses the object keys', () => {
  const entry = { data: { a: { notes: '1' }, b: { notes: '2' } } };
  noteDeleted('schedule__p', entry, { a: { notes: '1b' } });
  assert.deepEqual(entry.baseIds, ['a', 'b']);
  assert.deepEqual(entry.deleted, ['b']);
  const out = merge('rooms__p', { a: { notes: 'server' }, b: { notes: 'server' } }, { a: { notes: '1b' } }, entry.deleted, entry.baseIds);
  assert.deepEqual(out, { a: { notes: '1b' } });
});

test('Google sign-in uses the Firebase auth handler, not the page address', () => {
  const domain = authDomainForSignIn(firebaseConfig);
  assert.equal(domain, 'wedding-3dd04.firebaseapp.com');
  assert.equal(googleRedirectUri(domain), 'https://wedding-3dd04.firebaseapp.com/__/auth/handler');
  assert.equal(googleRedirectUri('raghav-wedding-app.vercel.app'), 'https://raghav-wedding-app.vercel.app/__/auth/handler');
  assert.notEqual(googleRedirectUri(domain), googleRedirectUri('raghav-wedding-app.vercel.app'));
});

test('fresh sign-in finishes on the Firebase host, not a cross-site redirect', () => {
  assert.equal(wantsRedirectSignIn({ standalone: true, ua: 'Mozilla/5.0' }), false);
  assert.equal(wantsRedirectSignIn({ standalone: false, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit' }), false);
  assert.equal(wantsRedirectSignIn({ standalone: false, ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit Chrome/120.0.0.0 Mobile' }), false);
  assert.equal(wantsRedirectSignIn({ standalone: false, ua: 'WhatsApp/2.24.1' }), false);
  const back = 'https://raghav-wedding-app.vercel.app/rooms';
  const bridge = new URL(authBridgeUrl(back, 'n1'));
  assert.equal(bridge.origin, 'https://wedding-3dd04.firebaseapp.com');
  assert.equal(bridge.pathname, '/auth-bridge.html');
  assert.equal(bridge.searchParams.get('return'), back);
  assert.equal(googleRedirectUri(authDomainForSignIn(firebaseConfig)), 'https://wedding-3dd04.firebaseapp.com/__/auth/handler');
  assert.equal(allowedAuthReturn(back), true);
  assert.equal(allowedAuthReturn('http://localhost:4173/'), true);
  assert.equal(allowedAuthReturn('https://evil.example/steal'), false);
  assert.equal(allowedAuthReturn('https://raghav-wedding-app.vercel.app.evil.com/'), false);
  const handoff = new URL(bridgeHandoffUrl(back, 'n1', 'id', 'at'));
  assert.equal(handoff.search, '');
  assert.match(handoff.hash, /g_at=/);
  assert.deepEqual(parseAuthBridgeHash(handoff.hash, 'n1'), { idToken: 'id', accessToken: 'at' });
  assert.equal(parseAuthBridgeHash(handoff.hash, 'other'), null);
  assert.equal(bridgeHandoffUrl('https://evil.example/', 'n1', 'id', 'at'), '');
});

test('merge tolerates an empty remote or local list', () => {
  const added = merge('schedule', null, { events: [{ id: 'a', title: 'A' }] }, [], ['x']);
  assert.deepEqual(added.events, [{ id: 'a', title: 'A' }]);
  const remoteOnly = merge('contacts', { items: [{ id: 'c', name: 'Caterer' }] }, { items: [] }, [], ['c']);
  assert.deepEqual(remoteOnly.items, [{ id: 'c', name: 'Caterer' }]);
  const cleared = merge('checklists', { lists: [] }, { lists: [] }, [], []);
  assert.deepEqual(cleared.lists, []);
});
