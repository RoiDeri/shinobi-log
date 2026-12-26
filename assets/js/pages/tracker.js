import { allEpisodes, watchOrder } from '../core/catalog.js';
import { ARCS, rangeLabel } from '../data/arcs.js';
import { groupRating } from '../data/ratings.js';
import { siteUrl, imdbUrl } from '../core/links.js';
import { loadWatched, saveWatched, setSidebar, loadRevealed, saveRevealed } from '../core/store.js';
import { initTheme, wireThemeToggle } from '../ui/theme.js';
import { remainingCanon } from '../core/stats.js';
import { pushWatched, pushUnwatched, clearCloudProgress } from '../core/sync.js';
import { initSession } from '../ui/session.js';
import { hasEmbed, isUnavailable } from '../core/embeds.js';
import { watchHref, videoGroup, videoGroups, groupNums, groupTitle } from '../core/watch.js';

const ORDER = watchOrder();
let watched = loadWatched();
let currentFilter = 'all';
let query = '';
const save = () => saveWatched(watched);
const arcById = (id) => ARCS.find(a => a.id === id);
const PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';

const BADGE_TEXT = { canon:'Canon', filler:'Filler', mixed:'Mixed' };
const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const STAR_SVG = `<svg class="star" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 2l2.95 6.6 7.05.65-5.3 4.95L18.4 22 12 18.27 5.6 22l1.7-7.8L2 9.25l7.05-.65L12 2z"/></svg>`;

// ============================================================
// RENDER
// ============================================================
// `group` is the episodes in one video, usually just one. They share a line, and a page on the source site.
function epTitleHtml(group, series) {
  const ep = group[0], title = groupTitle(group);
  // Episodes marked `null` in data/embeds.js have no page on the source site: keep the row
  // and its progress controls, but don't link to a 404.
  if (isUnavailable(ep.id)) return `<span title="Video unavailable from the current source">${title}</span>`;
  const url = siteUrl(ep, series);
  if (!url) return title;
  return `<a href="${url}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">${title}</a>`;
}

function epRatingBadge(group, series) {
  const rating = groupRating(group);
  const url = imdbUrl(group[0], series); // bug #6: badge -> IMDb
  if (rating == null) {
    return `<a class="ep-rating empty" href="${url}" target="_blank" rel="noopener noreferrer" title="No rating data yet — view on IMDb" onclick="event.stopPropagation()">${STAR_SVG}<span>—</span></a>`;
  }
  const fixed = rating.toFixed(1);
  return `<a class="ep-rating" href="${url}" target="_blank" rel="noopener noreferrer" title="${group.length > 1 ? `Average IMDb rating of ${groupNums(group)}:` : 'IMDb rating'} ${fixed}/10 — view on IMDb" onclick="event.stopPropagation()">${STAR_SVG}<span>${fixed}</span></a>`;
}

function arcBlockHtml(arc) {
  const groups = videoGroups(arc.eps, ORDER);
  const rows = groups.map(g => [g, g[0], groupNums(g)]).map(([g, ep, nums]) => `
    <div class="ep-row" id="ep-${ep.id}" data-id="${ep.id}" data-ids="${g.map(e => e.id).join(' ')}" data-nums="${g.map(e => `${e.num}`.match(/\d+/)?.[0]).join(' ')}" data-type="${ep.type}" data-arc="${arc.id}" data-find="${esc(`${nums} ${groupTitle(g)}`.toLowerCase())}">
      <button type="button" class="ep-check" role="checkbox" aria-checked="false" aria-label="Mark episode${g.length > 1 ? 's' : ''} ${nums} watched"></button>
      <div class="ep-num">${nums}</div>
      <div class="ep-title">${epTitleHtml(g, arc.series)}</div>
      <span class="w-type" data-type="${ep.type}">${ep.type[0].toUpperCase() + ep.type.slice(1)}</span>
      ${epRatingBadge(g, arc.series)}
      ${hasEmbed(ep.id) ? `<a class="ep-play" href="${watchHref(ep)}" aria-label="Watch episode${g.length > 1 ? 's' : ''} ${nums}" title="Watch">${PLAY_SVG}</a>` : ''}
    </div>`).join('');
  return `
    <div class="arc" id="arc-${arc.id}" data-arc-type="${arc.badge}">
      <div class="arc-header" data-arc="${arc.id}">
        <button type="button" class="arc-toggle" aria-expanded="false" aria-label="Show episodes, ${rangeLabel(arc)}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button>
        <span class="arc-eps">${rangeLabel(arc)}</span>
        <div class="arc-title"><span class="arc-name">${arc.name}</span></div>
        <span class="w-type" data-type="${arc.badge}">${BADGE_TEXT[arc.badge]}</span>
        <div class="arc-progress"><div class="bar"><div class="fill-main" id="arc-bar-${arc.id}"></div></div><span class="arc-done" id="arc-done-${arc.id}"></span></div>
        <button type="button" class="arc-check-all" data-arc="${arc.id}">Mark all</button>
      </div>
      <div class="arc-body${groups.some(g => g.length > 1) ? ' has-ranges' : ''}" id="arc-body-${arc.id}">${rows}</div>
    </div>`;
}

function renderAll() {
  for (const series of ['naruto', 'shippuden', 'movies']) {
    const host = document.querySelector(`.arc-list[data-series="${series}"]`);
    if (host) host.innerHTML = ARCS.filter(a => a.series === series).map(arcBlockHtml).join('');
  }
  wireArcEvents();
  wireSpoilers();
  document.querySelectorAll('.ep-row').forEach(paintRow);
  document.querySelectorAll('.arc').forEach(el => el.classList.add('collapsed'));
  updateStats();
  applyFilter(currentFilter);
}

// ============================================================
// INTERACTIONS
// ============================================================
function wireArcEvents() {
  document.querySelectorAll('.arc-header').forEach(header => {
    header.addEventListener('click', (e) => {
      if (e.target.closest('.arc-check-all')) return; // handled below
      toggleArc(header.dataset.arc);
    });
  });
  document.querySelectorAll('.arc-check-all').forEach(btn => {
    btn.addEventListener('click', (e) => checkAll(btn.dataset.arc, e));
  });
  document.querySelectorAll('.ep-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.ep-play')) return; // a link to the Watch page
      toggleRow(row);
    });
  });
}

// A line is ticked once every episode in its video is watched; "–" means only some of them are.
function paintRow(row) {
  const ids = row.dataset.ids.split(' '), done = ids.filter(id => watched[id]).length;
  const all = done === ids.length;
  row.classList.toggle('watched', all);
  const check = row.querySelector('.ep-check');
  check.textContent = all ? '✓' : done ? '–' : '';
  check.setAttribute('aria-checked', all ? 'true' : done ? 'mixed' : 'false');
}

function toggleRow(row) {
  const ids = row.dataset.ids.split(' ');
  const on = !ids.every(id => watched[id]);
  const changed = ids.filter(id => !!watched[id] !== on);
  const now = Date.now();
  for (const id of changed) { if (on) watched[id] = now; else delete watched[id]; }
  save();
  for (const id of changed) { if (on) pushWatched(id, now); else pushUnwatched(id); }
  paintRow(row);
  updateStats();
  updateArcBar(row.dataset.arc);
}

function checkAll(arcId, e) {
  e.stopPropagation();
  const arc = arcById(arcId);
  const allWatched = arc.eps.every(ep => watched[ep.id]);
  const now = Date.now();
  arc.eps.forEach(ep => {
    if (allWatched) delete watched[ep.id];
    else if (!watched[ep.id]) watched[ep.id] = now;
  });
  document.querySelectorAll(`#arc-body-${arcId} .ep-row`).forEach(paintRow);
  save();
  arc.eps.forEach(ep => { if (watched[ep.id]) pushWatched(ep.id, watched[ep.id]); else pushUnwatched(ep.id); });
  updateStats();
  updateArcBar(arcId);
}

// Re-read progress (another device via live sync, or another tab) and repaint rows + stats.
function refreshFromStorage() {
  watched = loadWatched();
  document.querySelectorAll('.ep-row').forEach(paintRow);
  updateStats();
  ARCS.forEach(a => updateArcBar(a.id));
  if (currentFilter === 'unwatched') applyFilter(currentFilter);
}

function updateArcBar(arcId) {
  const arc = arcById(arcId);
  const total = arc.eps.length;
  const done = arc.eps.filter(ep => watched[ep.id]).length;
  const bar = document.getElementById(`arc-bar-${arcId}`);
  if (!bar) return;
  bar.style.width = total ? `${(done / total) * 100}%` : '0%';
  document.getElementById(`arc-done-${arcId}`).textContent = `${done}/${total}`;
  document.querySelector(`.arc-check-all[data-arc="${arcId}"]`).textContent = done === total ? 'Unmark all' : 'Mark all';
}

function toggleArc(arcId) {
  const el = document.getElementById(`arc-${arcId}`);
  if (!el) return;
  const collapsed = el.classList.toggle('collapsed');
  const btn = el.querySelector('.arc-toggle');
  if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}

function updateStats() {
  let total = 0, done = 0, canonDone = 0;
  let nTotal = 0, nDone = 0, sTotal = 0, sDone = 0, mTotal = 0, mDone = 0;

  for (const arc of ARCS) {
    arc.eps.forEach(ep => {
      total++;
      if (arc.series === 'naruto') nTotal++;
      else if (arc.series === 'shippuden') sTotal++;
      else mTotal++;
      if (watched[ep.id]) {
        done++;
        if (arc.series === 'naruto') nDone++;
        else if (arc.series === 'shippuden') sDone++;
        else mDone++;
        if (ep.type !== 'filler') canonDone++;
      }
    });
    updateArcBar(arc.id);
  }

  document.getElementById('stat-watched').textContent = done;
  document.getElementById('stat-remaining').textContent = total - done;
  document.getElementById('stat-canon').textContent = canonDone;
  document.getElementById('stat-pct').textContent = total ? Math.round((done / total) * 100) + '%' : '0%';
  document.getElementById('prog-label').textContent = `${done} / ${total} episodes`;

  const pctCanon = total ? (canonDone / total) * 100 : 0;
  const pctFiller = total ? ((done - canonDone) / total) * 100 : 0;
  document.getElementById('prog-canon').style.width = pctCanon + '%';
  document.getElementById('prog-filler').style.width = pctFiller + '%';

  document.getElementById('prog-naruto').textContent = `${nDone} / ${nTotal}`;
  document.getElementById('prog-shippuden').textContent = `${sDone} / ${sTotal}`;
  document.getElementById('prog-movies').textContent = `${mDone} / ${mTotal}`;

  const sbBars = [
    { bar: 'sb-bar-n', pct: 'sb-pct-n', done: nDone, total: nTotal },
    { bar: 'sb-bar-s', pct: 'sb-pct-s', done: sDone, total: sTotal },
    { bar: 'sb-bar-m', pct: 'sb-pct-m', done: mDone, total: mTotal },
  ];
  sbBars.forEach(({ bar, pct, done, total }) => {
    const p = total ? Math.round((done / total) * 100) : 0;
    const barEl = document.getElementById(bar);
    const pctEl = document.getElementById(pct);
    if (barEl) barEl.style.width = p + '%';
    if (pctEl) pctEl.textContent = p + '%';
  });
  renderChart();
  updateNoFillerBanner();
}

function updateNoFillerBanner() {
  const el = document.getElementById('nofiller-banner');
  if (!el) return;
  if (currentFilter !== 'canon') { el.hidden = true; el.innerHTML = ''; return; }
  const allEps = allEpisodes();
  const { eps, films, minutes } = remainingCanon(allEps, watched);
  el.hidden = false;
  if (eps === 0 && films === 0) {
    el.innerHTML = 'Canon path complete — every canon episode and film watched.';
  } else {
    const hours = Math.round(minutes / 60);
    el.innerHTML = `Canon path · <b>${eps}</b> episodes + <b>${films}</b> film${films === 1 ? '' : 's'} left · ~<b>${hours}h</b> to finish`;
  }
}

function renderChart() {
  const wrap = document.getElementById('chart-wrap');
  if (!wrap) return;

  const timestamps = Object.values(watched)
    .filter(v => typeof v === 'number' && v > 0)
    .sort((a, b) => a - b);
  const legacyCount = Object.values(watched).filter(v => v === true).length;

  if (timestamps.length === 0 && legacyCount === 0) {
    wrap.innerHTML = '<p class="chart-empty">Mark episodes as watched to see your progress over time.</p>';
    return;
  }
  if (timestamps.length === 0) {
    wrap.innerHTML = `<p class="chart-empty">${legacyCount} episodes tracked — mark new ones to build the chart.</p>`;
    return;
  }

  const dayMap = {};
  timestamps.forEach(ts => {
    const d = new Date(ts);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    dayMap[key] = { date: new Date(d.getFullYear(), d.getMonth(), d.getDate()), count: (dayMap[key]?.count || 0) + 1 };
  });

  const days = Object.values(dayMap).sort((a, b) => a.date - b.date);
  let cum = legacyCount;
  const series = days.map(({ date, count }) => { cum += count; return { date, count: cum }; });

  const start = new Date(series[0].date);
  start.setDate(start.getDate() - 1);
  series.unshift({ date: start, count: legacyCount });

  const W = 252, H = 220;
  const pad = { top: 10, right: 10, bottom: 28, left: 36 };
  const cw = W - pad.left - pad.right, ch = H - pad.top - pad.bottom;

  const minT = series[0].date.getTime(), maxT = series[series.length - 1].date.getTime();
  const maxC = series[series.length - 1].count || 1;
  const rangeT = maxT - minT || 1;

  const sx = d => pad.left + ((d.getTime() - minT) / rangeT) * cw;
  const sy = c => pad.top + ch - (c / maxC) * ch;

  const pathD = series.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.date).toFixed(1)},${sy(p.count).toFixed(1)}`).join(' ');
  const fillD = `${pathD} L${sx(series[series.length-1].date).toFixed(1)},${(pad.top+ch).toFixed(1)} L${sx(series[0].date).toFixed(1)},${(pad.top+ch).toFixed(1)} Z`;

  const fmt = d => `${d.getDate()}/${d.getMonth()+1}`;
  const yTicks = [0, Math.round(maxC / 2), maxC];
  const yGridSVG = yTicks.map(v => `
    <line x1="${pad.left}" y1="${sy(v).toFixed(1)}" x2="${pad.left+cw}" y2="${sy(v).toFixed(1)}" stroke="var(--border)" stroke-width="1"/>
    <text x="${pad.left-4}" y="${sy(v).toFixed(1)}" text-anchor="end" dominant-baseline="middle" fill="var(--text-dim)" font-size="9">${v}</text>`).join('');

  const xTickSVG = [series[0], series[series.length-1]].map(p => `
    <text x="${sx(p.date).toFixed(1)}" y="${pad.top+ch+14}" text-anchor="middle" fill="var(--text-dim)" font-size="9">${fmt(p.date)}</text>`).join('');

  const dotsSVG = series.slice(1).map(p => `
    <circle cx="${sx(p.date).toFixed(1)}" cy="${sy(p.count).toFixed(1)}" r="2.5" fill="var(--orange)" stroke="var(--surface)" stroke-width="1.5"/>`).join('');

  wrap.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible">
    ${yGridSVG}${xTickSVG}
    <path d="${fillD}" fill="var(--orange)" opacity="0.12"/>
    <path d="${pathD}" fill="none" stroke="var(--orange)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${dotsSVG}
  </svg>`;
}

function applyFilter(f) {
  currentFilter = f;
  document.querySelectorAll('.filter-btn[data-filter]').forEach(b => {
    b.classList.toggle('active', b.dataset.filter === f);
    b.setAttribute('aria-pressed', String(b.dataset.filter === f));
  });

  document.querySelectorAll('.ep-row').forEach(row => {
    let show = true;
    const type = row.dataset.type;
    const isWatched = row.classList.contains('watched');
    if (f === 'canon' && type === 'filler') show = false;
    if (f === 'filler' && type !== 'filler') show = false;
    if (f === 'unwatched' && isWatched) show = false;
    if (query) show = show && (/^\d+$/.test(query) ? row.dataset.nums.split(' ').includes(query) : row.dataset.find.includes(query));
    row.classList.toggle('hidden-filter', !show);
  });

  document.querySelectorAll('.arc').forEach(arcEl => {
    const visible = arcEl.querySelectorAll('.ep-row:not(.hidden-filter)').length > 0;
    arcEl.classList.toggle('all-hidden', !visible);
    arcEl.classList.toggle('searching', !!query); // matches show even in collapsed arcs
  });
  document.getElementById('no-match').hidden = !!document.querySelector('.arc:not(.all-hidden)');
  updateNoFillerBanner();
}

// ============================================================
// SPOILER BLUR for arc names (Discord-style)
// ============================================================
function wireSpoilers() {
  let revealedArcs = loadRevealed();
  const saveRevealedState = () => saveRevealed(revealedArcs);

  document.querySelectorAll('.arc').forEach(arc => {
    const arcId = arc.id; // e.g. arc-0, arc-s5, arc-m1
    if (arcId.startsWith('arc-m')) return; // no spoilers for film titles

    const header = arc.querySelector('.arc-header');
    const name = arc.querySelector('.arc-name');
    if (!header || !name) return;

    const wrap = document.createElement('span');
    wrap.className = 'spoiler-wrap';
    name.parentNode.insertBefore(wrap, name);
    wrap.appendChild(name);

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'spoiler-pill';
    pill.textContent = 'Show arc name';
    wrap.appendChild(pill);

    const respoil = document.createElement('button');
    respoil.type = 'button';
    respoil.className = 'respoil-btn';
    respoil.setAttribute('aria-label', 'Hide arc name again');
    respoil.title = 'Hide again';
    respoil.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>`;
    wrap.after(respoil);

    const setSpoiler = (on) => { wrap.classList.toggle('spoilered', on); };
    setSpoiler(!revealedArcs[arcId]);

    const reveal = (e) => {
      e.stopPropagation();
      if (!wrap.classList.contains('spoilered')) return;
      setSpoiler(false);
      revealedArcs[arcId] = 1;
      saveRevealedState();
    };
    const hide = (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (wrap.classList.contains('spoilered')) return;
      setSpoiler(true);
      delete revealedArcs[arcId];
      saveRevealedState();
    };

    pill.addEventListener('click', reveal);
    name.addEventListener('click', (e) => { if (wrap.classList.contains('spoilered')) reveal(e); });
    respoil.addEventListener('click', hide);
    wrap.addEventListener('contextmenu', hide);
  });
}

// ============================================================
// CONTROLS / SIDEBAR / THEME
// ============================================================
document.querySelectorAll('.filter-btn[data-filter]').forEach(btn => {
  btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
});

document.getElementById('collapse-btn').addEventListener('click', () => {
  const arcs = document.querySelectorAll('.arc');
  const anyExpanded = [...arcs].some(el => !el.classList.contains('collapsed'));
  arcs.forEach(el => {
    el.classList.toggle('collapsed', anyExpanded);
    const btn = el.querySelector('.arc-toggle');
    if (btn) btn.setAttribute('aria-expanded', anyExpanded ? 'false' : 'true');
  });
  document.getElementById('collapse-btn').textContent = anyExpanded ? 'Expand all' : 'Collapse all';
});

document.getElementById('reset-btn').addEventListener('click', async (e) => {
  if (!confirm('Reset all progress, on this device and in your account if you are signed in? This cannot be undone.')) return;
  // Account first: progress left there would come straight back on the next sync.
  const btn = e.currentTarget;
  btn.disabled = true;
  const error = await clearCloudProgress();
  btn.disabled = false;
  if (error) { alert('Nothing was reset, because your account could not be reached. Check your connection and try again.'); return; }
  watched = {};
  save();
  renderAll();
});

document.getElementById('search').addEventListener('input', (e) => {
  query = e.target.value.trim().toLowerCase();
  applyFilter(currentFilter);
});

const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
function openSidebar(open) {
  sidebar.classList.toggle('open', open);
  sidebarBackdrop.classList.toggle('open', open);
  setSidebar(open);
}
document.getElementById('sidebar-toggle').addEventListener('click', () => openSidebar(!sidebar.classList.contains('open')));
document.getElementById('sidebar-close').addEventListener('click', () => openSidebar(false));
sidebarBackdrop.addEventListener('click', () => openSidebar(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sidebar.classList.contains('open')) openSidebar(false);
});

const darkLabel = document.getElementById('dark-label');
initTheme(darkLabel);
wireThemeToggle(document.getElementById('dark-toggle'), darkLabel);

// ============================================================
// INIT
// ============================================================
renderAll();
// Coming back from the Watch page (tracker.html#ep-naruto-3): open that arc at the episode.
function revealFromHash() {
  const ep = location.hash.startsWith('#ep-') && ORDER.find(e => e.id === location.hash.slice(4));
  const row = ep && document.getElementById(`ep-${videoGroup(ep, ORDER)[0].id}`);
  if (!row) return;
  const arc = row.closest('.arc');
  if (arc.classList.contains('collapsed')) toggleArc(row.dataset.arc);
  document.querySelector('.ep-row.located')?.classList.remove('located');
  row.classList.add('located');
  row.scrollIntoView(); // .ep-row's scroll-margin-top keeps it clear of the sticky bars
}
revealFromHash();
window.addEventListener('hashchange', revealFromHash);
window.addEventListener('pageshow', (e) => { if (e.persisted) refreshFromStorage(); });
initSession().catch(err => console.warn('[account]', err));
window.addEventListener('shinobi:progress', refreshFromStorage);
window.addEventListener('storage', (e) => { if (e.key === 'naruto-watched') refreshFromStorage(); });
