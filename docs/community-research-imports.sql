create table public.community_research_imports (
  id bigint generated always as identity primary key,
  community_id text not null references public.community_catalog(id),
  document_sha256 text not null check (document_sha256 ~ '^[0-9a-f]{64}$'),
  document_title text not null,
  file_name text not null,
  report_date date not null,
  original_ratings jsonb not null check (jsonb_typeof(original_ratings) = 'object'),
  research_notes jsonb not null check (jsonb_typeof(research_notes) = 'array'),
  limitations text not null,
  imported_at timestamptz not null default now(),
  unique (community_id, document_sha256)
);
alter table public.community_research_imports enable row level security;
revoke all on public.community_research_imports from public, anon, authenticated;
grant select on public.community_research_imports to authenticated;
create policy research_imports_admin_read on public.community_research_imports for select to authenticated using ((select commi_research.is_research_moderator()));
