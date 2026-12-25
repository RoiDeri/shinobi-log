import { SUPABASE_URL, SUPABASE_ANON_KEY, AUTH_RETURN_URLS } from '../config.js';
import { loadWatched, saveWatched } from './store.js';
import { getAvatar } from '../data/avatars.js';
// NOTE: the vendored Supabase client is loaded lazily (a <script> added inside client())
// so importing this module under Node (to test mergeWatched) never loads browser code.

// ---- pure, unit-tested ----
export function mergeWatched(local, cloud) {
  const out = { ...local };
  for (const [id, cv] of Object.entries(cloud)) {
    if (!(id in out)) { out[id] = cv; continue; }
    const lv = out[id];
    if (typeof lv === 'number' && typeof cv === 'number') out[id] = Math.min(lv, cv);
    else if (typeof cv === 'number') out[id] = cv;   // cloud number beats local true
    else if (typeof lv === 'number') out[id] = lv;   // local number beats cloud true
    else out[id] = true;                              // both true
  }
  return out;
}

// Apply one Realtime change on `progress` to my local watched map. Pure: returns a new map.
// Changes for other users (friends) never touch my progress — they're reported via `other`.
export function applyRemoteChange(watched, payload, myId) {
  const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
  if (!row || !row.ep_id) return { watched, changed: false };
  if (row.user_id !== myId) return { watched, changed: false, other: row.user_id };
  const id = row.ep_id;
  if (payload.eventType === 'DELETE') {
    if (!(id in watched)) return { watched, changed: false };
    const out = { ...watched }; delete out[id];
    return { watched: out, changed: true };
  }
  const merged = mergeWatched({ [id]: watched[id] ?? undefined }, { [id]: isoToVal(row.watched_at) });
  if (!(id in watched)) return { watched: { ...watched, [id]: merged[id] }, changed: true };
  if (merged[id] === watched[id]) return { watched, changed: false };
  return { watched: { ...watched, [id]: merged[id] }, changed: true };
}

// ---- browser-only (guarded by syncEnabled); client loaded lazily ----
export function syncEnabled() { return !!(SUPABASE_URL && SUPABASE_ANON_KEY); }

// A plain script tag rather than import(): it also works when the app is opened as a file.
function loadSupabase() {
  return new Promise((resolve, reject) => {
    if (globalThis.ShinobiSupabase) { resolve(globalThis.ShinobiSupabase); return; }
    const s = document.createElement('script');
    s.src = 'assets/dist/supabase.js';
    s.onload = () => resolve(globalThis.ShinobiSupabase);
    s.onerror = () => { s.remove(); reject(new Error('Could not load the sign-in code. Reload and try again.')); };
    document.head.appendChild(s);
  });
}

let _clientPromise = null;
async function client() {
  if (!syncEnabled()) return null;
  if (!_clientPromise) {
    _clientPromise = loadSupabase().then(m =>
      m.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } }));
    _clientPromise.catch(() => { _clientPromise = null; }); // allow a retry
  }
  return _clientPromise;
}
export async function getClient() { return client(); }

export async function getSession() {
  const c = await client(); if (!c) return null;
  return (await c.auth.getSession()).data.session;
}
export async function initAuth() { return getSession(); }
export async function onAuthChange(cb) {
  const c = await client(); if (!c) return;
  c.auth.onAuthStateChange((event, s) => cb(event, s));
}

// Where to land after sign-in: the folder the app is served from (root on localhost,
// /shinobi-log/ on GitHub Pages) — not the bare origin. Must be in Supabase's Redirect URLs.
export function appBaseUrl(href = location.href) { return new URL('.', href).href; }

// Can a sign-in redirect come back to this copy of the app?
export function canReturnHere(href = location.href, allowed = AUTH_RETURN_URLS) {
  return allowed.includes(appBaseUrl(href));
}

// What someone pasted from the sign-in email: the link itself, or a numeric code.
// Returns the verifyOtp() arguments, or null if it is neither.
export function parseEmailProof(text, email, supabaseUrl = SUPABASE_URL) {
  const t = String(text || '').trim();
  if (/^\d{6,10}$/.test(t)) return { email, token: t, type: 'email' };
  try {
    let u = new URL(t);
    if (/(^|\.)google\.com$/.test(u.hostname) && u.pathname === '/url') u = new URL(u.searchParams.get('q') || u.searchParams.get('url'));
    const hash = u.searchParams.get('token_hash') || u.searchParams.get('token');
    if (u.origin !== new URL(supabaseUrl).origin || !hash) return null;
    return { token_hash: hash, type: 'email' };
  } catch { return null; }
}
export async function signInWithEmailProof(proof) {
  const c = await client();
  return c.auth.verifyOtp(proof);
}

// Set by the Windows app (desktop/preload.cjs).
export const isDesktop = () => !!globalThis.shinobiDesktop;

// The Windows app signs in through the normal browser, which sends a one-time code back to it.
// That needs the PKCE flow, so a short-lived client does it and hands over the session.
async function signInWithGoogleDesktop(c) {
  const kept = {};
  const storage = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: k => { delete kept[k]; } };
  const { createClient } = await loadSupabase();
  const once = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { flowType: 'pkce', storage, storageKey: 'shinobi-pkce', autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await once.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: 'http://localhost:8080/', skipBrowserRedirect: true } });
  if (error) return { error };
  const code = await globalThis.shinobiDesktop.signIn(data.url);
  const res = await once.auth.exchangeCodeForSession(code);
  if (res.error) return { error: res.error };
  const { access_token, refresh_token } = res.data.session;
  return c.auth.setSession({ access_token, refresh_token });
}

export async function signInWithGoogle() {
  const c = await client();
  if (isDesktop()) return signInWithGoogleDesktop(c);
  return c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appBaseUrl() } });
}
export async function signInWithEmail(email) {
  const c = await client();
  return c.auth.signInWithOtp({ email, options: canReturnHere() ? { emailRedirectTo: appBaseUrl() } : {} });
}
// 'local' = this device only, 'global' = every device.
export async function signOut(scope = 'local') { const c = await client(); return c && c.auth.signOut({ scope }); }

// Passwords are optional: they let an account sign in where redirects and emails don't work (downloaded copies).
export async function signInWithPassword(email, password) {
  const c = await client();
  return c.auth.signInWithPassword({ email, password });
}
// Resolves with data.session if the account is ready, or without one if the email must be confirmed first.
export async function signUp(email, password, username) {
  const c = await client();
  const res = await c.auth.signUp({ email, password, options: {
    data: { username: cleanUsername(username), has_password: true }, ...(canReturnHere() ? { emailRedirectTo: appBaseUrl() } : {}),
  } });
  // For an address that already has an account, Supabase answers with a user that has no identities.
  if (!res.error && !res.data.session && res.data.user?.identities?.length === 0) return { error: { code: 'user_already_exists' } };
  return res;
}
// Deletes the signed-in account and everything stored with it (docs/supabase-delete-account.sql).
export async function deleteAccount() {
  const c = await client();
  const { error } = await c.rpc('delete_my_account');
  if (error) return { error };
  await c.auth.signOut({ scope: 'local' }).catch(() => {}); // the account is gone; this only clears this device
  return { error: null };
}
export async function setPassword(password) {
  const c = await client();
  return c.auth.updateUser({ password, data: { has_password: true } });
}
export const hasPassword = (session) => !!session?.user?.user_metadata?.has_password;

// ---- profile (stored in the Supabase user's metadata — no extra table) ----
export function cleanUsername(v) { return String(v || '').trim().replace(/\s+/g, ' ').slice(0, 24); }
export function getProfile(session) {
  const m = (session && session.user && session.user.user_metadata) || {};
  const email = (session && session.user && session.user.email) || '';
  return {
    username: cleanUsername(m.username) || cleanUsername(m.full_name || m.name)
      || (email ? cleanUsername(email.split('@')[0]) : '') || 'Shinobi',
    avatar: getAvatar(m.avatar).id,
  };
}
const UNIQUE_VIOLATION = '23505';
async function upsertPublicProfile(c, userId, { username, avatar }) {
  const row = { id: userId, updated_at: new Date().toISOString() };
  if (username !== undefined) row.username = cleanUsername(username);
  if (avatar !== undefined) row.avatar = getAvatar(avatar).id;
  const { error } = await c.from('profiles').upsert(row);
  return error || null;
}

// Saves to the public `profiles` row (friends directory) first — a taken username aborts —
// then to the auth user's metadata. If the friends tables aren't set up yet, metadata still saves.
export async function updateProfile({ username, avatar }) {
  const c = await client(); if (!c) return { error: new Error('sync disabled') };
  const s = (await c.auth.getSession()).data.session;
  if (s) {
    const err = await upsertPublicProfile(c, s.user.id, { username, avatar });
    if (err && err.code === UNIQUE_VIOLATION) return { error: new Error('That username is taken. Try another one.') };
    if (err) console.warn('[profile] public profile not saved', err.message);
  }
  const data = {};
  if (username !== undefined) data.username = cleanUsername(username);
  if (avatar !== undefined) data.avatar = getAvatar(avatar).id;
  return c.auth.updateUser({ data });
}

// The public profile row, or null (never set a username / tables missing).
export async function getPublicProfile() {
  const c = await client(); if (!c) return null;
  const s = (await c.auth.getSession()).data.session; if (!s) return null;
  const { data, error } = await c.from('profiles').select('username, avatar').eq('id', s.user.id).maybeSingle();
  if (error) return { error };
  return data;
}

// Users who chose a username before the friends feature existed: publish it once.
// Only an explicitly chosen username (metadata.username) — never the email-prefix fallback.
export async function ensurePublicProfile(session) {
  const m = session?.user?.user_metadata || {};
  if (!m.username) return;
  const existing = await getPublicProfile();
  if (existing && !existing.error) return;
  if (existing?.error) return; // tables not set up yet
  const c = await client();
  await upsertPublicProfile(c, session.user.id, { username: m.username, avatar: m.avatar || 'fox' });
}

// ---- friends (all writes go through server functions; see docs/supabase-friends.sql) ----
export async function friendList() {
  const c = await client(); if (!c) return { data: [] };
  return c.rpc('friend_list');
}
// An accepted friend's watched map (the database only returns rows for accepted friends).
export async function friendProgress(id) {
  const c = await client();
  const { data, error } = await c.from('progress').select('ep_id, watched_at').eq('user_id', id);
  return { error, data: Object.fromEntries((data || []).map(r => [r.ep_id, isoToVal(r.watched_at)])) };
}
export async function requestFriend(name) {
  const c = await client();
  return c.rpc('request_friend', { name: cleanUsername(name) });
}
export async function respondFriend(otherId, accept) {
  const c = await client();
  return c.rpc('respond_friend', { other: otherId, accept });
}
export async function removeFriend(otherId) {
  const c = await client();
  return c.rpc('remove_friend', { other: otherId });
}

// ---- live sync (Supabase Realtime) ----
// My progress changes from other devices are applied to localStorage and announced with a
// `shinobi:progress` window event; friends' progress and friendship changes fire `shinobi:friends`.
let _channel = null;
export async function startLiveSync(session) {
  const c = await client(); if (!c || !session || _channel) return;
  const myId = session.user.id;
  _channel = c.channel('live-' + myId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'progress' }, (payload) => {
      const r = applyRemoteChange(loadWatched(), payload, myId);
      if (r.changed) {
        saveWatched(r.watched);
        window.dispatchEvent(new CustomEvent('shinobi:progress'));
      } else if (r.other) {
        // Deletes aren't RLS-filtered by Realtime, so the Friends UI checks this id against its list.
        window.dispatchEvent(new CustomEvent('shinobi:friends', { detail: { userId: r.other } }));
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, (payload) => {
      const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
      if (row && (row.requester === myId || row.addressee === myId)) {
        window.dispatchEvent(new CustomEvent('shinobi:friends', { detail: { relation: true } }));
      }
    })
    .subscribe();
}

const tsToIso = (v) => (typeof v === 'number' ? new Date(v).toISOString() : null);
const isoToVal = (iso) => (iso ? new Date(iso).getTime() : true);

export async function pullAndMerge() {
  const c = await client(); if (!c) return loadWatched();
  const s = (await c.auth.getSession()).data.session; if (!s) return loadWatched();
  // Filter to MY rows explicitly: accepted friends can read each other's progress too.
  const { data, error } = await c.from('progress').select('ep_id, watched_at').eq('user_id', s.user.id);
  if (error) { console.warn('[sync] pull failed', error.message); return loadWatched(); }
  const cloud = {}; for (const row of data) cloud[row.ep_id] = isoToVal(row.watched_at);
  const merged = mergeWatched(loadWatched(), cloud);
  saveWatched(merged);
  const rows = Object.entries(merged).map(([ep_id, v]) => ({ user_id: s.user.id, ep_id, watched_at: tsToIso(v) }));
  if (rows.length) await c.from('progress').upsert(rows);
  return merged;
}

export async function pushWatched(epId, watchedAt) {
  const c = await client(); if (!c) return;
  const s = (await c.auth.getSession()).data.session; if (!s) return;
  await c.from('progress').upsert({ user_id: s.user.id, ep_id: epId, watched_at: tsToIso(watchedAt) });
}
export async function pushUnwatched(epId) {
  const c = await client(); if (!c) return;
  const s = (await c.auth.getSession()).data.session; if (!s) return;
  await c.from('progress').delete().eq('user_id', s.user.id).eq('ep_id', epId);
}
// Reset: removes all my progress from the account. Resolves to an error, or null (also when signed out).
export async function clearCloudProgress() {
  if (!syncEnabled()) return null;
  try {
    const c = await client();
    const s = (await c.auth.getSession()).data.session; if (!s) return null;
    return (await c.from('progress').delete().eq('user_id', s.user.id)).error || null;
  } catch (err) { return err; }
}
