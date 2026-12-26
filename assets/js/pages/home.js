import { ARCS } from '../data/arcs.js';
import { allEpisodes, watchOrder, seriesEpisodes } from '../core/catalog.js';
import { loadWatched, saveWatched, getSkipFiller, loadRevealed, getCanonOnly, setCanonOnly } from '../core/store.js';
import { countSeries, inScope, hoursWatched, pacePerWeek, projectedFinishDate } from '../core/stats.js';
import { initTheme, wireThemeToggle } from '../ui/theme.js';
import { pushWatched, syncEnabled } from '../core/sync.js';
import { initSession, getChoice, setChoice } from '../ui/session.js';
import { initFriendActivity } from '../ui/friend_activity.js';
import { initInstall } from '../ui/install.js';
import { hasEmbed } from '../core/embeds.js';
import { continueEpisode, watchHref, videoGroup, groupNums, groupTitle } from '../core/watch.js';

const ARC_NAME = Object.fromEntries(ARCS.map(a => [a.id, a.name])); // replaces the old arcNameForId map
const ALL = allEpisodes();
const ORDER = watchOrder();                 // movies interleaved chronologically (bug #4)
const NARUTO = seriesEpisodes('naruto');
const SHIP = seriesEpisodes('shippuden');
const MOVIES = seriesEpisodes('movies');

// ============================================================
// THEME
// ============================================================
const darkLabel = document.getElementById('dark-label');
initTheme(darkLabel);
wireThemeToggle(document.getElementById('dark-toggle'), darkLabel);

// ============================================================
// STATS
// ============================================================
function setRing(ringEl, pct) {
  const C = 2 * Math.PI * 44; // ~276.46
  const len = (pct / 100) * C;
  ringEl.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${C.toFixed(2)}`);
  ringEl.style.opacity = pct === 0 ? '0' : '1';
}

function computeStats() {
  const w = loadWatched();

  const canon = getCanonOnly();
  const count = (eps) => countSeries(inScope(eps, canon), w);
  // Percentages follow the "Canon only" switch; the watched/canon/filler figures always cover everything.
  const s = { n: count(NARUTO), s: count(SHIP), m: count(MOVIES), all: count(ALL) };
  const full = { n: countSeries(NARUTO, w), s: countSeries(SHIP, w), m: countSeries(MOVIES, w), all: countSeries(ALL, w) };

  // Series cards
  const seriesUpdate = (prefix, stat, has2nd = true) => {
    const pct = stat.total ? Math.round((stat.done / stat.total) * 100) : 0;
    document.getElementById(`bar-${prefix}`).style.width = pct + '%';
    document.getElementById(`ring-${prefix}-pct`).textContent = pct + '%';
    document.getElementById(`stat-${prefix}-watched`).textContent = `${full[prefix].done} / ${full[prefix].total}`;
    const st = document.getElementById(`status-${prefix}`);
    if (pct === 100) { st.textContent = 'Complete'; st.className = 'sc-status complete'; }
    else if (pct > 0) { st.textContent = 'In progress'; st.className = 'sc-status in-progress'; }
    else { st.textContent = 'Not started'; st.className = 'sc-status not-started'; }
    if (has2nd) {
      const canonEl = document.getElementById(`stat-${prefix}-canon`);
      if (canonEl) canonEl.textContent = `${stat.canonDone} / ${stat.canonTotal}`;
    }
  };
  seriesUpdate('n', s.n);
  seriesUpdate('s', s.s);
  seriesUpdate('m', s.m, false);

  // Movies: latest watched film
  const lastMovie = MOVIES.filter(ep => w[ep.id])
    .sort((a, b) => (w[b.id] || 0) - (w[a.id] || 0))[0];
  document.getElementById('stat-m-latest').textContent = lastMovie ? lastMovie.num : '—';

  // Overall
  const pctAll = s.all.total ? Math.round((s.all.done / s.all.total) * 100) : 0;
  document.getElementById('overall-pct').textContent = pctAll + '%';
  document.getElementById('overall-watched').textContent = `${s.all.done} watched`;
  document.getElementById('overall-remaining').textContent = `${s.all.total - s.all.done} to go`;
  const canonPctOfTotal = s.all.total ? (s.all.canonDone / s.all.total) * 100 : 0;
  const fillerPctOfTotal = s.all.total ? (s.all.fillerDone / s.all.total) * 100 : 0;
  document.getElementById('legend-filler').hidden = canon;
  document.getElementById('ob-canon').style.width = canonPctOfTotal + '%';
  document.getElementById('ob-filler').style.width = fillerPctOfTotal + '%';

  // Quick Stats
  document.getElementById('qs-canon').textContent = full.all.canonDone;
  document.getElementById('qs-canon-sub').textContent = `of ${full.all.canonTotal}, The Last included`;
  document.getElementById('qs-filler').textContent = full.all.fillerDone;
  document.getElementById('qs-filler-sub').textContent = `of ${full.all.fillerTotal}, other films included`;
  document.getElementById('qs-hours').textContent = hoursWatched(ALL, w); // bug #5: real runtimes

  // Pace + projected finish (timestamped data only)
  const pace = pacePerWeek(w);
  document.getElementById('qs-pace').textContent = pace == null ? '—' : pace;
  document.getElementById('qs-pace-sub').textContent = pace == null ? 'need more dated history' : 'episodes / week';

  const etaEl = document.getElementById('qs-eta');
  const etaSub = document.getElementById('qs-eta-sub');
  if (s.all.done >= s.all.total) { etaEl.textContent = 'Done!'; etaSub.textContent = canon ? 'all canon watched' : 'all caught up'; }
  else {
    const eta = projectedFinishDate(inScope(ALL, canon), w);
    if (!eta) { etaEl.textContent = '—'; etaSub.textContent = 'need more dated history'; }
    else {
      etaEl.textContent = eta.toLocaleDateString('en-GB', // the app is in English; a mixed-direction date reads scrambled
        { day:'numeric', month:'short', year:'numeric' });
      etaSub.textContent = 'at current pace';
    }
  }

  // Last watched
  const all = Object.entries(w).filter(([k, v]) => typeof v === 'number');
  if (all.length) {
    all.sort((a, b) => b[1] - a[1]);
    const [id, ts] = all[0];
    const ep = ALL.find(e => e.id === id);
    const now = Date.now();
    const diffH = Math.round((now - ts) / 3600000);
    let when;
    if (diffH < 1) when = 'Just now';
    else if (diffH < 24) when = diffH + 'h ago';
    else when = Math.round(diffH / 24) + 'd ago';
    document.getElementById('qs-last').textContent = when;
    document.getElementById('qs-last-sub').textContent = ep ? `${ep.series === 'naruto' ? 'Naruto' : ep.series === 'shippuden' ? 'Shippuden' : 'Movie'} · Ep ${groupNums(videoGroup(ep, ORDER))}` : '';
  } else if (full.all.done > 0) {
    document.getElementById('qs-last').textContent = 'Tracked';
    document.getElementById('qs-last-sub').textContent = 'no timestamps';
  } else {
    document.getElementById('qs-last').textContent = 'Never';
    document.getElementById('qs-last-sub').textContent = 'start watching';
  }

  // === CONTINUE WATCHING === (uses watch order so a film can surface chronologically)
  const next = continueEpisode(ORDER, w, getSkipFiller());
  const cc = document.getElementById('continue-card');
  if (!next) {
    document.getElementById('cc-label-text').textContent = 'All caught up';
    document.getElementById('cc-meta').innerHTML = '';
    document.getElementById('cc-title').textContent = 'You completed everything 🎉';
    document.getElementById('cc-arc').textContent = 'Every episode and film checked off. Legendary.';
    document.getElementById('cc-mark').style.display = 'none';
    document.getElementById('cc-play').hidden = true;
    document.getElementById('cc-pct').textContent = '100%';
    document.getElementById('cc-count').textContent = `${s.all.total} / ${s.all.total}`;
    setRing(document.getElementById('cc-ring'), 100);
  } else {
    const seriesLabel = next.series === 'naruto' ? 'Naruto' : next.series === 'shippuden' ? 'Shippuden' : 'Movies';
    const typeLabel = next.type;
    const group = videoGroup(next, ORDER); // episodes that share one video are one stop
    document.getElementById('cc-meta').innerHTML = `
      <span>${seriesLabel}, ${next.series === 'movies' ? next.num : (group.length > 1 ? 'episodes ' : 'episode ') + groupNums(group)}</span>
      <span class="w-type" data-type="${typeLabel}">${typeLabel[0].toUpperCase() + typeLabel.slice(1)}</span>
    `;
    document.getElementById('cc-title').textContent = groupTitle(group);
    document.getElementById('cc-arc').textContent =
      next.series === 'movies' || loadRevealed()[`arc-${next.arcId}`] ? ARC_NAME[next.arcId] || '' : ''; // spoiler: same rule as the tracker

    // Series-specific progress ring shows current series progress
    const seriesStat = next.series === 'naruto' ? s.n : next.series === 'shippuden' ? s.s : s.m;
    const seriesPct = seriesStat.total ? Math.round((seriesStat.done / seriesStat.total) * 100) : 0;
    document.getElementById('cc-pct').textContent = seriesPct + '%';
    document.getElementById('cc-count').textContent = `${seriesStat.done} / ${seriesStat.total}`;
    setRing(document.getElementById('cc-ring'), seriesPct);

    // Play button — only when this episode has an embed (data/embeds.js)
    const playBtn = document.getElementById('cc-play');
    playBtn.hidden = !hasEmbed(next.id);
    playBtn.href = watchHref(group[0]);
    document.getElementById('cc-tracker').href = `tracker.html#ep-${group[0].id}`;

    // Mark button
    const markBtn = document.getElementById('cc-mark');
    markBtn.style.display = '';
    markBtn.className = playBtn.hidden ? 'btn-primary' : 'btn-ghost'; // one orange CTA at a time
    markBtn.onclick = () => {
      const w2 = loadWatched();
      const added = group.filter(e => !w2[e.id]);
      for (const e of added) w2[e.id] = Date.now();
      saveWatched(w2);
      for (const e of added) pushWatched(e.id, w2[e.id]);
      cc.style.opacity = '0.6';
      setTimeout(() => {
        cc.style.opacity = '';
        computeStats();
      }, 280);
    };
  }
}

const canonSwitch = document.getElementById('cc-canon');
canonSwitch.checked = getCanonOnly();
canonSwitch.addEventListener('change', () => { setCanonOnly(canonSwitch.checked); computeStats(); });

computeStats();
initSession().then(s => {
  // Signed out and never asked: offer an account once, without getting in the way.
  document.getElementById('invite').hidden = !!s || !!getChoice() || !syncEnabled();
  if (s) return initFriendActivity(ORDER);
}).catch(err => console.warn('[account]', err));

initInstall();
document.getElementById('invite-no').addEventListener('click', () => { setChoice('skip'); document.getElementById('invite').hidden = true; });

// Refresh when the tab regains focus or another tab updates progress
window.addEventListener('focus', computeStats);
window.addEventListener('pageshow', (e) => { if (e.persisted) computeStats(); });
window.addEventListener('storage', () => { canonSwitch.checked = getCanonOnly(); computeStats(); });
window.addEventListener('shinobi:progress', computeStats);
