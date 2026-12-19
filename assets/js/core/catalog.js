import { ARCS } from '../data/arcs.js';

export function allEpisodes() {
  const out = [];
  for (const arc of ARCS) for (const ep of arc.eps) out.push({ ...ep, arcId: arc.id, series: arc.series });
  return out;
}

export function seriesEpisodes(series) {
  return allEpisodes().filter(e => e.series === series);
}

// anchor episode id -> movie episode id (film slotted after this episode).
// Common fan-guide placements, checked 2026-12-19. Guides disagree on a few (Gelel 142 vs 160,
// Lost Tower 143 vs 154, The Last 479/493/500); these use the most widely cited choice.
export const MOVIE_POSITIONS = {
  'naruto-101': 'movie-1',
  'naruto-160': 'movie-2',
  'naruto-196': 'movie-3',
  'shippuden-32':  'movie-4',
  'shippuden-71':  'movie-5',
  'shippuden-121': 'movie-6',
  'shippuden-143': 'movie-7',
  'shippuden-196': 'movie-8',
  'shippuden-251': 'movie-9',
  'shippuden-493': 'movie-10',
  'shippuden-500': 'movie-11',
};

export function watchOrder() {
  const all = allEpisodes();
  const movieById = new Map(all.filter(e => e.series === 'movies').map(e => [e.id, e]));
  const linear = [
    ...all.filter(e => e.series === 'naruto').sort((a, b) => a.num - b.num),
    ...all.filter(e => e.series === 'shippuden').sort((a, b) => a.num - b.num),
  ];
  const out = [];
  for (const ep of linear) {
    out.push(ep);
    const movieId = MOVIE_POSITIONS[ep.id];
    if (movieId && movieById.has(movieId)) out.push(movieById.get(movieId));
  }
  return out;
}
