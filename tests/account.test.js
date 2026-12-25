import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authMessage, linkError, usernameProblem, inviteHash, parseInvite } from '../assets/js/core/account.js';
import { compareProgress, aheadText, recentFriends } from '../assets/js/core/friends.js';
import { watchOrder } from '../assets/js/core/catalog.js';
import { AVATARS, getAvatar, avatarSvg, DEFAULT_AVATAR } from '../assets/js/data/avatars.js';

test('auth errors are readable', () => {
  assert.match(authMessage({ code: 'email_address_not_authorized', message: 'x' }), /Google on the website/);
  assert.match(authMessage(new TypeError('Failed to fetch')), /internet/);
  assert.equal(authMessage({ message: 'Odd' }), 'Odd');
  assert.match(authMessage(null), /went wrong/);
});
test('a failed sign-in link is recognised, a normal hash is not', () => {
  assert.match(linkError('#error=access_denied&error_code=otp_expired&error_description=Email+link'), /expired/);
  for (const h of ['', '#naruto-3', '#add=Lee', '#access_token=abc&type=magiclink']) assert.equal(linkError(h), null);
});
test('usernames follow the database limits', () => {
  assert.ok(usernameProblem(' a ')); assert.ok(usernameProblem('x'.repeat(25)));
  assert.equal(usernameProblem('Rock  Lee'), null);
});
test('invites round-trip and ignore anything else', () => {
  assert.equal(parseInvite(inviteHash('Rock Lee & Co')), 'Rock Lee & Co');
  for (const h of ['', '#add=', '#naruto-1', '#add=%E0%A4%A']) assert.equal(parseInvite(h), null);
});
test('compareProgress counts by series and finds the next episode for both', () => {
  const c = compareProgress({ 'naruto-1': 1, 'naruto-3': 1 }, { 'naruto-1': 1, 'naruto-2': true, 'movie-1': 1 }, watchOrder());
  assert.deepEqual([c.me, c.them], [2, 3]);
  assert.deepEqual(c.series.naruto, { total: 220, me: 2, them: 2 });
  assert.equal(compareProgress({}, { 'naruto-1': 1, 'naruto-5': 1 }, watchOrder()).theirNext.id, 'naruto-6');
  assert.equal(compareProgress({}, {}, watchOrder()).theirNext.id, 'naruto-1');
  assert.equal(c.together.id, 'naruto-4');
  assert.equal(aheadText(2, 3), '1 episode ahead of you'); assert.equal(aheadText(9, 2), '7 episodes behind you');
});
test('recentFriends: accepted friends with activity, newest first', () => {
  const f = (id, relation, last_at) => ({ id, relation, last_at, last_ep: last_at && 'naruto-1' });
  assert.deepEqual(recentFriends([f('a', 'friend', '2026-01-01'), f('b', 'incoming', '2026-03-01'), f('c', 'friend', '2026-02-01'), f('d', 'friend', null)]).map(r => r.id), ['c', 'a']);
});
test('avatars: unique, drawable, and earlier choices still work', () => {
  assert.equal(new Set(AVATARS.map(a => a.id)).size, AVATARS.length);
  for (const a of AVATARS) assert.doesNotMatch(avatarSvg(a.id), /undefined|NaN/);
  for (const id of ['shuriken', 'kunai', 'swirl', 'leaf', 'flame', 'mask', 'moon', 'bolt', 'eye', 'scroll', 'star']) assert.equal(getAvatar(id).id, id);
  assert.ok(AVATARS.some(a => a.id === DEFAULT_AVATAR));
});
