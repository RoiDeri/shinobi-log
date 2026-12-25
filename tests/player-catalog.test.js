import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allEpisodes } from '../assets/js/core/catalog.js';
import { watchUrl } from '../assets/js/core/links.js';
import { embedSrc } from '../assets/js/core/embeds.js';
import { EMBEDS } from '../assets/js/data/embeds.js';
import { showVideo, creditHtml } from '../assets/js/ui/player.js';

const episodes = allEpisodes();
const report = JSON.parse(readFileSync(new URL('../embed-import-report.json', import.meta.url), 'utf8'));
const manual = [423,436,437,438,440,443,451,456].map(n => 'shippuden-'+n);
const expectedGaps = Array.from({length:49}, (_,i) => 'naruto-'+(171+i));

test('catalog exactly covers 731 IDs, with only the 49 intentional video gaps', () => {
  const ids = episodes.map(e => e.id);
  assert.equal(ids.length, 731);
  assert.equal(new Set(ids).size, 731);
  assert.deepEqual(Object.keys(EMBEDS).sort(), ids.sort());
  assert.deepEqual(ids.filter(id => !embedSrc(id)).sort(), expectedGaps.sort());
  assert.equal(report.available, 682);
  assert.equal(report.verified, 674);
  assert.deepEqual(Object.keys(report.user_supplied).sort(), manual.sort());
  assert.deepEqual(report.unresolved.sort(), expectedGaps.sort());
  const owners = new Map();
  for (const ep of episodes) {
    const src = embedSrc(ep.id);
    if (!src) continue;
    const u = new URL(src);
    assert.ok(['www.mp4upload.com','mp4upload.com','drive.google.com','docs.google.com'].includes(u.hostname));
    const identity = /google\.com$/.test(u.hostname) ? 'drive:'+u.pathname.split('/')[3] : 'mp4:'+u.pathname;
    const source = watchUrl(ep,ep.series);
    assert.ok(source);
    if (owners.has(identity)) assert.equal(owners.get(identity), source, 'cross-source duplicate '+ep.id);
    owners.set(identity, source);
    if (manual.includes(ep.id)) {
      assert.equal(u.hostname,'drive.google.com');
      assert.match(u.pathname,/\/preview$/);
      assert.match(u.searchParams.get('resourcekey'), /^0-[A-Za-z0-9_-]+$/);
      assert.equal(src,report.user_supplied[ep.id]);
    }
  }
});

test('player renders the supplied Drive preview, sandboxed, with the Hebrew credit', () => {
  const ep = episodes.find(e => e.id === 'shippuden-423');
  const frame = { innerHTML: '', style: { setProperty() {} }, querySelector: () => null };
  const src = showVideo(frame, ep);
  assert.equal(src, embedSrc(ep.id));
  assert.match(frame.innerHTML, /sandbox="allow-scripts allow-same-origin allow-presentation"/);
  assert.match(creditHtml(src), /קודד ותורגם ע"י שיפודן ישראל/);
  assert.equal(showVideo(frame, episodes.find(e => e.id === 'naruto-171')), null);
  assert.equal(frame.innerHTML, '');
});
