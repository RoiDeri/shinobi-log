import { friendList, friendProgress, requestFriend, respondFriend, removeFriend, getPublicProfile, syncEnabled } from '../core/sync.js';
import { describeEp, timeAgo, sortFriends, compareProgress, aheadText, TOTAL_EPISODES } from '../core/friends.js';
import { authMessage, inviteHash, parseInvite } from '../core/account.js';
import { watchOrder } from '../core/catalog.js';
import { watchHref } from '../core/watch.js';
import { loadWatched } from '../core/store.js';
import { AUTH_RETURN_URLS } from '../config.js';
import { avatarSvg } from '../data/avatars.js';
import { initTheme, wireThemeToggle } from '../ui/theme.js';
import { initSession, renderBadge } from '../ui/session.js';
import { el, esc, say } from '../ui/dom.js';

const darkLabel = el('dark-label');
initTheme(darkLabel);
wireThemeToggle(el('dark-toggle'), darkLabel);

const ORDER = watchOrder();
const INVITE_KEY = 'naruto-invite'; // survives signing in, which leaves this page
const store = {
  get: () => { try { return localStorage.getItem(INVITE_KEY); } catch { return null; } },
  set: (v) => { try { v ? localStorage.setItem(INVITE_KEY, v) : localStorage.removeItem(INVITE_KEY); } catch {} },
};
const show = (id) => { for (const v of ['view-loading', 'view-out', 'view-name', 'view-friends', 'view-error']) el(v).hidden = v !== id; };

let me = null;           // { username, avatar }
let rows = [];
let open = null;         // id of the expanded friend
let confirming = null;   // id whose Remove is asking to confirm
const progress = new Map(); // friend id -> watched map, for the expanded comparison

// ---------- rendering ----------
const pct = (n) => Math.min(100, Math.round((n / TOTAL_EPISODES) * 100));
const face = (id, size) => `<span class="f-face" aria-hidden="true">${avatarSvg(id, size)}</span>`;

const requestHtml = (r) => `<li class="f-request">${face(r.avatar, 48)}
  <div class="f-main"><b>${esc(r.username)}</b><span>${r.relation === 'incoming' ? 'Wants to be friends' : 'Waiting for them to accept'}</span></div>
  <div class="f-actions">${r.relation === 'incoming'
    ? `<button type="button" class="w-btn primary" data-act="accept" data-id="${r.id}">Accept</button><button type="button" class="w-btn" data-act="decline" data-id="${r.id}">Decline</button>`
    : `<button type="button" class="w-btn" data-act="cancel" data-id="${r.id}">Cancel request</button>`}</div></li>`;

function compareHtml(f) {
  const theirs = progress.get(f.id);
  if (!theirs) return '<p class="f-note">Loading…</p>';
  if (theirs.error) return `<p class="msg err">${esc(theirs.error)}</p>`;
  const c = compareProgress(loadWatched(), theirs, ORDER);
  const name = esc(f.username);
  const bars = [['naruto', 'Naruto'], ['shippuden', 'Shippuden'], ['movies', 'Movies']].map(([k, label]) => {
    const s = c.series[k];
    return `<div class="f-series"><h4>${label}</h4>
      <span>You</span><div class="bar"><div class="fill-main" style="width:${s.me / s.total * 100}%"></div></div><span class="f-num">${s.me}/${s.total}</span>
      <span>${name}</span><div class="bar"><div class="fill-them" style="width:${s.them / s.total * 100}%"></div></div><span class="f-num">${s.them}/${s.total}</span></div>`;
  }).join('');
  return `${bars}
    <dl class="f-facts">
      <div><dt>${name} is up to</dt><dd>${c.theirNext ? esc(describeEp(c.theirNext.id)) : 'The end'}</dd></div>
      <div><dt>Next one neither of you has seen</dt><dd>${c.together ? `<a href="${watchHref(c.together)}">${esc(describeEp(c.together.id))}</a>` : 'Nothing left'}</dd></div>
    </dl>
    <button type="button" class="w-btn${confirming === f.id ? ' danger' : ''}" data-act="remove" data-id="${f.id}">${confirming === f.id ? `Remove ${name}?` : 'Remove friend'}</button>`;
}

function boardHtml() {
  const mine = Object.keys(loadWatched()).length;
  const board = [...rows.filter(r => r.relation === 'friend').map(r => ({ ...r, n: r.watched || 0 })), { me: true, username: me.username, avatar: me.avatar, n: mine }]
    .sort((a, b) => b.n - a.n || (a.me ? -1 : b.me ? 1 : 0));
  return board.map((f, i) => {
    const last = f.me ? '' : f.last_ep ? `${describeEp(f.last_ep)}${f.last_at ? `, ${timeAgo(f.last_at)}` : ''}` : 'Nothing watched yet';
    const inner = `<span class="f-rank">${i + 1}</span>${face(f.avatar, 48)}
      <span class="f-main"><span class="f-line"><b>${esc(f.username)}${f.me ? ' <i>You</i>' : ''}</b><span class="f-num">${f.n} (${pct(f.n)}%)</span></span>
        <span class="bar"><span class="${f.me ? 'fill-main' : 'fill-them'}" style="width:${f.n / TOTAL_EPISODES * 100}%"></span></span>
        ${f.me ? '' : `<span class="f-sub"><span>${esc(last)}</span><span>${aheadText(mine, f.n)}</span></span>`}</span>`;
    if (f.me) return `<li class="f-row me"><div class="f-head">${inner}</div></li>`;
    const on = open === f.id;
    return `<li class="f-row"><button type="button" class="f-head" data-act="toggle" data-id="${f.id}" aria-expanded="${on}">${inner}
      <svg class="f-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button>
      ${on ? `<div class="f-detail">${compareHtml(f)}</div>` : ''}</li>`;
  }).join('');
}

function render() {
  // Repainting replaces the buttons, so put keyboard focus back where it was.
  const f = document.activeElement?.closest?.('#view-friends [data-act]');
  const key = f && `[data-act="${f.dataset.act}"][data-id="${f.dataset.id}"]`;
  const sorted = sortFriends(rows);
  const waiting = [...sorted.filter(r => r.relation === 'incoming'), ...sorted.filter(r => r.relation === 'outgoing')];
  el('f-requests').hidden = !waiting.length;
  el('f-requests-list').innerHTML = waiting.map(requestHtml).join('');
  el('f-board').innerHTML = boardHtml();
  el('f-none').hidden = rows.some(r => r.relation === 'friend');
  renderBadge(rows);
  if (key) el('view-friends').querySelector(key)?.focus({ preventScroll: true });
}

// ---------- data ----------
async function loadProgress(id) {
  const { data, error } = await friendProgress(id);
  progress.set(id, error ? { error: 'Could not load their progress. Close this and try again.' } : data);
  if (open === id) render();
}
async function refresh() {
  const prof = await getPublicProfile();
  if (prof?.error) { show('view-error'); return; }
  if (!prof) { show('view-name'); return; }
  me = prof;
  const { data, error } = await friendList();
  if (error) { if (!rows.length) show('view-error'); return; }
  rows = data || [];
  if (open && !rows.some(r => r.id === open && r.relation === 'friend')) open = null;
  el('f-me').textContent = me.username;
  render();
  show('view-friends');
}
let timer = null;
const refreshSoon = () => { clearTimeout(timer); timer = setTimeout(() => refresh().catch(() => {}), 400); };

// ---------- actions ----------
const RESULT = {
  sent: n => [`Request sent to ${n}.`], accepted: n => [`You and ${n} are now friends.`],
  already: n => [`You and ${n} are already friends, or a request is waiting.`],
  not_found: n => [`No one is called “${n}”. Check the spelling.`, true], self: () => ['That’s your own username.', true],
  no_profile: () => ['Choose your own username first, on the Account page.', true],
};
el('f-add').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = el('f-name').value.trim(), btn = el('f-add-btn');
  if (!name) return;
  btn.disabled = true; say('f-msg', 'Sending…');
  try {
    const { data, error } = await requestFriend(name);
    if (error) throw error;
    const [text, isErr] = RESULT[data]?.(name) || ['Something went wrong. Try again.', true];
    say('f-msg', text, isErr);
    if (!isErr) { el('f-name').value = ''; store.set(null); }
    await refresh();
  } catch (err) { say('f-msg', authMessage(err), true); } finally { btn.disabled = false; }
});

el('view-friends').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const { act, id } = b.dataset;
  if (act === 'toggle') {
    open = open === id ? null : id; confirming = null;
    render();
    if (open) loadProgress(id).catch(() => {});
    return;
  }
  if (act === 'remove' && confirming !== id) {
    confirming = id; render();
    setTimeout(() => { if (confirming === id) { confirming = null; render(); } }, 5000);
    return;
  }
  b.disabled = true;
  try {
    const { error } = act === 'accept' ? await respondFriend(id, true) : act === 'decline' ? await respondFriend(id, false) : await removeFriend(id);
    if (error) throw error;
    confirming = null; say('f-list-msg', '');
    await refresh();
  } catch (err) { b.disabled = false; say('f-list-msg', authMessage(err), true); }
});

async function copy(btn, text) {
  const label = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { say('f-msg', `Copy this: ${text}`); return; }
  setTimeout(() => { btn.textContent = label; }, 2000);
}
el('f-copy').addEventListener('click', (e) => copy(e.currentTarget, `${AUTH_RETURN_URLS[0]}friends.html${inviteHash(me.username)}`));
el('f-retry').addEventListener('click', () => location.reload());

// ---------- start ----------
function takeInvite() {
  const name = parseInvite(location.hash);
  if (!name) return;
  store.set(name);
  history.replaceState(null, '', location.pathname + location.search);
}
function showInvite() {
  const name = store.get();
  if (!name) return;
  el('f-name').value = name;
  say('f-msg', `You were invited by ${name}. Press Add friend to send a request.`);
}
takeInvite();
if (!syncEnabled()) show('view-out');
else initSession({ badge: false }).then(async (s) => {
  if (!s) {
    const name = store.get();
    if (name) el('out-title').textContent = `${name} invited you`;
    show('view-out');
    return;
  }
  await refresh();
  showInvite();
  window.addEventListener('shinobi:friends', (e) => {
    const id = e.detail?.userId;
    if (id && !rows.some(r => r.id === id)) return; // someone else's progress
    if (id && id === open) loadProgress(id).catch(() => {});
    refreshSoon();
  });
  window.addEventListener('shinobi:progress', () => { if (me) render(); });
  window.addEventListener('hashchange', () => { takeInvite(); showInvite(); });
  window.addEventListener('focus', refreshSoon);
}).catch(() => show('view-error'));
