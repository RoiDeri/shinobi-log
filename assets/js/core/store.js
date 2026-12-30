const KEY_WATCHED  = 'naruto-watched';
const KEY_THEME    = 'naruto-theme';
const KEY_SIDEBAR  = 'naruto-sidebar';
const KEY_REVEALED = 'naruto-revealed-arcs';
const KEY_SKIP     = 'naruto-skip-filler';
const KEY_WIDE     = 'naruto-wide-player';
const KEY_AUTOSKIP = 'naruto-auto-skip-intro';
const KEY_CANON    = 'naruto-canon-only';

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

const flag = (k) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const setFlag = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch {} };
export const getSkipFiller = () => flag(KEY_SKIP);
export const setSkipFiller = (v) => setFlag(KEY_SKIP, v);
export const getCanonOnly = () => flag(KEY_CANON);
export const setCanonOnly = (v) => setFlag(KEY_CANON, v);
export const getWide = () => flag(KEY_WIDE);
export const setWide = (v) => setFlag(KEY_WIDE, v);
export const getAutoSkip = () => flag(KEY_AUTOSKIP);
export const setAutoSkip = (v) => setFlag(KEY_AUTOSKIP, v);
