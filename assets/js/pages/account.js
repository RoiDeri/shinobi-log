import { syncEnabled, signInWithGoogle, signInWithEmail, signInWithPassword, signInWithEmailProof, parseEmailProof, canReturnHere, setPassword, hasPassword, signOut, getProfile, getPublicProfile, updateProfile } from '../core/sync.js';
import { AUTH_RETURN_URLS } from '../config.js';
import { authMessage, usernameProblem, MIN_PASSWORD } from '../core/account.js';
import { saveWatched, loadWatched } from '../core/store.js';
import { AVATARS, avatarSvg } from '../data/avatars.js';
import { initTheme, wireThemeToggle } from '../ui/theme.js';
import { initSession, renderAccountButton, setChoice, takeLinkError } from '../ui/session.js';
import { el, say } from '../ui/dom.js';

const darkLabel = el('dark-label');
initTheme(darkLabel);
wireThemeToggle(el('dark-toggle'), darkLabel);

const show = (id) => { for (const v of ['view-signin', 'view-sent', 'view-profile', 'view-off']) el(v).hidden = v !== id; };

// Runs an action with its button disabled; shows a readable message if it fails.
async function run(btn, msgId, busy, action) {
  btn.disabled = true;
  say(msgId, busy);
  try {
    const { error } = (await action()) || {};
    if (error) throw error;
    return true;
  } catch (err) { say(msgId, authMessage(err), true); return false; } finally { btn.disabled = false; }
}

// ---------- signing in ----------
const website = canReturnHere();     // Google and emailed links can only come back to the website
let mode = 'password';
function setMode(m) {
  mode = m;
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  el('field-password').hidden = m !== 'password';
  el('si-password').required = m === 'password';
  el('si-submit').textContent = m === 'password' ? 'Sign in' : 'Email me a sign-in link';
  say('si-msg', '');
}
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => setMode(b.dataset.mode));
setMode(website ? 'link' : 'password');
el('si-google').hidden = el('si-or').hidden = !website;
el('si-local').hidden = website;
el('si-website').href = `${AUTH_RETURN_URLS[0]}account.html`;

el('si-google').addEventListener('click', (e) => run(e.currentTarget, 'si-msg', 'Opening Google…', signInWithGoogle));

let sentTo = '', timer = null;
function startCooldown() {
  let left = 60;
  const b = el('sent-again');
  clearInterval(timer);
  const tick = () => { b.disabled = left > 0; b.textContent = left > 0 ? `Send again in ${left}s` : 'Send again'; if (left-- <= 0) clearInterval(timer); };
  tick(); timer = setInterval(tick, 1000);
}
el('si-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = el('si-email').value.trim();
  if (mode === 'password') { await run(el('si-submit'), 'si-msg', 'Signing in…', () => signInWithPassword(email, el('si-password').value)); return; } // SIGNED_IN then syncs and reloads
  if (!await run(el('si-submit'), 'si-msg', 'Sending…', () => signInWithEmail(email))) return;
  sentTo = email;
  el('sent-to').textContent = email;
  el('sent-how').textContent = website
    ? 'Open the link in it to sign in. If you open it on another device, that device gets signed in.'
    : 'Don’t open the link in it. Right-click it, copy the link address, and paste it here.';
  say('si-msg', ''); say('sent-msg', '');
  show('view-sent'); startCooldown();
  el('sent-title').focus();
});
el('sent-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const proof = parseEmailProof(el('sent-link').value, sentTo);
  if (!proof) { say('sent-msg', 'That isn’t the sign-in link. Copy the whole link address from the email.', true); return; }
  run(el('sent-submit'), 'sent-msg', 'Signing in…', () => signInWithEmailProof(proof));
});
el('sent-again').addEventListener('click', async (e) => {
  if (await run(e.currentTarget, 'sent-msg', 'Sending…', () => signInWithEmail(sentTo))) say('sent-msg', 'Sent. Only the newest link works.');
  startCooldown();
});
el('sent-back').addEventListener('click', () => { clearInterval(timer); show('view-signin'); el('si-email').focus(); });

// ---------- profile ----------
el('avatar-grid').innerHTML = AVATARS.map(a => `<label class="avatar-opt"><input type="radio" name="avatar" value="${a.id}"><span class="avatar-ring">${avatarSvg(a.id, 72)}</span><span class="avatar-name">${a.label}</span></label>`).join('');

let session = null, savedAvatar = 'fox';
const picked = () => document.querySelector('input[name=avatar]:checked')?.value || savedAvatar;
function preview() {
  el('p-avatar').innerHTML = avatarSvg(picked(), 96);
  el('p-name').textContent = el('p-username').value.trim() || 'Your username';
}
el('p-form').addEventListener('input', preview);

el('p-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = el('p-username').value, avatar = picked();
  const problem = usernameProblem(username);
  if (problem) { say('p-msg', problem, true); el('p-username').focus(); return; }
  let user = null;
  if (!await run(el('p-save'), 'p-msg', 'Saving…', async () => { const r = await updateProfile({ username, avatar }); user = r.data?.user; return r; })) return;
  if (user) { session = { ...session, user }; renderAccountButton(session); }
  savedAvatar = avatar;
  el('p-new').hidden = true;
  say('p-msg', 'Saved.');
});

function renderPasswordState() {
  const has = hasPassword(session);
  el('pw-title').textContent = has ? 'Change password' : 'Set a password';
  el('pw-save').textContent = has ? 'Change password' : 'Set password';
}
el('pw-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = el('pw-new').value;
  if (v.length < MIN_PASSWORD) { say('pw-msg', `Use at least ${MIN_PASSWORD} characters.`, true); return; }
  let user = null;
  if (!await run(el('pw-save'), 'pw-msg', 'Saving…', async () => { const r = await setPassword(v); user = r.data?.user; return r; })) return;
  if (user) session = { ...session, user };
  e.target.reset();
  renderPasswordState();
  say('pw-msg', 'Saved. You can now sign in with your email and this password anywhere, including the downloaded app.');
});

async function leave(btn, scope) {
  if (!await run(btn, 'out-msg', 'Signing out…', () => signOut(scope))) return;
  if (el('out-clear').checked) saveWatched({});
  try { sessionStorage.removeItem('shinobi-synced'); } catch {}
  setChoice('skip');
  location.reload();
}
el('out-here').addEventListener('click', (e) => leave(e.currentTarget, 'local'));
el('out-all').addEventListener('click', (e) => leave(e.currentTarget, 'global'));

async function openProfile() {
  const p = getProfile(session);
  savedAvatar = p.avatar;
  el('p-username').value = p.username;
  const radio = document.querySelector(`input[name=avatar][value="${p.avatar}"]`);
  if (radio) radio.checked = true;
  el('p-email').textContent = el('pw-user').value = session.user.email || '';
  preview(); renderPasswordState();
  renderCount();
  show('view-profile');
  const pub = await getPublicProfile().catch(() => ({ error: true }));
  el('p-new').hidden = !!pub; // no public name yet: friends can't find them
}
const renderCount = () => { const n = Object.keys(loadWatched()).length; el('p-count').textContent = `${n} watched, synced to your account`; };
window.addEventListener('shinobi:progress', renderCount);

// ---------- start ----------
if (!syncEnabled()) show('view-off');
else {
  show('view-signin');
  initSession().then(s => {
    const failed = takeLinkError();
    if (failed) say('si-msg', failed, true);
    session = s;
    if (s) openProfile();
  });
}
