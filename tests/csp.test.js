import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMBEDS } from '../assets/js/data/embeds.js';
import { embedSrc } from '../assets/js/core/embeds.js';
import { EMBED_CREDIT } from '../assets/js/data/embed-credit.js';

// Each page's <meta> CSP frame-src: the only origins the player iframe may load or navigate to.
function frameSrc(page) {
  const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
  assert.ok(m, `${page} has a CSP meta tag`);
  const d = m[1].split(';').map(s => s.trim()).find(s => s.startsWith('frame-src '));
  assert.ok(d, `${page} CSP has frame-src`);
  return d.split(/\s+/).slice(1);
}

test('only the Watch page may load frames, from exact https origins', () => {
  for (const page of ['index.html', 'tracker.html', 'account.html', 'friends.html', 'privacy.html']) assert.deepEqual(frameSrc(page), ["'none'"], page);
  for (const o of frameSrc('watch.html')) assert.match(o, /^https:\/\/[a-z0-9.-]+$/, `exact https origin: ${o}`);
});

test('every embed in data/embeds.js is on the frame-src allow-list', () => {
  const allowed = new Set(frameSrc('watch.html'));
  const missing = new Set();
  for (const id of Object.keys(EMBEDS)) {
    const src = embedSrc(id);
    if (src && !allowed.has(new URL(src).origin)) missing.add(new URL(src).origin);
  }
  assert.deepEqual([...missing], [], 'add these origins to the CSP in watch.html');
});

test('every credit host is on the allow-list', () => {
  const allowedHosts = new Set(frameSrc('watch.html').map(o => new URL(o).hostname));
  for (const h of EMBED_CREDIT?.hosts || []) assert.ok(allowedHosts.has(h), `${h} allowed`);
});
