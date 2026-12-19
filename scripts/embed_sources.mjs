import { allEpisodes } from '../assets/js/core/catalog.js';
import { watchUrl } from '../assets/js/core/links.js';
const groups = new Map();
for (const ep of allEpisodes()) {
  const source = watchUrl(ep, ep.series);
  if (!source || !source.startsWith('https://shippuden.co.il/')) throw new Error('Invalid source for '+ep.id);
  if (!groups.has(source)) groups.set(source, []);
  groups.get(source).push(ep.id);
}
const seen = new Set([...groups.values()].flat());
if (seen.size !== 731 || [...groups.values()].flat().length !== seen.size) throw new Error('Expected exactly 731 unique IDs');
console.log(JSON.stringify([...groups].map(([source, ids]) => ({source, ids}))));
