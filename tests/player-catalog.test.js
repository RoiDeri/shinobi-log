import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allEpisodes } from '../assets/js/core/catalog.js';
import { watchUrl } from '../assets/js/core/links.js';
import { embedSrc } from '../assets/js/core/embeds.js';
import { EMBEDS } from '../assets/js/data/embeds.js';
import { openPlayer } from '../assets/js/ui/player.js';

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

test('player renders supplied Drive preview, Hebrew credit, and tracker buttons', () => {
  class Element {
    constructor() { this.handlers = {}; this.style = { setProperty(){} }; this.children = new Map(); }
    setAttribute() {}
    addEventListener(name, fn) { this.handlers[name] = fn; }
    querySelector(name) {
      if (name === 'iframe') return null;
      if (!this.children.has(name)) this.children.set(name,new Element());
      return this.children.get(name);
    }
    showModal() { this.open = true; }
    close() { this.open = false; this.handlers.close?.(); }
  }
  const dialog = new Element();
  const oldDocument = globalThis.document;
  globalThis.document = { createElement: () => dialog, body: { appendChild(){} } };
  try {
    const ep = episodes.find(e => e.id === 'shippuden-423');
    let watched = false;
    assert.equal(openPlayer(ep, {isWatched:()=>watched,markWatched:()=>{watched=true;},siteUrl:e=>watchUrl(e,e.series)}),true);
    assert.equal(dialog.open,true);
    assert.match(dialog.innerHTML,/קודד ותורגם ע"י שיפודן ישראל/);
    assert.equal(dialog.querySelector('#player-credit').hidden,false);
    assert.ok(dialog.querySelector('#player-frame').innerHTML.includes(embedSrc(ep.id)));
    assert.equal(dialog.querySelector('#player-title').textContent,ep.title);
    dialog.querySelector('#player-mark').handlers.click();
    assert.equal(watched,true);
    assert.equal(dialog.querySelector('#player-mark').disabled,true);
    dialog.close();
    assert.equal(dialog.querySelector('#player-frame').innerHTML,'');
  } finally { globalThis.document = oldDocument; }
});
