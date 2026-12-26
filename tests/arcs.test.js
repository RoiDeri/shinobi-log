import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EP_TITLES_N, EP_TITLES_S } from '../assets/js/data/episodes.js';
import { ARCS, rangeLabel } from '../assets/js/data/arcs.js';

test('naruto titles cover 1..220', () => {
  assert.equal(Object.keys(EP_TITLES_N).length, 220);
  assert.equal(EP_TITLES_N[1], 'Enter: Naruto Uzumaki!');
});

// Shippuden has 499 titles: the original data skips episode 426 (a known gap the
// render helpers cover with a "Shippuden Episode N" fallback). Count catches truncation.
test('shippuden titles cover 499 of 1..500 (426 absent in source)', () => {
  assert.equal(Object.keys(EP_TITLES_S).length, 499);
  assert.ok(!(426 in EP_TITLES_S));
  assert.equal(EP_TITLES_S[500], 'The Message');
});

test('arcs are in true watch order (ids)', () => {
  const ids = ARCS.map(a => a.id);
  assert.deepEqual(ids, [
    '0','1','2','3','4','5','6','7','8',
    's1','s3','s2','s4','s5','s6','s7','s8','s10','s9','s12','s11','s13','s14',
    's15a','s15b','s15c','s15d','s15e','s15f','s15g','s16','s17','s18','s19',
    'm1','m2','m3',
  ]);
});

test('every arc has a non-empty name and a valid badge', () => {
  const badges = new Set(['canon','filler','mixed']);
  for (const a of ARCS) {
    assert.ok(a.name && a.name.length > 0, `arc ${a.id} missing name`);
    assert.ok(badges.has(a.badge), `arc ${a.id} bad badge ${a.badge}`);
    assert.ok(a.eps.length > 0, `arc ${a.id} has no eps`);
  }
});

test('shippuden episodes are contiguous 1..500 across arcs in watch order', () => {
  const shipNums = ARCS.filter(a => a.series === 'shippuden')
    .flatMap(a => a.eps.map(e => e.num))
    .sort((x, y) => x - y);
  assert.equal(shipNums[0], 1);
  assert.equal(shipNums[shipNums.length - 1], 500);
  assert.equal(new Set(shipNums).size, 500);
});

test('rangeLabel formats ranges and film counts', () => {
  assert.equal(rangeLabel(ARCS.find(a => a.id === '0')), 'Ep 1–19');
  assert.equal(rangeLabel(ARCS.find(a => a.id === '8')), 'Ep 220');
  assert.equal(rangeLabel(ARCS.find(a => a.id === 'm1')), '3 Films');
});

test('The Last is the only canon film', () => {
  const films = ARCS.filter(a => a.series === 'movies').flatMap(a => a.eps);
  assert.equal(films.length, 11);
  assert.deepEqual(films.filter(f => f.type === 'canon').map(f => f.id), ['movie-10']);
  assert.ok(films.every(f => f.type === 'canon' || f.type === 'filler'));
});
