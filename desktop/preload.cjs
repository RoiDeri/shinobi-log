// Runs before any page's own code, in the app's pages and in the video player inside them.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

if (location.protocol === 'file:' && window === window.top) {
  // The only thing the app's pages can ask for: run Google sign-in in the normal browser.
  contextBridge.exposeInMainWorld('shinobiDesktop', { signIn: (url) => ipcRenderer.invoke('sign-in', url) });
} else if (/(^|\.)mp4upload\.com$/.test(location.hostname)) {
  // The ad cover over the player, shown before playing and on every pause. The second rule catches it
  // under another name: only the player itself belongs in its wrapper.
  webFrame.insertCSS('#m4ov, #m4w > :not(video-player) { display: none !important; }', { cssOrigin: 'user' });
  // The browser's focus ring around the whole picture after a key press (arrows, Space). Buttons keep theirs.
  webFrame.insertCSS('media-container:focus, media-container video:focus { outline: none !important; }', { cssOrigin: 'user' });
}
if (window !== window.top) {
  if (/(^|\.)mp4upload\.com$|^youtube\.googleapis\.com$/.test(location.hostname)) introInVideo();
  else if (/^(drive|docs)\.google\.com$/.test(location.hostname)) introAroundVideo();
}

// "Skip intro": a button over the video while its intro plays, and the S key.
// The Watch page supplies the times (assets/js/data/intros.js) as [[start, end], ...] in seconds.

// In the frame that holds the <video>.
function introInVideo() {
  let intros = [], shown = false;
  const inDrive = window.parent !== window.top; // Drive lays its controls over this frame, so the button goes in that one
  const button = inDrive ? null : skipButton(skip);
  function current() {
    const v = document.querySelector('video');
    return v && v.readyState > 0 ? intros.find(([start, end]) => v.currentTime >= start && v.currentTime < end - 1) : undefined;
  }
  function skip() {
    const now = current();
    if (now) { document.querySelector('video').currentTime = now[1]; draw(); }
  }
  function draw() {
    const on = !!current();
    if (button) button(on);
    else if (on !== shown) window.parent.postMessage({ shinobiIntro: on }, '*');
    shown = on;
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window.top && e.source !== window.parent) return;
    if (e.data === 'shinobi:skip-intro') skip();
    else if (e.source === window.top && Array.isArray(e.data?.shinobiIntros) && !intros.length) {
      intros = e.data.shinobiIntros.filter(p => Array.isArray(p) && p.every(Number.isFinite) && p[1] > p[0]);
      if (intros.length) setInterval(draw, 250);
    }
  });
  onS(skip);
  window.top.postMessage('shinobi:player-ready', '*');
}

// In Google Drive's page around that frame.
function introAroundVideo() {
  let video = null;
  const skip = () => video?.postMessage('shinobi:skip-intro', '*');
  const button = skipButton(skip);
  window.addEventListener('message', (e) => {
    if (typeof e.data?.shinobiIntro !== 'boolean' || e.source?.parent !== window) return;
    video = e.source;
    button(e.data.shinobiIntro);
  });
  document.addEventListener('fullscreenchange', () => button());
  onS(skip);
}

function onS(skip) {
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.altKey && !e.metaKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) skip();
  });
}

// Returns show(on). Without an argument it only moves the button to where it can be seen.
function skipButton(skip) {
  let b = null, on = false;
  function make() {
    b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Skip intro';
    b.title = 'Shortcut: S';
    b.style.cssText = 'all:initial;position:fixed;right:24px;bottom:120px;z-index:2147483647;padding:12px 20px;border-radius:10px;'
      + 'background:#fff;color:#221a12;font:700 16px/1.2 system-ui,sans-serif;cursor:pointer;pointer-events:auto;box-shadow:0 2px 12px rgba(0,0,0,.45)';
    b.addEventListener('focus', () => { b.style.outline = '3px solid #ff7a33'; });
    b.addEventListener('blur', () => { b.style.outline = ''; });
    // Keep the press from also reaching the player, where it would pause the video.
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'keydown', 'keyup']) b.addEventListener(type, (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); if (e.isTrusted) skip(); });
  }
  return (next = on) => {
    on = next;
    if (!on) { b?.remove(); return; }
    if (!b) make();
    // In full screen only what is inside the full-screen element can be seen.
    const full = document.fullscreenElement;
    const home = full && !/^(VIDEO|IFRAME)$/.test(full.tagName) ? full : document.body;
    if (b.parentNode !== home) home.append(b);
  };
}
