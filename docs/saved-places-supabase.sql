create table public.saved_places (
  user_id uuid not null references auth.users(id) on delete cascade,
  bookmark_key text not null check (length(bookmark_key) <= 2048),
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, bookmark_key),
  check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 10000)
);
alter table public.saved_places enable row level security;
revoke all on public.saved_places from anon;
grant select, insert, update, delete on public.saved_places to authenticated;
create policy saved_places_select on public.saved_places for select to authenticated using ((select auth.uid()) = user_id);
create policy saved_places_insert on public.saved_places for insert to authenticated with check ((select auth.uid()) = user_id);
create policy saved_places_update on public.saved_places for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy saved_places_delete on public.saved_places for delete to authenticated using ((select auth.uid()) = user_id);
