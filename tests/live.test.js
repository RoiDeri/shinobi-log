import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyRemoteChange } from '../assets/js/core/sync.js';
import { describeEp, timeAgo, sortFriends } from '../assets/js/core/friends.js';

const ME = 'u-me';
const ins = (user_id, ep_id, watched_at) => ({ eventType: 'INSERT', new: { user_id, ep_id, watched_at }, old: {} });
const del = (user_id, ep_id) => ({ eventType: 'DELETE', new: {}, old: { user_id, ep_id } });

test('applyRemoteChange adds my remote watch', () => {
  const r = applyRemoteChange({}, ins(ME, 'naruto-1', '2026-01-01T00:00:00.000Z'), ME);
  assert.equal(r.changed, true);
  assert.equal(r.watched['naruto-1'], Date.parse('2026-01-01T00:00:00.000Z'));
});
test('applyRemoteChange keeps the earlier local timestamp and reports no change on echo', () => {
  const t = Date.parse('2026-01-01T00:00:00.000Z');
  const r = applyRemoteChange({ 'naruto-1': t }, ins(ME, 'naruto-1', '2026-02-01T00:00:00.000Z'), ME);
  assert.equal(r.changed, false);
  assert.equal(r.watched['naruto-1'], t);
});
test('applyRemoteChange maps a null watched_at to legacy true', () => {
  assert.equal(applyRemoteChange({}, ins(ME, 'naruto-2', null), ME).watched['naruto-2'], true);
});
test('applyRemoteChange removes on my remote delete', () => {
  const r = applyRemoteChange({ 'naruto-1': 5 }, del(ME, 'naruto-1'), ME);
  assert.equal(r.changed, true);
  assert.deepEqual(r.watched, {});
});
test("applyRemoteChange never touches my progress for someone else's change", () => {
  const w = { 'naruto-1': 5 };
  const a = applyRemoteChange(w, ins('u-friend', 'naruto-9', null), ME);
  const b = applyRemoteChange(w, del('u-friend', 'naruto-1'), ME);
  assert.equal(a.changed, false); assert.equal(a.other, 'u-friend'); assert.deepEqual(a.watched, w);
  assert.equal(b.changed, false); assert.deepEqual(b.watched, w);
});
test('applyRemoteChange does not mutate its input', () => {
  const w = { 'naruto-1': 5 };
  applyRemoteChange(w, del(ME, 'naruto-1'), ME);
  assert.deepEqual(w, { 'naruto-1': 5 });
});

test('describeEp labels series episodes and films', () => {
  assert.equal(describeEp('naruto-12'), 'Naruto · Ep 12');
  assert.equal(describeEp('shippuden-120'), 'Shippuden · Ep 119–120');
  assert.match(describeEp('movie-1'), /^Film 1/);
  assert.equal(describeEp('nope'), '');
});
test('timeAgo buckets', () => {
  const now = Date.parse('2026-12-19T12:00:00Z');
  assert.equal(timeAgo(now - 30e3, now), 'just now');
  assert.equal(timeAgo(now - 5 * 60e3, now), '5m ago');
  assert.equal(timeAgo(now - 3 * 3600e3, now), '3h ago');
  assert.equal(timeAgo(now - 2 * 86400e3, now), '2d ago');
  assert.equal(timeAgo(null, now), '');
});
test('sortFriends: incoming first, then friends by most recent, then outgoing', () => {
  const rows = [
    { username: 'b', relation: 'friend', last_at: '2026-01-01T00:00:00Z' },
    { username: 'o', relation: 'outgoing' },
    { username: 'a', relation: 'friend', last_at: '2026-03-01T00:00:00Z' },
    { username: 'z', relation: 'friend', last_at: null },
    { username: 'i', relation: 'incoming' },
  ];
  assert.deepEqual(sortFriends(rows).map(r => r.username), ['i', 'a', 'b', 'z', 'o']);
});
