const { app, BrowserWindow, Menu, ipcMain, session, shell } = require('electron');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { isAuthUrl, isAppUrl, opensInBrowser, waitForCode } = require('./rules.cjs');

const APP_DIR = path.join(__dirname, 'app');
const APP_URL = pathToFileURL(APP_DIR + path.sep).href;
let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 560,
    title: 'Shinobi Log', backgroundColor: '#fbf6f0', autoHideMenuBar: true,
    icon: path.join(APP_DIR, 'assets/img/icon-512.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // Links leave for the normal browser; pop-ups opened by a video player are dropped.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (opensInBrowser(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (isAppUrl(url, APP_URL)) return;
    e.preventDefault();
    if (opensInBrowser(url)) shell.openExternal(url);
  });
  win.on('closed', () => { win = null; });
  win.loadFile(path.join(APP_DIR, 'index.html'));
}

// Google refuses to sign people in inside an app window, so it happens in the normal browser.
let cancel = null;
ipcMain.handle('sign-in', async (e, url) => {
  if (!isAppUrl(e.senderFrame.url, APP_URL) || !isAuthUrl(url)) throw new Error('Sign-in address not allowed.');
  cancel?.();
  const wait = waitForCode(http);
  cancel = wait.cancel;
  await wait.ready;
  await shell.openExternal(url);
  const code = await wait.code;
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  return code;
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'View', submenu: [{ role: 'reload' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { role: 'togglefullscreen' }] },
      { role: 'editMenu' },
    ]));
    const allowed = new Set(['fullscreen', 'clipboard-sanitized-write']);
    session.defaultSession.setPermissionRequestHandler((_w, p, done) => done(allowed.has(p)));
    session.defaultSession.on('will-download', (e) => e.preventDefault()); // the app offers no downloads; players shouldn't either
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
