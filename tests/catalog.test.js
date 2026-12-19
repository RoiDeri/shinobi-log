import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allEpisodes, watchOrder, MOVIE_POSITIONS } from '../assets/js/core/catalog.js';

test('allEpisodes is flat and carries arcId + series', () => {
  const all = allEpisodes();
  const ep = all.find(e => e.id === 'naruto-1');
  assert.equal(ep.arcId, '0');
  assert.equal(ep.series, 'naruto');
  assert.equal(all.filter(e => e.series === 'movies').length, 11);
});

test('watchOrder inserts each movie right after its anchor episode', () => {
  const ids = watchOrder().map(e => e.id);
  const after = (anchor, movie) => assert.equal(ids[ids.indexOf(anchor) + 1], movie,
    `${movie} should follow ${anchor}`);
  after('naruto-101', 'movie-1');
  after('naruto-160', 'movie-2');
  after('naruto-196', 'movie-3');
  after('shippuden-32', 'movie-4');
  after('shippuden-500', 'movie-11');
});

test('watchOrder is not just episodes-then-movies', () => {
  const ids = watchOrder().map(e => e.id);
  assert.ok(ids.indexOf('movie-1') < ids.indexOf('naruto-200'),
    'first film should come before the end of Naruto');
  assert.equal(ids.length, allEpisodes().length); // nothing lost or duplicated
  assert.equal(new Set(ids).size, ids.length);
});
