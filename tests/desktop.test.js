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
test('the page copy list covers every page', () => {
  const list = readFileSync(new URL('../desktop/copy-app.mjs', import.meta.url), 'utf8');
  for (const p of ['index', 'tracker', 'watch', 'account', 'friends', 'privacy']) assert.ok(list.includes(`'${p}.html'`), p);
});
