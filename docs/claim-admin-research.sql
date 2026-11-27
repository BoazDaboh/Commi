create or replace function commi_research.claim_admin_research(target_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid := (select auth.uid()); place text;
begin
 if actor is null or not commi_research.is_research_moderator() then raise exception 'Not authorized' using errcode='42501'; end if;
 select community_ref into place from public.research_submissions where id=target_id and admin_origin and user_id is null for update;
 if not found then raise exception 'Research is unavailable or already linked' using errcode='P0002'; end if;
 if exists (select 1 from public.community_assessments where community_id=place and owner_id is not null and owner_id<>actor) then raise exception 'Research is already linked' using errcode='42501'; end if;
 update public.community_assessments set owner_id=actor where community_id=place and owner_id is null;
 update public.research_submissions set user_id=actor where id=target_id and user_id is null;
end $$;
revoke all on function commi_research.claim_admin_research(uuid) from public, anon;
grant execute on function commi_research.claim_admin_research(uuid) to authenticated;
create or replace function public.claim_admin_research(target_id uuid) returns void
language sql security invoker set search_path='' as $$ select commi_research.claim_admin_research(target_id); $$;
revoke all on function public.claim_admin_research(uuid) from public, anon;
grant execute on function public.claim_admin_research(uuid) to authenticated;
