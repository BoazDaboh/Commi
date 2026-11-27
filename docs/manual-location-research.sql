alter table public.research_submissions add column location_is_manual boolean not null default false;
create function commi_research.submit_manual_location_research(p_lat double precision,p_lng double precision,p_accuracy double precision,p_state text,p_area text,p_name text,p_community text,p_scores jsonb,p_review text,p_manual boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := (select auth.uid()); place public.community_catalog%rowtype; nearest_id text; assigned_area text; detected_state text; requested_name text; selected_name_id uuid; current_count bigint; proposed_count bigint; winning_name text; winning_count bigint; tied_winners bigint; locked boolean; submission uuid; submission_status text;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Login required' using errcode='42501'; end if;
 if p_lat is null or p_lng is null or p_lat not between 5.5 and 9.6 or p_lng not between 2.5 and 6.5 or p_accuracy is null or p_accuracy < 0 or p_manual is null or (p_accuracy > 150 and not p_manual) or p_state not in ('Lagos','Ogun','Oyo','Osun','Ondo','Ekiti') then raise exception 'Location accuracy or coverage is insufficient' using errcode='22023'; end if;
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
 insert into public.research_submissions(user_id,community_ref,community_name,local_government,state,scores,review,location_is_manual)
 values(actor,place.id,place.name,place.area,place.state,p_scores,btrim(p_review),p_manual) returning id,status into submission,submission_status;
 perform set_config('commi.research_lat','',true);
 perform set_config('commi.research_lng','',true);
 return jsonb_build_object('community_id',place.id,'community_name',place.name,'submission_id',submission,'submission_status',submission_status,'name_votes',proposed_count,'legacy_locked',locked);
end $$;
revoke all on function commi_research.submit_manual_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text,boolean) from public,anon;
grant execute on function commi_research.submit_manual_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text,boolean) to authenticated;
create function public.submit_manual_location_research(p_lat double precision,p_lng double precision,p_accuracy double precision,p_state text,p_area text,p_name text,p_community text,p_scores jsonb,p_review text,p_manual boolean) returns jsonb language sql security invoker set search_path='' as $$ select commi_research.submit_manual_location_research(p_lat,p_lng,p_accuracy,p_state,p_area,p_name,p_community,p_scores,p_review,p_manual); $$;
revoke all on function public.submit_manual_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text,boolean) from public,anon;
grant execute on function public.submit_manual_location_research(double precision,double precision,double precision,text,text,text,text,jsonb,text,boolean) to authenticated;
