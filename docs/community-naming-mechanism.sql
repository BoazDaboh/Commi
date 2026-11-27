-- Location-based community names. Existing communities are intentionally not seeded.
create table commi_research.community_name_registry (
 community_id text primary key references public.community_catalog(id) on delete cascade,
 anchor_lat double precision not null,
 anchor_lng double precision not null,
 legacy_locked boolean not null default true
);
create table commi_research.community_names (
 id uuid primary key default gen_random_uuid(),
 community_id text not null references public.community_catalog(id) on delete cascade,
 name text not null check(length(btrim(name)) between 2 and 100),
 normalized text not null,
 created_at timestamptz not null default now(),
 unique (community_id,normalized),
 unique (community_id,id)
);
create table commi_research.community_name_votes (
 community_id text not null references public.community_catalog(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 name_id uuid not null,
 primary key(community_id,user_id),
 foreign key (community_id,name_id) references commi_research.community_names(community_id,id) on delete cascade
);
create index community_name_votes_name on commi_research.community_name_votes(name_id);
alter table commi_research.community_name_registry enable row level security;
alter table commi_research.community_names enable row level security;
alter table commi_research.community_name_votes enable row level security;
revoke all on commi_research.community_name_registry,commi_research.community_names,commi_research.community_name_votes from public,anon,authenticated;

create function commi_research.name_key(value text) returns text language sql immutable strict set search_path='' as $$
 select lower(regexp_replace(btrim(value),'\s+',' ','g'))
$$;
create function commi_research.distance_m(lat1 double precision,lon1 double precision,lat2 double precision,lon2 double precision)
returns double precision language sql immutable strict set search_path='' as $$
 select 12742000 * asin(sqrt(least(1.0, greatest(0.0, power(sin(radians(lat2-lat1)/2),2)+cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lon2-lon1)/2),2)))))
$$;
revoke all on function commi_research.name_key(text),commi_research.distance_m(double precision,double precision,double precision,double precision) from public,anon,authenticated;

create function commi_research.nearby_community_names(p_lat double precision,p_lng double precision,p_state text)
returns table(community_id text,community_name text,area text,state text,suggested_name text,votes bigint,distance_m integer,within_300m boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Login required' using errcode='42501'; end if;
 if p_lat is null or p_lng is null or p_lat not between 5.5 and 9.6 or p_lng not between 2.5 and 6.5 or p_state not in ('Lagos','Ogun','Oyo','Osun','Ondo','Ekiti') then raise exception 'Location outside supported area' using errcode='22023'; end if;
 return query with nearest as (
   select c.id,c.name,c.area,c.state,commi_research.distance_m(p_lat,p_lng,coalesce(r.anchor_lat,c.latitude),coalesce(r.anchor_lng,c.longitude)) as dist
   from public.community_catalog c left join commi_research.community_name_registry r on r.community_id=c.id
   where c.published and (c.state=p_state or (coalesce(r.anchor_lat,c.latitude) between p_lat-0.004 and p_lat+0.004 and coalesce(r.anchor_lng,c.longitude) between p_lng-0.004 and p_lng+0.004 and commi_research.distance_m(p_lat,p_lng,coalesce(r.anchor_lat,c.latitude),coalesce(r.anchor_lng,c.longitude))<=300))
   order by dist,c.id limit 20
 ), choices as (
   select n.id,n.name,n.area,n.state,n.dist,n.name as option_name,
      coalesce((select count(*) from commi_research.community_name_votes v join commi_research.community_names cn on cn.id=v.name_id where cn.community_id=n.id and cn.normalized=commi_research.name_key(n.name)),0)::bigint as vote_count
   from nearest n
   union all
   select n.id,n.name,n.area,n.state,n.dist,cn.name,count(v.user_id)::bigint
   from nearest n join commi_research.community_names cn on cn.community_id=n.id
   left join commi_research.community_name_votes v on v.name_id=cn.id
   where cn.normalized<>commi_research.name_key(n.name)
   group by n.id,n.name,n.area,n.state,n.dist,cn.name
 )
 select x.id,x.name,x.area,x.state,x.option_name,x.vote_count,round(x.dist/50.0)::integer*50,x.dist<=300
 from choices x order by (x.dist<=300 and commi_research.name_key(x.option_name)=commi_research.name_key(x.name)) desc,x.vote_count desc,x.dist,x.option_name limit 60;
end $$;
revoke all on function commi_research.nearby_community_names(double precision,double precision,text) from public,anon;
grant execute on function commi_research.nearby_community_names(double precision,double precision,text) to authenticated;
create function public.nearby_community_names(p_lat double precision,p_lng double precision,p_state text)
returns table(community_id text,community_name text,area text,state text,suggested_name text,votes bigint,distance_m integer,within_300m boolean)
language sql stable security invoker set search_path='' as $$ select * from commi_research.nearby_community_names(p_lat,p_lng,p_state); $$;
revoke all on function public.nearby_community_names(double precision,double precision,text) from public,anon;
grant execute on function public.nearby_community_names(double precision,double precision,text) to authenticated;

create function commi_research.submit_location_research(p_lat double precision,p_lng double precision,p_accuracy double precision,p_state text,p_area text,p_name text,p_community text,p_scores jsonb,p_review text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := (select auth.uid()); place public.community_catalog%rowtype; nearest_id text; assigned_area text; detected_state text; requested_name text; selected_name_id uuid; current_count bigint; proposed_count bigint; winning_name text; winning_count bigint; tied_winners bigint; locked boolean; submission uuid; submission_status text;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Login required' using errcode='42501'; end if;
 if p_lat is null or p_lng is null or p_lat not between 5.5 and 9.6 or p_lng not between 2.5 and 6.5 or p_accuracy is null or p_accuracy < 0 or p_accuracy > 150 or p_state not in ('Lagos','Ogun','Oyo','Osun','Ondo','Ekiti') then raise exception 'Location accuracy or coverage is insufficient' using errcode='22023'; end if;
 requested_name := regexp_replace(btrim(coalesce(p_name,'')),'\s+',' ','g');
 if length(requested_name) not between 2 and 100 or requested_name ~ '[[:cntrl:]]' or p_review is null or char_length(p_review)>1000 or not coalesce(commi_research.valid_scores(p_scores),false) then raise exception 'Invalid contribution' using errcode='22023'; end if;
 select l.state,l.area into detected_state,assigned_area from commi_research.resolve_location_lga(p_lat,p_lng) l;
 if detected_state<>p_state then raise exception 'Location is in a different state' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(491723,1107);
 select c.id into nearest_id from public.community_catalog c left join commi_research.community_name_registry r on r.community_id=c.id
 where c.published and coalesce(r.anchor_lat,c.latitude) between p_lat-0.004 and p_lat+0.004 and coalesce(r.anchor_lng,c.longitude) between p_lng-0.004 and p_lng+0.004
   and commi_research.distance_m(p_lat,p_lng,coalesce(r.anchor_lat,c.latitude),coalesce(r.anchor_lng,c.longitude))<=300
 order by commi_research.distance_m(p_lat,p_lng,coalesce(r.anchor_lat,c.latitude),coalesce(r.anchor_lng,c.longitude)),c.id limit 1;
 if p_community is null then
   if nearest_id is not null then raise exception 'A community already exists within 300 metres. Select it to continue.' using errcode='P0001'; end if;
   insert into public.community_catalog(id,name,area,state,latitude,longitude,source,review_status,published)
   values('community-'||gen_random_uuid()::text,requested_name,assigned_area,p_state,(round((p_lat/0.005)::numeric)*0.005)::double precision,(round((p_lng/0.005)::numeric)*0.005)::double precision,'Community contribution','provisional',true) returning * into place;
   insert into commi_research.community_name_registry(community_id,anchor_lat,anchor_lng,legacy_locked) values(place.id,round(p_lat::numeric,3)::double precision,round(p_lng::numeric,3)::double precision,false);
 else
   select c.* into place from public.community_catalog c left join commi_research.community_name_registry r on r.community_id=c.id
   where c.id=p_community and c.published and c.state=detected_state and c.area=assigned_area and commi_research.distance_m(p_lat,p_lng,coalesce(r.anchor_lat,c.latitude),coalesce(r.anchor_lng,c.longitude))<=300;
   if not found then raise exception 'Choose a community within 300 metres' using errcode='22023'; end if;
   insert into commi_research.community_name_registry(community_id,anchor_lat,anchor_lng,legacy_locked) values(place.id,place.latitude,place.longitude,true) on conflict (community_id) do nothing;
 end if;
 insert into commi_research.community_names(community_id,name,normalized) values(place.id,place.name,commi_research.name_key(place.name)) on conflict (community_id,normalized) do nothing;
 insert into commi_research.community_names(community_id,name,normalized) values(place.id,requested_name,commi_research.name_key(requested_name)) on conflict (community_id,normalized) do nothing;
 select id into selected_name_id from commi_research.community_names where community_id=place.id and normalized=commi_research.name_key(requested_name);
 insert into commi_research.community_name_votes(community_id,user_id,name_id) values(place.id,actor,selected_name_id) on conflict (community_id,user_id) do update set name_id=excluded.name_id;
 select legacy_locked into locked from commi_research.community_name_registry where community_id=place.id;
 select count(*) into proposed_count from commi_research.community_name_votes where community_id=place.id and community_name_votes.name_id=selected_name_id;
 select count(*) into current_count from commi_research.community_name_votes v join commi_research.community_names n on n.id=v.name_id where v.community_id=place.id and n.normalized=commi_research.name_key(place.name);
 select n.name,count(v.user_id) into winning_name,winning_count from commi_research.community_names n left join commi_research.community_name_votes v on v.name_id=n.id where n.community_id=place.id group by n.id order by count(v.user_id) desc,(n.normalized=commi_research.name_key(place.name)) desc,n.created_at,n.id limit 1;
 select count(*) into tied_winners from (select n.id from commi_research.community_names n left join commi_research.community_name_votes v on v.name_id=n.id where n.community_id=place.id group by n.id having count(v.user_id)=winning_count) winners;
 if not locked and commi_research.name_key(winning_name)<>commi_research.name_key(place.name) and winning_count>=3 and winning_count>current_count and tied_winners=1 then
   update public.community_catalog set name=winning_name where id=place.id returning * into place;
   update public.research_submissions set community_name=place.name where community_ref=place.id;
 end if;
 select count(*) into current_count from commi_research.community_name_votes v join commi_research.community_names n on n.id=v.name_id where v.community_id=place.id and n.normalized=commi_research.name_key(place.name);
 if not locked and current_count>=3 and place.review_status='provisional' then
   update public.community_catalog set review_status='name_confirmed' where id=place.id returning * into place;
 end if;
 perform set_config('commi.research_lat',p_lat::text,true);
 perform set_config('commi.research_lng',p_lng::text,true);
 insert into public.research_submissions(user_id,community_ref,community_name,local_government,state,scores,review)
 values(actor,place.id,place.name,place.area,place.state,p_scores,btrim(p_review)) returning id,status into submission,submission_status;
 perform set_config('commi.research_lat','',true);
 perform set_config('commi.research_lng','',true);
 return jsonb_build_object('community_id',place.id,'community_name',place.name,'submission_id',submission,'submission_status',submission_status,'name_votes',proposed_count,'legacy_locked',locked);
end $$;
revoke all on function commi_research.submit_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text) from public,anon;
grant execute on function commi_research.submit_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text) to authenticated;
create function public.submit_location_research(p_lat double precision,p_lng double precision,p_accuracy double precision,p_state text,p_area text,p_name text,p_community text,p_scores jsonb,p_review text)
returns jsonb language sql security invoker set search_path='' as $$ select commi_research.submit_location_research(p_lat,p_lng,p_accuracy,p_state,p_area,p_name,p_community,p_scores,p_review); $$;
revoke all on function public.submit_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text) from public,anon;
grant execute on function public.submit_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text) to authenticated;
