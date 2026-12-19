// Original ninja-themed circular avatars (no copyrighted character art).
// Each is a solid-colour disc + a simple white glyph. `icon` is inner SVG for a 100x100 viewBox.
export const AVATARS = [
  { id: 'fox',      label: 'Fox',       color: '#e86018', icon: '<path d="M22 22l20 16h16l20-16-3 30c-2 14-12 24-25 28-13-4-23-14-25-28z" fill="#fff"/><circle cx="40" cy="53" r="4" fill="#e86018"/><circle cx="60" cy="53" r="4" fill="#e86018"/><path d="M45 66h10l-5 6z" fill="#e86018"/>' },
  { id: 'shuriken', label: 'Shuriken',  color: '#6c7682', icon: '<path d="M50 20l7 23 23 7-23 7-7 23-7-23-23-7 23-7z" fill="#fff"/><circle cx="50" cy="50" r="5" fill="#6c7682"/>' },
  { id: 'kunai',    label: 'Kunai',     color: '#2d333b', icon: '<path d="M50 24l7 34-7 10-7-10z" fill="#fff"/><rect x="45" y="60" width="10" height="4" rx="2" fill="#fff"/><path d="M50 64v12" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="78" r="4" fill="none" stroke="#fff" stroke-width="3"/>' },
  { id: 'swirl',    label: 'Spiral',    color: '#cf5a4f', icon: '<path d="M50 28a22 22 0 1 1-20 31 15 15 0 1 1 27-9 8 8 0 1 1-12 6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' },
  { id: 'leaf',     label: 'Leaf',      color: '#2f9e5b', icon: '<path d="M66 32C44 34 32 48 32 66c20 2 36-10 36-34z" fill="#fff"/><path d="M40 60l18-18" stroke="#2f9e5b" stroke-width="3" stroke-linecap="round"/>' },
  { id: 'flame',    label: 'Flame',     color: '#d9821a', icon: '<path d="M50 22c10 12 4 18 8 24 3-3 4-7 4-7 6 8 6 14 6 18a18 18 0 1 1-36 0c0-10 8-16 10-24 2 6 5 8 8 8-4-9 2-15-10-19z" fill="#fff"/>' },
  { id: 'mask',     label: 'Mask',      color: '#3d7fb0', icon: '<path d="M26 44c16-4 32-4 48 0l-4 20a24 24 0 0 1-40 0z" fill="#fff"/><path d="M30 52h40M30 60h40" stroke="#3d7fb0" stroke-width="2.4"/>' },
  { id: 'moon',     label: 'Moon',      color: '#6a62b0', icon: '<path d="M58 26a26 26 0 1 0 0 48 20 20 0 0 1 0-48z" fill="#fff"/>' },
  { id: 'bolt',     label: 'Bolt',      color: '#2f9ea0', icon: '<path d="M54 22L32 54h14l-6 24 24-34H50z" fill="#fff"/>' },
  { id: 'eye',      label: 'Eye',       color: '#b5820e', icon: '<path d="M22 50c10-14 46-14 56 0-10 14-46 14-56 0z" fill="#fff"/><circle cx="50" cy="50" r="9" fill="#b5820e"/><circle cx="50" cy="50" r="3.4" fill="#fff"/>' },
  { id: 'scroll',   label: 'Scroll',    color: '#9a5b3b', icon: '<rect x="30" y="30" width="40" height="40" rx="5" fill="#fff"/><path d="M38 42h24M38 50h24M38 58h16" stroke="#9a5b3b" stroke-width="3" stroke-linecap="round"/>' },
  { id: 'star',     label: 'Star',      color: '#c0405a', icon: '<path d="M50 24l7 16 18 2-13 12 4 18-16-9-16 9 4-18-13-12 18-2z" fill="#fff"/>' },
];

const byId = Object.fromEntries(AVATARS.map(a => [a.id, a]));
export const DEFAULT_AVATAR = 'fox';

export function getAvatar(id) { return byId[id] || byId[DEFAULT_AVATAR]; }

// Returns an <svg> string for the given avatar id at a pixel size.
export function avatarSvg(id, size = 36) {
  const a = getAvatar(id);
  return `<svg class="avatar-svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${a.label} avatar">`
    + `<circle cx="50" cy="50" r="50" fill="${a.color}"/>${a.icon}</svg>`;
}
