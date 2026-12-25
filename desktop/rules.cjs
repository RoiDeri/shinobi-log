// What the desktop app may open, kept apart from Electron so it can be tested (tests/desktop.test.js).
const AUTH_URL = 'https://qspsywyemvgecpmwkfyz.supabase.co/auth/v1/authorize';
const PORT = 8080; // http://localhost:8080/ is in Supabase's Redirect URLs
const RETURN_URL = `http://localhost:${PORT}/`;
// Sites the app itself links to. Anything else (such as an ad's pop-up) is ignored.
const LINK_HOSTS = ['roideri.github.io', 'github.com', 'www.imdb.com', 'shippuden.co.il', 'www.mp4upload.com', 'drive.google.com', 'docs.google.com'];

const parse = (u) => { try { return new URL(u); } catch { return null; } };
function isAuthUrl(url) {
  const u = parse(url);
  return !!u && u.origin + u.pathname === AUTH_URL && u.searchParams.get('provider') === 'google' && u.searchParams.get('redirect_to') === RETURN_URL;
}
const isAppUrl = (url, base) => { const u = parse(url); return !!u && u.protocol === 'file:' && u.href.startsWith(base); };
const opensInBrowser = (url) => { const u = parse(url); return !!u && u.protocol === 'https:' && LINK_HOSTS.includes(u.hostname); };

const page = (title, text) => `<!DOCTYPE html><meta charset="utf-8"><title>Shinobi Log</title><body style="font:18px system-ui;max-width:32em;margin:20vh auto;padding:0 20px;background:#fbf6f0;color:#221a14"><h1>${title}</h1><p>${text}</p>`;

// Listens on this computer only, for one sign-in, then stops.
function waitForCode(http, { port = PORT, timeout = 5 * 60e3 } = {}) {
  let finish, fail, timer;
  const code = new Promise((res, rej) => { finish = res; fail = rej; });
  code.catch(() => {});
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, RETURN_URL), got = u.searchParams.get('code');
    if (u.pathname !== '/' || (!got && !u.searchParams.has('error'))) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', connection: 'close' })
      .end(got ? page('Almost done', 'Go back to the Shinobi Log app. You can close this tab.') : page('Sign-in didn’t finish', 'Go back to the Shinobi Log app and try again.'));
    stop();
    if (got) finish(got); else fail(new Error('Google sign-in was cancelled. Try again.'));
  });
  const stop = () => { clearTimeout(timer); server.close(); };
  const ready = new Promise((res, rej) => {
    server.once('error', () => rej(new Error('Another program is using port 8080. Close it, or sign in with a password.')));
    server.listen(port, 'localhost', res);
  });
  timer = setTimeout(() => { stop(); fail(new Error('Google sign-in timed out. Try again.')); }, timeout);
  ready.catch(() => clearTimeout(timer));
  return { ready, code, port: () => server.address()?.port, cancel: () => { stop(); fail(new Error('Google sign-in was restarted.')); } };
}
// A saved window position is only used if enough of it is still on a connected screen.
function usableBounds(b, screens) {
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width < 380 || b.height < 560) return null;
  const seen = screens.some(s => Math.min(b.x + b.width, s.x + s.width) - Math.max(b.x, s.x) >= 200
    && b.y >= s.y - 10 && b.y <= s.y + s.height - 100);
  return seen ? { x: b.x, y: b.y, width: b.width, height: b.height } : null;
}
// Everything the app loads comes from these sites (subdomains included). All other requests are refused,
// which removes the video players' ads and trackers without having to know each ad site's name.
const LOAD_HOSTS = ['qspsywyemvgecpmwkfyz.supabase.co', 'mp4upload.com',
  // Fonts, and the Google Drive player
  'google.com', 'gstatic.com', 'googleapis.com', 'googleusercontent.com', 'googlevideo.com', 'ytimg.com', 'youtube.com'];
function mayLoad(url) {
  const u = parse(url);
  if (!u) return false;
  if (!['http:', 'https:', 'ws:', 'wss:'].includes(u.protocol)) return true; // the app's own files, data: and blob:
  return ['https:', 'wss:'].includes(u.protocol) && LOAD_HOSTS.some(h => u.hostname === h || u.hostname.endsWith('.' + h));
}
module.exports = { mayLoad, usableBounds, isAuthUrl, isAppUrl, opensInBrowser, waitForCode, RETURN_URL, LINK_HOSTS };
