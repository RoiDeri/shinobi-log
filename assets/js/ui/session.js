import { syncEnabled, initAuth, onAuthChange, pullAndMerge, getProfile, ensurePublicProfile, startLiveSync, friendList } from '../core/sync.js';
import { linkError } from '../core/account.js';
import { avatarSvg } from '../data/avatars.js';
import { el, esc } from './dom.js';

// Signed-in state shared by every page: the account button, the Friends badge, and sync.
// Signing in and profiles live on account.html; friends on friends.html.
const CHOICE_KEY = 'naruto-auth-choice'; // 'account' | 'skip'
const LINK_ERROR = 'shinobi-link-error';
export const getChoice = () => { try { return localStorage.getItem(CHOICE_KEY); } catch { return null; } };
export const setChoice = (v) => { try { localStorage.setItem(CHOICE_KEY, v); } catch {} };
export function takeLinkError() {
  try { const m = sessionStorage.getItem(LINK_ERROR); sessionStorage.removeItem(LINK_ERROR); return m; } catch { return null; }
}

export function renderAccountButton(session) {
  const btn = el('auth-btn');
  btn.hidden = false;
  btn.classList.toggle('nav-profile', !!session);
  if (!session) { btn.textContent = 'Sign in'; btn.removeAttribute('aria-label'); return; }
  const p = getProfile(session);
  btn.innerHTML = `${avatarSvg(p.avatar, 28)}<span class="nav-profile-name">${esc(p.username)}</span>`;
  btn.setAttribute('aria-label', `Account: ${p.username}`);
}

export function renderBadge(rows) {
  const n = rows.filter(r => r.relation === 'incoming').length;
  const badge = el('friends-badge');
  badge.hidden = !n;
  badge.innerHTML = n ? `${n > 9 ? '9+' : n}<span class="sr-only"> friend request${n === 1 ? '' : 's'}</span>` : '';
}
async function refreshBadge() {
  const { data, error } = await friendList();
  if (!error) renderBadge(data || []);
}

// Resolves to the session, or null. `badge: false` when the page keeps the badge up to date itself.
export async function initSession({ badge = true } = {}) {
  if (!syncEnabled()) { el('nav-friends').hidden = true; return null; } // local-only copy: no accounts at all

  const failed = linkError(location.hash);
  if (failed) {
    try { sessionStorage.setItem(LINK_ERROR, failed); } catch {}
    history.replaceState(null, '', location.pathname + location.search);
    if (!document.body.dataset.page) { location.href = 'account.html'; return null; }
  }

  onAuthChange((event, s) => {
    // Only a real sign-in: INITIAL_SESSION and TOKEN_REFRESHED fire on every load and would loop.
    if (event !== 'SIGNED_IN' || !s) return;
    setChoice('account');
    let already = false;
    try { already = sessionStorage.getItem('shinobi-synced') === '1'; sessionStorage.setItem('shinobi-synced', '1'); } catch {}
    if (!already) pullAndMerge().catch(() => {}).then(() => location.reload());
  }).catch(err => console.warn('[auth] unavailable', err));

  let session = null;
  try { session = await initAuth(); } catch (err) { console.warn('[auth] session check failed', err); }
  renderAccountButton(session);
  if (!session) return null;

  await pullAndMerge().catch(err => console.warn('[sync]', err));
  window.dispatchEvent(new CustomEvent('shinobi:progress'));
  await ensurePublicProfile(session).catch(() => {});
  startLiveSync(session).catch(err => console.warn('[live] not started', err));
  if (badge) {
    refreshBadge().catch(() => {});
    window.addEventListener('shinobi:friends', (e) => { if (!e.detail?.userId) refreshBadge().catch(() => {}); });
  }
  return session;
}
