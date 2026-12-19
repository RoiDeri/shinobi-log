import { test } from 'node:test';
import assert from 'node:assert/strict';
import { embedSrc } from '../assets/js/core/embeds.js';

test('embedSrc returns a plain https URL as-is', () => {
  assert.equal(embedSrc('ep-1', { 'ep-1': 'https://video.example/embed/1' }), 'https://video.example/embed/1');
});
test('embedSrc extracts src from a pasted <iframe> snippet', () => {
  const map = { 'ep-1': '<IFRAME width="640" SRC="https://video.example/e/9?x=1&amp;y=2" allowfullscreen></IFRAME>' };
  assert.equal(embedSrc('ep-1', map), 'https://video.example/e/9?x=1&y=2');
  assert.equal(embedSrc('ep-1', { 'ep-1': "<iframe src='https://v.example/a'></iframe>" }), 'https://v.example/a');
});
test('embedSrc rejects missing, empty, non-https and script URLs', () => {
  assert.equal(embedSrc('nope', {}), null);
  assert.equal(embedSrc('ep-1', { 'ep-1': '' }), null);
  assert.equal(embedSrc('ep-1', { 'ep-1': '   ' }), null);
  assert.equal(embedSrc('ep-1', { 'ep-1': 'http://video.example/1' }), null);
  assert.equal(embedSrc('ep-1', { 'ep-1': 'javascript:alert(1)' }), null);
  assert.equal(embedSrc('ep-1', { 'ep-1': '<iframe src="data:text/html,hi"></iframe>' }), null);
});
test('embedSrc trims whitespace', () => {
  assert.equal(embedSrc('ep-1', { 'ep-1': '  https://v.example/a \n' }), 'https://v.example/a');
});

import { embedEntry } from '../assets/js/core/embeds.js';
test('embedEntry defaults to 16:9 and accepts an aspect override', () => {
  assert.deepEqual(embedEntry('a', { a: 'https://v.example/1' }), { src: 'https://v.example/1', aspect: '16 / 9' });
  assert.deepEqual(embedEntry('a', { a: { src: 'https://v.example/1', aspect: '4:3' } }), { src: 'https://v.example/1', aspect: '4 / 3' });
  assert.deepEqual(embedEntry('a', { a: { src: '<iframe src="https://v.example/2"></iframe>', aspect: '21/9' } }), { src: 'https://v.example/2', aspect: '21 / 9' });
});
test('embedEntry ignores a bad aspect and rejects a bad src', () => {
  assert.equal(embedEntry('a', { a: { src: 'https://v.example/1', aspect: 'wide' } }).aspect, '16 / 9');
  assert.equal(embedEntry('a', { a: { src: 'http://v.example/1' } }), null);
  assert.equal(embedEntry('a', { a: { aspect: '4:3' } }), null);
});

test('player credit applies only to the configured hosts (and their subdomains)', async () => {
  const { creditApplies } = await import('../assets/js/ui/player.js');
  const c = { text: 'credit', hosts: ['mp4upload.com', 'drive.google.com'] };
  assert.equal(creditApplies('https://www.mp4upload.com/embed-abc.html', c), true);
  assert.equal(creditApplies('https://drive.google.com/file/d/x/preview', c), true);
  assert.equal(creditApplies('https://mp4upload.com.evil.example/x', c), false);
  assert.equal(creditApplies('https://player.example.com/x', c), false);
  assert.equal(creditApplies('https://drive.google.com/x', { text: '', hosts: ['drive.google.com'] }), false);
  assert.equal(creditApplies('https://drive.google.com/x', null), false);
});
