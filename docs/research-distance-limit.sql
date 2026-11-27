-- Private, rounded locations support the per-account 500 m research limit.
create table commi_research.research_locations (
 submission_id uuid primary key references public.research_submissions(id) on delete cascade,
 latitude numeric(8,3) not null,
 longitude numeric(9,3) not null
);
alter table commi_research.research_locations enable row level security;
revoke all on commi_research.research_locations from public,anon,authenticated;

create function commi_research.has_nearby_research(actor uuid,p_lat double precision,p_lng double precision)
returns boolean language sql stable security definer set search_path='' as $$
 select exists (
   select 1 from public.research_submissions r
   left join commi_research.research_locations loc on loc.submission_id=r.id
   left join commi_research.community_name_registry reg on reg.community_id=r.community_ref
   left join public.community_catalog c on c.id=r.community_ref
   where r.user_id=actor and not r.admin_origin
     and coalesce(loc.latitude::double precision,reg.anchor_lat,c.latitude) is not null
     and coalesce(loc.longitude::double precision,reg.anchor_lng,c.longitude) is not null
     and commi_research.distance_m(p_lat,p_lng,coalesce(loc.latitude::double precision,reg.anchor_lat,c.latitude),coalesce(loc.longitude::double precision,reg.anchor_lng,c.longitude))<=500
 )
$$;
revoke all on function commi_research.has_nearby_research(uuid,double precision,double precision) from public,anon,authenticated;

create function commi_research.check_nearby_research(p_lat double precision,p_lng double precision)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare actor uuid := (select auth.uid());
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Login required' using errcode='42501'; end if;
 if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'Invalid location' using errcode='22023'; end if;
 return commi_research.has_nearby_research(actor,p_lat,p_lng);
end $$;
revoke all on function commi_research.check_nearby_research(double precision,double precision) from public,anon;
grant execute on function commi_research.check_nearby_research(double precision,double precision) to authenticated;
create function public.check_nearby_research(p_lat double precision,p_lng double precision)
returns boolean language sql stable security invoker set search_path='' as $$ select commi_research.check_nearby_research(p_lat,p_lng); $$;
revoke all on function public.check_nearby_research(double precision,double precision) from public,anon;
grant execute on function public.check_nearby_research(double precision,double precision) to authenticated;

create function commi_research.enforce_research_distance() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid := (select auth.uid()); point_lat double precision; point_lng double precision; place public.community_catalog%rowtype;
begin
 if new.admin_origin then return new; end if;
 if actor is null or new.user_id is distinct from actor or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Not authorized' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('commi:research-distance:'||actor::text,0));
 select * into place from public.community_catalog where id=new.community_ref and published;
 if not found then raise exception 'Community unavailable' using errcode='P0002'; end if;
 point_lat:=nullif(current_setting('commi.research_lat',true),'')::double precision;
 point_lng:=nullif(current_setting('commi.research_lng',true),'')::double precision;
 if point_lat is null or point_lng is null then
   select coalesce(reg.anchor_lat,place.latitude),coalesce(reg.anchor_lng,place.longitude) into point_lat,point_lng from (select 1) seed left join commi_research.community_name_registry reg on reg.community_id=place.id;
 end if;
 if commi_research.has_nearby_research(actor,point_lat,point_lng) then raise exception 'ALREADY_RATED_NEARBY' using errcode='P0001'; end if;
 new.community_name:=place.name; new.local_government:=place.area; new.state:=place.state;
 return new;
end $$;
revoke all on function commi_research.enforce_research_distance() from public,anon,authenticated;
create trigger enforce_research_distance before insert on public.research_submissions for each row execute function commi_research.enforce_research_distance();

create function commi_research.save_research_location() returns trigger language plpgsql security definer set search_path='' as $$
declare point_lat double precision; point_lng double precision;
begin
 if new.admin_origin then return new; end if;
 point_lat:=nullif(current_setting('commi.research_lat',true),'')::double precision;
 point_lng:=nullif(current_setting('commi.research_lng',true),'')::double precision;
 if point_lat is null or point_lng is null then
   select coalesce(reg.anchor_lat,c.latitude),coalesce(reg.anchor_lng,c.longitude) into point_lat,point_lng from public.community_catalog c left join commi_research.community_name_registry reg on reg.community_id=c.id where c.id=new.community_ref;
 end if;
 insert into commi_research.research_locations(submission_id,latitude,longitude) values(new.id,round(point_lat::numeric,3),round(point_lng::numeric,3));
 return new;
end $$;
revoke all on function commi_research.save_research_location() from public,anon,authenticated;
create trigger save_research_location after insert on public.research_submissions for each row execute function commi_research.save_research_location();
