import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWatched } from '../assets/js/core/store.js';

test('parseWatched preserves legacy true values and timestamps', () => {
  const raw = JSON.stringify({ 'naruto-1': true, 'naruto-2': 1700000000000 });
  const w = parseWatched(raw);
  assert.equal(w['naruto-1'], true);
  assert.equal(w['naruto-2'], 1700000000000);
});

test('parseWatched returns {} for null and for malformed JSON', () => {
  assert.deepEqual(parseWatched(null), {});
  assert.deepEqual(parseWatched('{not json'), {});
  assert.deepEqual(parseWatched('null'), {});
  assert.deepEqual(parseWatched('42'), {});
});
