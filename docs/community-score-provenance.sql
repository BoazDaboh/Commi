create view public.community_score_provenance with (security_invoker = true) as
select community_id, source like 'Provisional research estimates.%' as provisional
from public.community_published_scores;
grant select on public.community_score_provenance to anon, authenticated;
