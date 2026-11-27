-- GRID3 Nigeria operational LGA boundaries, eHealth Africa and Proxy Logics (2020), CC BY 4.0.
-- Source: https://services3.arcgis.com/BU6Aadhn6tbBEdyk/ArcGIS/rest/services/NGA_LGA_Boundaries_2/FeatureServer/0
-- The six-state GeoJSON snapshot is in src/data/boundaries/southwest-lgas.json.
create extension if not exists postgis with schema extensions;
create table commi_research.community_lga_boundaries (
 state text not null,
 area text not null,
 geom extensions.geometry(MultiPolygon,4326) not null,
 primary key(state,area)
);
create index community_lga_boundaries_geom_idx on commi_research.community_lga_boundaries using gist(geom);
alter table commi_research.community_lga_boundaries enable row level security;
revoke all on commi_research.community_lga_boundaries from public,anon,authenticated;

create or replace function commi_research.resolve_location_lga(p_lat double precision,p_lng double precision)
returns table(state text,area text) language plpgsql stable security definer set search_path='' as $$
declare match_count integer;
begin
 if p_lat is null or p_lng is null or p_lat not between 5.5 and 9.6 or p_lng not between 2.5 and 6.5 then raise exception 'Location outside supported area' using errcode='22023'; end if;
 select count(*) into match_count from commi_research.community_lga_boundaries b where extensions.st_covers(b.geom,extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326));
 if match_count<>1 then raise exception 'Location is outside coverage or on an unclear boundary' using errcode='22023'; end if;
 return query select b.state,b.area from commi_research.community_lga_boundaries b where extensions.st_covers(b.geom,extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326));
end $$;
revoke all on function commi_research.resolve_location_lga(double precision,double precision) from public;
grant execute on function commi_research.resolve_location_lga(double precision,double precision) to anon,authenticated;
create or replace function public.resolve_location_lga(p_lat double precision,p_lng double precision)
returns table(state text,area text) language sql stable security invoker set search_path='' as $$ select * from commi_research.resolve_location_lga(p_lat,p_lng); $$;
revoke all on function public.resolve_location_lga(double precision,double precision) from public;
grant execute on function public.resolve_location_lga(double precision,double precision) to anon,authenticated;
