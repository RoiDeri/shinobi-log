// Pure rules for accounts (unit-tested; no browser APIs).
import { cleanUsername } from './sync.js';

export const MIN_PASSWORD = 8;

const MESSAGES = {
  invalid_credentials: 'Wrong email or password. If you never set a password, sign in another way first, then set one on this page.',
  email_not_confirmed: 'Confirm your email first: open the link we sent you, then try again.',
  email_address_not_authorized: 'We can’t send email to that address yet. Use Google on the website or in the Windows app.',
  over_email_send_rate_limit: 'Too many sign-in emails were sent just now. Try again in an hour, or use a password.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  otp_expired: 'That sign-in link has expired or was already used. Send a new one.',
  weak_password: 'That password is too easy to guess. Try a longer one.',
  user_already_exists: 'That email already has an account. Choose Sign in. If you joined with Google, use Continue with Google.',
  PGRST202: 'Deleting accounts isn’t switched on yet. Ask on the GitHub page linked in the privacy policy.',
  signup_disabled: 'New accounts are turned off right now.',
  same_password: 'That is already your password.',
  reauthentication_needed: 'For your safety, sign out and back in, then set the password.',
  email_address_invalid: 'That email address doesn’t look right.',
};
export function authMessage(err) {
  if (MESSAGES[err?.code]) return MESSAGES[err.code];
  // Electron wraps errors that come from the Windows app.
  const text = String(err?.message || '').replace(/^Error invoking remote method '[^']*': (Error: )?/, '');
  if (/failed to fetch|networkerror|load failed|fetch/i.test(text)) return 'Can’t connect. Check your internet and try again.';
  if (/invalid or has expired/i.test(text)) return MESSAGES.otp_expired;
  return text || 'Something went wrong. Try again.';
}

// A failed sign-in link comes back as #error=…&error_code=…; returns a message, or null.
export function linkError(hash) {
  const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  if (!p.get('error') && !p.get('error_code')) return null;
  return authMessage({ code: p.get('error_code'), message: p.get('error_description') || 'That sign-in didn’t work. Try again.' });
}

// Same limits as the profiles table. Returns a message, or null if the name is fine.
export function usernameProblem(v) {
  const name = cleanUsername(v);
  if (name.length < 2) return 'Use at least 2 characters.';
  if (String(v).trim().length > 24) return 'Use 24 characters or fewer.';
  return null;
}

// Invite links: friends.html#add=<username>. Opening one only fills in the form; nothing is sent.
export const inviteHash = (username) => `#add=${encodeURIComponent(username)}`;
export function parseInvite(hash) {
  const m = String(hash || '').match(/^#add=(.+)$/);
  if (!m) return null;
  try { return cleanUsername(decodeURIComponent(m[1])) || null; } catch { return null; }
}
