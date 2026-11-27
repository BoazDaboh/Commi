create or replace function commi_research.set_community_publication(target text, make_public boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare assessment public.community_assessments%rowtype;
begin
 if not commi_research.is_research_moderator() then raise exception 'Not authorized' using errcode='42501'; end if;
 if make_public is null then raise exception 'Invalid status'; end if;
 if make_public then
  select * into assessment from public.community_assessments where community_id=target;
  if found then
   if assessment.scores = '{}'::jsonb then
    delete from public.community_published_scores where community_id=target;
   elsif btrim(assessment.source) = '' or not commi_research.valid_scores(assessment.scores) then
    raise exception 'Add valid scores and a source';
   else
    insert into public.community_published_scores(community_id,scores,source) values(target,assessment.scores,assessment.source)
    on conflict (community_id) do update set scores=excluded.scores, source=excluded.source, published_at=now();
   end if;
  end if;
 else
  delete from public.community_published_scores where community_id=target;
 end if;
 update public.community_catalog set published=make_public where id=target;
 if not found then raise exception 'Community not found'; end if;
end $$;
