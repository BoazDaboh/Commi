-- Keep the legacy date populated automatically; created_at is the submission timestamp.
alter table public.research_submissions alter column observed_on set default current_date;
