const KEY_WATCHED  = 'naruto-watched';
const KEY_THEME    = 'naruto-theme';
const KEY_SIDEBAR  = 'naruto-sidebar';
const KEY_REVEALED = 'naruto-revealed-arcs';

// Pure: tolerant parse. Preserves both legacy `true` and timestamp values.
export function parseWatched(raw) {
  try {
    const o = JSON.parse(raw || '{}');
    return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  } catch { return {}; }
}

export function loadWatched()   { return parseWatched(localStorage.getItem(KEY_WATCHED)); }
export function saveWatched(w)  { try { localStorage.setItem(KEY_WATCHED, JSON.stringify(w)); } catch {} }

export function getTheme()      { return localStorage.getItem(KEY_THEME); }
export function setTheme(t)     { try { localStorage.setItem(KEY_THEME, t); } catch {} }

export function getSidebar()    { return localStorage.getItem(KEY_SIDEBAR); }
export function setSidebar(v)   { try { localStorage.setItem(KEY_SIDEBAR, v ? '1' : '0'); } catch {} }

export function loadRevealed()  { return parseWatched(localStorage.getItem(KEY_REVEALED)); }
export function saveRevealed(o) { try { localStorage.setItem(KEY_REVEALED, JSON.stringify(o)); } catch {} }
