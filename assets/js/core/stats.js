export const RUNTIME_MIN = { episode: 23, movie: 95 };

export function countSeries(episodes, watched) {
  let total = 0, done = 0, canonTotal = 0, canonDone = 0, fillerTotal = 0, fillerDone = 0;
  for (const ep of episodes) {
    total++;
    const isCanon = ep.type === 'canon' || ep.type === 'movie';
    if (isCanon) canonTotal++; else fillerTotal++;
    if (watched[ep.id]) {
      done++;
      if (isCanon) canonDone++; else fillerDone++;
    }
  }
  return { total, done, canonTotal, canonDone, fillerTotal, fillerDone };
}

export function hoursWatched(episodes, watched) {
  let min = 0;
  for (const ep of episodes) {
    if (!watched[ep.id]) continue;
    min += ep.type === 'movie' ? RUNTIME_MIN.movie : RUNTIME_MIN.episode;
  }
  return Math.round(min / 60);
}

export function remainingCanon(episodes, watched) {
  let eps = 0, films = 0;
  for (const ep of episodes) {
    if (watched[ep.id]) continue;
    if (ep.type === 'movie') films++;
    else if (ep.type === 'canon') eps++; // filler excluded
  }
  return { eps, films, minutes: eps * RUNTIME_MIN.episode + films * RUNTIME_MIN.movie };
}

function _timestamps(watched) {
  return Object.values(watched).filter(v => typeof v === 'number' && v > 0).sort((a, b) => a - b);
}

export function pacePerWeek(watched, now = Date.now()) {
  const ts = _timestamps(watched);
  if (ts.length < 2) return null;
  const days = (now - ts[0]) / 86400000;
  if (days < 1) return null;
  return Math.round((ts.length / days) * 7 * 10) / 10;
}

export function projectedFinishDate(episodes, watched, now = Date.now()) {
  const perWeek = pacePerWeek(watched, now);
  if (!perWeek) return null;
  const remaining = episodes.filter(ep => !watched[ep.id]).length;
  if (remaining === 0) return null;
  const perDay = perWeek / 7;
  const days = Math.ceil(remaining / perDay);
  return new Date(now + days * 86400000);
}
