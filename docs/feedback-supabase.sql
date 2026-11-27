-- Feedback can be submitted publicly; only authorized moderators can read or update it.
create table public.feedback_messages (
  id uuid primary key default gen_random_uuid(),
  email text not null check (length(btrim(email)) between 3 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  message text not null check (length(btrim(message)) between 10 and 3000),
  status text not null default 'new' check (status in ('new', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);
create index feedback_messages_created_id_idx on public.feedback_messages (created_at desc, id desc);
alter table public.feedback_messages enable row level security;
revoke all on public.feedback_messages from public, anon, authenticated;
grant insert (email, message) on public.feedback_messages to anon, authenticated;
grant select on public.feedback_messages to authenticated;
grant update (status) on public.feedback_messages to authenticated;
create policy feedback_submit on public.feedback_messages for insert to anon, authenticated with check (true);
create policy feedback_read_admin on public.feedback_messages for select to authenticated using ((select commi_research.is_research_moderator()));
create policy feedback_update_admin on public.feedback_messages for update to authenticated using ((select commi_research.is_research_moderator())) with check ((select commi_research.is_research_moderator()));
