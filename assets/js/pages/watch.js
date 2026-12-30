import { ARCS } from '../data/arcs.js';
import { groupRating } from '../data/ratings.js';
import { watchOrder } from '../core/catalog.js';
import { loadWatched, saveWatched, loadRevealed, saveRevealed, getSkipFiller, setSkipFiller, getWide, setWide, getAutoSkip, setAutoSkip } from '../core/store.js';
import { siteUrl, imdbUrl } from '../core/links.js';
import { continueEpisode, nextEpisode, prevEpisode, nextPlayable, videoGroup, videoGroups, groupNums, groupTitle } from '../core/watch.js';
import { introsFor, introText } from '../core/intros.js';
import { hasEmbed } from '../core/embeds.js';
import { pushWatched, pushUnwatched } from '../core/sync.js';
import { showVideo, creditHtml } from '../ui/player.js';
import { initTheme, wireThemeToggle } from '../ui/theme.js';
import { initSession } from '../ui/session.js';

// The episode is the URL's #fragment (watch.html#naruto-3). A fragment, not a ?query, because
// it also works when the app is opened as a file, and Back/Forward step through episodes.
const el = (id) => document.getElementById(id);
const ORDER = watchOrder();
const BY_ID = new Map(ORDER.map(e => [e.id, e]));
const SERIES = { naruto: 'Naruto', shippuden: 'Shippuden', movies: 'Movie' };
const TYPE = { canon: 'Canon', filler: 'Filler', mixed: 'Mixed' };

// Episodes that share one video are one stop, named together: "Episodes 22–23".
const short = (ep) => { const g = videoGroup(ep, ORDER); return ep.series === 'movies' ? ep.num : `Episode${g.length > 1 ? 's' : ''} ${groupNums(g)}`; };
const label = (ep) => ep.series === 'movies' ? ep.num : `${SERIES[ep.series]} · ${short(ep)}`;
const title = (ep) => groupTitle(videoGroup(ep, ORDER));

let current = null;

// ---- progress ----
function setWatched(eps, on) {
  const w = loadWatched();
  const now = Date.now();
  const changed = eps.filter(e => !!w[e.id] !== on);
  for (const e of changed) { if (on) w[e.id] = now; else delete w[e.id]; }
  saveWatched(w);
  for (const e of changed) { if (on) pushWatched(e.id, now); else pushUnwatched(e.id); }
  renderProgress();
}

// ---- what depends on progress, not on the video ----
function setNav(id, ep, text) {
  const a = el(id);
  a.hidden = !ep;
  if (ep) { a.href = `#${ep.id}`; a.querySelector('.w-nav-title').textContent = `${short(ep)}: ${title(ep)}`; a.setAttribute('aria-label', `${text}: ${short(ep)}, ${title(ep)}`); }
}

function renderProgress() {
  const w = loadWatched();
  const skip = getSkipFiller();
  const group = videoGroup(current, ORDER);
  const done = group.every(e => w[e.id]);
  const next = nextEpisode(current, ORDER, skip);

  const mark = el('w-mark');
  mark.setAttribute('aria-pressed', String(done));
  mark.querySelector('span').textContent = done ? 'Watched' : group.length > 1 ? `Mark ${groupNums(group)} watched` : 'Mark watched';
  const go = el('w-next');
  go.querySelector('span').textContent = !next ? 'Finish' : done ? 'Next episode' : 'Mark watched & next';
  go.hidden = !next && done;

  setNav('w-prev-card', prevEpisode(current, ORDER), 'Previous');
  setNav('w-next-card', next, 'Next');

  const arc = ARCS.find(a => a.id === current.arcId);
  const count = arc.eps.filter(e => w[e.id]).length;
  el('w-arc-count').textContent = `${count} / ${arc.eps.length}`;
  el('w-arc-bar').style.width = `${(count / arc.eps.length) * 100}%`;
  for (const a of el('w-list').querySelectorAll('a')) {
    const on = a.dataset.ids.split(' ').every(id => w[id]);
    a.classList.toggle('watched', on);
    a.querySelector('.w-item-state').textContent = on ? 'Watched' : '';
  }
}

function renderArcName() {
  const arc = ARCS.find(a => a.id === current.arcId);
  const hidden = arc.series !== 'movies' && !loadRevealed()[`arc-${arc.id}`]; // same rule and storage as the tracker
  el('w-arc-name').textContent = hidden ? 'Arc name hidden' : arc.name;
  el('w-reveal').hidden = !hidden;
}

function renderList() {
  const arc = ARCS.find(a => a.id === current.arcId);
  const groups = videoGroups(arc.eps, ORDER);
  el('w-list').classList.toggle('has-ranges', groups.some(g => g.length > 1));
  el('w-list').innerHTML = groups.map(g => [g, g[0]]).map(([g, e]) => `
    <li><a href="#${e.id}" data-ids="${g.map(x => x.id).join(' ')}"${e.id === current.id ? ' aria-current="true"' : ''}>
      <span class="w-item-num">${e.series === 'movies' ? e.num.replace('Film ', '') : groupNums(g)}</span>
      <span class="w-item-title">${groupTitle(g)}</span>
      ${e.type === 'filler' ? '<span class="w-item-tag">Filler</span>' : ''}${hasEmbed(e.id) ? '' : '<span class="w-item-tag">No video</span>'}
      <svg class="w-item-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg>
      <span class="sr-only w-item-state"></span>
    </a></li>`).join('');
  // Bring the current episode into view inside the list only; never scroll the page.
  const list = el('w-list'), cur = list.querySelector('[aria-current]');
  list.scrollTop = cur.offsetTop - list.clientHeight / 2 + cur.offsetHeight / 2;
}

function show(ep) { // always the first episode of its video: see fromHash
  const focusInList = el('w-list').contains(document.activeElement);
  current = ep;
  const group = videoGroup(ep, ORDER);
  document.title = `${label(ep)} · ${title(ep)} · Shinobi Log`;
  el('w-kicker').textContent = label(ep);
  el('w-title').textContent = title(ep);

  const src = showVideo(el('player-frame'), ep);
  el('player-frame').hidden = !src;
  el('w-empty').hidden = !!src;
  if (!src) {
    const np = nextPlayable(ep, ORDER, getSkipFiller());
    el('w-empty-next').hidden = !np;
    if (np) { el('w-empty-next').href = `#${np.id}`; el('w-empty-next').textContent = `Go to ${label(np)}`; }
  }

  const type = el('w-type');
  type.textContent = TYPE[ep.type] || ep.type;
  type.dataset.type = ep.type;
  const rating = groupRating(group);
  el('w-rating').hidden = rating == null;
  if (rating != null) { el('w-rating').href = imdbUrl(ep, ep.series); el('w-rating-num').textContent = rating.toFixed(1); }
  el('w-combined').hidden = group.length < 2;
  el('w-combined').textContent = group.length < 2 ? '' : `${group.length} episodes in one video`;

  // In the Windows app the player shows a "Skip intro" button instead (see the message listener below).
  const intro = src && !window.shinobiDesktop ? introText(introsFor(ep.id)) : '';
  el('w-intro').hidden = !intro;
  el('w-intro').textContent = intro;

  const site = siteUrl(ep, ep.series);
  el('w-help').hidden = !src || !site;
  if (site) el('w-site').href = site;
  const credit = src ? creditHtml(src) : '';
  el('w-credit').hidden = !credit;
  el('w-credit-text').innerHTML = credit;
  el('w-back').href = `tracker.html#ep-${ep.id}`;

  renderArcName();
  renderList();
  renderProgress();
  if (focusInList) el('w-list').querySelector('[aria-current]').focus({ preventScroll: true });
}

// ---- routing ----
// A link to the second episode of a shared video (#shippuden-23) opens that video's one page.
const fromHash = () => { const ep = BY_ID.get(location.hash.slice(1)); return ep && videoGroup(ep, ORDER)[0]; };
window.addEventListener('hashchange', () => {
  const ep = fromHash();               // other fragments (the skip link's #main) are not episodes
  if (!ep || ep === current) return;
  show(ep);
  window.scrollTo(0, 0);
});

// ---- skip intro (Windows app) ----
// A website can't control another site's player. The app's preload.cjs can: it runs inside the player,
// announces itself here, and gets this episode's intro times back. Its "Auto-skip intro" switch is remembered here.
let player = null;
window.addEventListener('message', (e) => {
  if (!window.shinobiDesktop || !e.source || !current) return;
  if (e.source === player && typeof e.data?.shinobiAutoSkip === 'boolean') { setAutoSkip(e.data.shinobiAutoSkip); return; }
  if (e.data !== 'shinobi:player-ready') return;
  player = e.source;
  player.postMessage({ shinobiIntros: introsFor(current.id), autoSkip: getAutoSkip() }, '*');
});

// ---- controls ----
function toggleMark() {
  const group = videoGroup(current, ORDER);
  const w = loadWatched();
  setWatched(group, !group.every(e => w[e.id]));
}
function goNext() {
  const next = nextEpisode(current, ORDER, getSkipFiller());
  setWatched(videoGroup(current, ORDER), true);
  if (next) location.hash = next.id;
}
el('w-mark').addEventListener('click', toggleMark);
el('w-next').addEventListener('click', goNext);
el('w-reveal').addEventListener('click', () => {
  saveRevealed({ ...loadRevealed(), [`arc-${current.arcId}`]: 1 });
  renderArcName();
});
el('w-skip').checked = getSkipFiller();
el('w-skip').addEventListener('change', (e) => { setSkipFiller(e.target.checked); renderProgress(); });

function applyWide(on) {
  el('main').classList.toggle('wide', on);
  el('w-wide').setAttribute('aria-pressed', String(on));
}
applyWide(getWide());
el('w-wide').addEventListener('click', () => { const on = !getWide(); setWide(on); applyWide(on); });

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.target.closest?.('input:not([type=checkbox]), textarea, select, dialog')) return;
  const k = e.key.toLowerCase();
  if (k === 'n' && !el('w-next-card').hidden) el('w-next-card').click();
  else if (k === 'p' && !el('w-prev-card').hidden) el('w-prev-card').click();
  else if (k === 'w') toggleMark();
  else if (k === 't') el('w-wide').click();
  else if (k === 's') player?.postMessage('shinobi:skip-intro', '*');
});

// ---- init ----
const darkLabel = el('dark-label');
initTheme(darkLabel);
wireThemeToggle(el('dark-toggle'), darkLabel);

const first = fromHash() || videoGroup(continueEpisode(ORDER, loadWatched(), getSkipFiller()) || ORDER[0], ORDER)[0];
if (!fromHash()) history.replaceState(null, '', `#${first.id}`);
show(first);
initSession().catch(err => console.warn('[account]', err));
window.addEventListener('shinobi:progress', renderProgress);
window.addEventListener('storage', renderProgress);
window.addEventListener('pageshow', (e) => { if (e.persisted) renderProgress(); });
