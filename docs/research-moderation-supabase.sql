-- The functions below have narrowly scoped privileges for voting and moderation.
create table commi_research.moderators (user_id uuid primary key references auth.users(id) on delete cascade);
create table commi_research.settings (singleton boolean primary key default true check (singleton), auto_approve boolean not null default false);
insert into commi_research.settings (singleton) values (true);
alter table commi_research.moderators enable row level security;
alter table commi_research.settings enable row level security;
revoke all on commi_research.moderators, commi_research.settings from public, anon, authenticated;

create function public.is_research_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
    and coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false
    and exists (select 1 from commi_research.moderators where user_id = (select auth.uid()));
$$;
revoke all on function public.is_research_moderator() from public, anon;
grant execute on function public.is_research_moderator() to authenticated;

alter table public.research_submissions drop constraint research_submissions_status_check;
alter table public.research_submissions add column author_name text not null default 'Researcher',
  add column upvotes integer not null default 0 check (upvotes >= 0),
  add column downvotes integer not null default 0 check (downvotes >= 0),
  add column nullified_reason text check (nullified_reason in ('votes', 'admin'));
update public.research_submissions set status = 'nullified', nullified_reason = 'admin' where status = 'rejected';
alter table public.research_submissions add constraint research_submissions_status_check check (status in ('pending', 'approved', 'nullified'));
create index research_submissions_status_created on public.research_submissions (status, created_at desc, id desc);

create function commi_research.prepare_submission() returns trigger
language plpgsql security definer set search_path = '' as $$
declare auto_enabled boolean;
begin
  if (select auth.uid()) is null or new.user_id <> (select auth.uid()) then raise exception 'Not authorized' using errcode = '42501'; end if;
  select coalesce(nullif(trim(u.raw_user_meta_data->>'name'), ''), nullif(trim(u.raw_user_meta_data->>'full_name'), ''), 'Researcher') into new.author_name from auth.users u where u.id = new.user_id;
  new.author_name := left(coalesce(new.author_name, 'Researcher'), 80);
  select auto_approve into auto_enabled from commi_research.settings where singleton = true;
  new.status := case when coalesce(auto_enabled, false) then 'approved' else 'pending' end;
  new.upvotes := 0; new.downvotes := 0; new.nullified_reason := null;
  return new;
end;
$$;
revoke all on function commi_research.prepare_submission() from public, anon, authenticated;
create trigger prepare_research_submission before insert on public.research_submissions for each row execute function commi_research.prepare_submission();

drop policy research_submissions_create_own on public.research_submissions;
create policy research_submissions_create_own on public.research_submissions for insert to authenticated with check ((select auth.uid()) = user_id and coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false and status in ('pending', 'approved'));
create policy research_submissions_read_published on public.research_submissions for select to anon, authenticated using (status = 'approved');
create policy research_submissions_read_moderator on public.research_submissions for select to authenticated using ((select public.is_research_moderator()));
grant select (id, community_ref, community_name, local_government, state, scores, review, observed_on, status, created_at, author_name, upvotes, downvotes, nullified_reason) on public.research_submissions to anon;

create table public.research_votes (
  user_id uuid not null references auth.users(id) on delete cascade,
  submission_id uuid not null references public.research_submissions(id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  primary key (submission_id, user_id)
);
create index research_votes_user on public.research_votes (user_id, submission_id);
alter table public.research_votes enable row level security;
revoke all on public.research_votes from public, anon, authenticated;
grant select on public.research_votes to authenticated;
create policy research_votes_read_own on public.research_votes for select to authenticated using ((select auth.uid()) = user_id);

create table public.research_bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  submission_id uuid not null references public.research_submissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, submission_id)
);
alter table public.research_bookmarks enable row level security;
revoke all on public.research_bookmarks from public, anon, authenticated;
grant select, insert, delete on public.research_bookmarks to authenticated;
create policy research_bookmarks_read_own on public.research_bookmarks for select to authenticated using ((select auth.uid()) = user_id);
create policy research_bookmarks_create_own on public.research_bookmarks for insert to authenticated with check ((select auth.uid()) = user_id and coalesce((auth.jwt()->>'is_anonymous')::boolean, false) = false and exists (select 1 from public.research_submissions where id = submission_id and status = 'approved'));
create policy research_bookmarks_delete_own on public.research_bookmarks for delete to authenticated using ((select auth.uid()) = user_id);

create function public.cast_research_vote(target_id uuid, requested_vote smallint) returns void
language plpgsql security definer set search_path = '' as $$
declare voter uuid := (select auth.uid()); post public.research_submissions%rowtype; previous smallint; next_vote smallint; total integer; threshold integer;
begin
  if voter is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then raise exception 'Not authorized' using errcode = '42501'; end if;
  if requested_vote is null or requested_vote not in (-1, 1) then raise exception 'Invalid vote' using errcode = '22023'; end if;
  select * into post from public.research_submissions where id = target_id for update;
  if not found or post.status <> 'approved' then raise exception 'Research unavailable' using errcode = 'P0002'; end if;
  select vote into previous from public.research_votes where user_id = voter and submission_id = target_id;
  next_vote := case when previous = requested_vote then null else requested_vote end;
  if next_vote is null then delete from public.research_votes where user_id = voter and submission_id = target_id;
  else insert into public.research_votes (user_id, submission_id, vote) values (voter, target_id, next_vote) on conflict (submission_id, user_id) do update set vote = excluded.vote; end if;
  post.upvotes := post.upvotes - case when previous = 1 then 1 else 0 end + case when next_vote = 1 then 1 else 0 end;
  post.downvotes := post.downvotes - case when previous = -1 then 1 else 0 end + case when next_vote = -1 then 1 else 0 end;
  total := post.upvotes + post.downvotes;
  threshold := case when total >= 200 then 60 when total >= 50 then 65 when total >= 10 then 70 else 101 end;
  update public.research_submissions set upvotes = post.upvotes, downvotes = post.downvotes,
    status = case when total >= 10 and post.downvotes::bigint * 100 >= total::bigint * threshold then 'nullified' else status end,
    nullified_reason = case when total >= 10 and post.downvotes::bigint * 100 >= total::bigint * threshold then 'votes' else nullified_reason end
    where id = target_id;
end;
$$;
revoke all on function public.cast_research_vote(uuid, smallint) from public, anon;
grant execute on function public.cast_research_vote(uuid, smallint) to authenticated;

create function public.moderate_research(target_id uuid, next_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_research_moderator() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if next_status not in ('approved', 'nullified') then raise exception 'Invalid status' using errcode = '22023'; end if;
  update public.research_submissions set status = next_status, nullified_reason = case when next_status = 'nullified' then 'admin' else null end where id = target_id;
  if not found then raise exception 'Research unavailable' using errcode = 'P0002'; end if;
end;
$$;
revoke all on function public.moderate_research(uuid, text) from public, anon;
grant execute on function public.moderate_research(uuid, text) to authenticated;

create function public.get_research_auto_approve() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_research_moderator() then raise exception 'Not authorized' using errcode = '42501'; end if;
  return (select auto_approve from commi_research.settings where singleton = true);
end;
$$;
create function public.set_research_auto_approve(enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_research_moderator() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if enabled is null then raise exception 'Invalid setting' using errcode = '22023'; end if;
  update commi_research.settings set auto_approve = enabled where singleton = true;
end;
$$;
revoke all on function public.get_research_auto_approve(), public.set_research_auto_approve(boolean) from public, anon;
grant execute on function public.get_research_auto_approve(), public.set_research_auto_approve(boolean) to authenticated;
