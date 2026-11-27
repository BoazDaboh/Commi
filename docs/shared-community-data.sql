create table public.community_catalog (
 id text primary key check (length(id) between 1 and 100),
 name text not null check (length(trim(name)) between 1 and 100),
 area text not null check (length(trim(area)) between 1 and 100),
 state text not null check (state in ('Lagos','Ogun','Osun','Ondo','Ekiti','Oyo')),
 latitude double precision not null check (latitude between -90 and 90),
 longitude double precision not null check (longitude between -180 and 180),
 source text not null default '',
 review_status text not null default 'needs_review',
 published boolean not null default false
);
create index community_catalog_state_area_name on public.community_catalog(state, area, name, id);
alter table public.community_catalog enable row level security;
revoke all on public.community_catalog from public, anon, authenticated;
grant select on public.community_catalog to anon, authenticated;
grant insert, update on public.community_catalog to authenticated;
create policy community_public_read on public.community_catalog for select to anon, authenticated using (true);
create policy community_admin_insert on public.community_catalog for insert to authenticated with check ((select commi_research.is_research_moderator()));
create policy community_admin_update on public.community_catalog for update to authenticated using ((select commi_research.is_research_moderator())) with check ((select commi_research.is_research_moderator()));

create table public.community_assessments (
 community_id text primary key references public.community_catalog(id) on delete cascade,
 scores jsonb not null default '{}'::jsonb check (jsonb_typeof(scores) = 'object'),
 source text not null default '' check (length(source) <= 3000),
 updated_at timestamptz not null default now()
);
alter table public.community_assessments enable row level security;
revoke all on public.community_assessments from public, anon, authenticated;
grant select, insert, update on public.community_assessments to authenticated;
create policy assessments_admin_select on public.community_assessments for select to authenticated using ((select commi_research.is_research_moderator()));
create policy assessments_admin_insert on public.community_assessments for insert to authenticated with check ((select commi_research.is_research_moderator()));
create policy assessments_admin_update on public.community_assessments for update to authenticated using ((select commi_research.is_research_moderator())) with check ((select commi_research.is_research_moderator()));

create table public.community_published_scores (
 community_id text primary key references public.community_catalog(id) on delete cascade,
 scores jsonb not null check (jsonb_typeof(scores) = 'object'),
 source text not null,
 published_at timestamptz not null default now()
);
alter table public.community_published_scores enable row level security;
revoke all on public.community_published_scores from public, anon, authenticated;
grant select on public.community_published_scores to anon, authenticated;
create policy published_scores_public_read on public.community_published_scores for select to anon, authenticated using (true);

create view public.community_map_scores with (security_invoker = true) as
select community_id, jsonb_object_agg(preference_id, score) as scores
from (
 select community_id, preference_id, round(avg(score))::integer as score from (
   select p.community_id, j.key as preference_id, (j.value #>> '{}')::numeric as score
   from public.community_published_scores p cross join lateral jsonb_each(p.scores) j
   where jsonb_typeof(j.value) = 'number' and (j.value #>> '{}')::numeric between 0 and 100
   union all
   select r.community_ref, j.key, (j.value #>> '{}')::numeric
   from public.research_submissions r cross join lateral jsonb_each(r.scores) j
   where r.status = 'approved' and jsonb_typeof(j.value) = 'number' and (j.value #>> '{}')::numeric between 0 and 100
 ) contributions group by community_id, preference_id
) averaged group by community_id;
grant select on public.community_map_scores to anon, authenticated;

create function commi_research.set_community_publication(target text, make_public boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare assessment public.community_assessments%rowtype;
begin
 if not commi_research.is_research_moderator() then raise exception 'Not authorized' using errcode='42501'; end if;
 if make_public is null then raise exception 'Invalid status'; end if;
 if make_public then
  select * into assessment from public.community_assessments where community_id=target;
  if not found or btrim(assessment.source) = '' or not commi_research.valid_scores(assessment.scores) then raise exception 'Add valid scores and a source'; end if;
  insert into public.community_published_scores(community_id,scores,source) values(target,assessment.scores,assessment.source)
  on conflict (community_id) do update set scores=excluded.scores, source=excluded.source, published_at=now();
 else
  delete from public.community_published_scores where community_id=target;
 end if;
 update public.community_catalog set published=make_public where id=target;
 if not found then raise exception 'Community not found'; end if;
end $$;
revoke all on function commi_research.set_community_publication(text,boolean) from public, anon;
grant execute on function commi_research.set_community_publication(text,boolean) to authenticated;
create function public.set_community_publication(target text, make_public boolean) returns void
language sql security invoker set search_path='' as $$ select commi_research.set_community_publication(target,make_public); $$;
revoke all on function public.set_community_publication(text,boolean) from public, anon;
grant execute on function public.set_community_publication(text,boolean) to authenticated;

create table public.user_app_data (
 user_id uuid not null references auth.users(id) on delete cascade,
 key text not null check (length(key) between 1 and 150),
 data jsonb not null check (pg_column_size(data) <= 131072),
 updated_at timestamptz not null default now(),
 primary key(user_id,key)
);
alter table public.user_app_data enable row level security;
revoke all on public.user_app_data from public, anon, authenticated;
grant select, insert, update, delete on public.user_app_data to authenticated;
create policy user_app_data_select on public.user_app_data for select to authenticated using ((select auth.uid()) = user_id);
create policy user_app_data_insert on public.user_app_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy user_app_data_update on public.user_app_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy user_app_data_delete on public.user_app_data for delete to authenticated using ((select auth.uid()) = user_id);
