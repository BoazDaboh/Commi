create table public.preference_catalog (
  id text primary key check (length(id) between 1 and 80),
  label text not null check (length(btrim(label)) between 1 and 60),
  category text not null check (length(btrim(category)) between 1 and 100),
  enabled boolean not null default true,
  sort_order integer not null default 0
);
create unique index preference_catalog_label_unique on public.preference_catalog (lower(btrim(label)));
alter table public.preference_catalog enable row level security;
revoke all on public.preference_catalog from public, anon, authenticated;
grant select on public.preference_catalog to anon, authenticated;
grant insert, update on public.preference_catalog to authenticated;
create policy preference_catalog_public_read on public.preference_catalog for select to anon, authenticated using (true);
create policy preference_catalog_admin_insert on public.preference_catalog for insert to authenticated with check ((select commi_research.is_research_moderator()));
create policy preference_catalog_admin_update on public.preference_catalog for update to authenticated using ((select commi_research.is_research_moderator())) with check ((select commi_research.is_research_moderator()));
insert into public.preference_catalog(id,label,category,sort_order) values
  ('power', 'Band A power', 'Power & utilities', 0),
  ('flood', 'Low flood risk', 'Flooding & drainage', 1),
  ('roads', 'Tarred roads', 'Roads & movement', 2),
  ('commute', 'Easy commute', 'Roads & movement', 3),
  ('security', 'Security', 'Safety & street conditions', 4),
  ('drainage', 'Good drainage', 'Flooding & drainage', 5),
  ('quiet', 'Quiet streets', 'Neighbourhood atmosphere', 6),
  ('internet', 'Reliable internet', 'Power & utilities', 7),
  ('transport', 'Public transport', 'Roads & movement', 8),
  ('schools', 'Schools nearby', 'Schools & healthcare', 9),
  ('healthcare', 'Hospitals nearby', 'Schools & healthcare', 10),
  ('markets', 'Markets nearby', 'Everyday essentials', 11),
  ('walkability', 'Walkable streets', 'Roads & movement', 12),
  ('green-spaces', 'Green spaces', 'Neighbourhood atmosphere', 13),
  ('air-pollution', 'Clean air', 'Neighbourhood atmosphere', 14),
  ('population-density', 'Low population density', 'Neighbourhood atmosphere', 15),
  ('traffic', 'Less traffic', 'Roads & movement', 16),
  ('water', 'Reliable water', 'Power & utilities', 17),
  ('waste', 'Waste collection', 'Everyday essentials', 18),
  ('lighting', 'Street lighting', 'Safety & street conditions', 19),
  ('shops', 'Shops nearby', 'Everyday essentials', 20),
  ('parking', 'Street parking', 'Roads & movement', 21);
create or replace function commi_research.valid_scores(scores jsonb)
returns boolean language sql stable strict set search_path = '' as $$
  select case when jsonb_typeof(scores) <> 'object' then false else
    scores <> '{}'::jsonb and not exists (
      select 1 from jsonb_each(scores) as entry
      where not exists (select 1 from public.preference_catalog p where p.id = entry.key)
        or entry.value not in ('0'::jsonb, '25'::jsonb, '50'::jsonb, '75'::jsonb, '100'::jsonb)
    ) end;
$$;
alter publication supabase_realtime add table public.preference_catalog;
