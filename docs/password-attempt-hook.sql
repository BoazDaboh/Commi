-- Enable this function as the Password Verification Attempt hook in Supabase Auth.
create schema if not exists commi_auth;
revoke all on schema commi_auth from public, anon, authenticated;
grant usage on schema commi_auth to supabase_auth_admin;

create table commi_auth.password_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  failed_count integer not null default 0,
  last_failed_at timestamptz,
  locked_until timestamptz
);
alter table commi_auth.password_attempts enable row level security;
revoke all on commi_auth.password_attempts from public, anon, authenticated;
grant select, insert, update, delete on commi_auth.password_attempts to supabase_auth_admin;
create policy auth_service_attempts on commi_auth.password_attempts for all to supabase_auth_admin using (true) with check (true);

create function public.commi_password_verification_hook(event jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  target_id uuid := (event->>'user_id')::uuid;
  is_valid boolean := coalesce((event->>'valid')::boolean, false);
  attempt commi_auth.password_attempts%rowtype;
begin
  insert into commi_auth.password_attempts (user_id) values (target_id) on conflict (user_id) do nothing;
  select * into attempt from commi_auth.password_attempts where user_id = target_id for update;
  if attempt.locked_until > now() then
    return jsonb_build_object('decision', 'reject', 'message', 'Too many attempts. Try again in 15 minutes.', 'should_logout_user', false);
  end if;
  if is_valid then
    delete from commi_auth.password_attempts where user_id = target_id;
    return jsonb_build_object('decision', 'continue');
  end if;
  if attempt.last_failed_at is null or attempt.last_failed_at < now() - interval '15 minutes' then
    attempt.failed_count := 0;
  end if;
  attempt.failed_count := attempt.failed_count + 1;
  update commi_auth.password_attempts set failed_count = attempt.failed_count, last_failed_at = now(),
    locked_until = case when attempt.failed_count >= 5 then now() + interval '15 minutes' else null end
    where user_id = target_id;
  return jsonb_build_object('decision', 'continue');
end;
$$;
revoke all on function public.commi_password_verification_hook(jsonb) from public, anon, authenticated;
grant execute on function public.commi_password_verification_hook(jsonb) to supabase_auth_admin;
