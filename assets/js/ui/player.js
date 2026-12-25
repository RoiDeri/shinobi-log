import { embedEntry } from '../core/embeds.js';
import { EMBED_CREDIT } from '../data/embed-credit.js';

// The embedded video itself. The page around it lives in watch.html + pages/watch.js.

// Sandbox: lets the embedded player run and go fullscreen, but blocks it from opening pop-ups
// or navigating this page away. If a player refuses to load under it, loosen it here.
const SANDBOX = 'allow-scripts allow-same-origin allow-presentation';
const ALLOW = 'autoplay; fullscreen; picture-in-picture; encrypted-media';

const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escText = (t) => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); // text nodes: quotes are fine

// Credit (data/embed-credit.js) applies when the video's host is one of its hosts, or a subdomain.
export function creditApplies(src, credit = EMBED_CREDIT) {
  if (!credit?.text || !Array.isArray(credit.hosts)) return false;
  let host;
  try { host = new URL(src).hostname.toLowerCase(); } catch { return false; }
  return credit.hosts.some(h => host === h || host.endsWith('.' + h));
}
export function creditHtml(src, c = EMBED_CREDIT) {
  if (!creditApplies(src, c)) return '';
  return `<span${c.lang ? ` lang="${esc(c.lang)}"` : ''}${c.dir ? ` dir="${esc(c.dir)}"` : ''}>${escText(c.text)}</span>`;
}

// Shows the episode's video in `frame`. Returns its URL, or null (and an empty frame) if it has none.
// An already-loaded identical video (combined episodes) keeps playing.
export function showVideo(frame, ep) {
  const entry = embedEntry(ep.id);
  if (!entry) { frame.innerHTML = ''; return null; }
  const [aw, ah] = entry.aspect.split('/').map(n => n.trim());
  frame.style.setProperty('--aw', aw);
  frame.style.setProperty('--ah', ah);
  const existing = frame.querySelector('iframe');
  if (existing && existing.src === entry.src) existing.title = ep.title;
  else frame.innerHTML =
    `<iframe src="${esc(entry.src)}" title="${esc(ep.title)}" allow="${ALLOW}" allowfullscreen sandbox="${SANDBOX}" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  return entry.src;
}
