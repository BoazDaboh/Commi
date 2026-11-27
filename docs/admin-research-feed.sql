-- Published admin assessments are represented by one feed post per community.
-- Existing imports remain unowned until their authorship is established.
alter table public.community_assessments add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.community_published_scores add column if not exists active boolean not null default true;
alter table public.research_submissions alter column user_id drop not null;
alter table public.research_submissions add column if not exists admin_origin boolean not null default false;
alter table public.research_submissions add column if not exists source text not null default '';
alter table public.research_submissions add column if not exists provisional boolean not null default false;
alter table public.research_submissions add constraint research_submission_owner_required check (admin_origin or user_id is not null);
create unique index research_admin_community_unique on public.research_submissions (community_ref) where admin_origin;
create index research_feed_state_created on public.research_submissions (status, state, created_at desc, id desc);

create or replace function commi_research.prepare_submission() returns trigger language plpgsql security definer set search_path='' as $$
declare auto_enabled boolean;
begin
 if new.admin_origin then
   new.author_name := 'Commi research'; new.status := 'approved';
 else
   if (select auth.uid()) is null or new.user_id <> (select auth.uid()) then raise exception 'Not authorized' using errcode='42501'; end if;
   select coalesce(nullif(trim(u.raw_user_meta_data->>'name'),''),nullif(trim(u.raw_user_meta_data->>'full_name'),''),'Researcher') into new.author_name from auth.users u where u.id=new.user_id;
   new.author_name := left(coalesce(new.author_name,'Researcher'),80);
   select auto_approve into auto_enabled from commi_research.settings where singleton=true;
   new.status := case when coalesce(auto_enabled,false) then 'approved' else 'pending' end;
 end if;
 new.upvotes:=0; new.downvotes:=0; new.nullified_reason:=null;
 return new;
end $$;

create or replace function commi_research.track_assessment_owner() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is not null and commi_research.is_research_moderator()
    and not exists (select 1 from public.community_research_imports r where r.community_id=new.community_id) then
   new.owner_id := (select auth.uid());
 end if;
 return new;
end $$;
revoke all on function commi_research.track_assessment_owner() from public, anon, authenticated;
create trigger track_assessment_owner before insert or update on public.community_assessments for each row execute function commi_research.track_assessment_owner();

create or replace function commi_research.sync_admin_research_post() returns trigger language plpgsql security definer set search_path='' as $$
declare place public.community_catalog%rowtype; owner uuid;
begin
 if tg_op='DELETE' then
   update public.research_submissions set status='nullified',nullified_reason='admin' where admin_origin and community_ref=old.community_id and status='approved';
   return old;
 end if;
 select * into place from public.community_catalog where id=new.community_id;
 select owner_id into owner from public.community_assessments where community_id=new.community_id;
 if place.id is not null and new.scores <> '{}'::jsonb then
   insert into public.research_submissions(user_id,community_ref,community_name,local_government,state,scores,review,observed_on,admin_origin,source,provisional,created_at)
   values(owner,place.id,place.name,place.area,place.state,new.scores,'',least(new.published_at::date,current_date),true,new.source,new.source like 'Provisional research estimates.%',new.published_at)
   on conflict (community_ref) where admin_origin do update set
     user_id=excluded.user_id,community_name=excluded.community_name,local_government=excluded.local_government,state=excluded.state,
     scores=excluded.scores,source=excluded.source,provisional=excluded.provisional;
   update public.community_published_scores set active=coalesce((select status='approved' from public.research_submissions where admin_origin and community_ref=new.community_id),false) where community_id=new.community_id;
 end if;
 return new;
end $$;
revoke all on function commi_research.sync_admin_research_post() from public, anon, authenticated;
create trigger sync_admin_research_post after insert or update of scores,source or delete on public.community_published_scores for each row execute function commi_research.sync_admin_research_post();

create or replace function commi_research.sync_admin_research_status() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.admin_origin and new.status is distinct from old.status then
   update public.community_published_scores set active=(new.status='approved') where community_id=new.community_ref;
 end if;
 return new;
end $$;
revoke all on function commi_research.sync_admin_research_status() from public, anon, authenticated;
create trigger sync_admin_research_status after update of status on public.research_submissions for each row execute function commi_research.sync_admin_research_status();

create or replace view public.community_map_scores with (security_invoker=true) as
 select community_id,jsonb_object_agg(preference_id,score) as scores from (
  select community_id,preference_id,round(avg(score))::integer as score from (
   select p.community_id,j.key as preference_id,(j.value #>> '{}')::numeric as score from public.community_published_scores p cross join lateral jsonb_each(p.scores) j where p.active and jsonb_typeof(j.value)='number' and (j.value #>> '{}')::numeric between 0 and 100
   union all
   select r.community_ref,j.key,(j.value #>> '{}')::numeric from public.research_submissions r cross join lateral jsonb_each(r.scores) j where r.status='approved' and not r.admin_origin and jsonb_typeof(j.value)='number' and (j.value #>> '{}')::numeric between 0 and 100
  ) contributions group by community_id,preference_id
 ) averaged group by community_id;

-- Backfill posts from already-published scores without assigning an owner.
update public.community_published_scores set source=source;
