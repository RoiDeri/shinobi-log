-- Shinobi Log — Friends + live sync.  Run ONCE in Supabase → SQL Editor (after the base `progress` setup).
-- Safe to re-run: every statement is idempotent.

-- ============================================================
-- 1. Public profiles (only usernames people chose themselves)
-- ============================================================
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null check (char_length(username) between 2 and 24),
  avatar     text not null default 'fox',
  updated_at timestamptz not null default now()
);
create unique index if not exists profiles_username_ci on public.profiles (lower(username));
alter table public.profiles enable row level security;

drop policy if exists "profiles: read self"   on public.profiles;
drop policy if exists "profiles: insert self" on public.profiles;
drop policy if exists "profiles: update self" on public.profiles;
create policy "profiles: read self"   on public.profiles for select using (id = auth.uid());
create policy "profiles: insert self" on public.profiles for insert with check (id = auth.uid());
create policy "profiles: update self" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- Other people's profiles are only ever returned by the functions below (friends / requests only):
-- nobody can list or search the user directory.

-- ============================================================
-- 2. Friendships (written ONLY through the functions below)
-- ============================================================
create table if not exists public.friendships (
  requester  uuid not null references auth.users(id) on delete cascade,
  addressee  uuid not null references auth.users(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
alter table public.friendships enable row level security;
drop policy if exists "friendships: read own" on public.friendships;
create policy "friendships: read own" on public.friendships for select using (auth.uid() in (requester, addressee));
-- No insert/update/delete policies on purpose: changes go through the security-definer functions.

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from friendships
    where status = 'accepted'
      and ((requester = a and addressee = b) or (requester = b and addressee = a))
  );
$$;

-- ============================================================
-- 3. Accepted friends may READ each other's progress (never write)
-- ============================================================
drop policy if exists "progress: friends can read" on public.progress;
create policy "progress: friends can read" on public.progress for select
  using (public.are_friends(auth.uid(), user_id));

-- ============================================================
-- 4. Friend functions
-- ============================================================
-- Everything about my friends + pending requests in one call.
create or replace function public.friend_list()
returns table (id uuid, username text, avatar text, relation text,
               watched int, last_ep text, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  with rel as (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as fid,
           case when f.status = 'accepted' then 'friend'
                when f.requester = auth.uid() then 'outgoing'
                else 'incoming' end as relation
    from friendships f
    where auth.uid() in (f.requester, f.addressee)
  )
  select p.id, p.username, p.avatar, rel.relation,
         case when rel.relation = 'friend'
              then (select count(*)::int from progress pr where pr.user_id = p.id) end,
         case when rel.relation = 'friend'
              then (select pr.ep_id from progress pr where pr.user_id = p.id and pr.watched_at is not null
                    order by pr.watched_at desc limit 1) end,
         case when rel.relation = 'friend'
              then (select max(pr.watched_at) from progress pr where pr.user_id = p.id) end
  from rel join profiles p on p.id = rel.fid;
$$;

-- Send a request by exact username (case-insensitive). If they already asked me, this accepts it.
-- Returns: 'sent' | 'accepted' | 'already' | 'not_found' | 'self' | 'no_profile'
create or replace function public.request_friend(name text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  them uuid;
begin
  if me is null then return 'no_profile'; end if;
  if not exists (select 1 from profiles where id = me) then return 'no_profile'; end if;
  select id into them from profiles where lower(username) = lower(trim(name));
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;
  if exists (select 1 from friendships where requester = them and addressee = me and status = 'pending') then
    update friendships set status = 'accepted' where requester = them and addressee = me;
    return 'accepted';
  end if;
  if exists (select 1 from friendships
             where (requester = me and addressee = them) or (requester = them and addressee = me)) then
    return 'already';
  end if;
  insert into friendships (requester, addressee) values (me, them);
  return 'sent';
end;
$$;

-- Accept or decline a request someone sent me.
create or replace function public.respond_friend(other uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if accept then
    update friendships set status = 'accepted'
      where requester = other and addressee = auth.uid() and status = 'pending';
  else
    delete from friendships
      where requester = other and addressee = auth.uid() and status = 'pending';
  end if;
end;
$$;

-- Remove a friend, or cancel a request I sent.
create or replace function public.remove_friend(other uuid) returns void
language sql security definer set search_path = public as $$
  delete from friendships
  where (requester = auth.uid() and addressee = other) or (requester = other and addressee = auth.uid());
$$;

revoke execute on function public.friend_list()                  from public, anon;
revoke execute on function public.request_friend(text)           from public, anon;
revoke execute on function public.respond_friend(uuid, boolean)  from public, anon;
revoke execute on function public.remove_friend(uuid)            from public, anon;
grant  execute on function public.friend_list()                  to authenticated;
grant  execute on function public.request_friend(text)           to authenticated;
grant  execute on function public.respond_friend(uuid, boolean)  to authenticated;
grant  execute on function public.remove_friend(uuid)            to authenticated;

-- ============================================================
-- 5. Live updates (Realtime)
-- ============================================================
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'progress') then
    alter publication supabase_realtime add table public.progress;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'friendships') then
    alter publication supabase_realtime add table public.friendships;
  end if;
end $$;
