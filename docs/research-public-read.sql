-- RLS already restricts anonymous reads to approved research.
-- Do not expose account identifiers to signed-out visitors.
grant select (id,community_ref,author_name,community_name,local_government,state,scores,review,observed_on,status,created_at,upvotes,downvotes,nullified_reason,admin_origin,source,provisional) on public.research_submissions to anon;
