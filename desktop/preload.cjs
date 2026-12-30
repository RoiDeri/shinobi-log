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
// "Auto-skip intro": a switch over the video that does it without a press. The Watch page remembers it.

// In the frame that holds the <video>.
function introInVideo() {
  let intros = [], auto = false, told = '';
  const skipped = new Set(); // not skipped again, so jumping back into an intro to watch it works
  const inDrive = window.parent !== window.top; // Drive lays its controls over this frame, so the button goes in that one
  const button = inDrive ? null : skipButton(skip);
  const autoSwitch = inDrive ? null : autoSkipSwitch(toggleAuto);
  function current() {
    const v = document.querySelector('video');
    return v && v.readyState > 0 ? intros.find(([start, end]) => v.currentTime >= start && v.currentTime < end - 1) : undefined;
  }
  function skip() {
    const now = current();
    if (now) { skipped.add(now); document.querySelector('video').currentTime = now[1]; draw(); }
  }
  function toggleAuto() {
    if (!intros.length) return;
    auto = !auto;
    skipped.clear();
    window.top.postMessage({ shinobiAutoSkip: auto }, '*');
    tick();
  }
  function tick() {
    const now = auto && current(), v = document.querySelector('video');
    for (const intro of skipped) if (v && v.currentTime < intro[0]) skipped.delete(intro); // back before it: it counts again
    if (now && !skipped.has(now) && !v.paused && !v.seeking) skip(); else draw();
  }
  function draw() {
    const on = !!current();
    if (button) { button(on); autoSwitch(auto); return; }
    const state = `${on} ${auto}`;
    if (state !== told) window.parent.postMessage({ shinobiIntro: on, auto }, '*');
    told = state;
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window.top && e.source !== window.parent) return;
    if (e.data === 'shinobi:skip-intro') skip();
    else if (e.data === 'shinobi:toggle-auto-skip') toggleAuto();
    else if (e.source === window.top && Array.isArray(e.data?.shinobiIntros) && !intros.length) {
      intros = e.data.shinobiIntros.filter(p => Array.isArray(p) && p.every(Number.isFinite) && p[1] > p[0]);
      auto = e.data.autoSkip === true;
      if (intros.length) setInterval(tick, 250);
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
  const autoSwitch = autoSkipSwitch(() => video?.postMessage('shinobi:toggle-auto-skip', '*'));
  window.addEventListener('message', (e) => {
    if (typeof e.data?.shinobiIntro !== 'boolean' || e.source?.parent !== window) return;
    video = e.source;
    button(e.data.shinobiIntro);
    autoSwitch(e.data.auto === true);
  });
  document.addEventListener('fullscreenchange', () => { button(); autoSwitch(); });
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
    onPress(b, skip);
  }
  return (next = on) => {
    on = next;
    if (!on) { b?.remove(); return; }
    if (!b) make();
    putInView(b);
  };
}

// Returns set(on). Without an argument it only moves the switch to where it can be seen.
// Like the player's own controls, it shows while the mouse moves over the video and then fades.
function autoSkipSwitch(toggle) {
  let b = null, track, knob, on = false, timer;
  function make() {
    b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    b.style.cssText = 'all:initial;direction:ltr;position:fixed;left:16px;top:52px;z-index:2147483647;display:flex;align-items:center;gap:10px;padding:10px 14px;'
      + 'border-radius:10px;background:rgba(20,16,12,.82);color:#fff;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer;transition:opacity .2s';
    track = document.createElement('span');
    track.style.cssText = 'all:initial;position:relative;width:34px;height:20px;border-radius:10px;cursor:pointer;transition:background .15s';
    knob = document.createElement('span');
    knob.style.cssText = 'all:initial;position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:#fff;cursor:pointer;transition:transform .15s';
    track.append(knob);
    b.append(track, 'Auto-skip intro');
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) b.style.outline = '3px solid #ff7a33'; wake(); });
    b.addEventListener('blur', () => { b.style.outline = ''; wake(); });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // a click must not take the focus: Space would then flip it instead of pausing
    onPress(b, toggle);
    for (const type of ['pointermove', 'pointerdown']) window.addEventListener(type, wake, true);
    wake();
  }
  function wake() {
    clearTimeout(timer);
    b.style.opacity = '1';
    b.style.pointerEvents = 'auto';
    timer = setTimeout(() => {
      if (b.matches(':hover, :focus-visible')) return wake();
      b.style.opacity = '0';
      b.style.pointerEvents = 'none';
    }, 3000);
  }
  return (next) => {
    if (next === undefined && !b) return; // no intro times yet: nothing to switch
    if (!b) make();
    on = next ?? on;
    b.setAttribute('aria-checked', String(on));
    track.style.background = on ? '#d9480f' : '#7d756d';
    knob.style.transform = on ? 'translateX(14px)' : '';
    putInView(b);
  };
}

// Keep a press from also reaching the player, where it would pause the video.
function onPress(b, act) {
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'keydown', 'keyup']) b.addEventListener(type, (e) => e.stopPropagation());
  b.addEventListener('click', (e) => { e.stopPropagation(); if (e.isTrusted) act(); });
}

// In full screen only what is inside the full-screen element can be seen.
function putInView(b) {
  const full = document.fullscreenElement;
  const home = full && !/^(VIDEO|IFRAME)$/.test(full.tagName) ? full : document.body;
  if (b.parentNode !== home) home.append(b);
}
