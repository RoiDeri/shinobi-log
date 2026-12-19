import { friendList, requestFriend, respondFriend, removeFriend, getPublicProfile } from '../core/sync.js';
import { describeEp, timeAgo, sortFriends, TOTAL_EPISODES } from '../core/friends.js';
import { avatarSvg } from '../data/avatars.js';
import { openProfile } from './auth.js';

// Friends: a top-nav button (next to the profile button) that opens a panel. Signed-in only,
// on every page that calls initFriends. Everything goes through the server functions in
// docs/supabase-friends.sql. Live: refreshes on `shinobi:friends` events from core/sync.js.

const el = (id) => document.getElementById(id);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let friendIds = new Set();
let confirmingRemove = null; // user id whose Remove button is in "confirm" state
let hasProfile = false;

function setMsg(text, isErr = false) {
  const m = el('friends-msg'); if (!m) return;
  m.hidden = !text;
  m.className = 'friends-msg' + (isErr ? ' err' : '');
  m.textContent = text || '';
}

function rowHtml(f) {
  const name = `<span class="friend-name">${esc(f.username)}</span>`;
  const av = `<span class="friend-avatar" aria-hidden="true">${avatarSvg(f.avatar, 36)}</span>`;
  if (f.relation === 'incoming') {
    return `<div class="friend-row incoming">${av}
      <div class="friend-main">${name}<span class="friend-sub">wants to be friends</span></div>
      <div class="friend-actions">
        <button type="button" class="friend-btn primary" data-act="accept" data-id="${f.id}">Accept</button>
        <button type="button" class="friend-btn" data-act="decline" data-id="${f.id}">Decline</button>
      </div></div>`;
  }
  if (f.relation === 'outgoing') {
    return `<div class="friend-row outgoing">${av}
      <div class="friend-main">${name}<span class="friend-sub">Request sent</span></div>
      <div class="friend-actions">
        <button type="button" class="friend-btn" data-act="cancel" data-id="${f.id}">Cancel</button>
      </div></div>`;
  }
  const count = f.watched || 0;
  const pct = Math.min(100, Math.round((count / TOTAL_EPISODES) * 100));
  const last = f.last_ep ? `Last: ${esc(describeEp(f.last_ep))}${f.last_at ? ' · ' + timeAgo(f.last_at) : ''}` : 'No episodes yet';
  const confirming = confirmingRemove === f.id;
  return `<div class="friend-row">${av}
    <div class="friend-main">
      <div class="friend-line">${name}<span class="friend-pct">${pct}%</span></div>
      <div class="friend-bar" role="progressbar" aria-label="${esc(f.username)}'s progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
      <span class="friend-sub">${count} watched · ${last}</span>
    </div>
    <div class="friend-actions">
      <button type="button" class="friend-btn ${confirming ? 'danger' : 'quiet'}" data-act="remove" data-id="${f.id}">${confirming ? 'Confirm Remove' : 'Remove'}</button>
    </div></div>`;
}

const PEOPLE_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;

// Nav button + native <dialog> panel (Esc, focus trap and focus return come for free).
function buildFriendsUI() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'friends-btn';
  btn.className = 'nav-pill nav-friends';
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = `${PEOPLE_ICON}<span class="nav-friends-label">Friends</span><span class="nav-badge" id="friends-badge" hidden></span>`;
  const anchor = el('auth-btn');
  anchor.parentNode.insertBefore(btn, anchor);

  const d = document.createElement('dialog');
  d.className = 'profile-dialog friends-dialog';
  d.id = 'friends-dialog';
  d.setAttribute('aria-labelledby', 'friends-title');
  d.innerHTML = `
    <div class="profile-card friends-card">
      <div class="profile-head">
        <h2 id="friends-title">Friends</h2>
        <button type="button" class="profile-close" id="friends-close" aria-label="Close">&times;</button>
      </div>
      <form class="friend-add" id="friend-add">
        <input id="friend-name" name="friend" placeholder="Add by username…" aria-label="Friend's username" autocomplete="off" spellcheck="false" maxlength="24" required>
        <button type="submit" id="friend-add-btn">Add Friend</button>
      </form>
      <p class="friends-msg" id="friends-msg" aria-live="polite" hidden></p>
      <div class="friends-list" id="friends-list"></div>
    </div>`;
  document.body.appendChild(d);

  btn.addEventListener('click', () => { d.showModal(); refreshSoon(); });
  el('friends-close').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // click on backdrop
  updateBadge();
}

let incomingCount = 0;
function updateBadge() {
  const btn = el('friends-btn'), badge = el('friends-badge');
  if (!btn || !badge) return;
  badge.hidden = !incomingCount;
  badge.textContent = incomingCount > 9 ? '9+' : String(incomingCount);
  btn.setAttribute('aria-label', incomingCount
    ? `Friends, ${incomingCount} pending request${incomingCount === 1 ? '' : 's'}` : 'Friends');
}

let lastRows = [];
function render(rows) {
  lastRows = rows;
  friendIds = new Set(rows.filter(r => r.relation === 'friend').map(r => r.id));
  incomingCount = rows.filter(r => r.relation === 'incoming').length;
  updateBadge();
  const list = el('friends-list');
  if (!rows.length) {
    list.innerHTML = `<p class="friends-empty">No friends yet. Add someone by their username and they'll get a request here.</p>`;
    return;
  }
  list.innerHTML = sortFriends(rows).map(rowHtml).join('');
}

function renderNoProfile() {
  el('friend-add').hidden = true;
  el('friends-list').innerHTML = `<div class="friends-empty">
    <p>Pick a username so your friends can find you.</p>
    <button type="button" class="friend-btn primary" id="friends-pick">Choose Username</button></div>`;
  el('friends-pick').addEventListener('click', () => { el('friends-dialog')?.close(); openProfile(); });
}

async function refresh() {
  const prof = await getPublicProfile();
  if (prof && prof.error) {
    el('friend-add').hidden = true;
    el('friends-list').innerHTML = `<p class="friends-empty">Friends isn't set up on the server yet (run docs/supabase-friends.sql).</p>`;
    return;
  }
  hasProfile = !!prof;
  if (!hasProfile) { renderNoProfile(); return; }
  el('friend-add').hidden = false;
  const { data, error } = await friendList();
  if (error) { setMsg('Could not load friends. Check your connection and reload.', true); return; }
  render(data || []);
}

let timer = null;
function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 400); }

const RESULT_MSG = {
  sent:       (n) => [`Request sent to ${n}.`, false],
  accepted:   (n) => [`You and ${n} are now friends.`, false],
  already:    ()  => ['You\'re already friends, or a request is waiting.', false],
  not_found:  (n) => [`No one has the username "${n}". Check the spelling and try again.`, true],
  self:       ()  => ['That\'s your own username.', true],
  no_profile: ()  => ['Pick a username first.', true],
};

export async function initFriends(session) {
  if (!session || !el('auth-btn') || el('friends-btn')) return;
  buildFriendsUI();

  el('friend-add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = el('friend-name');
    const name = input.value.trim();
    if (!name) return;
    const btn = el('friend-add-btn');
    btn.disabled = true; setMsg('Sending…');
    try {
      const { data, error } = await requestFriend(name);
      if (error) throw error;
      const [text, isErr] = (RESULT_MSG[data] || (() => ['Something went wrong. Try again.', true]))(name);
      setMsg(text, isErr);
      if (!isErr) input.value = '';
      refresh();
    } catch (err) {
      setMsg(err?.message || 'Could not send the request. Try again.', true);
    } finally { btn.disabled = false; }
  });

  // A stale error ("no one has that username") shouldn't linger once the user edits the name.
  el('friend-name').addEventListener('input', () => { if (el('friends-msg')?.classList.contains('err')) setMsg(''); });

  el('friends-list').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const id = b.dataset.id;
    const act = b.dataset.act;
    if (act === 'remove' && confirmingRemove !== id) {
      confirmingRemove = id; render(lastRows);
      setTimeout(() => { if (confirmingRemove === id) { confirmingRemove = null; render(lastRows); } }, 4000);
      return;
    }
    b.disabled = true;
    try {
      let res;
      if (act === 'accept')  res = await respondFriend(id, true);
      if (act === 'decline') res = await respondFriend(id, false);
      if (act === 'cancel' || act === 'remove') res = await removeFriend(id);
      if (res?.error) throw res.error;
      confirmingRemove = null; setMsg('');
      refresh();
    } catch (err) {
      b.disabled = false;
      setMsg(err?.message || 'That didn\'t work. Try again.', true);
    }
  });

  window.addEventListener('shinobi:friends', (e) => {
    const d = e.detail || {};
    if (d.userId && !friendIds.has(d.userId)) return; // someone else's progress — not my friend
    if (!d.userId && el('friends-msg')?.classList.contains('err')) setMsg(''); // a request/friendship changed: old error is stale
    refreshSoon();
  });
  window.addEventListener('focus', refreshSoon);

  await refresh();
}
