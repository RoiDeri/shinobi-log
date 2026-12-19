import { EMBEDS } from '../data/embeds.js';

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// Resolve an episode's embed entry to a safe https URL, or null. Accepts a URL or an <iframe> snippet.
function resolveSrc(v) {
  if (typeof v !== 'string') return null;
  v = v.trim();
  if (!v) return null;
  if (/^<iframe/i.test(v)) {
    const m = v.match(/\ssrc\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!m) return null;
    v = decode((m[2] ?? m[3] ?? m[4] ?? '').trim());
  }
  try {
    const u = new URL(v);
    return u.protocol === 'https:' ? u.href : null;
  } catch { return null; }
}

function parseAspect(a) {
  const m = typeof a === 'string' && a.trim().match(/^(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)$/i);
  return m && +m[1] > 0 && +m[2] > 0 ? `${m[1]} / ${m[2]}` : '16 / 9';
}

// Entry may be a string (URL or <iframe> snippet) or { src, aspect: '4:3' }. Returns { src, aspect } or null.
export function embedEntry(id, map = EMBEDS) {
  const v = map && map[id];
  if (v == null) return null;
  const raw = typeof v === 'object' ? v.src : v;
  const src = resolveSrc(raw);
  if (!src) return null;
  return { src, aspect: parseAspect(typeof v === 'object' ? v.aspect : null) };
}

export function embedSrc(id, map = EMBEDS) { const e = embedEntry(id, map); return e ? e.src : null; }
export const hasEmbed = (id, map = EMBEDS) => embedSrc(id, map) !== null;
// An explicit `null` entry means the source site has no video for this episode (its page 404s).
// A missing key just means "no embed added", and the normal watch link still applies.
export const isUnavailable = (id, map = EMBEDS) =>
  !!map && Object.prototype.hasOwnProperty.call(map, id) && map[id] === null;
