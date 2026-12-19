// Pure helpers for the Friends section (unit-tested; no browser APIs).
import { allEpisodes } from './catalog.js';

const BY_ID = new Map(allEpisodes().map(e => [e.id, e]));
export const TOTAL_EPISODES = BY_ID.size;

export function describeEp(id) {
  const e = BY_ID.get(id);
  if (!e) return '';
  if (e.series === 'movies') return `${e.num} · ${e.title}`;
  return `${e.series === 'naruto' ? 'Naruto' : 'Shippuden'} · Ep ${e.num}`;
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
