-- MyAIFit launch patch (6 Dec 2026): manager 2-step sign-in, app error reports, marketing consent. Safe to run again.

-- 1. Managers: once a manager has an authenticator app set up, manager powers need the 2-step sign-in (aal2).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists(select 1 from public.profiles where id = auth.uid() and is_admin and status <> 'rejected')
     and ( coalesce(auth.jwt()->>'aal','aal1') = 'aal2'
           or not exists(select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') );
$$;

create or replace function public.admin_set_free_core(on_ boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Managers only'; end if;
  update public.app_config set free_core = on_ where id = 1;
  return on_;
end $$;

create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'has_access', public.profile_has_access(p),
    'is_admin', public.is_admin(),
    'mfa_needed', (p.is_admin and not public.is_admin()),
    'status', p.status,
    'free_access', p.free_access,
    'sub_status', p.sub_status,
    'sub_plan', p.sub_plan,
    'tier', case when public.is_admin() then 'pro'
                 when p.free_access then coalesce(p.access_tier,'pro')
                 when coalesce(p.sub_status,'') in ('active','trialing') then coalesce(p.sub_tier,'standard')
                 when p.trial_ends_at > now() then coalesce(p.trial_tier,'pro')
                 when c.free_core then 'free'
                 else coalesce(p.sub_tier,'standard') end,
    'sub_period_end', p.sub_period_end,
    'sub_cancel_at_period_end', p.sub_cancel_at_period_end,
    'trial_ends_at', p.trial_ends_at,
    'trial_days', c.trial_days,
    'plans', c.plans,
    'features', c.features,
    'announcement', c.announcement,
    'coach_enabled', c.coach_enabled,
    'coach_daily_limit', c.coach_daily_limit,
    'require_approval_for_paid', c.require_approval_for_paid,
    'free_core', c.free_core,
    'display_name', p.display_name)
  from public.profiles p, public.app_config c where p.id = auth.uid() and c.id = 1;
$$;

-- 2. App error reports: anyone can add one (short, capped); only managers can read them; kept 90 days.
create table if not exists public.client_errors (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  msg text not null check (char_length(msg) <= 500),
  src text check (char_length(src) <= 300),
  line int,
  stack text check (char_length(stack) <= 2000),
  page text check (char_length(page) <= 200),
  ua text check (char_length(ua) <= 300),
  ver text check (char_length(ver) <= 40)
);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from anon, authenticated;
grant insert on public.client_errors to anon, authenticated;
grant usage on sequence public.client_errors_id_seq to anon, authenticated;
drop policy if exists "anyone reports errors" on public.client_errors;
create policy "anyone reports errors" on public.client_errors for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

create or replace function public.admin_errors(lim int default 200) returns setof public.client_errors
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Managers only'; end if;
  delete from public.client_errors where at < now() - interval '90 days';
  return query select * from public.client_errors order by at desc limit least(greatest(lim,1),1000);
end $$;
create or replace function public.admin_errors_clear() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Managers only'; end if;
  delete from public.client_errors;
end $$;
revoke all on function public.admin_errors(int) from public, anon;
revoke all on function public.admin_errors_clear() from public, anon;
grant execute on function public.admin_errors(int) to authenticated;
grant execute on function public.admin_errors_clear() to authenticated;
