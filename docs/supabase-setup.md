# Supabase setup (Phase 4 — login + cloud sync)

The app works fully **local** until you fill `assets/js/config.js`. When both values are empty there is
no login screen, no network, nothing changes. Fill them to turn on the skippable login + cross-device sync.

## 1. Create the project
Create a project at <https://supabase.com>. (Any region; the free tier is plenty.)

## 2. Enable auth providers
**Authentication → Providers:**
- **Email** — enable; it's magic-link by default (no password needed).
- **Google** — enable, and paste a Google OAuth **Client ID + Secret** (create them in Google Cloud
  Console → *APIs & Services → Credentials → OAuth client ID → Web application*). Add Supabase's
  callback URL (shown on the Google provider page, like `https://<project>.supabase.co/auth/v1/callback`)
  to the Google client's *Authorized redirect URIs*.

## 3. URL configuration
**Authentication → URL Configuration:**
- **Site URL:** where the app is hosted, e.g. `https://<your-github-user>.github.io/<repo>/`.
- **Redirect URLs:** add the hosted URL with a wildcard **and** localhost, for local testing:
  - `https://<your-github-user>.github.io/<repo>/**`
  - `http://localhost:8080/**`

After sign-in the app returns to the folder it is served from (see `appBaseUrl` in `core/sync.js`),
so the redirect must be allowed for that folder, not just the bare domain.

## 4. Database — run this SQL
**SQL Editor → New query →** paste and run:

```sql
create table if not exists public.progress (
  user_id    uuid        not null references auth.users(id) on delete cascade,
  ep_id      text        not null,
  watched_at timestamptz,            -- null = a legacy "watched" with no date
  primary key (user_id, ep_id)
);

alter table public.progress enable row level security;

create policy "own rows - select" on public.progress for select using (auth.uid() = user_id);
create policy "own rows - insert" on public.progress for insert with check (auth.uid() = user_id);
create policy "own rows - update" on public.progress for update using (auth.uid() = user_id);
create policy "own rows - delete" on public.progress for delete using (auth.uid() = user_id);
```

Row-level security means each person can only ever read/write their **own** rows.

## 5. Paste the keys
**Settings → API**, copy **Project URL** and the **anon public** key into `assets/js/config.js`:

```js
export const SUPABASE_URL = 'https://<project>.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJ...';   // the "anon public" key — safe to commit (RLS-protected)
```

Set `AUTH_RETURN_URLS` in the same file to your hosted address (exactly as in step 3, without the
`**`), then run `npm install` and `npm run build`. Copies running anywhere else, including downloaded
ones, sign in by pasting the emailed link.

That's it. The Account page now offers Google, email links and passwords, and
existing local progress merges into the account on first sign-in.

## How sync behaves
- **Local-first:** the app always writes `localStorage` first; when signed in it also syncs.
- **Merge:** on sign-in your local watched-list and the cloud are merged (union; the earliest watch
  time wins; legacy `true` entries are kept).
- **Known limit:** un-watching an episode *while offline* isn't a tombstone, so it can re-appear on the
  next sync. While online + signed in, un-watch deletes the cloud row immediately.

### Email needs your own mail server
Supabase's built-in email only delivers to members of your Supabase organization, about 2 messages an
hour. For anyone else to get sign-in links, add a provider under **Authentication → Emails → SMTP
Settings** ([guide](https://supabase.com/docs/guides/auth/auth-smtp)). Google and password sign-in don't
need it.

### Letting people create accounts with a password
While **Authentication → Sign In / Providers → Confirm email** is on, new email accounts must open an emailed
link first, so sign-up needs the mail server above. Turning it off lets people in straight away, but nobody
checks that the email address is really theirs.

## 6. Friends, live sync and account deletion (run once, after step 4)
Run [`supabase-delete-account.sql`](supabase-delete-account.sql) once to switch on **Delete account**.

**SQL Editor → New query →** paste the whole of [`supabase-friends.sql`](supabase-friends.sql) and run it.
It is idempotent (safe to run again). It adds:

- **`profiles`** — username + avatar, unique usernames (case-insensitive). A row exists only once someone
  *chooses* a username on the Account page; the email-prefix fallback is never published.
- **`friendships`** — requests and accepted friendships. Written only through server functions
  (`request_friend`, `respond_friend`, `remove_friend`, `friend_list`), so nobody can browse the user list
  or create a friendship on someone else's behalf.
- **A read-only policy on `progress` for accepted friends** — friends see each other's watched episodes,
  never write them.
- **Realtime** on `progress` and `friendships` — ticks show up instantly on your other open devices, and
  friends' progress / requests update live.

Privacy note: Supabase Realtime does not apply row-level security to *delete* events, so any signed-in
client subscribed to `progress` can receive `{user_id, ep_id}` when someone un-ticks an episode
(user ids are random UUIDs; no names or emails). The app ignores deletes that aren't yours or a friend's.
