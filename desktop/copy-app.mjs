// Copies the web app (the same files the website serves) into desktop/app for packaging.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), out = new URL('app/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of ['index.html', 'tracker.html', 'watch.html', 'account.html', 'friends.html', 'privacy.html', 'manifest.webmanifest', 'LICENSE']) cpSync(new URL(f, root), new URL(f, out));
for (const d of ['css', 'dist', 'img']) cpSync(new URL(`assets/${d}/`, root), new URL(`assets/${d}/`, out), { recursive: true });
