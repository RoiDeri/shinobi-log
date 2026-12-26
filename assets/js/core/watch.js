// Pure rules for the Watch page (unit-tested; no browser APIs).
import { embedSrc } from './embeds.js';
import { watchUrl } from './links.js';

const skippable = (ep, skipFiller) => skipFiller && ep.type === 'filler';

// Where "Continue" goes: the first unwatched item. With skipFiller, filler only once nothing else is left.
export function continueEpisode(order, watched, skipFiller = false) {
  return order.find(e => !watched[e.id] && !skippable(e, skipFiller)) || order.find(e => !watched[e.id]) || null;
}

// The source site merges some episodes into one video. Returns every episode in this one's video, in order.
// They are shown as one line everywhere, under the first one's id; progress still counts each episode.
const groupsByOrder = new WeakMap(); // order -> Map(id -> group)
export function videoGroup(ep, order) {
  let groups = groupsByOrder.get(order);
  if (!groups) {
    groups = new Map();
    const byVideo = new Map();
    for (const e of order) {
      const src = embedSrc(e.id), page = watchUrl(e, e.series);
      const key = src && page ? `${e.series} ${src} ${page}` : e.id;
      if (!byVideo.has(key)) byVideo.set(key, []);
      byVideo.get(key).push(e);
      groups.set(e.id, byVideo.get(key));
    }
    groupsByOrder.set(order, groups);
  }
  return groups.get(ep.id) || [ep];
}
// The same episodes as a list of lines: [[ep], [ep, ep], ...].
export function videoGroups(eps, order) {
  return [...new Set(eps.map(e => videoGroup(e, order)))];
}
export const groupNums = (group) => group.length > 1 ? `${group[0].num}–${group.at(-1).num}` : `${group[0].num}`;
export const groupTitle = (group) => group.map(e => e.title).join(' / ');

export function nextEpisode(ep, order, skipFiller = false) {
  const last = videoGroup(ep, order).at(-1);
  return order.slice(order.findIndex(e => e.id === last.id) + 1).find(e => !skippable(e, skipFiller)) || null;
}
export function prevEpisode(ep, order) {
  const before = order[order.findIndex(e => e.id === videoGroup(ep, order)[0].id) - 1];
  return before ? videoGroup(before, order)[0] : null;
}
export function nextPlayable(ep, order, skipFiller = false) {
  return order.slice(order.findIndex(e => e.id === ep.id) + 1).find(e => embedSrc(e.id) && !skippable(e, skipFiller)) || null;
}

export const watchHref = (ep) => `watch.html#${ep.id}`;
