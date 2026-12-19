import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeWatched, getProfile, cleanUsername } from '../assets/js/core/sync.js';

test('mergeWatched unions both sides', () => {
  assert.deepEqual(mergeWatched({ a: 10 }, { b: 20 }), { a: 10, b: 20 });
});
test('mergeWatched keeps the numeric timestamp over legacy true', () => {
  assert.deepEqual(mergeWatched({ a: true }, { a: 123 }), { a: 123 });
  assert.deepEqual(mergeWatched({ a: 123 }, { a: true }), { a: 123 });
});
test('mergeWatched keeps the earliest timestamp when both are numbers', () => {
  assert.deepEqual(mergeWatched({ a: 500 }, { a: 200 }), { a: 200 });
});
test('mergeWatched keeps true when both are true', () => {
  assert.deepEqual(mergeWatched({ a: true }, { a: true }), { a: true });
});

const sess = (meta, email = 'naruto@leaf.jp') => ({ user: { email, user_metadata: meta } });
test('getProfile prefers the saved username and avatar', () => {
  assert.deepEqual(getProfile(sess({ username: 'Hokage', avatar: 'leaf' })), { username: 'Hokage', avatar: 'leaf' });
});
test('getProfile falls back to Google name, then email prefix, then Shinobi', () => {
  assert.equal(getProfile(sess({ full_name: 'Roi D' })).username, 'Roi D');
  assert.equal(getProfile(sess({})).username, 'naruto');
  assert.equal(getProfile(null).username, 'Shinobi');
});
test('getProfile ignores unknown avatar ids', () => {
  assert.equal(getProfile(sess({ avatar: 'nope' })).avatar, 'fox');
});
test('cleanUsername trims, collapses spaces, caps at 24 chars', () => {
  assert.equal(cleanUsername('  Copy   Ninja  '), 'Copy Ninja');
  assert.equal(cleanUsername('x'.repeat(40)).length, 24);
  assert.equal(cleanUsername('   '), '');
});

import { appBaseUrl } from '../assets/js/core/sync.js';
test('appBaseUrl returns the folder the app is served from', () => {
  assert.equal(appBaseUrl('http://localhost:8080/index.html'), 'http://localhost:8080/');
  assert.equal(appBaseUrl('http://localhost:8080/tracker.html?x=1#y'), 'http://localhost:8080/');
  assert.equal(appBaseUrl('https://roideri.github.io/shinobi-log/tracker.html'), 'https://roideri.github.io/shinobi-log/');
  assert.equal(appBaseUrl('https://roideri.github.io/shinobi-log/'), 'https://roideri.github.io/shinobi-log/');
});
