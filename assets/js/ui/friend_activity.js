import { friendList, friendProgress } from '../core/sync.js';
import { describeEp, timeAgo, compareProgress, recentFriends } from '../core/friends.js';
import { watchHref } from '../core/watch.js';
import { loadWatched } from '../core/store.js';
import { avatarSvg } from '../data/avatars.js';
import { el, esc } from './dom.js';

// Home: what friends watched lately, and the next episode to watch with each of them.
export function initFriendActivity(order) {
  let friends = [];
  const maps = new Map(); // friend id -> watched map
  function render() {
    el('friends-home').hidden = !friends.length;
    const mine = loadWatched();
    el('friends-home-list').innerHTML = friends.map(f => {
      const theirs = maps.get(f.id), next = theirs && compareProgress(mine, theirs, order).together;
      return `<li class="f-request"><span class="f-face" aria-hidden="true">${avatarSvg(f.avatar, 48)}</span>
        <div class="f-main"><b>${esc(f.username)}</b><span>Watched ${esc(describeEp(f.last_ep))}, ${timeAgo(f.last_at)}</span></div>
        ${next ? `<div class="f-next"><span>Next for you both</span><a href="${watchHref(next)}">${esc(describeEp(next.id))}</a></div>` : ''}</li>`;
    }).join('');
  }
  async function refresh() {
    const { data, error } = await friendList();
    if (error) return;
    friends = recentFriends(data || []);
    render();
    await Promise.all(friends.map(async f => {
      const { data: watched, error: failed } = await friendProgress(f.id);
      if (!failed) maps.set(f.id, watched);
    }));
    render();
  }
  let timer = null;
  window.addEventListener('shinobi:friends', () => { clearTimeout(timer); timer = setTimeout(() => refresh().catch(() => {}), 500); });
  window.addEventListener('shinobi:progress', render);
  window.addEventListener('focus', render);
  return refresh();
}
