-- Keep privileged implementations outside the exposed API schema.
alter function public.is_research_moderator() set schema commi_research;
alter function public.cast_research_vote(uuid, smallint) set schema commi_research;
alter function public.moderate_research(uuid, text) set schema commi_research;
alter function public.get_research_auto_approve() set schema commi_research;
alter function public.set_research_auto_approve(boolean) set schema commi_research;

create or replace function commi_research.moderate_research(target_id uuid, next_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not commi_research.is_research_moderator() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if next_status is null or next_status not in ('approved', 'nullified') then raise exception 'Invalid status' using errcode = '22023'; end if;
  update public.research_submissions set status = next_status, nullified_reason = case when next_status = 'nullified' then 'admin' else null end where id = target_id;
  if not found then raise exception 'Research unavailable' using errcode = 'P0002'; end if;
end;
$$;
create or replace function commi_research.get_research_auto_approve() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not commi_research.is_research_moderator() then raise exception 'Not authorized' using errcode = '42501'; end if;
  return (select auto_approve from commi_research.settings where singleton = true);
end;
$$;
create or replace function commi_research.set_research_auto_approve(enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not commi_research.is_research_moderator() then raise exception 'Not authorized' using errcode = '42501'; end if;
  if enabled is null then raise exception 'Invalid setting' using errcode = '22023'; end if;
  update commi_research.settings set auto_approve = enabled where singleton = true;
end;
$$;

create function public.cast_research_vote(target_id uuid, requested_vote smallint) returns void
language sql security invoker set search_path = '' as $$ select commi_research.cast_research_vote(target_id, requested_vote); $$;
create function public.moderate_research(target_id uuid, next_status text) returns void
language sql security invoker set search_path = '' as $$ select commi_research.moderate_research(target_id, next_status); $$;
create function public.get_research_auto_approve() returns boolean
language sql stable security invoker set search_path = '' as $$ select commi_research.get_research_auto_approve(); $$;
create function public.set_research_auto_approve(enabled boolean) returns void
language sql security invoker set search_path = '' as $$ select commi_research.set_research_auto_approve(enabled); $$;
revoke all on function public.cast_research_vote(uuid, smallint), public.moderate_research(uuid, text), public.get_research_auto_approve(), public.set_research_auto_approve(boolean) from public, anon;
grant execute on function public.cast_research_vote(uuid, smallint), public.moderate_research(uuid, text), public.get_research_auto_approve(), public.set_research_auto_approve(boolean) to authenticated;
