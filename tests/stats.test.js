import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSeries, hoursWatched, RUNTIME_MIN } from '../assets/js/core/stats.js';

const eps = [
  { id:'a', type:'canon' }, { id:'b', type:'filler' },
  { id:'c', type:'canon' }, { id:'m', type:'canon', series:'movies' },
];

test('countSeries counts totals, done, canon and filler', () => {
  const w = { a: 1700000000000, b: true, m: 123 };
  const r = countSeries(eps, w);
  assert.deepEqual(r, { total:4, done:3, canonTotal:3, canonDone:2, fillerTotal:1, fillerDone:1 });
});

test('hoursWatched uses 23 min per episode and 95 per movie', () => {
  assert.equal(RUNTIME_MIN.movie, 95);
  // 2 episodes (a,c) + 1 movie (m) watched = 23+23+95 = 141 min -> round(141/60)=2
  const w = { a: 1, c: 1, m: 1 };
  assert.equal(hoursWatched(eps, w), 2);
});

import { remainingCanon, pacePerWeek, projectedFinishDate } from '../assets/js/core/stats.js';

const DAY = 86400000;

test('remainingCanon counts unwatched canon eps + films and their minutes, excluding filler', () => {
  const eps = [
    { id:'a', type:'canon' }, { id:'b', type:'filler' }, { id:'c', type:'canon' },
    { id:'d', type:'canon', series:'movies' }, { id:'f', type:'filler', series:'movies' }, { id:'e', type:'canon' },
  ];
  const w = { a: 1 }; // a watched
  const r = remainingCanon(eps, w);
  // remaining canon = c,e (2); films = d (1); filler b and film f excluded
  assert.deepEqual(r, { eps: 2, films: 1, minutes: 2*23 + 1*95 });
});

test('pacePerWeek is null without enough timestamped history, else eps/week', () => {
  const now = 1_000 * DAY; // arbitrary fixed "now"
  assert.equal(pacePerWeek({}, now), null);
  assert.equal(pacePerWeek({ a: true, b: true }, now), null); // legacy-only -> null
  assert.equal(pacePerWeek({ a: now - 7*DAY }, now), null);    // only 1 timestamp -> null
  // 2 timestamps spanning 7 days -> 2 eps / 7 days * 7 = 2.0 per week
  assert.equal(pacePerWeek({ a: now - 7*DAY, b: now, c: true }, now), 2);
});

test('projectedFinishDate extrapolates remaining items at current pace', () => {
  const now = 1_000 * DAY;
  const eps = Array.from({ length: 10 }, (_, i) => ({ id: 'e'+i, type: 'canon' }));
  const w = { e0: now - 7*DAY, e1: now }; // 2 watched, pace 2/wk => ~0.2857/day; remaining 8
  const d = projectedFinishDate(eps, w, now);
  assert.ok(d instanceof Date);
  assert.equal(Math.round((d.getTime() - now) / DAY), 28); // ceil(8 / (2/7)) = 28 days
  assert.equal(projectedFinishDate(eps, {}, now), null);   // no pace -> null
  const allWatched = Object.fromEntries(eps.map(e => [e.id, now]));
  assert.equal(projectedFinishDate(eps, allWatched, now), null); // nothing remaining -> null
});

test('canon only leaves filler out of the totals and keeps canon films', async () => {
  const { inScope } = await import('../assets/js/core/stats.js');
  const w = { a: 1, b: 1 }; // one canon, one filler
  assert.equal(inScope(eps, false), eps);
  const r = countSeries(inScope(eps, true), w);
  assert.equal(r.total, 3);
  assert.equal(r.done, 1);
  assert.equal(r.fillerTotal, 0);
});

test('of the films, only The Last is on the canon path', async () => {
  const { allEpisodes } = await import('../assets/js/core/catalog.js');
  assert.equal(remainingCanon(allEpisodes(), {}).films, 1);
});
