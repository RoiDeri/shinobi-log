import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchUrl, siteUrl, imdbUrl } from '../assets/js/core/links.js';

test('watchUrl builds shippuden.co.il episode links', () => {
  assert.ok(watchUrl({ num: 7 }, 'naruto').includes('shippuden.co.il'));
  assert.ok(watchUrl({ num: 7 }, 'naruto').endsWith('7/'));
  assert.ok(watchUrl({ num: 150 }, 'shippuden').endsWith('150/'));
});

test('watchUrl maps movies by num and returns null for unknown', () => {
  assert.ok(watchUrl({ num: 'Film 1' }, 'movies').includes('shippuden.co.il'));
  assert.equal(watchUrl({ num: 'Film 99' }, 'movies'), null);
});

test('imdbUrl points to the series IMDb page for episodes and a search for films', () => {
  assert.ok(imdbUrl({ num: 7 }, 'naruto').includes('imdb.com/title/tt0409591'));
  assert.ok(imdbUrl({ num: 150 }, 'shippuden').includes('imdb.com/title/tt0988824'));
  assert.ok(imdbUrl({ title: 'The Last: Naruto the Movie (2014)' }, 'movies').includes('imdb.com/find'));
});

test('watchUrl maps Shippuden episodes inside a combined range to the range page (bug #8)', () => {
  // 6 and 7 are merged into one page; 57-59 is a three-episode range.
  assert.ok(decodeURIComponent(watchUrl({ num: 6 }, 'shippuden')).includes('פרקים-6-7'));
  assert.ok(decodeURIComponent(watchUrl({ num: 7 }, 'shippuden')).endsWith('6-7/'));
  assert.ok(decodeURIComponent(watchUrl({ num: 58 }, 'shippuden')).endsWith('57-59/'));
  // a single (non-merged) episode keeps the normal per-episode page
  assert.ok(decodeURIComponent(watchUrl({ num: 5 }, 'shippuden')).endsWith('פרק-5/'));
  assert.ok(decodeURIComponent(watchUrl({ num: 10 }, 'shippuden')).endsWith('פרק-10/'));
});

test('siteUrl hides the source link only for episodes explicitly marked null in the embed map', () => {
  const map = { 'naruto-171': null, 'naruto-7': 'https://player.example.com/x' };
  assert.equal(siteUrl({ id: 'naruto-171', num: 171 }, 'naruto', map), null);
  assert.equal(siteUrl({ id: 'naruto-7', num: 7 }, 'naruto', map), watchUrl({ num: 7 }, 'naruto'));
  // not in the map at all -> normal watch link (the default before any embeds are added)
  assert.equal(siteUrl({ id: 'naruto-8', num: 8 }, 'naruto', map), watchUrl({ num: 8 }, 'naruto'));
  assert.equal(siteUrl({ id: 'naruto-8', num: 8 }, 'naruto', {}), watchUrl({ num: 8 }, 'naruto'));
});
