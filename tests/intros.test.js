import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTROS } from '../assets/js/data/intros.js';
import { introsFor, introText } from '../assets/js/core/intros.js';
import { hasEmbed, embedSrc } from '../assets/js/core/embeds.js';
import { allEpisodes } from '../assets/js/core/catalog.js';

test('intro times are sane and belong to episodes that have a video', () => {
  for (const [id, list] of Object.entries(INTROS)) {
    assert.ok(hasEmbed(id), id);
    assert.ok(list.length, id);
    let last = -1;
    for (const [start, end] of list) {
      assert.ok(start >= 0 && start > last && end - start > 30 && end - start < 125, `${id}: ${start}-${end}`);
      last = end;
    }
  }
});
test('episodes sharing one video share its intro times', () => {
  const by = new Map();
  for (const { id } of allEpisodes()) {
    const src = embedSrc(id);
    if (!src) continue;
    if (by.has(src)) assert.deepEqual(introsFor(id), introsFor(by.get(src)), id); else by.set(src, id);
  }
});
test('introText', () => {
  assert.equal(introText([]), '');
  assert.equal(introText([[1, 101.2]]), 'Intro ends at 1:41');
  assert.equal(introText([[46.4, 145]]), 'Intro: 0:46–2:25');
  assert.equal(introText([[60, 150], [1460, 1550]]), 'Intro: 1:00–2:30, 24:20–25:50');
  assert.deepEqual(introsFor('nope'), []);
});
