# Shinobi Log

A watch tracker for **Naruto**, **Naruto Shippuden** and the **movies**, all in one
chronological order. Tick off episodes as you go, see what's next, and, if you like, watch
alongside your friends.

It's a static site: plain HTML, CSS and JavaScript. No framework, nothing to set up, no
server of its own. Download it and open `index.html`. It runs fully in your browser, and cloud sync is optional.

> Unofficial fan project. Not affiliated with Masashi Kishimoto, Shueisha, Studio Pierrot or
> any streaming service. No video is hosted here.

## Features

- **One watch order.** All 720 episodes plus the 11 films, with each film slotted in where it
  fits the story.
- **Arcs, filler and canon.** Episodes are grouped into arcs (badged canon, mixed or filler) and
  each episode is marked canon or filler. There's a "no filler" view and an estimate of how much
  time skipping filler saves.
- **Spoiler-safe.** Arc names are blurred until you tap to reveal them.
- **Home dashboard.** Continue-watching card, overall progress, watch pace and a projected
  finish date.
- **IMDb ratings** per episode, linking to IMDb.
- **Light and dark themes.**
- **Installable and offline (PWA).** Add it to your home screen; it works without a connection.
- **Optional account** (Google, an emailed link, or a password) to sync progress live across devices.
- **Profile and friends.** Pick a username and an animal ninja (original art), add friends, and see their
  progress update live. Home shows what they watched lately and the next episode for you both.
- **Watch page.** Every episode with a video plays in the app, with the arc's episode list beside it,
  previous/next, "Mark watched & next", a wide player and an option to skip filler. Shortcuts: `N` next,
  `P` previous, `W` watched, `T` wide player. See [Player embeds](#player-embeds).
- **Search.** Find any episode in the tracker by title or number.

Your progress is saved in the browser (`localStorage`) first. Signing in only adds syncing on top.

## Install

### Windows app
**[Download Shinobi-Log-Setup.exe](https://github.com/RoiDeri/shinobi-log/releases/latest/download/Shinobi-Log-Setup.exe)**
and run it. Shinobi Log opens in its own window, with a desktop and Start menu shortcut. It blocks the video
players' ads and trackers (in a browser, use an ad blocker for that). It isn't code-signed,
so Windows may say it's from an unknown publisher: choose **More info → Run anyway**. It updates
itself: new versions download in the background and install when you close it. To build it yourself: `cd desktop && npm install && npm run dist`.
To release a version, raise `version` in `desktop/package.json`, build, and attach the setup file, its
`.blockmap` and `latest.yml` from `desktop/dist` to a new GitHub release.

### Any browser

**[Download the ZIP](https://github.com/RoiDeri/shinobi-log/archive/refs/heads/master.zip)**, extract
it, and double-click `index.html`. That's all: no server, no setup, nothing to edit.

- Extract the whole ZIP first. Opening `index.html` from inside the ZIP window won't work.
- Progress is saved in the browser you open it with.
- Signing in is optional. Create an account with an email and password on the Account page. Google sign-in
  works on the website and in the Windows app; to use such an account here, set a password on its Account page.
- mp4upload videos stream over port 183. If they never start, the network or security software may be blocking
  that port: try another connection.
- Videos, sign-in and web fonts need an internet connection. Tracking doesn't.

Prefer not to download? Use <https://roideri.github.io/shinobi-log/>, which your browser can also
install as an app.

## Changing the code

The pages load the ready-made files in `assets/dist/`, which are built from `assets/js/`. After
editing anything in `assets/js/`, rebuild and commit both (needs Node 18.17 or newer):

```
npm install
npm run build
```

> On the hosted version a service worker caches the app. Bump `CACHE` in `sw.js` when you publish
> a change.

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

Episodes that share one combined video on the source site share the same URL, and the player
labels them as a combined video. The credit line under the player comes from
`assets/js/data/embed-credit.js` (set it to `null` to hide it).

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
assets/js/data/               episodes, arcs (single source of truth), ratings, avatars, embeds, credit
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
`naruto-skip-filler`, `naruto-wide-player`.

## License

[MIT](LICENSE) © RoiDeri
