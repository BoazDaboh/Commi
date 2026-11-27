create or replace function commi_research.delete_own_submission(target_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := (select auth.uid()); entry public.research_submissions%rowtype;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Not authorized' using errcode='42501'; end if;
 select * into entry from public.research_submissions where id=target_id and user_id=actor for update;
 if not found then raise exception 'Research unavailable' using errcode='P0002'; end if;
 if entry.admin_origin then
   if not commi_research.is_research_moderator() then raise exception 'Not authorized' using errcode='42501'; end if;
   if not exists (select 1 from public.community_assessments where community_id=entry.community_ref and owner_id=actor) then raise exception 'Research ownership changed' using errcode='42501'; end if;
   delete from public.community_published_scores where community_id=entry.community_ref;
   delete from public.community_assessments where community_id=entry.community_ref and owner_id=actor;
 end if;
 delete from public.research_submissions where id=target_id and user_id=actor;
end $$;
revoke all on function commi_research.delete_own_submission(uuid) from public, anon;
grant execute on function commi_research.delete_own_submission(uuid) to authenticated;
create or replace function public.delete_own_submission(target_id uuid) returns void
language sql security invoker set search_path='' as $$ select commi_research.delete_own_submission(target_id); $$;
revoke all on function public.delete_own_submission(uuid) from public, anon;
grant execute on function public.delete_own_submission(uuid) to authenticated;
