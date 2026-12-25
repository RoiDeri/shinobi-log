-- Shinobi Log: lets people delete their own account. Run once in Supabase → SQL Editor. Safe to run again.
-- It only ever deletes the signed-in caller. Their progress, profile and friendships go with them
-- (those tables reference auth.users with "on delete cascade").
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant  execute on function public.delete_my_account() to authenticated;
