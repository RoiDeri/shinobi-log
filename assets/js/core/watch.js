// Pure rules for the Watch page (unit-tested; no browser APIs).
import { embedSrc } from './embeds.js';
import { watchUrl } from './links.js';

const skippable = (ep, skipFiller) => skipFiller && ep.type === 'filler';

// Where "Continue" goes: the first unwatched item. With skipFiller, filler only once nothing else is left.
export function continueEpisode(order, watched, skipFiller = false) {
  return order.find(e => !watched[e.id] && !skippable(e, skipFiller)) || order.find(e => !watched[e.id]) || null;
}

// The source site merges some episodes into one video. Returns every episode in this one's video, in order.
export function videoGroup(ep, order) {
  const src = embedSrc(ep.id), page = watchUrl(ep, ep.series);
  if (!src || !page) return [ep];
  return order.filter(e => e.series === ep.series && embedSrc(e.id) === src && watchUrl(e, e.series) === page);
}

export function nextEpisode(ep, order, skipFiller = false) {
  const last = videoGroup(ep, order).at(-1);
  return order.slice(order.findIndex(e => e.id === last.id) + 1).find(e => !skippable(e, skipFiller)) || null;
}
export function prevEpisode(ep, order) {
  return order[order.findIndex(e => e.id === videoGroup(ep, order)[0].id) - 1] || null;
}
export function nextPlayable(ep, order, skipFiller = false) {
  return order.slice(order.findIndex(e => e.id === ep.id) + 1).find(e => embedSrc(e.id) && !skippable(e, skipFiller)) || null;
}

export const watchHref = (ep) => `watch.html#${ep.id}`;
