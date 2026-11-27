create schema if not exists commi_research;
revoke all on schema commi_research from public, anon, authenticated;
grant usage on schema commi_research to authenticated;

create function commi_research.valid_scores(scores jsonb)
returns boolean language sql immutable strict set search_path = '' as $$
  select case when jsonb_typeof(scores) <> 'object' then false else
    scores <> '{}'::jsonb and not exists (
      select 1 from jsonb_each(scores) as entry
      where entry.key not in ('power','flood','roads','commute','security','drainage','quiet','internet','transport','schools','healthcare','markets','walkability','green-spaces','traffic','water','waste','lighting','shops','parking')
        or entry.value not in ('0'::jsonb, '25'::jsonb, '50'::jsonb, '75'::jsonb, '100'::jsonb)
    ) end;
$$;
revoke all on function commi_research.valid_scores(jsonb) from public, anon;
grant execute on function commi_research.valid_scores(jsonb) to authenticated;

create table public.research_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  community_ref text not null check (length(community_ref) between 1 and 100),
  community_name text not null check (length(trim(community_name)) between 1 and 100),
  local_government text not null check (length(trim(local_government)) between 1 and 100),
  state text not null check (state in ('Lagos','Ogun','Oyo','Osun','Ondo','Ekiti')),
  scores jsonb not null check (commi_research.valid_scores(scores)),
  review text not null default '' check (char_length(review) <= 1000),
  observed_on date not null check (observed_on <= current_date + 1),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index research_submissions_user_created on public.research_submissions (user_id, created_at desc);
alter table public.research_submissions enable row level security;
revoke all on public.research_submissions from public, anon, authenticated;
grant select on public.research_submissions to authenticated;
grant insert (user_id, community_ref, community_name, local_government, state, scores, review, observed_on) on public.research_submissions to authenticated;
create policy research_submissions_read_own on public.research_submissions for select to authenticated using ((select auth.uid()) = user_id and coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false);
create policy research_submissions_create_own on public.research_submissions for insert to authenticated with check ((select auth.uid()) = user_id and coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false and status = 'pending');
