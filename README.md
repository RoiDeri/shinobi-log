# Shinobi Log

A watch tracker for **Naruto**, **Naruto Shippuden** and the **movies**, all in one
chronological order. Tick off episodes as you go, see what's next, and, if you like, watch
alongside your friends.

> Unofficial fan project. Not affiliated with Masashi Kishimoto, Shueisha, Studio Pierrot or
> any streaming service. No video is hosted here.

## Install

### Windows (recommended)

1. **[Download Shinobi Log](https://github.com/RoiDeri/shinobi-log/releases/latest/download/Shinobi-Log-Setup.exe)** (113 MB).
   If your browser warns that the file isn't commonly downloaded, choose **Keep**.
2. Open the downloaded file. If a blue "Windows protected your PC" window appears, choose **More info**, then
   **Run anyway**. It appears because the app isn't signed with a paid certificate.
3. That's it. Shinobi Log opens by itself and adds a desktop shortcut. It updates itself from then on.

To remove it, go to **Windows Settings → Apps → Installed apps → Shinobi Log → Uninstall**.

### Phone, Mac or anything else

Open **<https://roideri.github.io/shinobi-log/>**. Nothing to download.

- **iPhone or iPad:** open the Share menu and choose **Add to Home Screen**.
- **Android:** open the browser menu and choose **Install app** or **Add to Home screen**.

### Add your friends (optional)

1. Choose **Sign in** at the top right, then **Create account** or **Continue with Google**.
2. Open **Friends** and add someone by username, or choose **Copy invite link** and send it to them.

### If something doesn't work

- **Videos keep loading and never start:** the network is probably blocking them, which is common at work or
  school. Try another connection, such as a phone hotspot. (Most videos stream over port 183.)
- **Ads in the video player:** the Windows app removes them. In a browser, use an ad blocker.
- **Forgot your password:** it can't be reset by email yet, so keep it somewhere safe.

<details>
<summary>Use it from a ZIP, without installing</summary>

[Download the ZIP](https://github.com/RoiDeri/shinobi-log/archive/refs/heads/master.zip), extract all of it, and
double-click `index.html`. Progress is saved in the browser you open it with. Google sign-in doesn't work in this
version: use an email and password, or set a password on the website's Account page first.

</details>

## Features

- **One watch order.** All 720 episodes plus the 11 films, with each film slotted in where it
  fits the story.
- **Arcs, filler and canon.** Episodes are grouped into arcs (badged canon, mixed or filler) and
  each episode is marked canon or filler. There's a "no filler" view and an estimate of how much
  time skipping filler saves.
- **Spoiler-safe.** Arc names are blurred until you tap to reveal them.
- **Home dashboard.** Continue-watching card, overall progress, watch pace and a projected
  finish date. Switch on **Canon only** to leave filler out of every percentage. Of the films, only *The Last* counts
  as canon.
- **IMDb ratings** per episode, linking to IMDb.
- **Light and dark themes.**
- **Installable and offline (PWA).** Add it to your home screen; it works without a connection.
- **Optional account** (Google, an emailed link, or a password) to sync progress live across devices.
- **Profile and friends.** Pick a username and an animal ninja (original art), add friends, and see their
  progress update live. Home shows what they watched lately and the next episode for you both.
- **Watch page.** Every episode with a video plays in the app, with the arc's episode list beside it,
  previous/next, "Mark watched & next", a wide player and an option to skip filler. Shortcuts: `N` next,
  `P` previous, `W` watched, `T` wide player. See [Player embeds](#player-embeds).
- **Skip intro.** In the Windows app, a button (or `S`) jumps past the opening song. The "Auto-skip intro"
  switch at the top of the video (move the mouse to see it) does it for you every time. The times are set per episode (a few Shippuden episodes are still missing).
  A website can't control another site's player, so there the Watch page shows when the intro ends instead.
- **Search.** Find any episode in the tracker by title or number.

Your progress is saved in the browser (`localStorage`) first. Signing in only adds syncing on top.

## Changing the code

It's a static site: plain HTML, CSS and JavaScript, with no framework and no server of its own.

The pages load the ready-made files in `assets/dist/`, which are built from `assets/js/`. After
editing anything in `assets/js/`, rebuild and commit both (needs Node 18.17 or newer):

```
npm install
npm run build
```

> On the hosted version a service worker caches the app. Bump `CACHE` in `sw.js` when you publish
> a change.

### The Windows app

`desktop/` wraps the same pages in Electron. Build it with `cd desktop && npm install && npm run dist`. To release
a version, raise `version` in `desktop/package.json`, build, and attach the setup file, its `.blockmap` and
`latest.yml` from `desktop/dist` to a new GitHub release. Installed copies then update themselves.

## Tests

The logic modules (watch order, stats, storage, sync merge, links, embeds) are unit-tested with
Node's built-in test runner, no dependencies. They also fail if `assets/dist/` is out of date:

```
npm test
```

## Deploy (GitHub Pages)

The site is served straight from the repo, and every path is relative, so it works from a
`/<repo>/` subfolder.

1. Push to GitHub.
2. **Settings → Pages → Build and deployment:** Source *Deploy from a branch*, branch `master`,
   folder `/ (root)`.
3. The site goes up at `https://<user>.github.io/<repo>/`.

`404.html` redirects old `Home.html` / `Tracker.html` links to the right page, and `.nojekyll`
stops Pages from processing the files.

## Accounts, sync and friends (optional)

With `assets/js/config.js` empty, the app is **fully local**: no login screen and no network
calls. To turn on accounts:

1. Follow [`docs/supabase-setup.md`](docs/supabase-setup.md). It covers creating the project,
   auth providers, redirect URLs (localhost plus your Pages URL), and the `progress` table.
2. Run [`docs/supabase-friends.sql`](docs/supabase-friends.sql) for friends and live updates.
3. Put your project URL and **anon** key in `assets/js/config.js`, then run `npm run build`.

The anon key is meant to be public; row-level security protects the data. Never put the
`service_role` key in this file.

> **Forking?** `config.js` in this repo points at the original project's Supabase. Replace it
> with your own project's values, or clear both to run local-only. List your site's address in
> `AUTH_RETURN_URLS` there to offer Google sign-in, then run `npm run build`.

## Player embeds

`assets/js/data/embeds.js` maps every episode id (`naruto-<N>`, `shippuden-<N>`, `movie-<N>`) to
its video:

- an `https` embed URL, a pasted `<iframe>` snippet, or `{ src, aspect: '4:3' }` → a ▶ Play
  button that opens it, sandboxed, on the Watch page (`watch.html#<episode id>`);
- `null` → the source site has no video for that episode, so the row shows no Play button and
  no outside link (it would 404). Progress tracking works as normal.

An id that isn't in the map at all keeps its regular outside watch link.

Episodes that share one combined video on the source site share the same URL. The site shows them
as one line ("22–23"), ticked together; progress still counts each episode. The credit line under the player comes from
`assets/js/data/embed-credit.js` (set it to `null` to hide it).

### Intro times

`assets/js/data/intros.js` holds where the opening song starts and ends in each video. The times were measured from
these exact videos, so if you replace a video, measure its intro again or remove its entry. The button and the auto-skip switch are in
`desktop/preload.cjs`.

### Refreshing the list

`scripts/import_embeds.py` rebuilds `embeds.js` from the episode pages. For each page it checks
the page title and the video's title against the episode before accepting a link. Links added by
hand are kept and labelled as such. It writes a summary to `embed-import-report.json`.

- **On GitHub:** Actions → *Import verified episodes and movies* → *Run workflow*.
- **Locally:** `python3 scripts/import_embeds.py` (needs Python 3.10+ and Node). Its own tests:
  `python3 -m unittest discover -s scripts -p 'test_import_embeds.py'`.

## Project layout

```
index.html, tracker.html,     pages (home dashboard, full tracker,
watch.html                    player)
404.html, sw.js, manifest     Pages fallback, service worker, PWA manifest
assets/css/app.css            all styles (tokens from DESIGN.md)
assets/js/data/               episodes, arcs (single source of truth), ratings, avatars, embeds, intros, credit
assets/js/core/               store, catalog (watch order), stats, links, sync, friends, embeds
assets/js/ui/                 theme, session (account button, badge, sync), player
assets/js/pages/              per-page entry points
assets/js/vendor/supabase.js  vendored supabase-js
assets/dist/                  built files the pages load (generated, don't edit)
docs/                         Supabase setup + SQL
scripts/                      build script, embed importer and its tests
tests/                        node --test suites
DESIGN.md                     design system (colours, type, spacing)
```

### localStorage keys

Existing users' progress lives under these keys. Don't rename them:
`naruto-watched`, `naruto-theme`, `naruto-sidebar`, `naruto-revealed-arcs`, `naruto-auth-choice`,
`naruto-skip-filler`, `naruto-wide-player`, `naruto-canon-only`.

## License

[MIT](LICENSE) © RoiDeri
