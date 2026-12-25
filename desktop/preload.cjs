// Runs before any page's own code, in the app's pages and in the video player inside them.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

if (location.protocol === 'file:' && window === window.top) {
  // The only thing the app's pages can ask for: run Google sign-in in the normal browser.
  contextBridge.exposeInMainWorld('shinobiDesktop', { signIn: (url) => ipcRenderer.invoke('sign-in', url) });
} else if (/(^|\.)mp4upload\.com$/.test(location.hostname)) {
  // The ad cover over the player, shown before playing and on every pause. The second rule catches it
  // under another name: only the player itself belongs in its wrapper.
  webFrame.insertCSS('#m4ov, #m4w > :not(video-player) { display: none !important; }', { cssOrigin: 'user' });
}
