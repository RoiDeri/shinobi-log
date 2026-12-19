import { getTheme, setTheme } from '../core/store.js';

const THEME_COLOR = { light: '#fbf6f0', dark: '#15110d' };
function syncThemeColor(isDark) {
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = isDark ? THEME_COLOR.dark : THEME_COLOR.light;
}

export function initTheme(labelEl) {
  syncThemeColor(getTheme() === 'dark');
  if (getTheme() === 'dark') {
    document.documentElement.classList.add('dark');
    if (labelEl) labelEl.textContent = 'Light';
  }
}

export function wireThemeToggle(btnEl, labelEl) {
  if (!btnEl) return;
  btnEl.addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark');
    if (labelEl) labelEl.textContent = isDark ? 'Light' : 'Dark';
    setTheme(isDark ? 'dark' : 'light');
    syncThemeColor(isDark);
  });
}
