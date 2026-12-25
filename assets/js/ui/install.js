import { isDesktop } from '../core/sync.js';
import { el } from './dom.js';

// Home: ways to get Shinobi Log out of the browser. Hidden when it is already running as an app.
export function initInstall() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  el('get-app').hidden = isDesktop() || standalone;
  const ua = navigator.userAgent;
  el('get-windows').hidden = !/Windows/.test(ua);
  const ios = /iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  el('get-ios').hidden = !ios;
  const btn = el('get-install');
  const update = () => { el('get-app').hidden ||= el('get-windows').hidden && el('get-ios').hidden && btn.hidden; };
  let prompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { // Chrome and Edge, on the website only
    e.preventDefault();
    prompt = e; btn.hidden = false;
    el('get-app').hidden = isDesktop() || standalone;
  });
  btn.addEventListener('click', async () => {
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice;
    prompt = null; btn.hidden = true; update();
  });
  window.addEventListener('appinstalled', () => { el('get-app').hidden = true; });
  update();
}
