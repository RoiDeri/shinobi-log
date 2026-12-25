import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { sourceHash } from '../scripts/source_hash.mjs';
import { canReturnHere, parseEmailProof } from '../assets/js/core/sync.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('built files match assets/js (if this fails: npm install && npm run build)', () => {
  for (const f of ['home', 'tracker', 'watch', 'account', 'friends', 'supabase']) assert.ok(read(`assets/dist/${f}.js`).includes(`source:${sourceHash()} `), f);
});

test('pages open straight from disk: no ES modules, and every local file exists', () => {
  for (const page of ['index.html', 'tracker.html', 'watch.html', 'account.html', 'friends.html']) {
    const html = read(page);
    assert.doesNotMatch(html, /type="module"/);
    for (const [, ref] of html.matchAll(/(?:src|href)="((?!https?:|#)[^"#?]+)/g)) assert.ok(existsSync(new URL(`../${ref}`, import.meta.url)), `${page}: ${ref}`);
  }
});

test('every file the service worker precaches exists', () => {
  for (const [, ref] of read('sw.js').matchAll(/'\.\/([^']+\.\w+)'/g)) assert.ok(existsSync(new URL(`../${ref}`, import.meta.url)), ref);
});

test('sign-in redirects are only used where they can come back', () => {
  const ok = ['https://a.github.io/app/'];
  assert.equal(canReturnHere('https://a.github.io/app/tracker.html#x', ok), true);
  assert.equal(canReturnHere('https://b.github.io/app/', ok), false);
  assert.equal(canReturnHere('file:///C:/Downloads/shinobi-log/index.html', ok), false);
});

test('parseEmailProof accepts the emailed link or a code, and nothing else', () => {
  const base = 'https://p.supabase.co', link = `${base}/auth/v1/verify?token=abc123&type=magiclink&redirect_to=https://x.y/`;
  const want = { token_hash: 'abc123', type: 'email' };
  assert.deepEqual(parseEmailProof(` ${link} `, 'a@b.c', base), want);
  assert.deepEqual(parseEmailProof('https://www.google.com/url?q=' + encodeURIComponent(link), 'a@b.c', base), want);
  assert.deepEqual(parseEmailProof('123456', 'a@b.c', base), { email: 'a@b.c', token: '123456', type: 'email' });
  for (const bad of ['', 'hello', 'https://evil.example/?token=abc', `${base}/auth/v1/verify`]) assert.equal(parseEmailProof(bad, 'a@b.c', base), null);
});
