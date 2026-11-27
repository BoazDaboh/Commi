create or replace function commi_research.edit_own_submission(target_id uuid, new_scores jsonb, new_review text)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := (select auth.uid()); existing public.research_submissions%rowtype;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Not authorized' using errcode='42501'; end if;
 select * into existing from public.research_submissions where id=target_id and user_id=actor and not admin_origin for update;
 if not found then raise exception 'Research unavailable' using errcode='P0002'; end if;
 if new_review is null or char_length(new_review)>1000 or not coalesce(commi_research.valid_scores(new_scores),false) then raise exception 'Invalid research' using errcode='22023'; end if;
 if existing.scores=new_scores and existing.review=new_review then return; end if;
 delete from public.research_votes where submission_id=target_id;
 update public.research_submissions set scores=new_scores,review=new_review,status='pending',upvotes=0,downvotes=0,nullified_reason=null where id=target_id;
end $$;
revoke all on function commi_research.edit_own_submission(uuid,jsonb,text) from public, anon;
grant execute on function commi_research.edit_own_submission(uuid,jsonb,text) to authenticated;
create or replace function public.edit_own_submission(target_id uuid, new_scores jsonb, new_review text)
returns void language sql security invoker set search_path='' as $$ select commi_research.edit_own_submission(target_id,new_scores,new_review); $$;
revoke all on function public.edit_own_submission(uuid,jsonb,text) from public, anon;
grant execute on function public.edit_own_submission(uuid,jsonb,text) to authenticated;
