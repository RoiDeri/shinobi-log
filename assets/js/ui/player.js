import { embedSrc, embedEntry } from '../core/embeds.js';
import { allEpisodes } from '../core/catalog.js';
import { watchUrl } from '../core/links.js';
import { EMBED_CREDIT } from '../data/embed-credit.js';

// In-site player: a native <dialog> with an iframe (16:9 by default, per-episode override) for the episode's embed (see data/embeds.js).
// Pages supply the episode-specific behaviour through callbacks, so this module owns no progress state.
//
// openPlayer(ep, {
//   isWatched(ep)  -> bool        current watched state (for the button label)
//   markWatched(ep)               page marks it watched (storage + sync + its own UI)
//   nextEp(ep)     -> ep | null   next episode in watch order
//   siteUrl(ep)    -> url | null  external episode page, shown as a fallback link
// })

// Sandbox: lets the embedded player run and go fullscreen, but blocks it from opening pop-ups
// or navigating this page away. If a player refuses to load under it, loosen it here.
const SANDBOX = 'allow-scripts allow-same-origin allow-presentation';
const ALLOW = 'autoplay; fullscreen; picture-in-picture; encrypted-media';

const SERIES_LABEL = { naruto: 'Naruto', shippuden: 'Shippuden', movies: 'Movie' };
const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Credit (data/embed-credit.js) applies when the video's host is one of its hosts, or a subdomain.
export function creditApplies(src, credit = EMBED_CREDIT) {
  if (!credit?.text || !Array.isArray(credit.hosts)) return false;
  let host;
  try { host = new URL(src).hostname.toLowerCase(); } catch { return false; }
  return credit.hosts.some(h => host === h || host.endsWith('.' + h));
}
const escText = (t) => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); // text nodes: quotes are fine
const creditHtml = (c) => c?.text
  ? `<span${c.lang ? ` lang="${esc(c.lang)}"` : ''}${c.dir ? ` dir="${esc(c.dir)}"` : ''}>${escText(c.text)}</span>` : '';

let dlg = null;
let current = null;
let opts = {};

function build() {
  dlg = document.createElement('dialog');
  dlg.className = 'player-dialog';
  dlg.setAttribute('aria-labelledby', 'player-title');
  dlg.innerHTML = `
    <div class="player-card">
      <div class="player-head">
        <div class="player-meta">
          <span class="player-kicker" id="player-kicker"></span>
          <h2 id="player-title"></h2>
        </div>
        <button type="button" class="player-close" aria-label="Close player">&times;</button>
      </div>
      <div class="player-frame" id="player-frame"></div>
      <div class="player-info">
      <p class="player-note" id="player-note">Video not loading or showing an error? Open it on the site instead.</p>
      <div class="player-credit" id="player-credit"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M11 10a2.5 2.5 0 1 0 0 4m7-4a2.5 2.5 0 1 0 0 4"/></svg>${creditHtml(EMBED_CREDIT)}</div>
      </div>
      <div class="player-actions">
        <a class="player-btn player-site" id="player-site" target="_blank" rel="noopener noreferrer">Open on site <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>
        <div class="player-spacer"></div>
        <button type="button" class="player-btn" id="player-mark">Mark Watched</button>
        <button type="button" class="player-btn primary" id="player-next">Mark Watched &amp; Next →</button>
      </div>
    </div>`;
  document.body.appendChild(dlg);

  dlg.querySelector('.player-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  // Unload the iframe on close so the video actually stops.
  dlg.addEventListener('close', () => { dlg.querySelector('#player-frame').innerHTML = ''; current = null; });

  dlg.querySelector('#player-mark').addEventListener('click', () => {
    if (!current) return;
    if (!opts.isWatched?.(current)) opts.markWatched?.(current);
    renderButtons();
  });
  dlg.querySelector('#player-next').addEventListener('click', () => {
    if (!current) return;
    if (!opts.isWatched?.(current)) opts.markWatched?.(current);
    const nxt = opts.nextEp?.(current);
    if (nxt && embedSrc(nxt.id)) load(nxt);
    else dlg.close();
  });
}

function renderButtons() {
  const watched = !!opts.isWatched?.(current);
  const mark = dlg.querySelector('#player-mark');
  mark.textContent = watched ? '✓ Watched' : 'Mark Watched';
  mark.disabled = watched;
  const nxt = opts.nextEp?.(current);
  const next = dlg.querySelector('#player-next');
  const nextPlayable = !!(nxt && embedSrc(nxt.id));
  next.innerHTML = nextPlayable
    ? (watched ? 'Next Episode →' : 'Mark Watched &amp; Next →')
    : (watched ? 'Done' : 'Mark Watched &amp; Close');
  next.title = nxt ? `Next: ${nxt.title}${nextPlayable ? '' : ' (no video added)'}` : '';
}

function load(ep) {
  const entry = embedEntry(ep.id);
  if (!entry) return false;
  const { src, aspect } = entry;
  current = ep;
  const label = ep.series === 'movies' ? ep.num : `${SERIES_LABEL[ep.series] || ''} · Episode ${ep.num}`;
  const source = watchUrl(ep, ep.series);
  const combined = source ? allEpisodes().filter(e => e.series === ep.series && watchUrl(e, e.series) === source && embedSrc(e.id) === src).sort((a,b) => a.num-b.num) : [];
  dlg.querySelector('#player-kicker').textContent = combined.length > 1 ? `${label} · Combined video: episodes ${combined[0].num}–${combined.at(-1).num}` : label;
  dlg.querySelector('#player-title').textContent = ep.title;
  const frame = dlg.querySelector('#player-frame');
  const [aw, ah] = aspect.split('/').map(n => n.trim());
  frame.style.setProperty('--aw', aw);
  frame.style.setProperty('--ah', ah);
  const existingFrame = frame.querySelector('iframe');
  if (existingFrame && existingFrame.src === src) existingFrame.title = ep.title;
  else frame.innerHTML =
    `<iframe src="${esc(src)}" title="${esc(ep.title)}" allow="${ALLOW}" allowfullscreen sandbox="${SANDBOX}" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  dlg.querySelector('#player-credit').hidden = !creditApplies(src);
  const site = dlg.querySelector('#player-site');
  const url = opts.siteUrl?.(ep);
  site.hidden = !url;
  dlg.querySelector('#player-note').hidden = !url; // the note points at that link
  if (url) site.href = url;
  renderButtons();
  return true;
}

export function openPlayer(ep, options = {}) {
  opts = options;
  if (!dlg) build();
  if (!load(ep)) return false;
  if (!dlg.open) dlg.showModal();
  return true;
}
