import { syncEnabled, initAuth, onAuthChange, signInWithGoogle, signInWithEmail, signInWithEmailProof, parseEmailProof, canReturnHere, signOut, pullAndMerge, getProfile, updateProfile, ensurePublicProfile, startLiveSync } from '../core/sync.js';
import { AVATARS, avatarSvg } from '../data/avatars.js';

const CHOICE_KEY = 'naruto-auth-choice';
const getChoice = () => { try { return localStorage.getItem(CHOICE_KEY); } catch { return null; } };
const setChoice = (v) => { try { localStorage.setItem(CHOICE_KEY, v); } catch {} };

const el = (id) => document.getElementById(id);
// Modal overlay: make the rest of the page inert while it's up, and move focus into it.
function showOverlay(show) {
  const o = el('auth-overlay'); if (!o) return;
  o.hidden = !show;
  for (const n of document.body.children) if (n !== o && n.tagName !== 'SCRIPT') n.inert = show;
  if (show) (canReturnHere() ? el('auth-google') : el('auth-email'))?.focus();
}
function setMsg(text, isErr) {
  const m = el('auth-msg'); if (!m) return;
  m.hidden = false; m.className = 'auth-msg' + (isErr ? ' err' : ''); m.textContent = text;
}

const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let currentSession = null;

function renderNav(session) {
  currentSession = session;
  const btn = el('auth-btn'); if (!btn) return;
  btn.hidden = false;
  if (session) {
    const p = getProfile(session);
    btn.classList.add('nav-profile');
    btn.innerHTML = `${avatarSvg(p.avatar, 24)}<span class="nav-profile-name">${esc(p.username)}</span>`;
    btn.setAttribute('aria-label', `Profile: ${p.username}`);
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.onclick = openProfile;
  } else {
    btn.classList.remove('nav-profile');
    btn.removeAttribute('aria-label');
    btn.removeAttribute('aria-haspopup');
    btn.textContent = 'Sign in';
    btn.onclick = () => showOverlay(true);
  }
}

// ---- profile dialog (built on demand; native <dialog> gives Esc + focus handling) ----
function buildProfileDialog() {
  const d = document.createElement('dialog');
  d.className = 'profile-dialog';
  d.id = 'profile-dialog';
  d.setAttribute('aria-labelledby', 'profile-title');
  d.innerHTML = `
    <form method="dialog" class="profile-card" id="profile-form">
      <div class="profile-head">
        <h2 id="profile-title">Your profile</h2>
        <button type="button" class="profile-close" id="profile-close" aria-label="Close">&times;</button>
      </div>
      <div class="profile-preview" id="profile-preview" aria-hidden="true"></div>
      <p class="profile-email" id="profile-email"></p>
      <label class="profile-label" for="profile-username">Username</label>
      <input id="profile-username" name="username" maxlength="24" autocomplete="nickname" spellcheck="false" required>
      <fieldset class="profile-avatars">
        <legend class="profile-label">Avatar</legend>
        <div class="avatar-grid">
          ${AVATARS.map(a => `<label class="avatar-opt" title="${a.label}">
            <input type="radio" name="avatar" value="${a.id}"><span class="avatar-ring">${avatarSvg(a.id, 44)}</span>
          </label>`).join('')}
        </div>
      </fieldset>
      <p class="auth-msg" id="profile-msg" hidden aria-live="polite"></p>
      <button type="submit" class="profile-save" id="profile-save">Save Profile</button>
      <button type="button" class="profile-signout" id="profile-signout">Sign out</button>
    </form>`;
  document.body.appendChild(d);

  const form = d.querySelector('#profile-form');
  const preview = () => {
    const sel = form.querySelector('input[name=avatar]:checked');
    d.querySelector('#profile-preview').innerHTML = avatarSvg(sel ? sel.value : 'fox', 72);
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'avatar') preview(); });
  d.querySelector('#profile-close').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // backdrop click

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = d.querySelector('#profile-msg');
    const save = d.querySelector('#profile-save');
    const username = form.username.value;
    const avatar = form.querySelector('input[name=avatar]:checked')?.value;
    if (!username.trim()) { msg.hidden = false; msg.className = 'auth-msg err'; msg.textContent = 'Pick a username.'; return; }
    save.disabled = true; msg.hidden = false; msg.className = 'auth-msg'; msg.textContent = 'Saving…';
    try {
      const { data, error } = await updateProfile({ username, avatar });
      if (error) throw error;
      if (data?.user && currentSession) renderNav({ ...currentSession, user: data.user });
      window.dispatchEvent(new CustomEvent('shinobi:friends', { detail: { relation: true } }));
      d.close();
    } catch (err) {
      msg.className = 'auth-msg err'; msg.textContent = err?.message || 'Could not save your profile. Check your connection and try again.';
    } finally { save.disabled = false; }
  });

  d.querySelector('#profile-signout').addEventListener('click', async () => {
    try { sessionStorage.removeItem('shinobi-synced'); } catch {}
    await signOut();
    setChoice('skip');
    location.reload();
  });
  return d;
}

export function openProfile() {
  if (!currentSession) return;
  const d = el('profile-dialog') || buildProfileDialog();
  const p = getProfile(currentSession);
  const form = d.querySelector('#profile-form');
  form.username.value = p.username;
  const radio = form.querySelector(`input[name=avatar][value="${p.avatar}"]`);
  if (radio) radio.checked = true;
  d.querySelector('#profile-preview').innerHTML = avatarSvg(p.avatar, 72);
  d.querySelector('#profile-email').textContent = currentSession.user?.email || '';
  d.querySelector('#profile-msg').hidden = true;
  d.showModal();
}

export async function initAuthUI() {
  if (!syncEnabled()) return null; // dormant: no button, no overlay, no network

  // Wire the controls synchronously FIRST, so they always respond — even while the
  // session (and the lazily-loaded client) is still resolving.
  el('auth-skip')?.addEventListener('click', () => { setChoice('skip'); showOverlay(false); });

  // Google can only return to a known web address, so a downloaded copy offers email only.
  const pasteLink = !canReturnHere();
  if (pasteLink) for (const n of document.querySelectorAll('#auth-google, .auth-or')) n.hidden = true;

  el('auth-google')?.addEventListener('click', async () => {
    setMsg('Opening Google…', false);
    try {
      const { error } = await signInWithGoogle();   // redirects away on success
      if (error) throw error;
    } catch (err) { setMsg(err?.message || 'Google sign-in is not available.', true); }
  });

  el('auth-email-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = el('auth-email').value.trim();
    if (!email) return;
    setMsg('Sending…', false);
    try {
      const { error } = await signInWithEmail(email);
      if (error) throw error;
      if (pasteLink) {
        el('auth-paste-form').hidden = false;
        setMsg('Email sent. Don’t open the link in it: right-click it, copy the link address, and paste it here.', false);
        el('auth-paste').focus();
      } else setMsg('Check your email for the sign-in link.', false);
    } catch (err) { setMsg(err?.message || 'Could not send the link.', true); }
  });

  el('auth-paste-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const proof = parseEmailProof(el('auth-paste').value, el('auth-email').value.trim());
    if (!proof) { setMsg('That isn’t the sign-in link. Copy the whole link address from the email.', true); return; }
    setMsg('Signing in…', false);
    try {
      const { error } = await signInWithEmailProof(proof);   // SIGNED_IN below syncs and reloads
      if (error) throw error;
    } catch (err) { setMsg(err?.message || 'Could not sign in with that link.', true); }
  });

  onAuthChange((event, s) => {
    renderNav(s);
    // Only act on an ACTUAL sign-in — not INITIAL_SESSION / TOKEN_REFRESHED, which fire
    // on every load for a signed-in user and would cause a reload loop. Guard so even a
    // repeated SIGNED_IN can't loop.
    if (event === 'SIGNED_IN' && s) {
      setChoice('account');
      let already = false;
      try { already = sessionStorage.getItem('shinobi-synced') === '1'; sessionStorage.setItem('shinobi-synced', '1'); } catch {}
      if (!already) pullAndMerge().then(() => location.reload());
    }
  }).catch(err => console.warn('[auth] unavailable', err));

  // Resolve the current session (loads the client lazily), then decide on the overlay.
  let session = null;
  try { session = await initAuth(); } catch (err) { console.warn('[auth] session check failed', err); }
  renderNav(session);
  if (session) {
    await pullAndMerge();
    await ensurePublicProfile(session).catch(() => {}); // before Friends loads (it checks for this row)
    startLiveSync(session).catch(err => console.warn('[live] not started', err));
  }
  if (!session && !getChoice()) showOverlay(true);
  return session;
}
