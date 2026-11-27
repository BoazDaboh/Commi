-- Expose community aliases and aggregate support, never individual voters or anchors.
grant usage on schema commi_research to anon;
create or replace function commi_research.public_community_aliases(p_state text default null)
returns table(community_id text, alias text, votes bigint) language sql stable security definer set search_path='' as $$
 select n.community_id,n.name,count(v.user_id)::bigint
 from commi_research.community_names n
 join public.community_catalog c on c.id=n.community_id and c.published
 left join commi_research.community_name_votes v on v.name_id=n.id
 where (p_state is null or c.state=p_state) and n.normalized<>commi_research.name_key(c.name)
 group by n.community_id,n.name,n.id order by n.community_id,n.name,n.id
$$;
revoke all on function commi_research.public_community_aliases(text) from public;
grant execute on function commi_research.public_community_aliases(text) to anon,authenticated;
create or replace function public.community_name_aliases(p_state text default null)
returns table(community_id text, alias text, votes bigint) language sql stable security invoker set search_path='' as $$
 select * from commi_research.public_community_aliases(p_state);
$$;
revoke all on function public.community_name_aliases(text) from public;
grant execute on function public.community_name_aliases(text) to anon,authenticated;
