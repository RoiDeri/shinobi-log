import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchOrder } from '../assets/js/core/catalog.js';
import { continueEpisode, videoGroup, nextEpisode, prevEpisode, nextPlayable } from '../assets/js/core/watch.js';

const order = watchOrder();
const ep = (id) => order.find(e => e.id === id);
const ids = (l) => l.map(e => e.id);

test('continue goes to the first unwatched item, and to filler last when skipping it', () => {
  assert.equal(continueEpisode(order, {}).id, 'naruto-1');
  const w = Object.fromEntries(order.slice(0, 25).map(e => [e.id, 1]));
  assert.equal(continueEpisode(order, w).id, 'naruto-26');       // filler
  assert.equal(continueEpisode(order, w, true).id, 'naruto-27');
  const onlyFillerLeft = Object.fromEntries(order.filter(e => e.type !== 'filler').map(e => [e.id, 1]));
  assert.equal(continueEpisode(order, onlyFillerLeft, true).type, 'filler');
  assert.equal(continueEpisode(order, Object.fromEntries(order.map(e => [e.id, 1]))), null);
});
test('next and previous follow the watch order, films included', () => {
  assert.equal(prevEpisode(ep('naruto-1'), order), null);
  assert.equal(nextEpisode(ep('naruto-101'), order).id, 'movie-1');
  assert.equal(prevEpisode(ep('naruto-102'), order).id, 'movie-1');
  assert.equal(nextEpisode(ep('naruto-25'), order, true).id, 'naruto-27');
  assert.equal(nextEpisode(ep('naruto-142'), order, true).id, 'naruto-220'); // filler films are skipped too
  assert.equal(nextEpisode(ep('shippuden-493'), order, true).id, 'movie-10');
  assert.equal(nextEpisode(order.at(-1), order), null);
});
test('a combined video counts as one stop', () => {
  assert.deepEqual(ids(videoGroup(ep('shippuden-6'), order)), ['shippuden-6', 'shippuden-7']);
  assert.equal(nextEpisode(ep('shippuden-6'), order).id, 'shippuden-8');
  assert.equal(prevEpisode(ep('shippuden-7'), order).id, 'shippuden-5');
  assert.deepEqual(ids(videoGroup(ep('naruto-171'), order)), ['naruto-171']); // no video
});
test('nextPlayable jumps over episodes without a video', () => {
  assert.equal(nextPlayable(ep('naruto-171'), order).id, 'movie-3'); // slotted after naruto-196
});
