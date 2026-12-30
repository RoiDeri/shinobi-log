import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import rules from '../desktop/rules.cjs';
import { SUPABASE_URL, AUTH_RETURN_URLS } from '../assets/js/config.js';

const auth = (o = {}) => `${o.base || SUPABASE_URL}/auth/v1/authorize?${new URLSearchParams({ provider: 'google', redirect_to: rules.RETURN_URL, ...o.q })}`;
test('the Windows app only opens its own Google sign-in address', () => {
  assert.equal(rules.isAuthUrl(auth()), true);
  for (const bad of [auth({ base: 'https://evil.example' }), auth({ q: { redirect_to: 'https://evil.example/' } }), 'file:///C:/x.exe', 'nope']) assert.equal(rules.isAuthUrl(bad), false, bad);
  assert.ok(AUTH_RETURN_URLS.includes(rules.RETURN_URL));
});
test('links: known sites open in the browser, everything else is ignored', () => {
  assert.equal(rules.opensInBrowser('https://www.imdb.com/title/tt1/'), true);
  for (const bad of ['https://ads.example/', 'http://github.com/', 'file:///C:/x.exe', 'ms-settings:x', '']) assert.equal(rules.opensInBrowser(bad), false, bad);
  assert.equal(rules.isAppUrl('file:///C:/app/index.html', 'file:///C:/app/'), true);
  assert.equal(rules.isAppUrl('file:///C:/other/x.html', 'file:///C:/app/'), false);
});
test('sign-in code is received once; a cancelled sign-in is reported', async () => {
  const a = rules.waitForCode(http, { port: 0 }); await a.ready;
  const at = `http://localhost:${a.port()}`;
  assert.equal((await fetch(`${at}/favicon.ico`)).status, 404);
  assert.match(await (await fetch(`${at}/?code=abc`)).text(), /Go back/);
  assert.equal(await a.code, 'abc');
  const b = rules.waitForCode(http, { port: 0 }); await b.ready;
  await fetch(`http://localhost:${b.port()}/?error=access_denied`);
  await assert.rejects(b.code, /cancelled/);
});
test('a saved window position off every screen is not used', () => {
  const screens = [{ x: 0, y: 0, width: 1536, height: 816 }], b = { x: 100, y: 50, width: 1280, height: 700 };
  assert.deepEqual(rules.usableBounds(b, screens), b);
  for (const bad of [{ ...b, x: 3000 }, { ...b, y: -500 }, { ...b, width: 10 }, { x: 1 }, null]) assert.equal(rules.usableBounds(bad, screens), null);
});
test('the app icon has transparent corners', () => {
  assert.equal(readFileSync(new URL('../assets/img/icon-512.png', import.meta.url))[25], 6); // PNG colour type: RGB + alpha
});
test('ads are refused, the app and its players are not', () => {
  for (const ok of ['file:///C:/app/index.html', 'blob:https://www.mp4upload.com/1', 'https://www.mp4upload.com/embed-a.html', 'https://a2.mp4upload.com:183/d/x/video.mp4',
    'wss://qspsywyemvgecpmwkfyz.supabase.co/realtime/v1', 'https://drive.google.com/file/d/x/preview', 'https://fonts.gstatic.com/a.woff2']) assert.equal(rules.mayLoad(ok), true, ok);
  for (const ad of ['https://ads.example/a.js', 'https://notmp4upload.com/a.js', 'https://mp4upload.com.ads.example/', 'https://www.googletagmanager.com/gtag/js', 'http://www.mp4upload.com/', 'nope']) assert.equal(rules.mayLoad(ad), false, ad);
});
test('every video host is allowed to load', () => {
  const data = readFileSync(new URL('../assets/js/data/embeds.js', import.meta.url), 'utf8');
  const hosts = new Set([...data.matchAll(/https:\/\/([^/"']+)/g)].map(m => m[1]));
  assert.ok(hosts.size);
  for (const h of hosts) assert.equal(rules.mayLoad(`https://${h}/x`), true, h);
});
test('only the app’s own pages can ask for sign-in; the player only gets the ad cover hidden and intro times', () => {
  const code = readFileSync(new URL('../desktop/preload.cjs', import.meta.url), 'utf8');
  const run = (href, top) => {
    const got = { on: {}, sent: [] }, window = { addEventListener: (type, fn) => { got.on[type] = fn; } }; window.top = top ? window : { postMessage: (m) => got.sent.push(m) };
    const electron = { contextBridge: { exposeInMainWorld: (k) => { got.api = k; } }, ipcRenderer: {}, webFrame: { insertCSS: (css) => { got.css = (got.css || '') + css; } } };
    new Function('require', 'location', 'window', 'document', code)(() => electron, new URL(href), window, { addEventListener() {} });
    return got;
  };
  assert.equal(run('file:///C:/app/index.html', true).api, 'shinobiDesktop');
  assert.match(run('https://www.mp4upload.com/embed-a.html', false).css, /#m4ov/);
  assert.match(run('https://www.mp4upload.com/embed-a.html', false).css, /media-container:focus[^}]*outline: none/); // no ring around the video in full screen
  for (const [u, t] of [['https://www.mp4upload.com/embed-a.html', false], ['https://evil.example/', false], ['file:///C:/app/index.html', false]]) assert.equal(run(u, t).api, undefined, u);
  assert.equal(run('https://drive.google.com/file/d/x/preview', false).css, undefined);
  for (const u of ['https://www.mp4upload.com/embed-a.html', 'https://youtube.googleapis.com/embed/']) assert.deepEqual(run(u, false).sent, ['shinobi:player-ready'], u);
  for (const u of ['https://evil.example/', 'https://mp4upload.com.evil.example/', 'file:///C:/app/index.html']) assert.deepEqual(run(u, false).sent, [], u);
  assert.deepEqual(run('https://www.mp4upload.com/embed-a.html', true).sent, []);
});
test('auto-skip jumps past an intro played into, not one gone back to; it can be switched while watching and is off unless asked for', () => {
  const code = readFileSync(new URL('../desktop/preload.cjs', import.meta.url), 'utf8');
  const start = (autoSkip) => { // the video frame inside Google Drive's page: it draws nothing itself
    const top = { sent: [], postMessage: (m) => top.sent.push(m) }, parent = { sent: [], postMessage: (m) => parent.sent.push(m) };
    const video = { readyState: 4, paused: false, seeking: false, currentTime: 0 }, on = {}; let tick;
    const window = { top, parent, addEventListener: (type, fn) => { on[type] = fn; } };
    const electron = { webFrame: { insertCSS() {} } };
    new Function('require', 'location', 'window', 'document', 'setInterval', code)(() => electron, new URL('https://youtube.googleapis.com/embed/'), window, { querySelector: () => video }, (fn) => { tick = fn; });
    on.message({ source: top, data: { shinobiIntros: [[60, 150], [1460, 1550]], autoSkip } });
    return { video, top, parent, say: (data, source = parent) => on.message({ source, data }), at: (t) => { video.currentTime = t; tick(); return video.currentTime; } };
  };
  const a = start(true);
  assert.equal(a.at(59), 59);
  assert.equal(a.at(60.2), 150);
  assert.equal(a.at(70), 70);       // went back on purpose: left alone
  assert.equal(a.at(30), 30);
  assert.equal(a.at(60.2), 150);    // played into it again from before
  assert.equal(a.at(1461), 1550);   // the second episode in the same video
  const b = start(undefined);
  assert.equal(b.at(61), 61);
  b.say('shinobi:toggle-auto-skip', {}); // not from the player's own page
  assert.equal(b.video.currentTime, 61);
  b.say('shinobi:toggle-auto-skip');
  assert.equal(b.video.currentTime, 150); // switched on during the intro
  assert.deepEqual(b.top.sent.at(-1), { shinobiAutoSkip: true });
  assert.deepEqual(b.parent.sent.at(-1), { shinobiIntro: false, auto: true });
  b.say('shinobi:toggle-auto-skip');
  assert.deepEqual(b.top.sent.at(-1), { shinobiAutoSkip: false });
  assert.equal(b.at(1461), 1461);
  const c = start(true); c.video.paused = true;
  assert.equal(c.at(61), 61);       // not while paused
});
test('the page copy list covers every page', () => {
  const list = readFileSync(new URL('../desktop/copy-app.mjs', import.meta.url), 'utf8');
  for (const p of ['index', 'tracker', 'watch', 'account', 'friends', 'privacy']) assert.ok(list.includes(`'${p}.html'`), p);
});
