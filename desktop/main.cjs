const { app, BrowserWindow, Menu, dialog, ipcMain, screen, session, shell } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { isAuthUrl, isAppUrl, mayLoad, opensInBrowser, waitForCode, usableBounds } = require('./rules.cjs');

const APP_DIR = path.join(__dirname, 'app');
const APP_URL = pathToFileURL(APP_DIR + path.sep).href;
let win = null;

// Size and position from last time.
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function savedWindow() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    return { bounds: usableBounds(s.bounds, screen.getAllDisplays().map(d => d.workArea)), maximized: s.maximized === true };
  } catch { return { bounds: null, maximized: false }; }
}
function saveWindow() {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ bounds: win.getNormalBounds(), maximized: win.isMaximized() })); } catch {}
}

function createWindow() {
  const last = savedWindow();
  win = new BrowserWindow({
    width: 1280, height: 860, ...last.bounds, show: false, minWidth: 380, minHeight: 560,
    title: 'Shinobi Log', backgroundColor: '#fbf6f0', autoHideMenuBar: true,
    icon: path.join(APP_DIR, 'assets/img/icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false,
      nodeIntegrationInSubFrames: true } // only makes the preload run in the player too; pages still get no Node access,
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
  // Shown once the page is drawn, and backed by the page's own colour, so nothing flashes white.
  win.once('ready-to-show', () => { if (last.maximized) win.maximize(); win.show(); });
  win.webContents.on('did-change-theme-color', (_e, color) => { if (color && win) win.setBackgroundColor(color); });
  win.on('close', saveWindow);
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

// New versions come from this project's GitHub releases. They download quietly and install when the app closes.
function startUpdates() {
  if (!app.isPackaged) return;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.on('error', () => {}); // offline, or GitHub unavailable: try again next time
  autoUpdater.on('update-downloaded', async ({ version }) => {
    if (!win) return;
    const { response } = await dialog.showMessageBox(win, {
      type: 'info', title: 'Shinobi Log', message: `Shinobi Log ${version} is ready`,
      detail: 'Restart now to update, or keep going and it will update when you close the app.',
      buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1, noLink: true,
    });
    if (response === 0) autoUpdater.quitAndInstall(true, true);
  });
  autoUpdater.checkForUpdates().catch(() => {});
}

app.setAppUserModelId('io.github.roideri.shinobilog'); // same id as the shortcut, so the taskbar treats them as one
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
    session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !mayLoad(d.url) })); // no ads or trackers
    session.defaultSession.on('will-download', (e) => e.preventDefault()); // the app offers no downloads; players shouldn't either
    createWindow();
    startUpdates();
  });
  app.on('window-all-closed', () => app.quit());
}
