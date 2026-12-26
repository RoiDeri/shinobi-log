// Pure helpers for the Friends section (unit-tested; no browser APIs).
import { allEpisodes } from './catalog.js';
import { videoGroup, groupNums } from './watch.js';

const ALL = allEpisodes();
const BY_ID = new Map(ALL.map(e => [e.id, e]));
export const TOTAL_EPISODES = BY_ID.size;

export function describeEp(id) {
  const e = BY_ID.get(id);
  if (!e) return '';
  if (e.series === 'movies') return `${e.num} · ${e.title}`;
  return `${e.series === 'naruto' ? 'Naruto' : 'Shippuden'} · Ep ${groupNums(videoGroup(e, ALL))}`;
}

export function timeAgo(ts, now = Date.now()) {
  const t = typeof ts === 'string' ? Date.parse(ts) : ts;
  if (!t || Number.isNaN(t)) return '';
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const REL_ORDER = { incoming: 0, friend: 1, outgoing: 2 };
export function sortFriends(rows) {
  return [...rows].sort((a, b) =>
    (REL_ORDER[a.relation] - REL_ORDER[b.relation])
    || ((b.last_at ? Date.parse(b.last_at) : 0) - (a.last_at ? Date.parse(a.last_at) : 0))
    || String(a.username).localeCompare(String(b.username)));
}

// Accepted friends who have watched something, most recent first.
export function recentFriends(rows, max = 4) {
  return rows.filter(r => r.relation === 'friend' && r.last_ep && r.last_at)
    .sort((a, b) => Date.parse(b.last_at) - Date.parse(a.last_at)).slice(0, max);
}

const SERIES_KEYS = ['naruto', 'shippuden', 'movies'];
// Where someone is up to: the first unseen episode after the last one they watched (skipped ones don't count).
function nextAfterFurthest(watched, order) {
  let last = -1;
  order.forEach((e, i) => { if (watched[e.id]) last = i; });
  return order.slice(last + 1).find(e => !watched[e.id]) || null;
}
// Two watched maps side by side, in watch order.
export function compareProgress(mine, theirs, order) {
  const series = Object.fromEntries(SERIES_KEYS.map(k => [k, { total: 0, me: 0, them: 0 }]));
  let me = 0, them = 0;
  for (const e of order) {
    const s = series[e.series];
    s.total++;
    if (mine[e.id]) { s.me++; me++; }
    if (theirs[e.id]) { s.them++; them++; }
  }
  return { me, them, series, theirNext: nextAfterFurthest(theirs, order), together: order.find(e => !mine[e.id] && !theirs[e.id]) || null };
}

// "3 episodes ahead of you" etc.
export function aheadText(me, them) {
  const d = Math.abs(me - them);
  if (!d) return 'Level with you';
  return `${d} episode${d === 1 ? '' : 's'} ${them > me ? 'ahead of' : 'behind'} you`;
}
